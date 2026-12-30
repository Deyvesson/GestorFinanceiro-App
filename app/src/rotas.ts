import { useSyncExternalStore } from 'react'

// Roteador mínimo sobre a History API; o SWA devolve o index.html para qualquer rota (navigationFallback).

const ouvintes = new Set<() => void>()

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}

window.addEventListener('popstate', avisar)

interface EstadoRota {
  /** A tela foi aberta de dentro do app (Início ou outra tela): voltar é desempilhar, não navegar. */
  doInicio?: boolean
}

export function navegar(caminho: string, opcoes: { substituir?: boolean; estado?: EstadoRota } = {}) {
  if (caminho === location.pathname + location.search) return
  if (opcoes.substituir) history.replaceState(opcoes.estado ?? null, '', caminho)
  else history.pushState(opcoes.estado ?? null, '', caminho)
  window.scrollTo(0, 0)
  avisar()
}

/** Volta ao Início desempilhando quando possível, para o botão voltar do aparelho não reabrir a tela. */
export function voltarAoInicio() {
  const estado = history.state as EstadoRota | null
  if (estado?.doInicio) history.back()
  else navegar('/', { substituir: true })
}

export function useCaminho(): string {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    () => location.pathname,
  )
}
