import Dexie, { type EntityTable } from 'dexie'
import { dividirParcelas } from './dinheiro'
import { somarMeses } from './datas'

export type TipoLancamento = 'despesa' | 'receita' | 'terceiro'
export type FormaPagamento = 'credito' | 'debito' | 'pix' | 'dinheiro'

/**
 * Um lançamento do usuário. `terceiro` é a compra de outra pessoa num cartão do usuário:
 * não entra nos gastos dele e gera uma parcela por mês em `parcelas`.
 * IDs são UUIDs para a sincronização com a API não colidir entre aparelhos.
 */
export interface Lancamento {
  id: string
  tipo: TipoLancamento
  valorCentavos: number
  /** Dia da compra, "AAAA-MM-DD". */
  data: string
  descricao: string
  /** Ausente na compra de outra pessoa. */
  categoriaId: string | null
  /** Ausente na receita. */
  forma: FormaPagamento | null
  cartaoId: string | null
  parcelas: number
  pessoaId: string | null
  /**
   * Mês da fatura da 1ª parcela, "AAAA-MM", em compras no cartão (suas ou de outra pessoa).
   * Compras no crédito anteriores a esse campo não o têm: valem a partir do mês seguinte à compra.
   */
  primeiraParcela: string | null
  criadoEm: string
  /** Última alteração neste aparelho ou no servidor; decide quem vence na sincronização. */
  atualizadoEm: string
  /** 0 até a API confirmar o recebimento (IndexedDB não indexa booleanos). */
  sincronizado: 0 | 1
}

/** Parcela que outra pessoa deve, uma por mês de fatura; marcada como recebida uma a uma. */
export interface ParcelaTerceiro {
  id: string
  lancamentoId: string
  pessoaId: string
  cartaoId: string
  numero: number
  total: number
  mes: string
  valorCentavos: number
  recebida: 0 | 1
  recebidaEm: string | null
  atualizadoEm: string
  sincronizado: 0 | 1
}

export interface Cartao {
  id: string
  apelido: string
  /** Últimos quatro dígitos; vazio quando o usuário não informou. */
  final: string
  /** Dia do mês em que a fatura vence (1–31); ausente ou null quando o usuário não informou. */
  diaVencimento?: number | null
  criadoEm: string
  atualizadoEm: string
  sincronizado: 0 | 1
}

export interface Pessoa {
  id: string
  nome: string
  criadaEm: string
  atualizadoEm: string
  sincronizado: 0 | 1
}

/**
 * Situação da fatura de um cartão num mês (o mês em que ela é paga). O total não fica guardado:
 * vem das compras. O id é fixo por cartão e mês, para dois aparelhos marcarem a mesma fatura.
 */
export interface Fatura {
  id: string
  cartaoId: string
  mes: string
  paga: 0 | 1
  /** Dia do pagamento, "AAAA-MM-DD". */
  pagaEm: string | null
  /** Total da fatura no momento em que foi marcada como paga. */
  valorPagoCentavos: number | null
  atualizadoEm: string
  sincronizado: 0 | 1
}

/**
 * Conta a pagar. `mensal` aparece todo mês a partir de `inicio`, no dia `dia` (ou no último dia,
 * em meses mais curtos); `unica` aparece só no mês `inicio`. O valor é a sugestão: ao pagar, vale o
 * valor informado, e o último pago vira a sugestão dos meses seguintes.
 */
export interface Conta {
  id: string
  nome: string
  categoriaId: string
  valorCentavos: number
  dia: number
  repete: 'mensal' | 'unica'
  /** Primeiro mês, "AAAA-MM". */
  inicio: string
  criadoEm: string
  atualizadoEm: string
  sincronizado: 0 | 1
}

/** Situação de uma conta num mês. O id é fixo por conta e mês, como o das faturas. */
export interface PagamentoConta {
  id: string
  contaId: string
  mes: string
  paga: 0 | 1
  pagaEm: string | null
  valorCentavos: number | null
  forma: FormaPagamento | null
  /** A despesa lançada pelo pagamento; desmarcar a apaga. */
  lancamentoId: string | null
  atualizadoEm: string
  sincronizado: 0 | 1
}

