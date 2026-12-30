// Datas no fuso do aparelho: "AAAA-MM-DD" para dias e "AAAA-MM" para meses (mês de fatura).

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

function doisDigitos(numero: number): string {
  return String(numero).padStart(2, '0')
}

export function diaDe(data: Date): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`
}

export function hoje(): string {
  return diaDe(new Date())
}

export function ontem(): string {
  const data = new Date()
  data.setDate(data.getDate() - 1)
  return diaDe(data)
}

export function mesAtual(): string {
  return hoje().slice(0, 7)
}

export function somarMeses(mes: string, quantidade: number): string {
  const [ano, numero] = mes.split('-').map(Number)
  const total = ano * 12 + (numero - 1) + quantidade
  return `${Math.floor(total / 12)}-${doisDigitos((total % 12) + 1)}`
}

/**
 * Data completa e plausível vinda de um campo de data. Enquanto a pessoa digita o ano, o navegador
 * já entrega datas válidas como 0002-12-29; só a data inteira (desde 2000, até `ate`) conta.
 */
export function dataPlausivel(dia: string, ate = '9999-12-31'): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia >= '2000-01-01' && dia <= ate
}

/** "2027-01" → "jan/2027" */
export function mesCurto(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number)
  return `${MESES[numero - 1].slice(0, 3)}/${ano}`
}

/** "2027-01" → "janeiro de 2027" */
export function mesLongo(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number)
  return `${MESES[numero - 1]} de ${ano}`
}

/** "2026-12" → "dezembro" */
export function nomeDoMes(mes: string): string {
  return MESES[Number(mes.split('-')[1]) - 1]
}

/** Rótulo curto do dia: "Hoje", "Ontem" ou "28/12". */
export function diaCurto(dia: string): string {
  if (dia === hoje()) return 'Hoje'
  if (dia === ontem()) return 'Ontem'
  const [, mes, numero] = dia.split('-')
  return `${numero}/${mes}`
}

/** Cabeçalho de grupo na lista: "Hoje", "Ontem" ou "28 de dezembro". */
export function diaLongo(dia: string): string {
  if (dia === hoje()) return 'Hoje'
  if (dia === ontem()) return 'Ontem'
  const [ano, mes, numero] = dia.split('-').map(Number)
  const anoAtual = new Date().getFullYear()
  return `${numero} de ${MESES[mes - 1]}${ano === anoAtual ? '' : ` de ${ano}`}`
}

function diasNoMes(mes: string): number {
  const [ano, numero] = mes.split('-').map(Number)
  return new Date(ano, numero, 0).getDate()
}

/** Dia de vencimento dentro do mês: o dia 31 vira o último dia em meses mais curtos. */
export function vencimentoNoMes(mes: string, dia: number): string {
  return `${mes}-${String(Math.min(dia, diasNoMes(mes))).padStart(2, '0')}`
}
