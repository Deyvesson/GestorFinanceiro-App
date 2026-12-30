import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, ChevronRight, CircleCheck, CreditCard, Plus, ReceiptText } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import CampoData from '../componentes/CampoData'
import Folha from '../componentes/Folha'
import IconeCategoria from '../componentes/IconeCategoria'
import { Linha, Opcao } from '../componentes/Opcoes'
import { categoriasDo } from '../dados/categorias'
import { cobrancasNoCartaoDoMes, contaAparece, type ItemConta, montarContasDoMes, useDadosDasContas, valorDaConta, vencimentoNoMes } from '../dados/contas'
import { dataPlausivel, diaLongo, hoje, mesAtual, mesLongo, nomeDoMes, ontem, somarMeses } from '../dados/datas'
import { type Conta, db, desmarcarConta, excluirConta, type FormaPagamento, marcarFatura, NOMES_FORMA, pagarConta, salvarConta } from '../dados/db'
import { centavosDoTexto, formatarCentavos, formatarReais } from '../dados/dinheiro'
import { navegar, voltarAoInicio } from '../rotas'

type FolhaAberta =
  | null
  | { tipo: 'pagar'; item: ItemConta }
  | { tipo: 'pagarFatura'; item: ItemConta }
  | { tipo: 'desmarcar'; item: ItemConta }
  | { tipo: 'conta'; conta?: Conta }

const FORMAS_DA_CONTA: FormaPagamento[] = ['pix', 'debito', 'dinheiro']
const DIAS = Array.from({ length: 31 }, (_, indice) => indice + 1)

/** "05/01" de "2027-01-05". */
function diaDoMes(dia: string): string {
  const [, mes, numero] = dia.split('-')
  return `${numero}/${mes}`
}

