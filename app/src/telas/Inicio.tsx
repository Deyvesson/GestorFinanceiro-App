import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, CircleCheck, CloudCheck, CloudOff, Inbox, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import Avatar from '../componentes/Avatar'
import FolhaConta from '../componentes/FolhaConta'
import IconeCategoria from '../componentes/IconeCategoria'
import { mostrarAviso, useAviso } from '../dados/aviso'
import { categoriaPorId } from '../dados/categorias'
import type { Usuario } from '../dados/conta'
import { diaLongo, hoje, mesAtual, nomeDoMes } from '../dados/datas'
import { type Cartao, db, desfazerLancamento, type Lancamento, NOMES_FORMA, type Pessoa } from '../dados/db'
import { formatarReais } from '../dados/dinheiro'
import { montarContasDoMes, useDadosDasContas } from '../dados/contas'
import { estaPaga, proximaFaturaAPagar, useFaturas } from '../dados/faturas'
import { useSincronizacao } from '../dados/sincronizacao'
import { navegar } from '../rotas'

const TEMPO_AVISO_MS = 6000

function somar(lancamentos: Lancamento[] | undefined, tipo: Lancamento['tipo']): number {
  return (lancamentos ?? []).filter((item) => item.tipo === tipo).reduce((total, item) => total + item.valorCentavos, 0)
}

export default function Inicio({ usuario }: { usuario: Usuario }) {
  const mes = mesAtual()
  const nomeMes = nomeDoMes(mes)
  const doMes = useLiveQuery(() => db.lancamentos.where('data').startsWith(mes).toArray(), [mes])
  const parcelasDoMes = useLiveQuery(() => db.parcelas.where('mes').equals(mes).toArray(), [mes])
  const ultimos = useLiveQuery(() => db.lancamentos.orderBy('criadoEm').reverse().limit(40).toArray(), [])
  const cartoes = useLiveQuery(() => db.cartoes.toArray(), [])
  const pessoas = useLiveQuery(() => db.pessoas.toArray(), [])
  const faturas = useFaturas()
  const dadosDasContas = useDadosDasContas()
  const contasDoMes = dadosDasContas ? montarContasDoMes(mes, dadosDasContas) : null
  const contasAtrasadas = (contasDoMes?.anteriores.length ?? 0) > 0 || (contasDoMes?.aPagar.some((item) => item.vencimento && item.vencimento < hoje()) ?? false)
  const aviso = useAviso()
  const sincronizacao = useSincronizacao()
  const [contaAberta, setContaAberta] = useState(false)

  useEffect(() => {
    if (!aviso) return
    const id = window.setTimeout(() => mostrarAviso(null), TEMPO_AVISO_MS)
    return () => window.clearTimeout(id)
  }, [aviso])

  const aReceber = (parcelasDoMes ?? []).filter((parcela) => !parcela.recebida).reduce((total, parcela) => total + parcela.valorCentavos, 0)
  // Faturas que vencem neste mês, de todos os cartões; o check aparece quando todas foram pagas.
  const faturasDoMes = [...(faturas?.values() ?? [])].filter((resumo) => resumo.mes === mes && resumo.totalCentavos > 0)
  const totalFaturas = faturasDoMes.reduce((total, resumo) => total + resumo.totalCentavos, 0)
  const faturasPagas = faturasDoMes.length > 0 && faturasDoMes.every(estaPaga)
  // Abre direto na fatura que vence primeiro e ainda não foi paga; com todas pagas, no último cartão usado.
  const proxima = faturas && cartoes ? proximaFaturaAPagar(faturas, cartoes, mes) : null
  const abrirFaturas = proxima ? `/faturas?cartao=${proxima.cartaoId}&mes=${proxima.mes}` : '/faturas'
  const porCartao = new Map((cartoes ?? []).map((cartao) => [cartao.id, cartao]))
  const porPessoa = new Map((pessoas ?? []).map((pessoa) => [pessoa.id, pessoa]))

  // A lista agrupa pelo dia da compra; dentro do dia, o mais recente primeiro.
  const ordenados = [...(ultimos ?? [])].sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm))
  const grupos: { dia: string; itens: Lancamento[] }[] = []
  for (const item of ordenados) {
    const grupo = grupos.at(-1)
    if (grupo?.dia === item.data) grupo.itens.push(item)
    else grupos.push({ dia: item.data, itens: [item] })
  }

  return (
    <main className="inicio">
      <header className="inicio-topo">
        <h1 className="primeira-maiuscula">{nomeMes}</h1>
        <button type="button" className="botao-redondo" aria-label="Conta e sincronização" onClick={() => setContaAberta(true)}>
          {sincronizacao.situacao === 'sincronizando' ? (
            <RefreshCw size={19} strokeWidth={2.2} aria-hidden="true" />
          ) : sincronizacao.situacao === 'offline' || sincronizacao.situacao === 'erro' ? (
            <CloudOff size={20} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <CloudCheck size={20} strokeWidth={2.2} aria-hidden="true" />
          )}
        </button>
      </header>

      <section className="grupo resumo" aria-label={`Resumo de ${nomeMes}`}>
        <div className="linha">
          <span className="linha-rotulo">Gastos</span>
          <span className="linha-valor num">{formatarReais(somar(doMes, 'despesa'))}</span>
        </div>
        <div className="linha">
          <span className="linha-rotulo">Receitas</span>
          <span className="linha-valor num">{formatarReais(somar(doMes, 'receita'))}</span>
        </div>
        <button type="button" className="linha" onClick={() => navegar('/contas', { estado: { doInicio: true } })}>
          <span className="linha-rotulo">Contas a pagar no mês</span>
          <span className={`linha-valor num${contasAtrasadas ? ' valor-atrasado' : ''}`}>
            {formatarReais(contasDoMes?.faltaCentavos ?? 0)}
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </button>
        <button type="button" className="linha" onClick={() => navegar(abrirFaturas, { estado: { doInicio: true } })}>
          <span className="linha-rotulo">Faturas deste mês</span>
          <span className="linha-valor num">
            {faturasPagas && <CircleCheck className="icone-paga" size={17} strokeWidth={2.4} aria-label="pagas" />}
            {formatarReais(totalFaturas)}
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </button>
        <button type="button" className="linha" onClick={() => navegar('/receber', { estado: { doInicio: true } })}>
          <span className="linha-rotulo">Parcelas a receber neste mês</span>
          <span className="linha-valor num">
            {formatarReais(aReceber)}
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </button>
      </section>

      <section className="ultimos" aria-labelledby="titulo-ultimos">
        <h2 id="titulo-ultimos">Últimos lançamentos</h2>
        {ultimos && ultimos.length === 0 && (
          <div className="vazio">
            <span className="icone-categoria icone-neutro" aria-hidden="true">
              <Inbox size={24} strokeWidth={2} />
            </span>
            <p className="vazio-titulo">Nenhum lançamento ainda</p>
            <p>Toque em Lançar para registrar seu primeiro gasto. Funciona mesmo sem internet.</p>
          </div>
        )}
        {grupos.map((grupo) => (
          <div key={grupo.dia} className="dia">
            <h3>{diaLongo(grupo.dia)}</h3>
            <ul className="grupo">
              {grupo.itens.map((item) => (
                <ItemLancamento
                  key={item.id}
                  item={item}
                  novo={item.id === aviso?.lancamentoId}
                  cartao={item.cartaoId ? porCartao.get(item.cartaoId) : undefined}
                  pessoa={item.pessoaId ? porPessoa.get(item.pessoaId) : undefined}
                />
              ))}
            </ul>
          </div>
        ))}
      </section>

      <div className="inicio-base">
        {aviso && (
          <div className="aviso" role="status">
            <span>{aviso.texto}</span>
            <button
              type="button"
              onClick={async () => {
                await desfazerLancamento(aviso.lancamentoId)
                mostrarAviso(null)
              }}
            >
              Desfazer
            </button>
          </div>
        )}
        <button type="button" className="botao-principal botao-lancar" onClick={() => navegar('/lancar', { estado: { doInicio: true } })}>
          <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
          Lançar
        </button>
      </div>

      <FolhaConta aberta={contaAberta} usuario={usuario} aoFechar={() => setContaAberta(false)} />
    </main>
  )
}

