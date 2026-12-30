import { useSyncExternalStore } from 'react'

/** Último lançamento salvo: o Início mostra o aviso com Desfazer e destaca o item que acabou de chegar. */
export interface Aviso {
  lancamentoId: string
  texto: string
}

let atual: Aviso | null = null
const ouvintes = new Set<() => void>()

export function mostrarAviso(aviso: Aviso | null) {
  atual = aviso
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function useAviso(): Aviso | null {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    () => atual,
  )
}
