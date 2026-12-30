// Chamada à API do próprio site (/api, Functions gerenciadas pelo Static Web Apps).
// A sessão vai no cookie HttpOnly; o app nunca vê o token.

export class ErroApi extends Error {
  readonly status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

/** A rede falhou antes de o servidor responder: o aparelho está sem internet. */
export class SemConexao extends Error {}

/** Dispara 'sessao-expirada' quando a API responde 401; a conta volta para a tela de entrar. */
export const eventosApi = new EventTarget()

export async function chamarApi<T>(caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(`/api/${caminho}`, {
      method: corpo === undefined && caminho !== 'sair' ? 'GET' : 'POST',
      headers: corpo === undefined ? undefined : { 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      credentials: 'same-origin',
      cache: 'no-store',
    })
  } catch {
    throw new SemConexao('Sem conexão com a internet.')
  }

  let json: { ok?: boolean; erro?: string } | null = null
  try {
    json = await resposta.json()
  } catch {
    // Resposta sem JSON: proxy, página de erro ou API fora do ar.
  }
  if (!resposta.ok || !json?.ok) {
    if (resposta.status === 401) eventosApi.dispatchEvent(new Event('sessao-expirada'))
    throw new ErroApi(resposta.status, json?.erro ?? 'O servidor não respondeu como esperado. Tente de novo em instantes.')
  }
  return json as T
}

export function mensagemDeErro(falha: unknown): string {
  if (falha instanceof SemConexao) return 'Sem internet agora. Conecte e tente de novo.'
  if (falha instanceof Error) return falha.message
  return 'Algo deu errado. Tente de novo.'
}