export interface Preferencia {
  chave: string
  valor: string
}

/** Registro apagado neste aparelho que ainda precisa ser apagado no servidor. */
export interface Exclusao {
  chave: string
  colecao: Colecao
  id: string
  atualizadoEm: string
}

/** Dados internos do aparelho: conta logada e cursor da sincronização. */
export interface Meta {
  chave: string
  valor: string
}

/** Tabelas que vão para a nuvem; preferências e meta ficam só no aparelho. */
export const COLECOES = ['lancamentos', 'parcelas', 'cartoes', 'pessoas', 'faturas', 'contas', 'pagamentos'] as const
export type Colecao = (typeof COLECOES)[number]

export const db = new Dexie('gestorfinanceiro') as Dexie & {
  lancamentos: EntityTable<Lancamento, 'id'>
  parcelas: EntityTable<ParcelaTerceiro, 'id'>
  cartoes: EntityTable<Cartao, 'id'>
  pessoas: EntityTable<Pessoa, 'id'>
  faturas: EntityTable<Fatura, 'id'>
  contas: EntityTable<Conta, 'id'>
  pagamentos: EntityTable<PagamentoConta, 'id'>
  preferencias: EntityTable<Preferencia, 'chave'>
  exclusoes: EntityTable<Exclusao, 'chave'>
  meta: EntityTable<Meta, 'chave'>
}

// Novas tabelas entram numa nova versão, sem apagar as anteriores.
db.version(1).stores({
  lancamentos: 'id, data, criadoEm, tipo, sincronizado',
  parcelas: 'id, lancamentoId, pessoaId, mes, recebida',
  cartoes: 'id, apelido',
  pessoas: 'id, nome',
  preferencias: 'chave',
})

// v2: sincronização com a nuvem. Tudo o que já existia no aparelho sobe na primeira vez.
db.version(2)
  .stores({
    lancamentos: 'id, data, criadoEm, tipo, sincronizado',
    parcelas: 'id, lancamentoId, pessoaId, mes, recebida, sincronizado',
    cartoes: 'id, apelido, sincronizado',
    pessoas: 'id, nome, sincronizado',
    preferencias: 'chave',
    exclusoes: 'chave',
    meta: 'chave',
  })
  .upgrade(async (tx) => {
    const agora = new Date().toISOString()
    await tx.table('lancamentos').toCollection().modify((item) => {
      item.atualizadoEm ??= item.criadoEm ?? agora
      item.sincronizado = 0
    })
    await tx.table('parcelas').toCollection().modify((item) => {
      item.atualizadoEm ??= item.recebidaEm ?? agora
      item.sincronizado = 0
    })
    await tx.table('cartoes').toCollection().modify((item) => {
      item.atualizadoEm ??= item.criadoEm ?? agora
      item.sincronizado = 0
    })
    await tx.table('pessoas').toCollection().modify((item) => {
      item.atualizadoEm ??= item.criadaEm ?? agora
      item.sincronizado = 0
    })
  })

// v3: faturas. Compras e parcelas ganham índice por cartão. O cursor volta a zero para trazer de
// novo tudo da nuvem: um app ainda na v2 ignorava faturas vindas de outro aparelho.
db.version(3)
  .stores({
    lancamentos: 'id, data, criadoEm, tipo, cartaoId, sincronizado',
    parcelas: 'id, lancamentoId, pessoaId, cartaoId, mes, recebida, sincronizado',
    faturas: 'id, cartaoId, mes, sincronizado',
  })
  .upgrade(async (tx) => {
    await tx.table('meta').delete('cursor')
  })

// v4: contas a pagar. O cursor volta a zero pelo mesmo motivo da v3.
db.version(4)
  .stores({
    contas: 'id, sincronizado',
    pagamentos: 'id, contaId, mes, sincronizado',
  })
  .upgrade(async (tx) => {
    await tx.table('meta').delete('cursor')
  })

