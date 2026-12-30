import { useSyncExternalStore } from 'react'
import { chamarApi, ErroApi, eventosApi } from './api'
import { db } from './db'

// Login próprio do app. Depois de entrar uma vez, o aparelho lembra a conta e abre direto,
// mesmo sem internet; a sessão é conferida no servidor em segundo plano e a cada sincronização.

export interface Usuario {
  usuario: string
  nome: string
}

export type EstadoConta =
  | { fase: 'verificando' }
  | { fase: 'entrar'; existeConta: boolean | null; motivo: 'expirou' | null }
  | { fase: 'pronto'; usuario: Usuario }

let estado: EstadoConta = { fase: 'verificando' }
const ouvintes = new Set<() => void>()

function mudar(novo: EstadoConta) {
  estado = novo
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function useConta(): EstadoConta {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    () => estado,
  )
}

async function guardar(usuario: Usuario) {
  await db.meta.put({ chave: 'conta', valor: JSON.stringify(usuario) })
  mudar({ fase: 'pronto', usuario })
}

/** Abre o app: com conta lembrada vai direto ao Início; sem conta, para a tela de entrar. */
export async function iniciarConta(): Promise<void> {
  const lembrada = await db.meta.get('conta')
  if (lembrada) {
    mudar({ fase: 'pronto', usuario: JSON.parse(lembrada.valor) as Usuario })
    // Sem internet a conferência falha e o app segue normalmente.
    chamarApi<{ usuario: Usuario }>('sessao')
      .then(({ usuario }) => guardar(usuario))
      .catch(() => {})
    return
  }
  mudar({ fase: 'entrar', existeConta: null, motivo: null })
  void descobrirSeExisteConta()
}

async function descobrirSeExisteConta() {
  try {
    const { existeConta } = await chamarApi<{ existeConta: boolean }>('conta')
    if (estado.fase === 'entrar') mudar({ ...estado, existeConta })
  } catch {
    // Sem internet: a tela mostra o formulário de entrar e avisa ao tentar.
  }
}

eventosApi.addEventListener('sessao-expirada', () => {
  if (estado.fase === 'pronto') mudar({ fase: 'entrar', existeConta: true, motivo: 'expirou' })
})

export async function entrar(usuario: string, senha: string): Promise<void> {
  const resposta = await chamarApi<{ usuario: Usuario }>('entrar', { usuario, senha })
  await guardar(resposta.usuario)
}

export async function criarConta(dados: { nome: string; usuario: string; senha: string; codigo: string }): Promise<void> {
  try {
    const resposta = await chamarApi<{ usuario: Usuario }>('conta/criar', dados)
    await guardar(resposta.usuario)
  } catch (falha) {
    if (falha instanceof ErroApi && falha.status === 409 && estado.fase === 'entrar') {
      mudar({ ...estado, existeConta: true })
    }
    throw falha
  }
}

export async function trocarSenha(atual: string, nova: string): Promise<void> {
  await chamarApi('senha', { atual, nova })
}

/** Sai e apaga os dados deste aparelho (eles continuam na nuvem). */
export async function sair(): Promise<void> {
  try {
    await chamarApi('sair')
  } catch {
    // Mesmo sem internet o aparelho é limpo; a sessão expira sozinha no servidor.
  }
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((tabela) => tabela.clear()))
  })
  mudar({ fase: 'entrar', existeConta: true, motivo: null })
}
