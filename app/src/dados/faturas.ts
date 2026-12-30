import { useLiveQuery } from 'dexie-react-hooks'
import { mesAtual, somarMeses } from './datas'
import { type Cartao, compraDaCobranca, type Conta, db, type Fatura, idDaFatura, type Lancamento, type ParcelaTerceiro } from './db'
import { dividirParcelas } from './dinheiro'

// A fatura de um cartão num mês junta as parcelas das suas compras no crédito e as parcelas das
// compras de outras pessoas nesse cartão. Nada disso é gravado: sai das compras a cada leitura,
// então apagar ou corrigir uma compra já muda a fatura. Só a situação (paga ou não) fica em `faturas`.
// As cobranças mensais no cartão (academia, streaming) entram como compras quando o dia chega; os
// meses seguintes aparecem como previstos.

export interface ItemFatura {
  /** Chave estável na lista: a compra e o número da parcela. */
  chave: string
  lancamento: Lancamento
  numero: number
  total: number
  valorCentavos: number
  /** Só nas compras de outra pessoa. */
  parcela?: ParcelaTerceiro
  /** Cobrança mensal no cartão de um mês que ainda não chegou: entra no total, mas ainda não é compra. */
  prevista?: boolean
}

export interface ResumoFatura {
  cartaoId: string
  mes: string
  /** Suas compras primeiro, as de outras pessoas depois; dentro de cada grupo, a compra mais recente primeiro. */
  suas: ItemFatura[]
  deOutros: ItemFatura[]
  totalCentavos: number
  suaParteCentavos: number
  deOutrosCentavos: number
  recebidoCentavos: number
  situacao: Fatura | undefined
}

/** Mês da 1ª parcela de uma compra no cartão; compras antigas, sem o campo, vão para o mês seguinte. */
export function primeiraFaturaDe(lancamento: Pick<Lancamento, 'primeiraParcela' | 'data'>): string {
  return lancamento.primeiraParcela ?? somarMeses(lancamento.data.slice(0, 7), 1)
}

function ehCompraSuaNoCartao(lancamento: Lancamento): boolean {
  return lancamento.tipo === 'despesa' && lancamento.forma === 'credito' && Boolean(lancamento.cartaoId)
}

function resumoVazio(cartaoId: string, mes: string): ResumoFatura {
  return { cartaoId, mes, suas: [], deOutros: [], totalCentavos: 0, suaParteCentavos: 0, deOutrosCentavos: 0, recebidoCentavos: 0, situacao: undefined }
}

function maisRecentePrimeiro(a: ItemFatura, b: ItemFatura): number {
  return b.lancamento.data.localeCompare(a.lancamento.data) || b.lancamento.criadoEm.localeCompare(a.lancamento.criadoEm)
}