/** Avisa a sincronização de que algo mudou no aparelho (ela espera um pouco e envia). */
export const mudancasLocais = new EventTarget()
function avisarMudanca() {
  mudancasLocais.dispatchEvent(new Event('mudou'))
}

export type NovoLancamento = Omit<Lancamento, 'id' | 'criadoEm' | 'atualizadoEm' | 'sincronizado'>

/**
 * Grava o lançamento (e as parcelas, se for de outra pessoa) e lembra as escolhas para o próximo.
 * As parcelas das suas compras no crédito não viram registros: a fatura as calcula da compra.
 */
export async function salvarLancamento(novo: NovoLancamento): Promise<string> {
  const id = crypto.randomUUID()
  const criadoEm = new Date().toISOString()
  await db.transaction('rw', [db.lancamentos, db.parcelas, db.preferencias], async () => {
    await db.lancamentos.add({ ...novo, id, criadoEm, atualizadoEm: criadoEm, sincronizado: 0 })
    if (novo.tipo === 'terceiro' && novo.pessoaId && novo.cartaoId && novo.primeiraParcela) {
      const valores = dividirParcelas(novo.valorCentavos, novo.parcelas)
      await db.parcelas.bulkAdd(
        valores.map((valorCentavos, indice) => ({
          id: crypto.randomUUID(),
          lancamentoId: id,
          pessoaId: novo.pessoaId as string,
          cartaoId: novo.cartaoId as string,
          numero: indice + 1,
          total: novo.parcelas,
          mes: somarMeses(novo.primeiraParcela as string, indice),
          valorCentavos,
          recebida: 0 as const,
          recebidaEm: null,
          atualizadoEm: criadoEm,
          sincronizado: 0 as const,
        })),
      )
    }
    const lembrar: Preferencia[] = []
    if (novo.categoriaId) lembrar.push({ chave: `categoria:${novo.tipo}`, valor: novo.categoriaId })
    if (novo.tipo === 'despesa' && novo.forma) lembrar.push({ chave: 'forma', valor: novo.forma })
    if (novo.cartaoId) lembrar.push({ chave: 'cartao', valor: novo.cartaoId })
    await db.preferencias.bulkPut(lembrar)
  })
  avisarMudanca()
  return id
}

/** Apaga o lançamento e as parcelas dele, deixando a exclusão anotada para o servidor. */
export async function desfazerLancamento(id: string): Promise<void> {
  const agora = new Date().toISOString()
  await db.transaction('rw', [db.lancamentos, db.parcelas, db.exclusoes], async () => {
    const parcelas = await db.parcelas.where('lancamentoId').equals(id).primaryKeys()
    await db.parcelas.bulkDelete(parcelas)
    await db.lancamentos.delete(id)
    await db.exclusoes.bulkPut([
      { chave: `lancamentos:${id}`, colecao: 'lancamentos', id, atualizadoEm: agora },
      ...parcelas.map((parcelaId) => ({
        chave: `parcelas:${parcelaId}`,
        colecao: 'parcelas' as const,
        id: parcelaId,
        atualizadoEm: agora,
      })),
    ])
  })
  avisarMudanca()
}

/** Marca (ou desmarca) que a pessoa pagou essa parcela. */
export async function marcarParcela(id: string, recebida: boolean): Promise<void> {
  const agora = new Date().toISOString()
  await db.parcelas.update(id, {
    recebida: recebida ? 1 : 0,
    recebidaEm: recebida ? agora : null,
    atualizadoEm: agora,
    sincronizado: 0,
  })
  avisarMudanca()
}

export function idDaFatura(cartaoId: string, mes: string): string {
  return `${cartaoId}-${mes}`
}

