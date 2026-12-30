import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { adicionarCartao, type Cartao, editarCartao, excluirCartao, usoDoCartao } from '../dados/db'

/**
 * Cadastro e edição de cartão de crédito: só o nome é obrigatório; os 4 últimos números ajudam a
 * distinguir e o dia de vencimento põe a fatura em Contas a pagar. Na edição, o cartão só pode ser
 * excluído se não tiver compras nem cobranças mensais.
 */
export default function FormularioCartao({
  cartao,
  aoSalvar,
  aoExcluir,
}: {
  cartao?: Cartao
  aoSalvar: (id: string) => void
  aoExcluir?: () => void
}) {
  const [apelido, setApelido] = useState(cartao?.apelido ?? '')
  const [final, setFinal] = useState(cartao?.final ?? '')
  const [diaVencimento, setDiaVencimento] = useState(cartao?.diaVencimento ? String(cartao.diaVencimento) : '')
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const uso = useLiveQuery(() => (cartao ? usoDoCartao(cartao.id) : { compras: 0, cobrancas: 0 }), [cartao?.id])

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!apelido.trim()) return setErro('Dê um nome ao cartão para reconhecê-lo na lista.')
    if (final && final.length !== 4) return setErro('Complete os 4 números ou deixe em branco.')
    const dia = diaVencimento ? Number(diaVencimento) : null
    if (cartao) {
      await editarCartao(cartao.id, { apelido, final, diaVencimento: dia })
      aoSalvar(cartao.id)
    } else {
      aoSalvar(await adicionarCartao(apelido, final, dia))
    }
  }

  async function excluir() {
    if (!cartao) return
    if (await excluirCartao(cartao.id)) aoExcluir?.()
    // Uma compra chegou de outro aparelho entre o aviso e o toque: a contagem atualiza o texto.
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Nome do cartão</span>
        <input value={apelido} onChange={(evento) => setApelido(evento.target.value)} placeholder="Ex.: Nubank" maxLength={30} autoFocus={!cartao} />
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
        <span className="campo-dica">Com o dia, a fatura entra em Contas a pagar no vencimento certo.</span>
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal">
        Salvar cartão
      </button>
      {cartao &&
        uso !== undefined &&
        (confirmarExclusao ? (
          <div className="confirmar-exclusao">
            {uso.compras + uso.cobrancas > 0 ? (
              <>
                <p className="folha-texto">
                  Este cartão tem{' '}
                  {[
                    uso.compras > 0 ? (uso.compras === 1 ? '1 compra lançada' : `${uso.compras} compras lançadas`) : null,
                    uso.cobrancas > 0 ? (uso.cobrancas === 1 ? '1 cobrança mensal' : `${uso.cobrancas} cobranças mensais`) : null,
                  ]
                    .filter(Boolean)
                    .join(' e ')}
                  , por isso não pode ser excluído: as faturas e o que outras pessoas devem dependem dele.
                </p>
                <button type="button" className="botao-secundario" onClick={() => setConfirmarExclusao(false)}>
                  Entendi
                </button>
              </>
            ) : (
              <>
                <p className="folha-texto">O cartão some das faturas, do lançamento e de Contas a pagar.</p>
                <button type="button" className="botao-principal botao-perigo" onClick={() => void excluir()}>
                  Excluir cartão
                </button>
                <button type="button" className="botao-secundario" onClick={() => setConfirmarExclusao(false)}>
                  Cancelar
                </button>
              </>
            )}
          </div>
        ) : (
          <button type="button" className="botao-secundario botao-excluir" onClick={() => setConfirmarExclusao(true)}>
            Excluir cartão
          </button>
        ))}
    </form>
  )
}
