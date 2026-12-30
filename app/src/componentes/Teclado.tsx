import { Delete } from 'lucide-react'
import type { Tecla } from '../dados/dinheiro'

const TECLAS: Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'apagar']

/** Teclado numérico próprio: deixa categoria, pagamento e Salvar à vista enquanto digita. */
export default function Teclado({ aoTeclar, aoLimpar }: { aoTeclar: (tecla: Tecla) => void; aoLimpar: () => void }) {
  return (
    <div
      className="teclado"
      role="group"
      aria-label="Teclado do valor"
      // Clique de mouse não leva o foco para a tecla: assim o Enter do teclado físico salva,
      // em vez de repetir a última tecla clicada. Tab continua alcançando cada tecla.
      onMouseDown={(evento) => evento.preventDefault()}
    >
      {TECLAS.map((tecla) =>
        tecla === 'apagar' ? (
          <button
            key={tecla}
            type="button"
            className="tecla"
            aria-label="Apagar (segure para limpar)"
            onClick={() => aoTeclar('apagar')}
            onContextMenu={(evento) => {
              // Toque longo no celular abre o menu de contexto: usamos para limpar o valor.
              evento.preventDefault()
              aoLimpar()
            }}
          >
            <Delete size={26} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <button key={tecla} type="button" className="tecla" onClick={() => aoTeclar(tecla)}>
            {tecla}
          </button>
        ),
      )}
    </div>
  )
}
