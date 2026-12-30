import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, ChevronRight, CircleCheck, CreditCard, Plus } from 'lucide-react'
import { useState } from 'react'
import Avatar from '../componentes/Avatar'
import CampoData from '../componentes/CampoData'
import Folha from '../componentes/Folha'
import IconeCategoria from '../componentes/IconeCategoria'
import NovoCartao from '../componentes/NovoCartao'
import { Linha, Opcao } from '../componentes/Opcoes'
import { categoriaPorId } from '../dados/categorias'
import { vencimentoNoMes } from '../dados/contas'
import { diaCurto, hoje, mesAtual, mesLongo, ontem, somarMeses } from '../dados/datas'
import { db, definirVencimentoCartao, marcarFatura, marcarParcela, nomeDoCartao } from '../dados/db'
import { formatarCentavos, formatarReais } from '../dados/dinheiro'
import { estaPaga, faturaDe, type ItemFatura, lancadoDepoisDoPagamento, type ResumoFatura, useFaturas } from '../dados/faturas'
import { voltarAoInicio } from '../rotas'

type FolhaAberta = null | 'pagar' | 'novoCartao' | 'vencimento'

/** Aberta pela lista de contas, a fatura já vem no cartão e no mês da conta tocada. */
function daUrl(chave: 'cartao' | 'mes'): string | null {
  const valor = new URLSearchParams(location.search).get(chave)
  if (chave === 'mes') return valor && /^\d{4}-\d{2}$/.test(valor) ? valor : null
  return valor && /^[A-Za-z0-9-]{1,64}$/.test(valor) ? valor : null
}

/** "05/01" de "2027-01-05". */
function diaDoMes(dia: string): string {
  const [, mes, numero] = dia.split('-')
  return `${numero}/${mes}`
}

function situacaoDe(resumo: ResumoFatura, atual: string, diaVencimento?: number | null): string {
  if (estaPaga(resumo) && resumo.situacao?.pagaEm) return `Paga em ${diaDoMes(resumo.situacao.pagaEm)}`
  if (diaVencimento) return `Vence ${diaDoMes(vencimentoNoMes(resumo.mes, diaVencimento))}`
  if (resumo.mes < atual) return 'Não marcada como paga'
  if (resumo.mes === atual) return 'A pagar este mês'
  return 'Em aberto'
}

function contarCompras(resumo: ResumoFatura): string {
  const total = resumo.suas.length + resumo.deOutros.length
  return total === 1 ? '1 compra' : `${total} compras`
}

/** Só a compra parcelada mostra a parcela; a maioria é à vista e o rótulo viraria ruído. */
function rotuloParcela(item: ItemFatura): string | null {
  return item.total > 1 ? `${item.numero}/${item.total}` : null
}

interface GrupoDaPessoa {
  pessoaId: string
  nome: string
  itens: ItemFatura[]
  totalCentavos: number
  faltaCentavos: number
}

