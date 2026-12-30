import { useLiveQuery } from 'dexie-react-hooks'
import { hoje, somarMeses, vencimentoNoMes } from './datas'
import { type Cartao, type Conta, db, idDoPagamento, type PagamentoConta } from './db'
import { faturaDe, type ResumoFatura, useFaturas } from './faturas'

export { vencimentoNoMes }

// As contas de um mês juntam as contas cadastradas (todo mês ou uma vez) e as faturas dos cartões.
// Nada disso é gravado por mês: a lista sai das contas, dos pagamentos e das faturas a cada leitura.

export interface ItemConta {
  /** Chave estável na lista. */
  chave: string
  mes: string
  nome: string
  /** "AAAA-MM-DD"; null na fatura de cartão sem dia de vencimento. */
  vencimento: string | null
  /** Valor pago, quando paga; senão, o valor sugerido para o mês. */
  valorCentavos: number
  /** Quanto do valor é de compras de outras pessoas (só na fatura de cartão). */
  deOutrosCentavos: number
  paga: boolean
  pagaEm: string | null
  /** Quando foi marcada como paga: desempata as pagas no mesmo dia. */
  marcadaEm: string | null
  conta?: Conta
  pagamento?: PagamentoConta
  cartao?: Cartao
  fatura?: ResumoFatura
}

export interface ContasDoMes {
  mes: string
  aPagar: ItemConta[]
  pagas: ItemConta[]
  totalCentavos: number
  /** O total dividido: o que é do usuário (contas e a parte dele nas faturas) e o que é de outras pessoas. */
  suaParteCentavos: number
  deOutrosCentavos: number
  pagoCentavos: number
  faltaCentavos: number
  /** Contas vencidas e não pagas de meses anteriores (até 12 meses para trás). */
  anteriores: { mes: string; valorCentavos: number }[]
}

export interface DadosDasContas {
  contas: Conta[]
  pagamentos: Map<string, PagamentoConta>
  cartoes: Cartao[]
  faturas: Map<string, ResumoFatura>
}

export function contaAparece(conta: Conta, mes: string): boolean {
  return conta.repete === 'unica' ? conta.inicio === mes : conta.inicio <= mes
}

/**
 * O valor atual da conta: o do último mês pago, ou o cadastrado, se o usuário editou a conta depois
 * desse pagamento. É o sugerido para os meses ainda não pagos.
 */
export function valorDaConta(conta: Conta, pagamentos: Map<string, PagamentoConta>): number {
  let ultimo: PagamentoConta | null = null
  for (const pagamento of pagamentos.values()) {
    if (pagamento.contaId !== conta.id || pagamento.paga !== 1 || !pagamento.valorCentavos) continue
    if (!ultimo || pagamento.mes > ultimo.mes) ultimo = pagamento
  }
  return ultimo?.valorCentavos && ultimo.atualizadoEm > conta.atualizadoEm ? ultimo.valorCentavos : conta.valorCentavos
}

function itensDoMes(mes: string, dados: DadosDasContas): ItemConta[] {
  const itens: ItemConta[] = []
  for (const conta of dados.contas) {
    // A cobrada no cartão já está dentro da fatura; como conta própria, contaria duas vezes.
    if (conta.cartaoId || !contaAparece(conta, mes)) continue
    const pagamento = dados.pagamentos.get(idDoPagamento(conta.id, mes))
    const paga = pagamento?.paga === 1
    itens.push({
      chave: `conta:${conta.id}`,
      mes,
      nome: conta.nome,
      vencimento: vencimentoNoMes(mes, conta.dia),
      valorCentavos: paga && pagamento.valorCentavos ? pagamento.valorCentavos : valorDaConta(conta, dados.pagamentos),
      deOutrosCentavos: 0,
      paga,
      pagaEm: paga ? pagamento.pagaEm : null,
      marcadaEm: paga ? pagamento.atualizadoEm : null,
      conta,
      pagamento,
    })
  }
  for (const cartao of dados.cartoes) {
    const fatura = faturaDe(dados.faturas, cartao.id, mes)
    const paga = fatura.situacao?.paga === 1
    // Fatura vazia e não paga não é conta: não há o que pagar.
    if (fatura.totalCentavos <= 0 && !paga) continue
    itens.push({
      chave: `fatura:${cartao.id}`,
      mes,
      nome: `Fatura ${cartao.apelido}`,
      vencimento: cartao.diaVencimento ? vencimentoNoMes(mes, cartao.diaVencimento) : null,
      valorCentavos: fatura.totalCentavos,
      deOutrosCentavos: fatura.deOutrosCentavos,
      paga,
      pagaEm: paga ? (fatura.situacao?.pagaEm ?? null) : null,
      marcadaEm: paga ? (fatura.situacao?.atualizadoEm ?? null) : null,
      cartao,
      fatura,
    })
  }
  return itens
}

