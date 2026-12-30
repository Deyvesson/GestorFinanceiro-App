import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'

/**
 * Folha que sobe da base para uma escolha (categoria, pagamento, parcelas...).
 * Usa o <dialog> nativo: foco preso, Esc fecha e o resto da tela fica inerte.
 */
export default function Folha({
  aberta,
  titulo,
  aoFechar,
  children,
}: {
  aberta: boolean
  titulo: string
  aoFechar: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (aberta && !dialogo.open) dialogo.showModal()
    if (!aberta && dialogo.open) dialogo.close()
  }, [aberta])

  return (
    <dialog
      ref={ref}
      className="folha"
      aria-labelledby={tituloId}
      // Só avisa quando o fechamento veio do usuário (Esc). Fechar por troca de folha não pode
      // apagar a folha que acabou de abrir.
      onClose={() => {
        if (aberta) aoFechar()
      }}
      onClick={(evento) => {
        // Toque no fundo escurecido (fora do corpo da folha) fecha.
        if (evento.target === ref.current) aoFechar()
      }}
    >
      <div className="folha-corpo">
        <header className="folha-topo">
          <h2 id={tituloId}>{titulo}</h2>
          <button type="button" className="botao-redondo" aria-label="Fechar" onClick={aoFechar}>
            <X size={18} strokeWidth={2.4} />
          </button>
        </header>
        {aberta && children}
      </div>
    </dialog>
  )
}