/** Monta todas as faturas que têm alguma parcela ou situação gravada, por `idDaFatura`. */
export function montarFaturas(lancamentos: Lancamento[], parcelas: ParcelaTerceiro[], situacoes: Fatura[], contas: Conta[] = []): Map<string, ResumoFatura> {
  const faturas = new Map<string, ResumoFatura>()
  const daFatura = (cartaoId: string, mes: string) => {
    const id = idDaFatura(cartaoId, mes)
    let resumo = faturas.get(id)
    if (!resumo) faturas.set(id, (resumo = resumoVazio(cartaoId, mes)))
    return resumo
  }

  const porId = new Map(lancamentos.map((lancamento) => [lancamento.id, lancamento]))
  for (const lancamento of lancamentos) {
    if (!ehCompraSuaNoCartao(lancamento)) continue
    const primeira = primeiraFaturaDe(lancamento)
    const total = Math.max(1, lancamento.parcelas)
    dividirParcelas(lancamento.valorCentavos, total).forEach((valorCentavos, indice) => {
      const resumo = daFatura(lancamento.cartaoId as string, somarMeses(primeira, indice))
      resumo.suas.push({ chave: `${lancamento.id}:${indice + 1}`, lancamento, numero: indice + 1, total, valorCentavos })
      resumo.suaParteCentavos += valorCentavos
    })
  }

  // Cobranças mensais no cartão ainda não lançadas: previstas nas faturas até um ano à frente.
  const ateFatura = somarMeses(mesAtual(), 12)
  for (const conta of contas) {
    if (!conta.cartaoId) continue
    const depois = conta.faturaDepois ?? 0
    for (let mes = conta.ultimaGerada ? somarMeses(conta.ultimaGerada, 1) : conta.inicio; somarMeses(mes, depois) <= ateFatura; mes = somarMeses(mes, 1)) {
      const lancamento = compraDaCobranca(conta, mes, '')
      const resumo = daFatura(conta.cartaoId, somarMeses(mes, depois))
      resumo.suas.push({ chave: lancamento.id, lancamento, numero: 1, total: 1, valorCentavos: lancamento.valorCentavos, prevista: true })
      resumo.suaParteCentavos += lancamento.valorCentavos
    }
  }

  for (const parcela of parcelas) {
    const lancamento = porId.get(parcela.lancamentoId)
    if (!lancamento) continue
    const resumo = daFatura(parcela.cartaoId, parcela.mes)
    resumo.deOutros.push({ chave: parcela.id, lancamento, numero: parcela.numero, total: parcela.total, valorCentavos: parcela.valorCentavos, parcela })
    resumo.deOutrosCentavos += parcela.valorCentavos
    if (parcela.recebida) resumo.recebidoCentavos += parcela.valorCentavos
  }

  for (const situacao of situacoes) {
    const resumo = daFatura(situacao.cartaoId, situacao.mes)
    resumo.situacao = situacao
  }

  for (const resumo of faturas.values()) {
    resumo.totalCentavos = resumo.suaParteCentavos + resumo.deOutrosCentavos
    resumo.suas.sort(maisRecentePrimeiro)
    resumo.deOutros.sort(maisRecentePrimeiro)
  }
  return faturas
}

/** Todas as faturas, recalculadas quando qualquer compra, parcela, situação ou cobrança no cartão muda. */
export function useFaturas(): Map<string, ResumoFatura> | undefined {
  return useLiveQuery(async () => {
    const [lancamentos, parcelas, situacoes, contas] = await Promise.all([
      db.lancamentos.where('tipo').anyOf('despesa', 'terceiro').toArray(),
      db.parcelas.toArray(),
      db.faturas.toArray(),
      db.contas.toArray(),
    ])
    return montarFaturas(lancamentos, parcelas, situacoes, contas)
  }, [])
}

export function faturaDe(faturas: Map<string, ResumoFatura> | undefined, cartaoId: string, mes: string): ResumoFatura {
  return faturas?.get(idDaFatura(cartaoId, mes)) ?? resumoVazio(cartaoId, mes)
}

export function estaPaga(resumo: ResumoFatura): boolean {
  return resumo.situacao?.paga === 1
}

/** Cartões na ordem em que as faturas vencem no mês: pelo dia de vencimento; os sem dia vão para o fim. */
export function ordenarPorVencimento<T extends Pick<Cartao, 'apelido' | 'diaVencimento'>>(cartoes: T[]): T[] {
  return [...cartoes].sort((a, b) => (a.diaVencimento ?? 32) - (b.diaVencimento ?? 32) || a.apelido.localeCompare(b.apelido, 'pt-BR'))
}

/**
 * A fatura que vence primeiro e ainda não foi paga, deste mês em diante: a do mês atual atrasada vem
 * antes da que vence amanhã. Null quando todas com valor estão pagas.
 */
export function proximaFaturaAPagar(faturas: Map<string, ResumoFatura>, cartoes: Cartao[], atual: string): ResumoFatura | null {
  const posicao = new Map(ordenarPorVencimento(cartoes).map((cartao, indice) => [cartao.id, indice]))
  const abertas = [...faturas.values()].filter((resumo) => resumo.mes >= atual && resumo.totalCentavos > 0 && !estaPaga(resumo) && posicao.has(resumo.cartaoId))
  abertas.sort((a, b) => a.mes.localeCompare(b.mes) || (posicao.get(a.cartaoId) ?? 0) - (posicao.get(b.cartaoId) ?? 0))
  return abertas[0] ?? null
}

/** Quanto entrou na fatura depois de ela ser marcada como paga (compra lançada atrasada); 0 se nada. */
export function lancadoDepoisDoPagamento(resumo: ResumoFatura): number {
  const pago = resumo.situacao?.paga === 1 ? (resumo.situacao.valorPagoCentavos ?? null) : null
  return pago === null ? 0 : resumo.totalCentavos - pago
}
