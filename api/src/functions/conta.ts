import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ConfigError, getContainers } from "../lib/cosmos";
import { criarLimite, erro, ipDoCliente, lerCorpo, RequisicaoInvalida } from "../lib/http";
import { conferirSenha, gerarHash, hashParaComparacaoFalsa } from "../lib/senha";
import {
  cookieApagado,
  cookieDaSessao,
  criarSessao,
  encerrarOutrasSessoes,
  encerrarSessao,
  lerSessao,
} from "../lib/sessao";

// Login próprio do app (PRODUCT.md): um usuário, senha com hash, sessão conferida em toda chamada.
// A conta é criada uma única vez, com o código de uso único do app setting CODIGO_CRIACAO.

interface UsuarioDoc {
  id: string;
  nome: string;
  senhaHash: string;
  falhas: number;
  bloqueadoAte: string | null;
  criadoEm: string;
}

const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60_000;
const LIMITE_CORPO = 2048;
const permitirTentativa = criarLimite(20, 15 * 60_000);

const usuarioSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._@-]{3,40}$/, "Use de 3 a 40 letras, números ou . _ @ -");
const senhaSchema = z.string().min(8).max(200);

const criarSchema = z.object({
  nome: z.string().trim().min(1).max(60),
  usuario: usuarioSchema,
  senha: senhaSchema,
  codigo: z.string().min(1).max(200),
});
const entrarSchema = z.object({ usuario: usuarioSchema, senha: z.string().min(1).max(200) });
const trocarSchema = z.object({ atual: z.string().min(1).max(200), nova: senhaSchema });

function iguaisEmTempoConstante(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function existeConta(): Promise<boolean> {
  const { resources } = await getContainers()
    .usuarios.items.query<number>("SELECT VALUE COUNT(1) FROM c")
    .fetchAll();
  return (resources[0] ?? 0) > 0;
}

function falhaInterna(context: InvocationContext, nome: string, falha: unknown): HttpResponseInit {
  if (falha instanceof RequisicaoInvalida) return erro(falha.status, falha.message);
  context.error(`${nome} falhou`, falha);
  if (falha instanceof ConfigError) return erro(500, falha.message);
  return erro(503, "O servidor não respondeu agora. Tente de novo em instantes.");
}

/** GET /api/conta: diz se a conta já existe, para a tela inicial escolher entre entrar e criar. */
export async function estadoConta(_request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    return { status: 200, jsonBody: { ok: true, existeConta: await existeConta() } };
  } catch (falha) {
    return falhaInterna(context, "estadoConta", falha);
  }
}

/** POST /api/conta: cria a única conta, se ainda não existe e o código confere. */
export async function criarConta(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  if (!permitirTentativa(ipDoCliente(request))) return erro(429, "Muitas tentativas. Espere alguns minutos.");
  try {
    const corpo = await lerCorpo(request, criarSchema, LIMITE_CORPO);
    const codigo = process.env.CODIGO_CRIACAO;
    if (!codigo) throw new ConfigError("A API está sem CODIGO_CRIACAO configurado.");
    if (await existeConta()) return erro(409, "A conta já foi criada. Entre com seu usuário e senha.");
    if (!iguaisEmTempoConstante(corpo.codigo.trim(), codigo)) return erro(403, "Código de criação incorreto.");

    const doc: UsuarioDoc = {
      id: corpo.usuario,
      nome: corpo.nome,
      senhaHash: await gerarHash(corpo.senha),
      falhas: 0,
      bloqueadoAte: null,
      criadoEm: new Date().toISOString(),
    };
    await getContainers().usuarios.items.create(doc);
    const token = await criarSessao(doc.id);
    return {
      status: 201,
      cookies: [cookieDaSessao(token)],
      jsonBody: { ok: true, usuario: { usuario: doc.id, nome: doc.nome } },
    };
  } catch (falha) {
    if ((falha as { code?: number })?.code === 409) return erro(409, "A conta já foi criada.");
    return falhaInterna(context, "criarConta", falha);
  }
}