/** Marca a fatura como paga no dia informado, guardando o total daquele momento; `null` desmarca. */
export async function marcarFatura(cartaoId: string, mes: string, paga: { dia: string; valorCentavos: number } | null): Promise<void> {
  await db.faturas.put({
    id: idDaFatura(cartaoId, mes),
    cartaoId,
    mes,
    paga: paga ? 1 : 0,
    pagaEm: paga?.dia ?? null,
    valorPagoCentavos: paga?.valorCentavos ?? null,
    atualizadoEm: new Date().toISOString(),
    sincronizado: 0,
  })
  avisarMudanca()
}

export async function adicionarCartao(apelido: string, final = '', diaVencimento: number | null = null): Promise<string> {
  const id = crypto.randomUUID()
  const agora = new Date().toISOString()
  await db.cartoes.add({ id, apelido: apelido.trim(), final: final.trim(), diaVencimento, criadoEm: agora, atualizadoEm: agora, sincronizado: 0 })
  avisarMudanca()
  return id
}

export type DadosCartao = Pick<Cartao, 'apelido' | 'final' | 'diaVencimento'>

export async function editarCartao(id: string, dados: DadosCartao): Promise<void> {
  await db.cartoes.update(id, {
    apelido: dados.apelido.trim(),
    final: dados.final.trim(),
    diaVencimento: dados.diaVencimento,
    atualizadoEm: new Date().toISOString(),
    sincronizado: 0,
  })
  avisarMudanca()
}

/** Compras lançadas no cartão: as suas no crédito e as de outras pessoas. */
export function contarComprasDoCartao(id: string): Promise<number> {
  return db.lancamentos.where('cartaoId').equals(id).count()
}

/**
 * Apaga o cartão e as marcações de fatura paga dele. Só vale para cartão sem compras: com compras,
 * as faturas e o que outras pessoas devem perderiam o cartão, então a exclusão é recusada.
 */
export async function excluirCartao(id: string): Promise<boolean> {
  const agora = new Date().toISOString()
  const excluiu = await db.transaction('rw', [db.cartoes, db.lancamentos, db.faturas, db.exclusoes], async () => {
    if ((await contarComprasDoCartao(id)) > 0) return false
    const faturas = await db.faturas.where('cartaoId').equals(id).primaryKeys()
    await db.faturas.bulkDelete(faturas)
    await db.cartoes.delete(id)
    await db.exclusoes.bulkPut([
      { chave: `cartoes:${id}`, colecao: 'cartoes', id, atualizadoEm: agora },
      ...faturas.map((faturaId) => ({ chave: `faturas:${faturaId}`, colecao: 'faturas' as const, id: faturaId, atualizadoEm: agora })),
    ])
    return true
  })
  if (excluiu) avisarMudanca()
  return excluiu
}

export type DadosConta = Pick<Conta, 'nome' | 'categoriaId' | 'valorCentavos' | 'dia' | 'repete' | 'inicio'>

/** Cria a conta, ou altera uma existente (vale para os meses ainda não pagos). */
export async function salvarConta(dados: DadosConta, id?: string): Promise<string> {
  const agora = new Date().toISOString()
  const limpo = { ...dados, nome: dados.nome.trim() }
  if (id) {
    await db.contas.update(id, { ...limpo, atualizadoEm: agora, sincronizado: 0 })
  } else {
    id = crypto.randomUUID()
    await db.contas.add({ ...limpo, id, criadoEm: agora, atualizadoEm: agora, sincronizado: 0 })
  }
  avisarMudanca()
  return id
}

/** Apaga a conta e as marcações dela. As despesas já lançadas pelos pagamentos continuam nos gastos. */
export async function excluirConta(id: string): Promise<void> {
  const agora = new Date().toISOString()
  await db.transaction('rw', [db.contas, db.pagamentos, db.exclusoes], async () => {
    const pagamentos = await db.pagamentos.where('contaId').equals(id).primaryKeys()
    await db.pagamentos.bulkDelete(pagamentos)
    await db.contas.delete(id)
    await db.exclusoes.bulkPut([
      { chave: `contas:${id}`, colecao: 'contas', id, atualizadoEm: agora },
      ...pagamentos.map((pagamentoId) => ({ chave: `pagamentos:${pagamentoId}`, colecao: 'pagamentos' as const, id: pagamentoId, atualizadoEm: agora })),
    ])
  })
  avisarMudanca()
}

