import { useEffect, useRef } from 'react'
import { dataPlausivel } from '../dados/datas'

const PAUSA_AO_DIGITAR_MS = 1200

/**
 * Campo de data de uma folha de escolha. No celular, o seletor nativo entrega a data inteira de uma
 * vez e ela já vale. No computador, cada tecla muda a data (ano parcial, dia pela metade); aí ela vale
 * no Enter ou quando a pessoa para de digitar, para não escolher a data errada na primeira tecla.
 */
export default function CampoData({ inicial, ate, aoEscolher }: { inicial?: string; ate?: string; aoEscolher: (dia: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const ultimaTecla = useRef(0)
  const espera = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(espera.current), [])

  function confirmar() {
    window.clearTimeout(espera.current)
    const dia = ref.current?.value ?? ''
    if (dataPlausivel(dia, ate)) aoEscolher(dia)
  }

  return (
    <input
      ref={ref}
      type="date"
      defaultValue={inicial}
      max={ate}
      onKeyDown={(evento) => {
        ultimaTecla.current = Date.now()
        if (evento.key === 'Enter') {
          evento.preventDefault()
          confirmar()
        }
      }}
      onChange={() => {
        window.clearTimeout(espera.current)
        if (Date.now() - ultimaTecla.current > PAUSA_AO_DIGITAR_MS) confirmar()
        else espera.current = window.setTimeout(confirmar, PAUSA_AO_DIGITAR_MS)
      }}
    />
  )
}