function agruparPorPessoa(itens: ItemFatura[], nomeDe: (pessoaId: string) => string): GrupoDaPessoa[] {
  const grupos = new Map<string, GrupoDaPessoa>()
  for (const item of itens) {
    if (!item.parcela) continue
    const { pessoaId } = item.parcela
    let grupo = grupos.get(pessoaId)
    if (!grupo) grupos.set(pessoaId, (grupo = { pessoaId, nome: nomeDe(pessoaId), itens: [], totalCentavos: 0, faltaCentavos: 0 }))
    grupo.itens.push(item)
    grupo.totalCentavos += item.valorCentavos
    if (!item.parcela.recebida) grupo.faltaCentavos += item.valorCentavos
  }
  return [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/**
 * Fatura de um cartão num mês (o mês em que ela é paga): o total, quanto é do usuário e quanto é
 * de outras pessoas, e as compras que formam o total. Marcar como paga só guarda a situação.
 */
export default function Faturas() {
  const atual = mesAtual()
  const cartoes = useLiveQuery(() => db.cartoes.orderBy('apelido').toArray(), [])
  const pessoas = useLiveQuery(() => db.pessoas.toArray(), [])
  const ultimoCartao = useLiveQuery(async () => (await db.preferencias.get('cartao'))?.valor ?? null, [])
  const faturas = useFaturas()
  const [escolhaCartao, setEscolhaCartao] = useState<string | null>(() => daUrl('cartao'))
  const [mes, setMes] = useState(() => daUrl('mes') ?? atual)
  const [folha, setFolha] = useState<FolhaAberta>(null)

  const lista = cartoes ?? []
  const valido = (id: string | null | undefined) => (id && lista.some((cartao) => cartao.id === id) ? id : null)
  const cartaoId = valido(escolhaCartao) ?? valido(ultimoCartao) ?? lista[0]?.id ?? null
  const cartao = lista.find((item) => item.id === cartaoId)
  const porPessoa = new Map((pessoas ?? []).map((pessoa) => [pessoa.id, pessoa]))

  // As setas vão do primeiro ao último mês com compra neste cartão, sempre incluindo o mês atual.
  const mesesComFatura = [...(faturas?.values() ?? [])].filter((resumo) => resumo.cartaoId === cartaoId).map((resumo) => resumo.mes)
  const primeiroMes = [atual, ...mesesComFatura].sort()[0]
  const ultimoMes = [atual, ...mesesComFatura].sort().at(-1) ?? atual

  const carregado = cartoes && pessoas && faturas && ultimoCartao !== undefined
  const resumo = cartaoId ? faturaDe(faturas, cartaoId, mes) : null
  const paga = resumo ? estaPaga(resumo) : false
  const vazia = !resumo || resumo.suas.length + resumo.deOutros.length === 0
  const depois = resumo ? lancadoDepoisDoPagamento(resumo) : 0
  // A base aparece quando há o que pagar ou um pagamento a desfazer.
  const temBase = Boolean(resumo && (!vazia || paga))

  // De outras pessoas: um bloco por pessoa, com o total dela nesta fatura e quanto ainda falta receber.
  const pessoasDaFatura = agruparPorPessoa(resumo?.deOutros ?? [], (pessoaId) => porPessoa.get(pessoaId)?.nome ?? 'Outra pessoa')
  const fechar = () => setFolha(null)

  async function pagar(dia: string) {
    if (!resumo || !cartaoId) return
    await marcarFatura(cartaoId, mes, { dia, valorCentavos: resumo.totalCentavos })
    fechar()
  }

  return (
    <main className={`tela${carregado && cartao && temBase ? ' tela-com-base' : ''}`}>
      <header className="tela-topo">
        <button type="button" className="botao-redondo" aria-label="Voltar ao início" onClick={voltarAoInicio}>
          <ChevronLeft size={22} strokeWidth={2.4} />
        </button>
        <h1>Fatura</h1>
        {lista.length > 0 && (
          <button type="button" className="botao-redondo tela-topo-acao" aria-label="Adicionar cartão" onClick={() => setFolha('novoCartao')}>
            <Plus size={20} strokeWidth={2.4} />
          </button>
        )}
      </header>

      {carregado && lista.length === 0 && (
        <div className="vazio">
          <span className="icone-categoria icone-neutro" aria-hidden="true">
            <CreditCard size={24} strokeWidth={2} />
          </span>
          <p className="vazio-titulo">Nenhum cartão ainda</p>
          <p>Cadastre seus cartões de crédito para ver a fatura de cada mês: suas compras e as de outras pessoas.</p>
          <button type="button" className="botao-principal vazio-acao" onClick={() => setFolha('novoCartao')}>
            <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
            Adicionar cartão
          </button>
        </div>
      )}

      {lista.length > 1 && (
        <div className={`segmentado segmentado-cartoes${lista.length > 3 ? ' segmentado-rolagem' : ''}`} role="group" aria-label="Cartão">
          {lista.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === cartaoId} onClick={() => setEscolhaCartao(item.id)}>
              {item.apelido}
            </button>
          ))}
        </div>
      )}
      {lista.length === 1 && cartao && <p className="fatura-cartao">{nomeDoCartao(cartao)}</p>}

      {carregado && cartao && resumo && (
        <>
          <nav className="fatura-passo" aria-label="Mês da fatura">
            <button
              type="button"
              className="botao-passo"
              aria-label={`Fatura de ${mesLongo(somarMeses(mes, -1))}`}
              disabled={mes <= primeiroMes}
              onClick={() => setMes(somarMeses(mes, -1))}
            >
              <ChevronLeft size={20} strokeWidth={2.4} />
            </button>
            <h2 className="primeira-maiuscula" aria-live="polite">
              {mesLongo(mes)}
            </h2>
            <button
              type="button"
              className="botao-passo"
              aria-label={`Fatura de ${mesLongo(somarMeses(mes, 1))}`}
              disabled={mes >= ultimoMes}
              onClick={() => setMes(somarMeses(mes, 1))}
            >
              <ChevronRight size={20} strokeWidth={2.4} />
            </button>
          </nav>

          <div className="fatura-total">
            <p className="fatura-valor num" aria-label={`Total da fatura: ${formatarReais(resumo.totalCentavos)}`}>
              <span className="fatura-moeda">R$</span>
              {formatarCentavos(resumo.totalCentavos)}
            </p>
            {/* Paga, a situação fica na base, no lugar do botão; aqui sobra a contagem. */}
            {!vazia && <p className="fatura-situacao">{paga ? contarCompras(resumo) : `${situacaoDe(resumo, atual, cartao.diaVencimento)} · ${contarCompras(resumo)}`}</p>}
          </div>

          {(resumo.deOutros.length > 0 || depois !== 0) && (
            <section className="grupo resumo-fatura" aria-label="Divisão da fatura">
              <div className="linha">
                <span className="linha-rotulo">Sua parte</span>
                <span className="linha-valor num linha-forte">{formatarReais(resumo.suaParteCentavos)}</span>
              </div>
              {resumo.deOutros.length > 0 && (
                <div className="linha">
                  <span className="linha-rotulo">Outras pessoas</span>
                  <span className="linha-valor num">{formatarReais(resumo.deOutrosCentavos)}</span>
                </div>
              )}
              {resumo.recebidoCentavos > 0 && (
                <div className="linha">
                  <span className="linha-rotulo">Já recebido</span>
                  <span className="linha-valor num">{formatarReais(resumo.recebidoCentavos)}</span>
                </div>
              )}
              {depois !== 0 && (
                <div className="linha">
                  <span className="linha-rotulo">{depois > 0 ? 'Lançado depois de pagar' : 'Removido depois de pagar'}</span>
                  <span className="linha-valor num valor-atrasado">{formatarReais(Math.abs(depois))}</span>
                </div>
              )}
            </section>
          )}

          {vazia && (
            <div className="vazio">
              <p className="vazio-titulo">Nada nesta fatura</p>
              <p>Compras no crédito com fatura em {mesLongo(mes).split(' ')[0]} aparecem aqui. Você escolhe a fatura ao lançar a compra.</p>
            </div>
          )}

          {resumo.suas.length > 0 && (
            <section className="dia" aria-labelledby="titulo-suas">
              <h2 id="titulo-suas" className="mes-titulo">
                <span>Suas compras</span>
                <span className="num">{formatarReais(resumo.suaParteCentavos)}</span>
              </h2>
              <ul className="grupo">
                {resumo.suas.map((item) => {
                  const categoria = categoriaPorId(item.lancamento.categoriaId)
                  const titulo = item.lancamento.descricao || categoria?.nome || 'Sem categoria'
                  const detalhe = [item.lancamento.descricao ? categoria?.nome : null, diaCurto(item.lancamento.data), rotuloParcela(item)]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <li key={item.chave} className="item">
                      <IconeCategoria id={item.lancamento.categoriaId} tamanho={44} />
                      <span className="item-texto">
                        <span className="item-titulo">{titulo}</span>
                        <span className="item-detalhe">{detalhe}</span>
                      </span>
                      <span className="item-valor num">{formatarReais(item.valorCentavos)}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {resumo.deOutros.length > 0 && (
            <section className="dia" aria-labelledby="titulo-outros">
              <h2 id="titulo-outros" className="mes-titulo">
                <span>De outras pessoas</span>
                <span className="num">{formatarReais(resumo.deOutrosCentavos)}</span>
              </h2>
              {pessoasDaFatura.map((grupo) => (
                <ul key={grupo.pessoaId} className="grupo grupo-pessoa" aria-label={`${grupo.nome}: ${formatarReais(grupo.totalCentavos)} nesta fatura`}>
                  <li className="item pessoa-total">
                    <Avatar nome={grupo.nome} tamanho={44} />
                    <span className="item-texto">
                      <span className="item-titulo">{grupo.nome}</span>
                      <span className="item-detalhe">{grupo.itens.length === 1 ? '1 compra' : `${grupo.itens.length} compras`}</span>
                    </span>
                    <span className="item-valor num">
                      {formatarReais(grupo.totalCentavos)}
                      <span className="item-detalhe">
                        {grupo.faltaCentavos === 0
                          ? 'tudo recebido'
                          : grupo.faltaCentavos === grupo.totalCentavos
                            ? 'a receber'
                            : `falta ${formatarReais(grupo.faltaCentavos)}`}
                      </span>
                    </span>
                  </li>
                  {grupo.itens.map((item) => {
                    const parcela = item.parcela
                    if (!parcela) return null
                    const recebida = parcela.recebida === 1
                    const compra = item.lancamento.descricao || 'Compra'
                    return (
                      <li key={item.chave} className={`item parcela parcela-da-pessoa${recebida ? ' parcela-recebida' : ''}`}>
                        <span className="item-texto">
                          <span className="item-titulo">{compra}</span>
                          <span className="item-detalhe">{[`${item.numero}/${item.total}`, diaCurto(item.lancamento.data)].join(' · ')}</span>
                        </span>
                        <span className="item-valor num">
                          {formatarReais(item.valorCentavos)}
                          <span className="item-detalhe">{recebida ? 'recebida' : 'a receber'}</span>
                        </span>
                        <button
                          type="button"
                          className="marcar"
                          aria-pressed={recebida}
                          aria-label={`${compra}, parcela ${item.numero} de ${item.total} de ${grupo.nome}, ${formatarReais(item.valorCentavos)}: ${recebida ? 'recebida' : 'marcar como recebida'}`}
                          onClick={() => void marcarParcela(parcela.id, !recebida)}
                        >
                          <Check size={18} strokeWidth={3} aria-hidden="true" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ))}
            </section>
          )}

          <section className="grupo" aria-label={`Cartão ${cartao.apelido}`}>
            <Linha rotulo="Vencimento da fatura" aoTocar={() => setFolha('vencimento')}>
              {cartao.diaVencimento ? `dia ${cartao.diaVencimento}` : 'Definir'}
            </Linha>
          </section>

          {temBase && (
            <div className="tela-base">
              {paga ? (
                <div className="fatura-pagamento">
                  <p className="fatura-pagamento-texto" role="status">
                    <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" />
                    {situacaoDe(resumo, atual, cartao.diaVencimento)}
                  </p>
                  <button
                    type="button"
                    className="botao-texto"
                    aria-label={`Desmarcar a fatura de ${mesLongo(mes)} como paga`}
                    onClick={() => void marcarFatura(cartao.id, mes, null)}
                  >
                    Desmarcar
                  </button>
                </div>
              ) : (
                <button type="button" className="botao-principal botao-flutuante" onClick={() => setFolha('pagar')}>
                  Marcar como paga
                </button>
              )}
            </div>
          )}
        </>
      )}

      <Folha aberta={folha === 'pagar'} titulo="Quando você pagou?" aoFechar={fechar}>
        {resumo && cartao && (
          <p className="folha-texto folha-texto-topo">
            {cartao.apelido}, fatura de {mesLongo(mes)}: <span className="num">{formatarReais(resumo.totalCentavos)}</span>
          </p>
        )}
        <div className="opcoes">
          {[
            { dia: hoje(), rotulo: 'Hoje' },
            { dia: ontem(), rotulo: 'Ontem' },
          ].map((opcao) => (
            <Opcao key={opcao.rotulo} aoTocar={() => void pagar(opcao.dia)}>
              {opcao.rotulo}
            </Opcao>
          ))}
          <label className="opcao opcao-campo">
            <span>Outro dia</span>
            <CampoData ate={hoje()} aoEscolher={(dia) => void pagar(dia)} />
          </label>
        </div>
      </Folha>

      <Folha aberta={folha === 'vencimento'} titulo="Vencimento da fatura" aoFechar={fechar}>
        {cartao && (
          <>
            <p className="folha-texto folha-texto-topo">
              Dia em que a fatura do {cartao.apelido} vence. Com ele, a fatura entra em Contas a pagar no dia certo.
            </p>
            <div className="grade-dias" role="group" aria-label="Dia de vencimento">
              {Array.from({ length: 31 }, (_, indice) => indice + 1).map((numero) => (
                <button
                  key={numero}
                  type="button"
                  className="num"
                  aria-pressed={cartao.diaVencimento === numero}
                  onClick={() => void definirVencimentoCartao(cartao.id, numero).then(fechar)}
                >
                  {numero}
                </button>
              ))}
            </div>
            {cartao.diaVencimento && (
              <button type="button" className="botao-secundario botao-largo" onClick={() => void definirVencimentoCartao(cartao.id, null).then(fechar)}>
                Tirar o dia de vencimento
              </button>
            )}
          </>
        )}
      </Folha>

      <Folha aberta={folha === 'novoCartao'} titulo="Novo cartão de crédito" aoFechar={fechar}>
        <NovoCartao
          aoSalvar={(id) => {
            setEscolhaCartao(id)
            setMes(atual)
            fechar()
          }}
        />
      </Folha>
    </main>
  )
}
