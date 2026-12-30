// Valores sempre em centavos (inteiros) para não acumular erro de ponto flutuante.

const numero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const milhar = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

/** 100000 → "1.000,00" */
export function formatarCentavos(centavos: number): string {
  return numero.format(centavos / 100)
}

/** 100000 → "R$ 1.000,00" */
export function formatarReais(centavos: number): string {
  return `R$ ${formatarCentavos(centavos)}`
}

// Entrada do teclado: o texto digitado ("27,9"), com no máximo 9 dígitos inteiros e 2 decimais.

export type Tecla = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'apagar'

const MAX_INTEIROS = 9

export function teclar(entrada: string, tecla: Tecla): string {
  if (tecla === 'apagar') return entrada.slice(0, -1)
  const [inteiro, decimal] = entrada.split(',')
  if (tecla === ',') {
    if (decimal !== undefined) return entrada
    return (inteiro || '0') + ','
  }
  if (decimal !== undefined) return decimal.length >= 2 ? entrada : entrada + tecla
  if (inteiro === '0') return tecla
  if (inteiro.length >= MAX_INTEIROS) return entrada
  return entrada + tecla
}

export function centavosDe(entrada: string): number {
  const [inteiro, decimal = ''] = entrada.split(',')
  return Number(inteiro || '0') * 100 + Number(decimal.padEnd(2, '0'))
}

/** Partes do valor na tela: o que foi digitado e o que ainda falta (mostrado apagado). */
export function partesDaEntrada(entrada: string): { digitado: string; falta: string } {
  if (entrada === '') return { digitado: '', falta: '0,00' }
  const [inteiro, decimal] = entrada.split(',')
  const inteiroFormatado = milhar.format(Number(inteiro || '0'))
  if (decimal === undefined) return { digitado: inteiroFormatado, falta: ',00' }
  return { digitado: `${inteiroFormatado},${decimal}`, falta: '0'.repeat(2 - decimal.length) }
}

/** Divide o total em parcelas; os centavos que sobram vão para a primeira. */
export function dividirParcelas(totalCentavos: number, quantidade: number): number[] {
  const base = Math.floor(totalCentavos / quantidade)
  const resto = totalCentavos - base * quantidade
  return Array.from({ length: quantidade }, (_, indice) => (indice === 0 ? base + resto : base))
}

/** "3x de R$ 9,30", ou "1ª de R$ 9,32 e 2x de R$ 9,30" quando a divisão não é exata. */
export function descreverParcelas(totalCentavos: number, quantidade: number): string {
  if (quantidade <= 1) return 'À vista'
  const [primeira, demais] = dividirParcelas(totalCentavos, quantidade)
  if (primeira === demais) return `${quantidade}x de ${formatarReais(demais)}`
  return `1ª de ${formatarReais(primeira)} e ${quantidade - 1}x de ${formatarReais(demais)}`
}

/**
 * Valor digitado num campo de texto ("1.234,56", "214,3", "R$ 90") em centavos; null se não for
 * um valor válido. Ponto é milhar e vírgula é decimal, como se escreve no Brasil.
 */
export function centavosDoTexto(texto: string): number | null {
  const limpo = texto.replace(/R\$/g, '').replace(/\s/g, '').replace(/\./g, '')
  if (!/^\d{1,9}(,\d{0,2})?$/.test(limpo)) return null
  const [inteiro, decimal = ''] = limpo.split(',')
  return Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'))
}
