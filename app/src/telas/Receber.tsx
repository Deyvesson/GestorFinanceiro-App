import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, Users } from 'lucide-react'
import { useState } from 'react'
import Avatar from '../componentes/Avatar'
import { mesAtual, mesLongo } from '../dados/datas'
import { db, marcarParcela, type ParcelaTerceiro } from '../dados/db'
import { formatarReais } from '../dados/dinheiro'
import { voltarAoInicio } from '../rotas'

/**
 * Parcelas que outras pessoas devem das compras feitas nos cartões do usuário.
 * Atrasadas primeiro; depois um bloco por mês de fatura, do atual em diante.
 * Cada parcela é marcada como recebida sozinha, e o toque de novo desfaz.
 */
export default function Receber() {
  const atual = mesAtual()
  const parcelas = useLiveQuery(() => db.parcelas.toArray(), [])
  const lancamentos = useLiveQuery(() => db.lancamentos.where('tipo').equals('terceiro').toArray(), [])
  const pessoas = useLiveQuery(() => db.pessoas.orderBy('nome').toArray(), [])
  const cartoes = useLiveQuery(() => db.cartoes.toArray(), [])
  const [pessoaId, setPessoaId] = useState<string | null>(null)

  const porLancamento = new Map((lancamentos ?? []).map((item) => [item.id, item]))
  const porPessoa = new Map((pessoas ?? []).map((pessoa) => [pessoa.id, pessoa]))
  const porCartao = new Map((cartoes ?? []).map((cartao) => [cartao.id, cartao]))

  // Só entram pessoas que têm parcela; quem já pagou tudo sai do filtro quando os meses passam.
  const relevantes = (parcelas ?? []).filter((parcela) => parcela.mes >= atual || !parcela.recebida)
  const comParcela = (pessoas ?? []).filter((pessoa) => relevantes.some((parcela) => parcela.pessoaId === pessoa.id))
  const filtradas = relevantes.filter((parcela) => !pessoaId || parcela.pessoaId === pessoaId)

  const pendente = (lista: ParcelaTerceiro[]) => lista.filter((p) => !p.recebida).reduce((soma, p) => soma + p.valorCentavos, 0)
  const nomeDe = (parcela: ParcelaTerceiro) => porPessoa.get(parcela.pessoaId)?.nome ?? 'Outra pessoa'
  const ordenar = (a: ParcelaTerceiro, b: ParcelaTerceiro) =>
    a.mes.localeCompare(b.mes) || nomeDe(a).localeCompare(nomeDe(b), 'pt-BR') || a.numero - b.numero

  const atrasadas = filtradas.filter((parcela) => parcela.mes < atual).sort(ordenar)
  const meses = [...new Set(filtradas.filter((parcela) => parcela.mes >= atual).map((parcela) => parcela.mes))].sort()

  const carregado = parcelas && lancamentos && pessoas && cartoes

  // Função (não componente): um componente criado a cada render remontaria a lista e o foco do botão se perderia.
  function lista(itens: ParcelaTerceiro[]) {
    return (
      <ul className="grupo">
        {itens.map((parcela) => {
          const compra = porLancamento.get(parcela.lancamentoId)
          const nome = nomeDe(parcela)
          const cartao = porCartao.get(parcela.cartaoId)
          // O número da parcela vem primeiro: é o que se confere com a pessoa; a descrição pode cortar.
          const detalhe = [`${parcela.numero}/${parcela.total}`, compra?.descricao || 'Compra', cartao?.apelido].filter(Boolean).join(' · ')
          const recebida = parcela.recebida === 1
          return (
            <li key={parcela.id} className={`item parcela${recebida ? ' parcela-recebida' : ''}`}>
              <Avatar nome={nome} tamanho={44} />
              <span className="item-texto">
                <span className="item-titulo">{nome}</span>
                <span className="item-detalhe">{detalhe}</span>
              </span>
              <span className="item-valor num">
                {formatarReais(parcela.valorCentavos)}
                <span className="item-detalhe">{recebida ? 'recebida' : 'a receber'}</span>
              </span>
              <button
                type="button"
                className="marcar"
                aria-pressed={recebida}
                aria-label={`Parcela ${parcela.numero} de ${parcela.total} de ${nome}, ${formatarReais(parcela.valorCentavos)}: ${recebida ? 'recebida' : 'marcar como recebida'}`}
                onClick={() => void marcarParcela(parcela.id, !recebida)}
              >
                <Check size={18} strokeWidth={3} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <main className="tela">
      <header className="tela-topo">
        <button type="button" className="botao-redondo" aria-label="Voltar ao início" onClick={voltarAoInicio}>
          <ChevronLeft size={22} strokeWidth={2.4} />
        </button>
        <h1>A receber</h1>
      </header>

      {comParcela.length > 1 && (
        <div className="filtro-pessoas" role="group" aria-label="Filtrar por pessoa">
          <button type="button" className="escolha" aria-pressed={pessoaId === null} onClick={() => setPessoaId(null)}>
            <span className="icone-categoria icone-neutro">
              <Users className="icone-traco" strokeWidth={2} aria-hidden="true" />
            </span>
            <span>Todas</span>
          </button>
          {comParcela.map((pessoa) => (
            <button
              key={pessoa.id}
              type="button"
              className="escolha"
              aria-pressed={pessoaId === pessoa.id}
              onClick={() => setPessoaId(pessoaId === pessoa.id ? null : pessoa.id)}
            >
              <Avatar nome={pessoa.nome} />
              <span>{pessoa.nome.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      )}

      {carregado && filtradas.length > 0 && (
        <section className="grupo resumo" aria-label="Resumo do que falta receber">
          <div className="linha">
            <span className="linha-rotulo">Falta receber</span>
            <span className="linha-valor num">{formatarReais(pendente(filtradas))}</span>
          </div>
          {atrasadas.length > 0 && (
            <div className="linha">
              <span className="linha-rotulo">Atrasado</span>
              <span className="linha-valor num valor-atrasado">{formatarReais(pendente(atrasadas))}</span>
            </div>
          )}
        </section>
      )}

      {carregado && filtradas.length === 0 && (
        <div className="vazio">
          <span className="icone-categoria icone-neutro" aria-hidden="true">
            <Users size={24} strokeWidth={2} />
          </span>
          <p className="vazio-titulo">Ninguém te deve nada</p>
          <p>Quando alguém comprar no seu cartão, lance em Lançar › Outra pessoa e as parcelas aparecem aqui, mês a mês.</p>
        </div>
      )}

      {atrasadas.length > 0 && (
        <section className="dia" aria-labelledby="titulo-atrasadas">
          <h2 id="titulo-atrasadas" className="mes-titulo">
            <span>Atrasadas</span>
            <span className="num">{formatarReais(pendente(atrasadas))}</span>
          </h2>
          {lista(atrasadas)}
        </section>
      )}

      {meses.map((mes) => {
        const doMes = filtradas.filter((parcela) => parcela.mes === mes).sort(ordenar)
        const falta = pendente(doMes)
        return (
          <section key={mes} className="dia" aria-labelledby={`titulo-${mes}`}>
            <h2 id={`titulo-${mes}`} className="mes-titulo">
              <span className="primeira-maiuscula">{mes === atual ? `Este mês · ${mesLongo(mes)}` : mesLongo(mes)}</span>
              <span className="num">{falta > 0 ? formatarReais(falta) : 'tudo recebido'}</span>
            </h2>
            {lista(doMes)}
          </section>
        )
      })}
    </main>
  )
}
