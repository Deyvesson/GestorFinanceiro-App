import type { Cookie, HttpRequest } from "@azure/functions";
import { createHash, randomBytes } from "node:crypto";
import { getContainers } from "./cosmos";

// Sessão por cookie HttpOnly. O token só existe no cookie: no banco fica o SHA-256 dele,
// então quem ler o Cosmos não consegue se passar pelo usuário.
// Duração: 30 dias, renovada no uso (no máximo uma escrita por dia por sessão).

export const NOME_COOKIE = "gf_sessao";
const DURACAO_S = 30 * 24 * 60 * 60;
const RENOVAR_APOS_MS = 24 * 60 * 60 * 1000;

interface SessaoDoc {
  id: string;
  usuarioId: string;
  criadaEm: string;
  renovadaEm: string;
  ttl: number;
}

export interface SessaoValida {
  idHash: string;
  usuarioId: string;
}

const hashDoToken = (token: string) => createHash("sha256").update(token).digest("hex");

function lerCookie(request: HttpRequest, nome: string): string | undefined {
  const cabecalho = request.headers.get("cookie");
  if (!cabecalho) return undefined;
  for (const parte of cabecalho.split(";")) {
    const [chave, ...resto] = parte.trim().split("=");
    if (chave === nome) return resto.join("=");
  }
  return undefined;
}

export function cookieDaSessao(token: string): Cookie {
  return { name: NOME_COOKIE, value: token, path: "/api", httpOnly: true, secure: true, sameSite: "Strict", maxAge: DURACAO_S };
}

export function cookieApagado(): Cookie {
  return { name: NOME_COOKIE, value: "", path: "/api", httpOnly: true, secure: true, sameSite: "Strict", maxAge: 0 };
}

export async function criarSessao(usuarioId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const agora = new Date().toISOString();
  const doc: SessaoDoc = { id: hashDoToken(token), usuarioId, criadaEm: agora, renovadaEm: agora, ttl: DURACAO_S };
  await getContainers().sessoes.items.create(doc);
  return token;
}

/** Confere o cookie em toda chamada autenticada; devolve undefined se não houver sessão válida. */
export async function lerSessao(request: HttpRequest): Promise<SessaoValida | undefined> {
  const token = lerCookie(request, NOME_COOKIE);
  if (!token || token.length > 100) return undefined;
  const idHash = hashDoToken(token);
  const { sessoes } = getContainers();
  const { resource } = await sessoes.item(idHash, idHash).read<SessaoDoc>();
  if (!resource) return undefined;
  if (Date.now() - Date.parse(resource.renovadaEm) > RENOVAR_APOS_MS) {
    // Regravar zera o relógio do TTL: a sessão vale mais 30 dias a partir de agora.
    await sessoes.items.upsert<SessaoDoc>({ ...resource, renovadaEm: new Date().toISOString(), ttl: DURACAO_S });
  }
  return { idHash, usuarioId: resource.usuarioId };
}

export async function encerrarSessao(idHash: string): Promise<void> {
  await getContainers()
    .sessoes.item(idHash, idHash)
    .delete()
    .catch((falha: { code?: number }) => {
      if (falha?.code !== 404) throw falha;
    });
}

/** Encerra todas as sessões do usuário menos a atual (troca de senha). */
export async function encerrarOutrasSessoes(usuarioId: string, manter: string): Promise<void> {
  const { sessoes } = getContainers();
  const { resources } = await sessoes.items
    .query<{ id: string }>({
      query: "SELECT c.id FROM c WHERE c.usuarioId = @u AND c.id != @manter",
      parameters: [
        { name: "@u", value: usuarioId },
        { name: "@manter", value: manter },
      ],
    })
    .fetchAll();
  for (const { id } of resources) await encerrarSessao(id);
}
