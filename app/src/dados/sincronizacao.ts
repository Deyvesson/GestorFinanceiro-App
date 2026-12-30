import type { Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { chamarApi, ErroApi, mensagemDeErro, SemConexao } from './api'
import { type Colecao, COLECOES, db, mudancasLocais } from './db'

// Sincronização do IndexedDB com a nuvem. O aparelho é a fonte do momento: tudo é salvo aqui
// primeiro e enviado depois. Em conflito vence a alteração mais recente (atualizadoEm).
// Roda ao abrir, ao voltar a internet, ao voltar ao app, logo depois de cada mudança e a cada 5 min.

const LOTE = 100
const ESPERA_APOS_MUDANCA_MS = 1500
const INTERVALO_MS = 5 * 60_000
/** O primeiro pedido volta 5 s no cursor: cobre gravações de outra instância da API no mesmo instante. */
const SOBREPOSICAO_MS = 5000
const MAX_VOLTAS = 50

export type Situacao = 'parada' | 'sincronizando' | 'ok' | 'offline' | 'erro'

export interface EstadoSincronizacao {
  situacao: Situacao
  ultimaVez: string | null
  mensagem: string | null
}

interface Mudanca {
  colecao: Colecao
  id: string
  atualizadoEm: string
  excluido: boolean
  dados: Record<string, unknown> | null
}

interface RespostaSincronizar {
  registros: Mudanca[]
  cursor: number
  maisDados: boolean
}

type LinhaSincronizavel = { id: string; atualizadoEm: string; sincronizado: 0 | 1 }

function tabela(colecao: Colecao): Table<LinhaSincronizavel, string> {
  return db.table(colecao)
}

let estado: EstadoSincronizacao = { situacao: 'parada', ultimaVez: null, mensagem: null }
const ouvintes = new Set<() => void>()

function mudar(parcial: Partial<EstadoSincronizacao>) {
  estado = { ...estado, ...parcial }
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function useSincronizacao(): EstadoSincronizacao {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    () => estado,
  )
}

/** Quantas alterações deste aparelho ainda não chegaram à nuvem. */
export async function contarPendentes(): Promise<number> {
  const porColecao = await Promise.all(COLECOES.map((colecao) => tabela(colecao).where('sincronizado').equals(0).count()))
  return porColecao.reduce((soma, n) => soma + n, 0) + (await db.exclusoes.count())
}

async function coletarPendentes(): Promise<Mudanca[]> {
  const mudancas: Mudanca[] = []
  for (const exclusao of await db.exclusoes.limit(LOTE).toArray()) {
    mudancas.push({ colecao: exclusao.colecao, id: exclusao.id, atualizadoEm: exclusao.atualizadoEm, excluido: true, dados: null })
  }
  for (const colecao of COLECOES) {
    if (mudancas.length >= LOTE) break
    const linhas = await tabela(colecao)
      .where('sincronizado')
      .equals(0)
      .limit(LOTE - mudancas.length)
      .toArray()
    for (const linha of linhas) {
      const { sincronizado: _local, ...dados } = linha
      mudancas.push({ colecao, id: linha.id, atualizadoEm: linha.atualizadoEm, excluido: false, dados })
    }
  }
  return mudancas
}

/** Marca como enviado só o que não mudou de novo enquanto o pedido estava no ar. */
async function confirmarEnviadas(mudancas: Mudanca[]) {
  await db.transaction('rw', [...COLECOES.map(tabela), db.exclusoes], async () => {
    for (const mudanca of mudancas) {
      if (mudanca.excluido) {
        const chave = `${mudanca.colecao}:${mudanca.id}`
        const exclusao = await db.exclusoes.get(chave)
        if (exclusao?.atualizadoEm === mudanca.atualizadoEm) await db.exclusoes.delete(chave)
      } else {
        const linha = await tabela(mudanca.colecao).get(mudanca.id)
        if (linha && linha.sincronizado === 0 && linha.atualizadoEm === mudanca.atualizadoEm) {
          await tabela(mudanca.colecao).update(mudanca.id, { sincronizado: 1 })
        }
      }
    }
  })
}

/** Grava o que veio da nuvem, sem atropelar alteração local mais nova que ainda não subiu. */
async function aplicar(registros: Mudanca[]) {
  if (registros.length === 0) return
  await db.transaction('rw', [...COLECOES.map(tabela), db.exclusoes], async () => {
    for (const registro of registros) {
      if (!COLECOES.includes(registro.colecao)) continue
      const alvo = tabela(registro.colecao)
      const local = await alvo.get(registro.id)
      if (local && local.sincronizado === 0 && local.atualizadoEm > registro.atualizadoEm) continue
      const exclusao = await db.exclusoes.get(`${registro.colecao}:${registro.id}`)
      if (exclusao && exclusao.atualizadoEm > registro.atualizadoEm) continue
      if (registro.excluido || !registro.dados) {
        await alvo.delete(registro.id)
      } else {
        await alvo.put({ ...(registro.dados as LinhaSincronizavel), atualizadoEm: registro.atualizadoEm, sincronizado: 1 })
      }
    }
  })
}

async function rodar(): Promise<void> {
  if (!navigator.onLine) {
    mudar({ situacao: 'offline', mensagem: null })
    return
  }
  mudar({ situacao: 'sincronizando', mensagem: null })
  try {
    let cursor = Number((await db.meta.get('cursor'))?.valor ?? 0)
    let desde = Math.max(0, cursor - SOBREPOSICAO_MS)
    for (let volta = 0; volta < MAX_VOLTAS; volta++) {
      const mudancas = await coletarPendentes()
      const resposta = await chamarApi<RespostaSincronizar>('sincronizar', { desde, mudancas })
      await confirmarEnviadas(mudancas)
      await aplicar(resposta.registros)
      cursor = Math.max(cursor, resposta.cursor)
      await db.meta.put({ chave: 'cursor', valor: String(cursor) })
      desde = Math.max(desde, resposta.cursor)
      if (mudancas.length < LOTE && !resposta.maisDados) break
    }
    mudar({ situacao: 'ok', ultimaVez: new Date().toISOString(), mensagem: null })
  } catch (falha) {
    if (falha instanceof SemConexao) mudar({ situacao: 'offline', mensagem: null })
    else if (falha instanceof ErroApi && falha.status === 401) mudar({ situacao: 'parada', mensagem: null })
    else mudar({ situacao: 'erro', mensagem: mensagemDeErro(falha) })
  }
}

let emAndamento: Promise<void> | null = null
let repetir = false

/** Sincroniza já; se uma rodada estiver no ar, emenda outra logo depois dela. */
export function sincronizarAgora(): Promise<void> {
  if (emAndamento) {
    repetir = true
    return emAndamento
  }
  emAndamento = rodar().finally(() => {
    emAndamento = null
    if (repetir) {
      repetir = false
      void sincronizarAgora()
    }
  })
  return emAndamento
}

let espera: number | undefined
let intervalo: number | undefined
let ativa = false

function agendar() {
  window.clearTimeout(espera)
  espera = window.setTimeout(() => void sincronizarAgora(), ESPERA_APOS_MUDANCA_MS)
}

function aoVoltarAoApp() {
  if (document.visibilityState === 'visible') void sincronizarAgora()
}

function aoFicarOffline() {
  mudar({ situacao: 'offline', mensagem: null })
}

export function iniciarSincronizacao() {
  if (ativa) return
  ativa = true
  mudancasLocais.addEventListener('mudou', agendar)
  window.addEventListener('online', sincronizarAgora)
  window.addEventListener('offline', aoFicarOffline)
  document.addEventListener('visibilitychange', aoVoltarAoApp)
  intervalo = window.setInterval(() => {
    if (document.visibilityState === 'visible') void sincronizarAgora()
  }, INTERVALO_MS)
  void sincronizarAgora()
}

export function pararSincronizacao() {
  if (!ativa) return
  ativa = false
  mudancasLocais.removeEventListener('mudou', agendar)
  window.removeEventListener('online', sincronizarAgora)
  window.removeEventListener('offline', aoFicarOffline)
  document.removeEventListener('visibilitychange', aoVoltarAoApp)
  window.clearTimeout(espera)
  window.clearInterval(intervalo)
  mudar({ situacao: 'parada', mensagem: null })
}