function ItemLancamento({ item, novo, cartao, pessoa }: { item: Lancamento; novo: boolean; cartao?: Cartao; pessoa?: Pessoa }) {
  const categoria = categoriaPorId(item.categoriaId)
  // Na lista o apelido basta; os números finais ficam para a escolha do cartão.
  const meio = cartao ? cartao.apelido : item.forma ? NOMES_FORMA[item.forma] : null
  const parcelado = item.contaId ? 'todo mês' : item.parcelas > 1 ? `${item.parcelas}x` : null

  let titulo: string
  let detalhe: string
  if (item.tipo === 'terceiro') {
    const nome = pessoa?.nome ?? 'Outra pessoa'
    titulo = item.descricao || `Compra de ${nome}`
    detalhe = [item.descricao ? nome : null, parcelado ? `${parcelado} no ${meio}` : meio].filter(Boolean).join(' · ')
  } else {
    titulo = item.descricao || categoria?.nome || 'Sem categoria'
    detalhe = [item.descricao ? categoria?.nome : null, meio, parcelado].filter(Boolean).join(' · ')
  }

  const sinal = item.tipo === 'despesa' ? '−' : item.tipo === 'receita' ? '+' : ''
  return (
    <li className={`item${novo ? ' item-novo' : ''}`}>
      {item.tipo === 'terceiro' ? <Avatar nome={pessoa?.nome ?? '?'} tamanho={44} /> : <IconeCategoria id={item.categoriaId} tamanho={44} />}
      <span className="item-texto">
        <span className="item-titulo">{titulo}</span>
        {detalhe && <span className="item-detalhe">{detalhe}</span>}
      </span>
      <span className={`item-valor num item-${item.tipo}`}>
        {sinal}
        {formatarReais(item.valorCentavos)}
        {item.tipo === 'terceiro' && <span className="item-detalhe">a receber</span>}
      </span>
    </li>
  )
}