/** POST /api/entrar */
export async function entrar(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  if (!permitirTentativa(ipDoCliente(request))) return erro(429, "Muitas tentativas. Espere alguns minutos.");
  try {
    const { usuario, senha } = await lerCorpo(request, entrarSchema, LIMITE_CORPO);
    const { usuarios } = getContainers();
    const { resource: doc } = await usuarios.item(usuario, usuario).read<UsuarioDoc>();

    if (!doc) {
      await conferirSenha(senha, await hashParaComparacaoFalsa());
      return erro(401, "Usuário ou senha incorretos.");
    }
    if (doc.bloqueadoAte && Date.parse(doc.bloqueadoAte) > Date.now()) {
      return erro(429, "Muitas senhas erradas. A conta fica bloqueada por 15 minutos.");
    }
    if (!(await conferirSenha(senha, doc.senhaHash))) {
      const falhas = doc.falhas + 1;
      const bloquear = falhas >= MAX_FALHAS;
      await usuarios.items.upsert<UsuarioDoc>({
        ...doc,
        falhas: bloquear ? 0 : falhas,
        bloqueadoAte: bloquear ? new Date(Date.now() + BLOQUEIO_MS).toISOString() : null,
      });
      return erro(401, "Usuário ou senha incorretos.");
    }
    if (doc.falhas !== 0 || doc.bloqueadoAte) {
      await usuarios.items.upsert<UsuarioDoc>({ ...doc, falhas: 0, bloqueadoAte: null });
    }
    const token = await criarSessao(doc.id);
    return { status: 200, cookies: [cookieDaSessao(token)], jsonBody: { ok: true, usuario: { usuario: doc.id, nome: doc.nome } } };
  } catch (falha) {
    return falhaInterna(context, "entrar", falha);
  }
}

/** GET /api/sessao: quem está logado. */
export async function sessao(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const atual = await lerSessao(request);
    if (!atual) return erro(401, "Sessão expirada. Entre de novo.", { cookies: [cookieApagado()] });
    const { resource: doc } = await getContainers().usuarios.item(atual.usuarioId, atual.usuarioId).read<UsuarioDoc>();
    if (!doc) return erro(401, "Sessão expirada. Entre de novo.", { cookies: [cookieApagado()] });
    return { status: 200, jsonBody: { ok: true, usuario: { usuario: doc.id, nome: doc.nome } } };
  } catch (falha) {
    return falhaInterna(context, "sessao", falha);
  }
}

/** POST /api/sair */
export async function sair(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const atual = await lerSessao(request);
    if (atual) await encerrarSessao(atual.idHash);
    return { status: 200, cookies: [cookieApagado()], jsonBody: { ok: true } };
  } catch (falha) {
    return falhaInterna(context, "sair", falha);
  }
}

/** POST /api/senha: troca a senha e encerra as sessões dos outros aparelhos. */
export async function trocarSenha(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const atual = await lerSessao(request);
    if (!atual) return erro(401, "Sessão expirada. Entre de novo.", { cookies: [cookieApagado()] });
    const { atual: senhaAtual, nova } = await lerCorpo(request, trocarSchema, LIMITE_CORPO);
    const { usuarios } = getContainers();
    const { resource: doc } = await usuarios.item(atual.usuarioId, atual.usuarioId).read<UsuarioDoc>();
    if (!doc) return erro(401, "Sessão expirada. Entre de novo.", { cookies: [cookieApagado()] });
    if (!(await conferirSenha(senhaAtual, doc.senhaHash))) return erro(403, "A senha atual não confere.");
    await usuarios.items.upsert<UsuarioDoc>({ ...doc, senhaHash: await gerarHash(nova), falhas: 0, bloqueadoAte: null });
    await encerrarOutrasSessoes(doc.id, atual.idHash);
    return { status: 200, jsonBody: { ok: true } };
  } catch (falha) {
    return falhaInterna(context, "trocarSenha", falha);
  }
}

app.http("estadoConta", { methods: ["GET"], authLevel: "anonymous", route: "conta", handler: estadoConta });
app.http("criarConta", { methods: ["POST"], authLevel: "anonymous", route: "conta/criar", handler: criarConta });
app.http("entrar", { methods: ["POST"], authLevel: "anonymous", route: "entrar", handler: entrar });
app.http("sessao", { methods: ["GET"], authLevel: "anonymous", route: "sessao", handler: sessao });
app.http("sair", { methods: ["POST"], authLevel: "anonymous", route: "sair", handler: sair });
app.http("trocarSenha", { methods: ["POST"], authLevel: "anonymous", route: "senha", handler: trocarSenha });
