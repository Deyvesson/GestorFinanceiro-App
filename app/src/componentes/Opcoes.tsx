import { Check, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

/** Linha de um grupo que abre uma escolha: rótulo à esquerda, valor atual e seta à direita. */
export function Linha({ rotulo, aoTocar, children }: { rotulo: string; aoTocar: () => void; children: ReactNode }) {
  return (
    <button type="button" className="linha" onClick={aoTocar}>
      <span className="linha-rotulo">{rotulo}</span>
      <span className="linha-valor">
        {children}
        <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
      </span>
    </button>
  )
}

/** Opção de uma folha de escolha; `acao` é a opção que leva a outra tela (ex.: adicionar). */
export function Opcao({
  marcada = false,
  acao = false,
  icone,
  detalhe,
  aoTocar,
  children,
}: {
  marcada?: boolean
  acao?: boolean
  icone?: ReactNode
  detalhe?: string
  aoTocar: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className={`opcao${acao ? ' opcao-acao' : ''}`} aria-pressed={acao ? undefined : marcada} onClick={aoTocar}>
      {icone && (
        <span className="opcao-icone" aria-hidden="true">
          {icone}
        </span>
      )}
      <span className="opcao-texto">
        <span>{children}</span>
        {detalhe && <span className="opcao-detalhe num">{detalhe}</span>}
      </span>
      {marcada && <Check className="opcao-marca" size={20} strokeWidth={2.6} aria-hidden="true" />}
    </button>
  )
}
