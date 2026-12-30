import { type FormEvent, useState } from 'react'
import { adicionarCartao } from '../dados/db'

/** Cadastro de cartão de crédito: só o nome é obrigatório; os 4 últimos números ajudam a distinguir. */
export default function NovoCartao({ aoSalvar }: { aoSalvar: (id: string) => void }) {
  const [apelido, setApelido] = useState('')
  const [final, setFinal] = useState('')
  const [diaVencimento, setDiaVencimento] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!apelido.trim()) return setErro('Dê um nome ao cartão para reconhecê-lo na lista.')
    if (final && final.length !== 4) return setErro('Complete os 4 números ou deixe em branco.')
    aoSalvar(await adicionarCartao(apelido, final, diaVencimento ? Number(diaVencimento) : null))
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Nome do cartão</span>
        <input value={apelido} onChange={(evento) => setApelido(evento.target.value)} placeholder="Ex.: Nubank" maxLength={30} autoFocus />
      </label>
      <label className="campo">
        <span>
          4 últimos números <span className="campo-opcional">(opcional)</span>
        </span>
        <input
          className="num"
          value={final}
          onChange={(evento) => setFinal(evento.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          placeholder="0000"
          autoComplete="off"
        />
      </label>
      <label className="campo">
        <span>
          Dia de vencimento da fatura <span className="campo-opcional">(opcional)</span>
        </span>
        <select value={diaVencimento} onChange={(evento) => setDiaVencimento(evento.target.value)}>
          <option value="">Não informar</option>
          {Array.from({ length: 31 }, (_, indice) => indice + 1).map((numero) => (
            <option key={numero} value={numero}>
              Dia {numero}
            </option>
          ))}
        </select>
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal">
        Salvar cartão
      </button>
    </form>
  )
}
