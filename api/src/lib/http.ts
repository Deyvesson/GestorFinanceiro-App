import type { HttpRequest, HttpResponseInit } from "@azure/functions";
import type { z } from "zod";

export const erro = (status: number, mensagem: string, extra: HttpResponseInit = {}): HttpResponseInit => ({
  ...extra,
  status,
  jsonBody: { ok: false, erro: mensagem },
});

export class RequisicaoInvalida extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/**
 * Lê e valida o corpo JSON. Exigir application/json barra formulários de outros sites
 * (que não podem mandar esse content-type sem preflight), junto com o cookie SameSite=Strict.
 */
export async function lerCorpo<T extends z.ZodType>(request: HttpRequest, esquema: T, limiteBytes: number): Promise<z.infer<T>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new RequisicaoInvalida(415, "Envie o corpo como application/json.");
  }
  const texto = await request.text();
  if (Buffer.byteLength(texto) > limiteBytes) throw new RequisicaoInvalida(413, "Requisição grande demais.");
  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    throw new RequisicaoInvalida(400, "O corpo precisa ser um JSON válido.");
  }
  const resultado = esquema.safeParse(corpo);
  if (!resultado.success) {
    const campos = [...new Set(resultado.error.issues.map((issue) => issue.path.join(".") || "corpo"))];
    throw new RequisicaoInvalida(400, `Dados inválidos: confira ${campos.slice(0, 5).join(", ")}.`);
  }
  return resultado.data;
}

export function ipDoCliente(request: HttpRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconhecido";
}

// Limite por IP em memória. Vale por instância da Function (não é global), mas já barra
// tentativa de senha em massa de um mesmo cliente; o bloqueio por conta fica no Cosmos.
export function criarLimite(maximo: number, janelaMs: number) {
  const chamadas = new Map<string, number[]>();
  return function permitir(chave: string): boolean {
    const agora = Date.now();
    const recentes = (chamadas.get(chave) ?? []).filter((t) => agora - t < janelaMs);
    if (recentes.length >= maximo) {
      chamadas.set(chave, recentes);
      return false;
    }
    recentes.push(agora);
    chamadas.set(chave, recentes);
    if (chamadas.size > 10_000) chamadas.clear();
    return true;
  };
}
