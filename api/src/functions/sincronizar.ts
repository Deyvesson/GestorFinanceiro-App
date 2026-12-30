import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { z } from "zod";
import { ConfigError, getContainers } from "../lib/cosmos";
import { erro, lerCorpo, RequisicaoInvalida } from "../lib/http";
import { cookieApagado, lerSessao } from "../lib/sessao";

// Sincronização do app offline (IndexedDB) com o Cosmos.
// O aparelho envia o que mudou desde a última vez; a API grava com "a última alteração vence"
// (pelo atualizadoEm do aparelho) e devolve tudo o que mudou no servidor depois do cursor.
// Cada registro guarda uma `versao` (ms do servidor, crescente) que serve de cursor.

export const COLECOES = ["lancamentos", "parcelas", "cartoes", "pessoas", "faturas", "contas", "pagamentos"] as const;
type Colecao = (typeof COLECOES)[number];

const MAX_MUDANCAS = 100;
const MAX_DADOS_BYTES = 4096;
const LIMITE_CORPO = 512 * 1024;
const TAMANHO_PAGINA = 1000;

interface RegistroDoc {
  id: string;
  usuarioId: string;
  colecao: Colecao;
  idLocal: string;
  dados: Record<string, unknown> | null;
  excluido: boolean;
  atualizadoEm: string;
  versao: number;
}

const mudancaSchema = z
  .object({
    colecao: z.enum(COLECOES),
    id: z.string().regex(/^[A-Za-z0-9-]{1,64}$/),
    atualizadoEm: z.iso.datetime(),
    excluido: z.boolean(),
    dados: z.record(z.string(), z.unknown()).nullable(),
  })
  .refine((m) => m.excluido || (m.dados !== null && m.dados.id === m.id), {
    message: "dados.id precisa ser igual ao id",
    path: ["dados"],
  })
  .refine((m) => m.dados === null || Buffer.byteLength(JSON.stringify(m.dados)) <= MAX_DADOS_BYTES, {
    message: "registro grande demais",
    path: ["dados"],
  });

const sincronizarSchema = z.object({
  desde: z.number().int().min(0),
  mudancas: z.array(mudancaSchema).max(MAX_MUDANCAS),
});

let ultimaVersao = 0;
function proximaVersao(): number {
  ultimaVersao = Math.max(Date.now(), ultimaVersao + 1);
  return ultimaVersao;
}

function paraCliente(doc: RegistroDoc) {
  return {
    colecao: doc.colecao,
    id: doc.idLocal,
    dados: doc.dados,
    excluido: doc.excluido,
    atualizadoEm: doc.atualizadoEm,
    versao: doc.versao,
  };
}

export async function sincronizar(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const sessao = await lerSessao(request);
    if (!sessao) return erro(401, "Sessão expirada. Entre de novo.", { cookies: [cookieApagado()] });
    const { desde, mudancas } = await lerCorpo(request, sincronizarSchema, LIMITE_CORPO);
    const { dados } = getContainers();
    const usuarioId = sessao.usuarioId;

    // Envio: grava cada mudança se for mais nova que a do servidor. Quando a do servidor vence,
    // ela volta na resposta mesmo que seja anterior ao cursor, para o aparelho trocar a sua.
    const vencidas: RegistroDoc[] = [];
    for (const mudanca of mudancas) {
      const id = `${mudanca.colecao}:${mudanca.id}`;
      const { resource: atual } = await dados.item(id, usuarioId).read<RegistroDoc>();
      if (atual && atual.atualizadoEm > mudanca.atualizadoEm) {
        vencidas.push(atual);
        continue;
      }
      const registro: RegistroDoc = {
        id,
        usuarioId,
        colecao: mudanca.colecao,
        idLocal: mudanca.id,
        dados: mudanca.excluido ? null : stripLocais(mudanca.dados),
        excluido: mudanca.excluido,
        atualizadoEm: mudanca.atualizadoEm,
        versao: proximaVersao(),
      };
      await dados.items.upsert(registro);
    }

    // Recebimento: o que mudou depois do cursor, em ordem de versão. TOP + fetchAll em vez de
    // fetchNext: com ORDER BY o SDK pode devolver uma primeira página vazia que só diz "tem mais".
    const { resources: registros } = await dados.items
      .query<RegistroDoc>(
        {
          query: `SELECT TOP ${TAMANHO_PAGINA} * FROM c WHERE c.usuarioId = @u AND c.versao > @desde ORDER BY c.versao ASC`,
          parameters: [
            { name: "@u", value: usuarioId },
            { name: "@desde", value: desde },
          ],
        },
        { partitionKey: usuarioId },
      )
      .fetchAll();
    const cursor = registros.length ? registros[registros.length - 1].versao : desde;

    return {
      status: 200,
      jsonBody: {
        ok: true,
        registros: [...vencidas, ...registros].map(paraCliente),
        cursor,
        maisDados: registros.length >= TAMANHO_PAGINA,
      },
    };
  } catch (falha) {
    if (falha instanceof RequisicaoInvalida) return erro(falha.status, falha.message);
    context.error("sincronizar falhou", falha);
    if (falha instanceof ConfigError) return erro(500, falha.message);
    return erro(503, "Não deu para sincronizar agora. Seus lançamentos ficam guardados no aparelho.");
  }
}

/** Campos que só fazem sentido no aparelho não vão para o servidor. */
function stripLocais(dados: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!dados) return null;
  const { sincronizado: _sincronizado, ...resto } = dados;
  return resto;
}

app.http("sincronizar", { methods: ["POST"], authLevel: "anonymous", route: "sincronizar", handler: sincronizar });