export function idDoPagamento(contaId: string, mes: string): string {
  return `${contaId}-${mes}`
}

/** Marca a conta do mês como paga e lança a despesa do pagamento (categoria da conta, sem cartão). */
export async function pagarConta(conta: Conta, mes: string, pagamento: { dia: string; valorCentavos: number; forma: FormaPagamento }): Promise<void> {
  const agora = new Date().toISOString()
  const lancamentoId = crypto.randomUUID()
  await db.transaction('rw', [db.lancamentos, db.pagamentos, db.preferencias], async () => {
    await db.preferencias.put({ chave: 'formaConta', valor: pagamento.forma })
    await db.lancamentos.add({
      id: lancamentoId,
      tipo: 'despesa',
      valorCentavos: pagamento.valorCentavos,
      data: pagamento.dia,
      descricao: conta.nome,
      categoriaId: conta.categoriaId,
      forma: pagamento.forma,
      cartaoId: null,
      parcelas: 1,
      pessoaId: null,
      primeiraParcela: null,
      criadoEm: agora,
      atualizadoEm: agora,
      sincronizado: 0,
    })
    await db.pagamentos.put({
      id: idDoPagamento(conta.id, mes),
      contaId: conta.id,
      mes,
      paga: 1,
      pagaEm: pagamento.dia,
      valorCentavos: pagamento.valorCentavos,
      forma: pagamento.forma,
      lancamentoId,
      atualizadoEm: agora,
      sincronizado: 0,
    })
  })
  avisarMudanca()
}

/** Desfaz o pagamento do mês: a conta volta para a pagar e a despesa lançada por ele é apagada. */
export async function desmarcarConta(contaId: string, mes: string): Promise<void> {
  const agora = new Date().toISOString()
  const id = idDoPagamento(contaId, mes)
  await db.transaction('rw', [db.lancamentos, db.pagamentos, db.exclusoes], async () => {
    const atual = await db.pagamentos.get(id)
    if (atual?.lancamentoId) {
      await db.lancamentos.delete(atual.lancamentoId)
      await db.exclusoes.put({ chave: `lancamentos:${atual.lancamentoId}`, colecao: 'lancamentos', id: atual.lancamentoId, atualizadoEm: agora })
    }
    await db.pagamentos.put({
      id,
      contaId,
      mes,
      paga: 0,
      pagaEm: null,
      valorCentavos: null,
      forma: null,
      lancamentoId: null,
      atualizadoEm: agora,
      sincronizado: 0,
    })
  })
  avisarMudanca()
}

export async function adicionarPessoa(nome: string): Promise<string> {
  const id = crypto.randomUUID()
  const agora = new Date().toISOString()
  await db.pessoas.add({ id, nome: nome.trim(), criadaEm: agora, atualizadoEm: agora, sincronizado: 0 })
  avisarMudanca()
  return id
}

export async function lerPreferencias(): Promise<Record<string, string>> {
  const todas = await db.preferencias.toArray()
  return Object.fromEntries(todas.map(({ chave, valor }) => [chave, valor]))
}

/**
 * Pede ao navegador para não apagar os dados sob pressão de espaço (o Safari apaga dados de sites
 * não instalados após um tempo sem uso). Devolve se o armazenamento ficou persistente.
 */
export async function pedirArmazenamentoPersistente(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}

export function nomeDoCartao(cartao: Pick<Cartao, 'apelido' | 'final'>): string {
  return cartao.final ? `${cartao.apelido} ••${cartao.final}` : cartao.apelido
}

export const NOMES_FORMA: Record<FormaPagamento, string> = {
  credito: 'Crédito',
  debito: 'Débito',
  pix: 'Pix',
  dinheiro: 'Dinheiro',
}
