// Círculo com as iniciais da pessoa, na mesma medida dos ícones de categoria.

const TONS = [
  { fundo: '#CCFBF1', tinta: '#115E59' },
  { fundo: '#DBEAFE', tinta: '#1E40AF' },
  { fundo: '#DCFCE7', tinta: '#166534' },
  { fundo: '#FEF3C7', tinta: '#92400E' },
  { fundo: '#FCE7F3', tinta: '#9D174D' },
  { fundo: '#E0F2FE', tinta: '#075985' },
]

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}

function tomDe(nome: string) {
  let soma = 0
  for (const letra of nome) soma = (soma + letra.charCodeAt(0)) % 997
  return TONS[soma % TONS.length]
}

/** Sem `tamanho`, a medida vem do CSS (--tam-icone), como no ícone de categoria. */
export default function Avatar({ nome, tamanho }: { nome: string; tamanho?: number }) {
  const tom = tomDe(nome)
  return (
    <span
      className="avatar"
      style={{
        ...(tamanho ? { width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.36) } : {}),
        background: tom.fundo,
        color: tom.tinta,
      }}
      aria-hidden="true"
    >
      {iniciais(nome)}
    </span>
  )
}