/** Primeiro as que vencem antes; sem dia de vencimento, no fim; empate pelo nome. */
function porVencimento(a: ItemConta, b: ItemConta): number {
  if (a.vencimento !== b.vencimento) {
    if (!a.vencimento) return 1
    if (!b.vencimento) return -1
    return a.vencimento.localeCompare(b.vencimento)
  }
  return a.nome.localeCompare(b.nome, 'pt-BR')
}

export function montarContasDoMes(mes: string, dados: DadosDasContas): ContasDoMes {
  const itens = itensDoMes(mes, dados)
  const aPagar = itens.filter((item) => !item.paga).sort(porVencimento)
  // A paga por último fica no topo das pagas, logo abaixo de A pagar, onde o usuário a vê pousar.
  const pagas = itens
    .filter((item) => item.paga)
    .sort((a, b) => (b.pagaEm ?? '').localeCompare(a.pagaEm ?? '') || (b.marcadaEm ?? '').localeCompare(a.marcadaEm ?? '') || porVencimento(a, b))
  const soma = (lista: ItemConta[]) => lista.reduce((total, item) => total + item.valorCentavos, 0)

  // Atrasadas de meses anteriores: só as que têm dia de vencimento e ele já passou.
  const dia = hoje()
  const anteriores: ContasDoMes['anteriores'] = []
  for (let volta = 1; volta <= 12; volta++) {
    const anterior = somarMeses(mes, -volta)
    const vencidas = itensDoMes(anterior, dados).filter((item) => !item.paga && item.vencimento && item.vencimento < dia)
    if (vencidas.length > 0) anteriores.push({ mes: anterior, valorCentavos: soma(vencidas) })
  }

  const pagoCentavos = soma(pagas)
  const faltaCentavos = soma(aPagar)
  const totalCentavos = pagoCentavos + faltaCentavos
  const deOutrosCentavos = itens.reduce((total, item) => total + item.deOutrosCentavos, 0)
  return {
    mes,
    aPagar,
    pagas,
    totalCentavos,
    suaParteCentavos: totalCentavos - deOutrosCentavos,
    deOutrosCentavos,
    pagoCentavos,
    faltaCentavos,
    anteriores,
  }
}

/** Cobranças mensais no cartão em vigor no mês, pelo nome: ficam à parte, fora dos totais. */
export function cobrancasNoCartaoDoMes(mes: string, dados: DadosDasContas): Conta[] {
  const cartoes = new Set(dados.cartoes.map((cartao) => cartao.id))
  return dados.contas
    .filter((conta) => conta.cartaoId && cartoes.has(conta.cartaoId) && conta.inicio <= mes)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Contas, pagamentos, cartões e faturas, relidos quando qualquer um deles muda. */
export function useDadosDasContas(): DadosDasContas | undefined {
  const faturas = useFaturas()
  const resto = useLiveQuery(async () => {
    const [contas, pagamentos, cartoes] = await Promise.all([db.contas.toArray(), db.pagamentos.toArray(), db.cartoes.orderBy('apelido').toArray()])
    return { contas, pagamentos: new Map(pagamentos.map((pagamento) => [pagamento.id, pagamento])), cartoes }
  }, [])
  if (!faturas || !resto) return undefined
  return { ...resto, faturas }
}
