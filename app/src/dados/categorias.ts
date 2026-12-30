// Categorias iniciais. Ainda são uma proposta (PRODUCT.md: categorias iniciais em aberto);
// o cadastro de categorias próprias vem numa tela futura.

export type TipoCategoria = 'despesa' | 'receita'

export interface Categoria {
  id: string
  nome: string
  tipo: TipoCategoria
  /** Fundo claro do círculo e cor do traço do ícone. */
  fundo: string
  traco: string
}

export const CATEGORIAS: Categoria[] = [
  { id: 'alimentacao', nome: 'Alimentação', tipo: 'despesa', fundo: '#FDE7D3', traco: '#C2410C' },
  { id: 'mercado', nome: 'Mercado', tipo: 'despesa', fundo: '#DCFCE7', traco: '#15803D' },
  { id: 'transporte', nome: 'Transporte', tipo: 'despesa', fundo: '#DBEAFE', traco: '#1D4ED8' },
  { id: 'casa', nome: 'Casa', tipo: 'despesa', fundo: '#FEF3C7', traco: '#B45309' },
  { id: 'saude', nome: 'Saúde', tipo: 'despesa', fundo: '#FCE7F3', traco: '#BE185D' },
  { id: 'lazer', nome: 'Lazer', tipo: 'despesa', fundo: '#CFFAFE', traco: '#0E7490' },
  { id: 'compras', nome: 'Compras', tipo: 'despesa', fundo: '#E0F2FE', traco: '#0369A1' },
  { id: 'educacao', nome: 'Educação', tipo: 'despesa', fundo: '#E0E7FF', traco: '#4338CA' },
  { id: 'assinaturas', nome: 'Assinaturas', tipo: 'despesa', fundo: '#FFE4E6', traco: '#BE123C' },
  { id: 'outros', nome: 'Outros', tipo: 'despesa', fundo: '#F1F5F9', traco: '#475569' },
  { id: 'salario', nome: 'Salário', tipo: 'receita', fundo: '#DCFCE7', traco: '#15803D' },
  { id: 'extra', nome: 'Renda extra', tipo: 'receita', fundo: '#ECFCCB', traco: '#4D7C0F' },
  { id: 'reembolso', nome: 'Reembolso', tipo: 'receita', fundo: '#CCFBF1', traco: '#0F766E' },
  { id: 'outros-receita', nome: 'Outros', tipo: 'receita', fundo: '#F1F5F9', traco: '#475569' },
]

export function categoriasDo(tipo: TipoCategoria): Categoria[] {
  return CATEGORIAS.filter((categoria) => categoria.tipo === tipo)
}

export function categoriaPorId(id: string | null): Categoria | undefined {
  return CATEGORIAS.find((categoria) => categoria.id === id)
}