function amanha(): string {
  const data = new Date()
  data.setDate(data.getDate() + 1)
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`
}

function detalheDe(item: ItemConta, dia: string): { texto: string; atrasada: boolean } {
  if (item.paga) return { texto: item.pagaEm ? `paga em ${diaDoMes(item.pagaEm)}` : 'paga', atrasada: false }
  if (!item.vencimento) return { texto: 'sem dia de vencimento', atrasada: false }
  if (item.vencimento < dia) return { texto: `venceu ${diaDoMes(item.vencimento)}`, atrasada: true }
  if (item.vencimento === dia) return { texto: 'vence hoje', atrasada: false }
  if (item.vencimento === amanha()) return { texto: 'vence amanhã', atrasada: false }
  return { texto: `vence ${diaDoMes(item.vencimento)}`, atrasada: false }
}

/**
 * Mês em que uma conta nova começa: o mês que está na tela, a não ser que o vencimento dela já tenha
 * passado; aí começa no seguinte, para não nascer atrasada (provavelmente já foi paga fora do app).
 */
function inicioDaContaNova(mes: string, dia: number): string {
  return vencimentoNoMes(mes, dia) < hoje() ? somarMeses(mes, 1) : mes
}

function mesDaUrl(): string {
  const mes = new URLSearchParams(location.search).get('mes')
  return mes && /^\d{4}-\d{2}$/.test(mes) ? mes : mesAtual()
}

/**
 * Contas a pagar de um mês: as contas cadastradas e as faturas dos cartões. Pagar uma conta lança a
 * despesa; pagar uma fatura só marca a fatura (as compras dela já estão nos gastos).
 */
export default function Contas() {
  const atual = mesAtual()
  const dados = useDadosDasContas()
  const [mes, setMes] = useState(mesDaUrl)
  const [folha, setFolha] = useState<FolhaAberta>(null)
  // A conta que acabou de ser paga pousa no topo das pagas (mês + chave, para não repetir em outro mês).
  const [recemPaga, setRecemPaga] = useState<string | null>(null)
  const dia = hoje()
  const fechar = () => setFolha(null)
  const pousar = (item: ItemConta) => {
    setRecemPaga(item.mes + item.chave)
    fechar()
  }

  const doMes = dados ? montarContasDoMes(mes, dados) : null
  // As setas vão do primeiro mês com conta ou fatura até um ano à frente.
  const meses = [atual, ...(dados?.contas.map((conta) => conta.inicio) ?? []), ...[...(dados?.faturas.values() ?? [])].map((fatura) => fatura.mes)]
  const primeiroMes = meses.sort()[0]
  const ultimoMes = somarMeses(atual, 12)
  const nenhumaConta = dados && dados.contas.length === 0 && doMes && doMes.aPagar.length + doMes.pagas.length === 0
  const anteriores = doMes?.anteriores ?? []
  const totalAnteriores = anteriores.reduce((soma, item) => soma + item.valorCentavos, 0)
  const temResumo = doMes && (doMes.totalCentavos > 0 || anteriores.length > 0)
  const cobrancas = dados ? cobrancasNoCartaoDoMes(mes, dados) : []

  function abrir(item: ItemConta) {
    if (item.conta) setFolha({ tipo: 'conta', conta: item.conta })
    // Voltar da fatura desempilha e retorna às contas.
    else if (item.cartao) navegar(`/faturas?cartao=${item.cartao.id}&mes=${item.mes}`, { estado: { doInicio: true } })
  }

  function marcar(item: ItemConta) {
    // Desmarcar pede confirmação: na conta, apaga a despesa lançada; na fatura, perde o dia do pagamento.
    if (item.paga) setFolha({ tipo: 'desmarcar', item })
    else if (item.conta) setFolha({ tipo: 'pagar', item })
    else if (item.cartao) setFolha({ tipo: 'pagarFatura', item })
  }

  function desmarcar(item: ItemConta) {
    const feito = item.conta ? desmarcarConta(item.conta.id, item.mes) : item.cartao ? marcarFatura(item.cartao.id, item.mes, null) : Promise.resolve()
    void feito.then(fechar)
  }

  function lista(itens: ItemConta[]) {
    return (
      <ul className="grupo">
        {itens.map((item) => {
          const { texto, atrasada } = detalheDe(item, dia)
          return (
            <li key={item.chave} className={`item conta${item.paga ? ' conta-paga' : ''}${item.paga && recemPaga === item.mes + item.chave ? ' item-novo' : ''}`}>
              <button type="button" className="conta-abrir" onClick={() => abrir(item)}>
                {item.conta ? (
                  <IconeCategoria id={item.conta.categoriaId} />
                ) : (
                  <span className="icone-categoria icone-neutro" aria-hidden="true">
                    <CreditCard className="icone-traco" strokeWidth={2} />
                  </span>
                )}
                <span className="item-texto">
                  <span className="item-titulo">{item.nome}</span>
                  <span className={`item-detalhe${atrasada ? ' detalhe-atraso' : ''}`}>{texto}</span>
                </span>
                <span className="item-valor num">{formatarReais(item.valorCentavos)}</span>
              </button>
              <button
                type="button"
                className="marcar"
                aria-pressed={item.paga}
                aria-label={`${item.nome}, ${formatarReais(item.valorCentavos)}: ${item.paga ? 'paga; desmarcar' : 'marcar como paga'}`}
                onClick={() => marcar(item)}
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
    <main className="tela tela-com-base">
      <header className="tela-topo">
        <button type="button" className="botao-redondo" aria-label="Voltar ao início" onClick={voltarAoInicio}>
          <ChevronLeft size={22} strokeWidth={2.4} />
        </button>
        <h1>Contas a pagar</h1>
      </header>

      {doMes && (
        <>
          <nav className="fatura-passo" aria-label="Mês das contas">
            <button
              type="button"
              className="botao-passo"
              aria-label={`Contas de ${mesLongo(somarMeses(mes, -1))}`}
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
              aria-label={`Contas de ${mesLongo(somarMeses(mes, 1))}`}
              disabled={mes >= ultimoMes}
              onClick={() => setMes(somarMeses(mes, 1))}
            >
              <ChevronRight size={20} strokeWidth={2.4} />
            </button>
          </nav>

          {temResumo && (
            <div className="fatura-total">
              <p className="fatura-valor num" aria-label={`Falta pagar: ${formatarReais(doMes.faltaCentavos)}`}>
                <span className="fatura-moeda">R$</span>
                {formatarCentavos(doMes.faltaCentavos)}
              </p>
              <p className="fatura-situacao">
                {doMes.totalCentavos === 0 ? (
                  'Nada a pagar neste mês'
                ) : doMes.faltaCentavos === 0 ? (
                  <>
                    <CircleCheck className="icone-paga" size={16} strokeWidth={2.4} aria-hidden="true" />
                    Tudo pago
                  </>
                ) : (
                  `Falta pagar · ${doMes.aPagar.length === 1 ? '1 conta' : `${doMes.aPagar.length} contas`}`
                )}
              </p>
            </div>
          )}

          {temResumo && (
            <section className="grupo resumo-fatura" aria-label="Resumo do mês">
              <div className="linha">
                <span className="linha-rotulo">Total do mês</span>
                <span className="linha-valor num linha-forte">{formatarReais(doMes.totalCentavos)}</span>
              </div>
              {/* Com compras de outras pessoas nas faturas, o total se divide como na tela Fatura. */}
              {doMes.deOutrosCentavos > 0 && (
                <>
                  <div className="linha">
                    <span className="linha-rotulo">Sua parte</span>
                    <span className="linha-valor num">{formatarReais(doMes.suaParteCentavos)}</span>
                  </div>
                  <div className="linha">
                    <span className="linha-rotulo">Outras pessoas</span>
                    <span className="linha-valor num">{formatarReais(doMes.deOutrosCentavos)}</span>
                  </div>
                </>
              )}
              <div className="linha">
                <span className="linha-rotulo">Já pago</span>
                <span className="linha-valor num">{formatarReais(doMes.pagoCentavos)}</span>
              </div>
              {anteriores.length > 0 && (
                <Linha rotulo="De meses anteriores" aoTocar={() => setMes(anteriores.at(-1)?.mes ?? mes)}>
                  <span className="valor-atrasado num">{formatarReais(totalAnteriores)}</span>
                </Linha>
              )}
            </section>
          )}

          {nenhumaConta && (
            <div className="vazio">
              <span className="icone-categoria icone-neutro" aria-hidden="true">
                <ReceiptText size={24} strokeWidth={2} />
              </span>
              <p className="vazio-titulo">Nenhuma conta ainda</p>
              <p>Cadastre aluguel, luz, internet e o que mais vence todo mês. As faturas dos cartões entram aqui sozinhas.</p>
            </div>
          )}

          {!nenhumaConta && !temResumo && (
            <div className="vazio">
              <p className="vazio-titulo">Nada a pagar em {mesLongo(mes).split(' ')[0]}</p>
              <p>Contas que começam depois ou de uma vez só aparecem no mês delas.</p>
            </div>
          )}

          {doMes.aPagar.length > 0 && (
            <section className="dia" aria-labelledby="titulo-a-pagar">
              <h2 id="titulo-a-pagar" className="mes-titulo">
                <span>A pagar</span>
                <span className="num">{formatarReais(doMes.faltaCentavos)}</span>
              </h2>
              {lista(doMes.aPagar)}
            </section>
          )}

          {doMes.pagas.length > 0 && (
            <section className="dia" aria-labelledby="titulo-pagas">
              <h2 id="titulo-pagas" className="mes-titulo">
                <span>Pagas</span>
                <span className="num">{formatarReais(doMes.pagoCentavos)}</span>
              </h2>
              {lista(doMes.pagas)}
            </section>
          )}

          {cobrancas.length > 0 && (
            <section className="dia" aria-labelledby="titulo-no-cartao">
              <h2 id="titulo-no-cartao" className="mes-titulo">
                <span>Cobradas no cartão</span>
              </h2>
              <p className="lista-nota">Entram sozinhas na fatura de cada mês, então já estão no total acima.</p>
              <ul className="grupo">
                {cobrancas.map((conta) => {
                  const cartao = dados?.cartoes.find((item) => item.id === conta.cartaoId)
                  return (
                    <li key={conta.id} className="item conta conta-no-cartao">
                      <button type="button" className="conta-abrir" onClick={() => setFolha({ tipo: 'conta', conta })}>
                        <IconeCategoria id={conta.categoriaId} />
                        <span className="item-texto">
                          <span className="item-titulo">{conta.nome}</span>
                          <span className="item-detalhe">
                            {cartao?.apelido} · todo dia {conta.dia}
                          </span>
                        </span>
                        <span className="item-valor num">{formatarReais(conta.valorCentavos)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <div className="tela-base">
        <button type="button" className="botao-principal botao-flutuante" onClick={() => setFolha({ tipo: 'conta' })}>
          <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
          Nova conta
        </button>
      </div>

      <Folha aberta={folha?.tipo === 'pagar'} titulo={folha?.tipo === 'pagar' ? `Pagar ${folha.item.nome}` : 'Pagar'} aoFechar={fechar}>
        {folha?.tipo === 'pagar' && <PagarConta item={folha.item} aoPagar={() => pousar(folha.item)} />}
      </Folha>

      <Folha aberta={folha?.tipo === 'pagarFatura'} titulo="Quando você pagou?" aoFechar={fechar}>
        {folha?.tipo === 'pagarFatura' && folha.item.cartao && (
          <>
            <p className="folha-texto folha-texto-topo">
              {folha.item.nome}, {mesLongo(folha.item.mes)}: <span className="num">{formatarReais(folha.item.valorCentavos)}</span>
            </p>
            <div className="opcoes">
              {[
                { dia: hoje(), rotulo: 'Hoje' },
                { dia: ontem(), rotulo: 'Ontem' },
              ].map((opcao) => (
                <Opcao
                  key={opcao.rotulo}
                  aoTocar={() => {
                    const { item } = folha
                    void marcarFatura(item.cartao!.id, item.mes, { dia: opcao.dia, valorCentavos: item.valorCentavos }).then(() => pousar(item))
                  }}
                >
                  {opcao.rotulo}
                </Opcao>
              ))}
              <label className="opcao opcao-campo">
                <span>Outro dia</span>
                <CampoData
                  ate={hoje()}
                  aoEscolher={(diaPago) => {
                    const { item } = folha
                    void marcarFatura(item.cartao!.id, item.mes, { dia: diaPago, valorCentavos: item.valorCentavos }).then(() => pousar(item))
                  }}
                />
              </label>
            </div>
          </>
        )}
      </Folha>

      <Folha aberta={folha?.tipo === 'desmarcar'} titulo={folha?.tipo === 'desmarcar' ? `Desmarcar ${folha.item.nome}?` : 'Desmarcar?'} aoFechar={fechar}>
        {folha?.tipo === 'desmarcar' && (
          <div className="confirmar-desmarcar">
            <p className="folha-texto folha-texto-topo">
              {folha.item.conta ? (
                <>
                  A despesa de <span className="num">{formatarReais(folha.item.valorCentavos)}</span>
                  {folha.item.pagaEm ? ` paga em ${diaDoMes(folha.item.pagaEm)}` : ''} sai dos gastos e a conta volta para A pagar.
                </>
              ) : (
                'A fatura volta para A pagar. As compras dela continuam nos gastos.'
              )}
            </p>
            <button type="button" className={`botao-principal${folha.item.conta ? ' botao-perigo' : ''}`} onClick={() => desmarcar(folha.item)}>
              Desmarcar
            </button>
            <button type="button" className="botao-secundario" onClick={fechar}>
              Cancelar
            </button>
          </div>
        )}
      </Folha>

      <Folha aberta={folha?.tipo === 'conta'} titulo={folha?.tipo === 'conta' && folha.conta ? 'Editar conta' : 'Nova conta'} aoFechar={fechar}>
        {folha?.tipo === 'conta' && (
          <FormularioConta
            conta={folha.conta}
            valorAtual={folha.conta && dados ? valorDaConta(folha.conta, dados.pagamentos) : undefined}
            mes={mes}
            aoTerminar={fechar}
          />
        )}
      </Folha>
    </main>
  )
}

/** Valor, forma e dia do pagamento; o valor vem sugerido e pode ser corrigido (luz, água...). */
function PagarConta({ item, aoPagar }: { item: ItemConta; aoPagar: () => void }) {
  const ultimaForma = useLiveQuery(() => db.preferencias.get('formaConta'), [])
  const [valor, setValor] = useState(formatarCentavos(item.valorCentavos))
  const [escolhaForma, setEscolhaForma] = useState<FormaPagamento | null>(null)
  const [quando, setQuando] = useState<'hoje' | 'ontem' | 'outro'>('hoje')
  const [outroDia, setOutroDia] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const lembrada = ultimaForma?.valor as FormaPagamento | undefined
  const forma = escolhaForma ?? (lembrada && FORMAS_DA_CONTA.includes(lembrada) ? lembrada : 'pix')

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    const centavos = centavosDoTexto(valor)
    if (!centavos) return setErro('Digite o valor pago, por exemplo 214,37.')
    const dia = quando === 'hoje' ? hoje() : quando === 'ontem' ? ontem() : outroDia
    if (!dataPlausivel(dia, hoje())) return setErro('Escolha o dia do pagamento (até hoje).')
    if (!item.conta || salvando) return
    setSalvando(true)
    try {
      await pagarConta(item.conta, item.mes, { dia, valorCentavos: centavos, forma })
      aoPagar()
    } catch {
      setErro('Não deu para salvar no aparelho. Tente de novo.')
      setSalvando(false)
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Valor pago</span>
        <span className="campo-moeda">
          <span aria-hidden="true">R$</span>
          <input className="num" value={valor} onChange={(evento) => setValor(evento.target.value)} inputMode="decimal" autoComplete="off" />
        </span>
      </label>
      <div className="campo">
        <span id="rotulo-forma">Pago com</span>
        <div className="segmentado segmentado-folha" role="group" aria-labelledby="rotulo-forma">
          {FORMAS_DA_CONTA.map((opcao) => (
            <button key={opcao} type="button" aria-pressed={forma === opcao} onClick={() => setEscolhaForma(opcao)}>
              {NOMES_FORMA[opcao]}
            </button>
          ))}
        </div>
      </div>
      <div className="campo">
        <span id="rotulo-quando">Dia</span>
        <div className="segmentado segmentado-folha" role="group" aria-labelledby="rotulo-quando">
          {(
            [
              ['hoje', 'Hoje'],
              ['ontem', 'Ontem'],
              ['outro', 'Outro dia'],
            ] as const
          ).map(([opcao, rotulo]) => (
            <button key={opcao} type="button" aria-pressed={quando === opcao} onClick={() => setQuando(opcao)}>
              {rotulo}
            </button>
          ))}
        </div>
        {quando === 'outro' && (
          <input type="date" max={hoje()} aria-label="Dia do pagamento" value={outroDia} onChange={(evento) => setOutroDia(evento.target.value)} />
        )}
      </div>
      <p className="folha-texto">A despesa entra nos gastos do dia do pagamento.</p>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal" disabled={salvando}>
        {salvando ? 'Salvando…' : 'Marcar como paga'}
      </button>
    </form>
  )
}

/**
 * Cadastro e edição de conta. Editar muda os meses ainda não pagos; os pagos guardam o que foi pago.
 * Na edição o valor vem como o atual (o último pago), para que mudar só o nome não volte ao valor antigo.
 * "No cartão" é a conta cobrada no cartão (academia, streaming): todo mês vira compra na fatura.
 */
function FormularioConta({ conta, valorAtual, mes, aoTerminar }: { conta?: Conta; valorAtual?: number; mes: string; aoTerminar: () => void }) {
  const cartoes = useLiveQuery(() => db.cartoes.orderBy('apelido').toArray(), [])
  const [nome, setNome] = useState(conta?.nome ?? '')
  const [valor, setValor] = useState(conta ? formatarCentavos(valorAtual ?? conta.valorCentavos) : '')
  const [categoriaId, setCategoriaId] = useState(conta?.categoriaId ?? 'casa')
  const [comoPaga, setComoPaga] = useState<'eu' | 'cartao'>(conta?.cartaoId ? 'cartao' : 'eu')
  const [escolhaCartao, setEscolhaCartao] = useState(conta?.cartaoId ?? '')
  const [faturaDepois, setFaturaDepois] = useState(conta?.faturaDepois ?? 1)
  const [repete, setRepete] = useState<Conta['repete']>(conta?.repete ?? 'mensal')
  const [dia, setDia] = useState(conta?.dia ?? 10)
  const [vencimento, setVencimento] = useState(conta && conta.repete === 'unica' ? `${conta.inicio}-${String(conta.dia).padStart(2, '0')}` : '')
  const [confirmarExclusao, setConfirmarExclusao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const noCartao = comoPaga === 'cartao'
  const eraNoCartao = Boolean(conta?.cartaoId)
  const cartaoId = cartoes?.some((cartao) => cartao.id === escolhaCartao) ? escolhaCartao : (cartoes?.[0]?.id ?? '')
  // No cartão: a próxima cobrança ainda não lançada. Quem passa a cobrar no cartão começa daqui em diante.
  const inicioNoCartao = eraNoCartao && conta ? conta.inicio : inicioDaContaNova(conta ? mesAtual() : mes, dia)
  const proximaCobranca = eraNoCartao && conta?.ultimaGerada ? somarMeses(conta.ultimaGerada, 1) : inicioNoCartao

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!nome.trim()) return setErro(noCartao ? 'Dê um nome à conta, por exemplo Academia.' : 'Dê um nome à conta, por exemplo Aluguel.')
    const centavos = centavosDoTexto(valor)
    if (!centavos) return setErro('Digite o valor da conta. Se ele varia, use um valor aproximado.')
    if (noCartao) {
      if (!cartaoId) return setErro('Cadastre um cartão na tela Fatura para usar esta opção.')
      await salvarConta(
        {
          nome,
          categoriaId,
          valorCentavos: centavos,
          dia,
          repete: 'mensal',
          inicio: inicioNoCartao,
          cartaoId,
          faturaDepois,
          ultimaGerada: eraNoCartao ? (conta?.ultimaGerada ?? null) : null,
        },
        conta?.id,
      )
      return aoTerminar()
    }
    // Deixou de ser no cartão: a conta segue a partir do mês seguinte à última cobrança lançada.
    const inicioDeQuemSaiDoCartao = conta?.ultimaGerada ? somarMeses(conta.ultimaGerada, 1) : conta?.inicio
    let inicio =
      eraNoCartao && inicioDeQuemSaiDoCartao
        ? inicioDeQuemSaiDoCartao
        : conta?.repete === 'mensal' && repete === 'mensal'
          ? conta.inicio
          : inicioDaContaNova(mes, dia)
    let diaFinal = dia
    if (repete === 'unica') {
      if (!dataPlausivel(vencimento)) return setErro('Escolha a data de vencimento.')
      inicio = vencimento.slice(0, 7)
      diaFinal = Number(vencimento.slice(8, 10))
    }
    await salvarConta({ nome, categoriaId, valorCentavos: centavos, dia: diaFinal, repete, inicio, cartaoId: null }, conta?.id)
    aoTerminar()
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Nome</span>
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} placeholder="Ex.: Aluguel" maxLength={40} autoComplete="off" autoFocus={!conta} />
      </label>
      <label className="campo">
        <span>Valor</span>
        <span className="campo-moeda">
          <span aria-hidden="true">R$</span>
          <input className="num" value={valor} onChange={(evento) => setValor(evento.target.value)} placeholder="0,00" inputMode="decimal" autoComplete="off" />
        </span>
        <span className="campo-dica">
          {noCartao
            ? 'Se o valor mudar, edite a conta: vale para as próximas cobranças.'
            : 'Se varia, como luz e água, use um valor aproximado: você corrige ao pagar.'}
        </span>
      </label>
      <label className="campo">
        <span>Categoria</span>
        <select value={categoriaId} onChange={(evento) => setCategoriaId(evento.target.value)}>
          {categoriasDo('despesa').map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
        </select>
      </label>
      <div className="campo">
        <span id="rotulo-como-paga">Como paga</span>
        <div className="segmentado segmentado-folha" role="group" aria-labelledby="rotulo-como-paga">
          <button type="button" aria-pressed={!noCartao} onClick={() => setComoPaga('eu')}>
            Eu pago
          </button>
          <button type="button" aria-pressed={noCartao} onClick={() => setComoPaga('cartao')}>
            No cartão
          </button>
        </div>
        <span className="campo-dica">
          {noCartao
            ? 'Cobrada todo mês no cartão, como academia: entra sozinha na fatura e nos gastos.'
            : 'Boleto, Pix ou débito: você marca como paga em Contas a pagar.'}
        </span>
      </div>
      {noCartao ? (
        <>
          {cartoes && cartoes.length === 0 ? (
            <p className="campo-dica campo-aviso">Cadastre um cartão na tela Fatura para usar esta opção.</p>
          ) : (
            <label className="campo">
              <span>Cartão</span>
              <select value={cartaoId} onChange={(evento) => setEscolhaCartao(evento.target.value)}>
                {cartoes?.map((cartao) => (
                  <option key={cartao.id} value={cartao.id}>
                    {cartao.apelido}
                    {cartao.final ? ` ••${cartao.final}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="campo">
            <span>Cobrada todo dia</span>
            <select value={dia} onChange={(evento) => setDia(Number(evento.target.value))}>
              {DIAS.map((numero) => (
                <option key={numero} value={numero}>
                  {numero}
                </option>
              ))}
            </select>
          </label>
          <div className="campo">
            <span id="rotulo-fatura">{eraNoCartao ? 'Cai na fatura' : '1ª fatura'}</span>
            <div className="segmentado segmentado-folha" role="group" aria-labelledby="rotulo-fatura">
              {[0, 1].map((depois) => (
                <button key={depois} type="button" className="primeira-maiuscula" aria-pressed={faturaDepois === depois} onClick={() => setFaturaDepois(depois)}>
                  {eraNoCartao ? (depois === 0 ? 'Do mesmo mês' : 'Do mês seguinte') : nomeDoMes(somarMeses(proximaCobranca, depois))}
                </button>
              ))}
            </div>
            <span className="campo-dica">
              {eraNoCartao ? 'A próxima cobrança é' : 'A primeira cobrança é'} em {diaLongo(vencimentoNoMes(proximaCobranca, dia)).toLowerCase()} e cai na fatura de{' '}
              {mesLongo(somarMeses(proximaCobranca, faturaDepois))}.
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="campo">
            <span id="rotulo-repete">Repete</span>
            <div className="segmentado segmentado-folha" role="group" aria-labelledby="rotulo-repete">
              <button type="button" aria-pressed={repete === 'mensal'} onClick={() => setRepete('mensal')}>
                Todo mês
              </button>
              <button type="button" aria-pressed={repete === 'unica'} onClick={() => setRepete('unica')}>
                Uma vez só
              </button>
            </div>
          </div>
          {repete === 'mensal' ? (
            <label className="campo">
              <span>Vence todo dia</span>
              <select value={dia} onChange={(evento) => setDia(Number(evento.target.value))}>
                {DIAS.map((numero) => (
                  <option key={numero} value={numero}>
                    {numero}
                  </option>
                ))}
              </select>
              {!conta && <span className="campo-dica">A primeira é a de {mesLongo(inicioDaContaNova(mes, dia))}.</span>}
            </label>
          ) : (
            <label className="campo">
              <span>Vencimento</span>
              <input type="date" value={vencimento} onChange={(evento) => setVencimento(evento.target.value)} />
            </label>
          )}
        </>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal">
        Salvar conta
      </button>
      {conta &&
        (confirmarExclusao ? (
          <div className="confirmar-exclusao">
            <p className="folha-texto">
              {conta.cartaoId
                ? 'As próximas cobranças deixam de entrar na fatura. As compras já lançadas continuam nos gastos.'
                : contaAparece(conta, mes) && conta.repete === 'mensal'
                  ? 'A conta some de todos os meses. As despesas já pagas continuam nos gastos.'
                  : 'A conta some da lista. Se já foi paga, a despesa continua nos gastos.'}
            </p>
            <button type="button" className="botao-principal botao-perigo" onClick={() => void excluirConta(conta.id).then(aoTerminar)}>
              Excluir conta
            </button>
            <button type="button" className="botao-secundario" onClick={() => setConfirmarExclusao(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" className="botao-secundario botao-excluir" onClick={() => setConfirmarExclusao(true)}>
            Excluir conta
          </button>
        ))}
    </form>
  )
}
