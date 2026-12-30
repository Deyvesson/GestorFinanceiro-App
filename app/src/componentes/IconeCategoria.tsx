import {
  Briefcase,
  Bus,
  Ellipsis,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  type LucideIcon,
  Popcorn,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Undo2,
  Utensils,
} from 'lucide-react'
import { categoriaPorId } from '../dados/categorias'

const ICONES: Record<string, LucideIcon> = {
  alimentacao: Utensils,
  mercado: ShoppingCart,
  transporte: Bus,
  casa: House,
  saude: HeartPulse,
  lazer: Popcorn,
  compras: ShoppingBag,
  educacao: GraduationCap,
  assinaturas: Repeat,
  outros: Ellipsis,
  salario: Briefcase,
  extra: HandCoins,
  reembolso: Undo2,
  'outros-receita': Ellipsis,
}

/** Sem `tamanho`, a medida vem do CSS (--tam-icone), para encolher em telas baixas. */
export default function IconeCategoria({ id, tamanho }: { id: string | null; tamanho?: number }) {
  const categoria = categoriaPorId(id)
  const Icone = (id && ICONES[id]) || Ellipsis
  return (
    <span
      className="icone-categoria"
      style={{ ...(tamanho ? { width: tamanho, height: tamanho } : {}), background: categoria?.fundo ?? '#F1F5F9' }}
      aria-hidden="true"
    >
      <Icone className="icone-traco" color={categoria?.traco ?? '#475569'} strokeWidth={2} />
    </span>
  )
}
