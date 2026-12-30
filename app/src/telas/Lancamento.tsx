import { useLiveQuery } from 'dexie-react-hooks'
import { Banknote, CalendarDays, Check, ChevronRight, CreditCard, Landmark, LayoutGrid, Plus, QrCode, UserPlus, X } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Avatar from '../componentes/Avatar'
import Folha from '../componentes/Folha'
import IconeCategoria from '../componentes/IconeCategoria'
import Teclado from '../componentes/Teclado'
import { mostrarAviso } from '../dados/aviso'
import { categoriaPorId, categoriasDo } from '../dados/categorias'
import { diaCurto, hoje, mesAtual, mesCurto, mesLongo, ontem, somarMeses } from '../dados/datas'
import {
  adicionarCartao,
  adicionarPessoa,
  db,
  type FormaPagamento,
  lerPreferencias,
  NOMES_FORMA,
  nomeDoCartao,
  pedirArmazenamentoPersistente,
  salvarLancamento,
  type TipoLancamento,
} from '../dados/db'
import { centavosDe, descreverParcelas, dividirParcelas, formatarReais, partesDaEntrada, type Tecla, teclar } from '../dados/dinheiro'
import { voltarAoInicio } from '../rotas'

type FolhaAberta = null | 'categorias' | 'pagamento' | 'cartao' | 'parcelas' | 'data' | 'pessoas' | 'mes' | 'novaPessoa' | 'novoCartao'

const TITULOS: Record<TipoLancamento, string> = {
  despesa: 'Nova despesa',
  receita: 'Nova receita',
  terceiro: 'Compra de outra pessoa',
}

const TIPOS: { tipo: TipoLancamento; rotulo: string }[] = [
  { tipo: 'despesa', rotulo: 'Despesa' },
  { tipo: 'receita', rotulo: 'Receita' },
  { tipo: 'terceiro', rotulo: 'Outra pessoa' },
]

const OPCOES_PARCELAS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24]
const ICONES_FORMA = { debito: Landmark, pix: QrCode, dinheiro: Banknote }

function tipoDaUrl(): TipoLancamento {
  const tipo = new URLSearchParams(location.search).get('tipo')
  return tipo === 'receita' || tipo === 'terceiro' ? tipo : 'despesa'
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome
}

export default function Lancamento() {
  const [tipo, setTipo] = useState<TipoLancamento>(tipoDaUrl)
  const [entrada, setEntrada] = useState('')
  const [toques, setToques] = useState(0)
  const [data, setData] = useState(hoje)
  const [escolhaCategoria, setEscolhaCategoria] = useState<{ despesa?: string; receita?: string }>({})
  const [escolhaForma, setEscolhaForma] = useState<FormaPagamento | null>(null)
  const [escolhaCartao, setEscolhaCartao] = useState<string | null>(null)
  const [parcelas, setParcelas] = useState(1)
  const [descricao, setDescricao] = useState('')
  const [pessoaId, setPessoaId] = useState<string | null>(null)
  const [primeiraParcela, setPrimeiraParcela] = useState(() => somarMeses(mesAtual(), 1))
  const [folha, setFolha] = useState<FolhaAberta>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  /** Quantas vezes tentou salvar sem valor: muda a chave da animação para ela repetir. */
  const [pedirValor, setPedirValor] = useState(0)
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const valorRef = useRef<HTMLOutputElement>(null)

  const preferencias = useLiveQuery(() => lerPreferencias(), [])
  const cartoes = useLiveQuery(() => db.cartoes.orderBy('apelido').toArray(), [])
  const pessoas = useLiveQuery(() => db.pessoas.orderBy('nome').toArray(), [])
  const recentes = useLiveQuery(() => db.lancamentos.orderBy('criadoEm').reverse().limit(300).toArray(), [])

  useEffect(() => tituloRef.current?.focus({ preventScroll: true }), [])

  // A barra do sistema acompanha a folha branca enquanto ela está aberta; o Início é cinza.
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const anterior = meta.content
    meta.content = '#ffffff'
    return () => {
      meta.content = anterior
    }
  }, [])

  // Escolha do usuário vence; sem escolha, vale o último usado; sem histórico, o primeiro da lista.
  const tipoCategoria = tipo === 'receita' ? 'receita' : 'despesa'
  const categoriasOrdenadas = useMemo(() => {
    const uso = new Map<string, number>()
    for (const lancamento of recentes ?? []) {
      if (lancamento.categoriaId) uso.set(lancamento.categoriaId, (uso.get(lancamento.categoriaId) ?? 0) + 1)
    }
    return categoriasDo(tipoCategoria)
      .map((categoria, ordem) => ({ categoria, ordem }))
      .sort((a, b) => (uso.get(b.categoria.id) ?? 0) - (uso.get(a.categoria.id) ?? 0) || a.ordem - b.ordem)
      .map(({ categoria }) => categoria)
  }, [recentes, tipoCategoria])
  const categoriaId =
    escolhaCategoria[tipoCategoria] ?? preferencias?.[`categoria:${tipoCategoria}`] ?? categoriasOrdenadas[0]?.id ?? null
  const categoriasNaLinha = useMemo(() => {
    const linha = categoriasOrdenadas.slice(0, 4)
    const escolhida = categoriaPorId(categoriaId)
    if (escolhida && !linha.some((categoria) => categoria.id === escolhida.id)) linha[3] = escolhida
    return linha
  }, [categoriasOrdenadas, categoriaId])

  const listaCartoes = cartoes ?? []
  const cartaoValido = (id: string | null | undefined) => (id && listaCartoes.some((cartao) => cartao.id === id) ? id : null)
  const cartaoId = cartaoValido(escolhaCartao) ?? cartaoValido(preferencias?.cartao) ?? listaCartoes[0]?.id ?? null
  const cartao = listaCartoes.find((item) => item.id === cartaoId)
  const forma: FormaPagamento =
    escolhaForma ?? (preferencias?.forma as FormaPagamento | undefined) ?? (listaCartoes.length > 0 ? 'credito' : 'pix')

  const pessoasOrdenadas = useMemo(() => {
    const ultimoUso = new Map<string, string>()
    for (const lancamento of recentes ?? []) {
      if (lancamento.pessoaId && !ultimoUso.has(lancamento.pessoaId)) ultimoUso.set(lancamento.pessoaId, lancamento.criadoEm)
    }
    return [...(pessoas ?? [])].sort((a, b) => (ultimoUso.get(b.id) ?? '').localeCompare(ultimoUso.get(a.id) ?? ''))
  }, [pessoas, recentes])
  const pessoa = pessoasOrdenadas.find((item) => item.id === pessoaId)
  const pessoasNaLinha = useMemo(() => {
    const linha = pessoasOrdenadas.slice(0, 4)
    if (pessoa && !linha.includes(pessoa)) linha[3] = pessoa
    return linha
  }, [pessoasOrdenadas, pessoa])

  const centavos = centavosDe(entrada)
  const usaCartao = tipo === 'terceiro' || (tipo === 'despesa' && forma === 'credito')
  const usaParcelas = usaCartao
  const quantidadeParcelas = usaParcelas ? parcelas : 1

  let falta: 'valor' | 'pessoa' | 'cartao' | null = null
  if (centavos === 0) falta = 'valor'
  else if (tipo === 'terceiro' && !pessoa) falta = 'pessoa'
  else if (usaCartao && !cartao) falta = 'cartao'

  const rotuloSalvar =
    falta === 'pessoa'
      ? 'Escolha a pessoa'
      : falta === 'cartao'
        ? 'Escolha o cartão'
        : tipo === 'despesa'
          ? 'Salvar despesa'
          : tipo === 'receita'
            ? 'Salvar receita'
            : pessoa
              ? `Salvar compra de ${primeiroNome(pessoa.nome)}`
              : 'Salvar compra'

  function teclarValor(tecla: Tecla) {
    setEntrada((anterior) => teclar(anterior, tecla))
    if (tecla !== 'apagar') setToques((total) => total + 1)
  }

  // Salvar nunca fica morto: se falta algo, leva direto ao que falta.
  function mostrarOQueFalta() {
    if (falta === 'valor') {
      setPedirValor((vezes) => vezes + 1)
      valorRef.current?.focus({ preventScroll: true })
    } else if (falta === 'pessoa') setFolha(pessoasOrdenadas.length > 0 ? 'pessoas' : 'novaPessoa')
    else if (falta === 'cartao') setFolha(listaCartoes.length > 0 ? (tipo === 'terceiro' ? 'cartao' : 'pagamento') : 'novoCartao')
  }

  async function salvar() {
    if (salvando) return
    if (falta) return mostrarOQueFalta()
    setSalvando(true)
    setErro(null)
    try {
      const id = await salvarLancamento({
        tipo,
        valorCentavos: centavos,
        data,
        descricao: descricao.trim(),
        categoriaId: tipo === 'terceiro' ? null : categoriaId,
        forma: tipo === 'receita' ? null : tipo === 'terceiro' ? 'credito' : forma,
        cartaoId: usaCartao ? cartaoId : null,
        parcelas: quantidadeParcelas,
        pessoaId: tipo === 'terceiro' ? pessoaId : null,
        primeiraParcela: tipo === 'terceiro' ? primeiraParcela : null,
      })
      const valor = formatarReais(centavos)
      mostrarAviso({
        lancamentoId: id,
        texto:
          tipo === 'despesa'
            ? `Despesa de ${valor} salva`
            : tipo === 'receita'
              ? `Receita de ${valor} salva`
              : `Compra de ${primeiroNome(pessoa?.nome ?? '')} salva: ${quantidadeParcelas === 1 ? `${valor} à vista` : descreverParcelas(centavos, quantidadeParcelas)}`,
      })
      pedirArmazenamentoPersistente().catch(() => {})
      voltarAoInicio()
    } catch {
      setErro('Não deu para salvar no aparelho. Tente de novo; se continuar, feche e abra o app.')
      setSalvando(false)
    }
  }

  // Teclado físico (computador): números, vírgula, apagar, Enter salva e Esc fecha.
  const aoTeclarFisico = useEffectEvent((evento: KeyboardEvent) => {
    if (evento.metaKey || evento.ctrlKey || evento.altKey) return
    if (document.querySelector('dialog[open]')) return
    const alvo = evento.target as HTMLElement
    if (alvo.closest('input, textarea, select')) return
    let tecla: Tecla | null = null
    if (/^[0-9]$/.test(evento.key)) tecla = evento.key as Tecla
    else if (evento.key === ',' || evento.key === '.') tecla = ','
    else if (evento.key === 'Backspace') tecla = 'apagar'
    if (tecla) {
      teclarValor(tecla)
      // Quem digita o valor está no campo do valor: o foco vai para ele, e o Enter seguinte salva
      // (num botão focado, o Enter aciona o botão, como esperado).
      valorRef.current?.focus({ preventScroll: true })
    } else if (evento.key === 'Escape') voltarAoInicio()
    else if (evento.key === 'Enter' && !alvo.closest('button, a')) salvar()
    else return
    evento.preventDefault()
  })
  useEffect(() => {
    const ouvinte = (evento: KeyboardEvent) => aoTeclarFisico(evento)
    window.addEventListener('keydown', ouvinte)
    return () => window.removeEventListener('keydown', ouvinte)
  }, [])

  const { digitado, falta: faltaDigitar } = partesDaEntrada(entrada)
  const corpoDigitado = digitado.slice(0, -1)
  const ultimoDigito = digitado.slice(-1)
  const fechar = () => setFolha(null)

  return (
    <main className="lancamento">
      <div className="lancamento-rolagem">
        <header className="lancamento-topo">
          <button type="button" className="botao-redondo" aria-label="Fechar sem salvar" onClick={voltarAoInicio}>
            <X size={18} strokeWidth={2.4} />
          </button>
          <h1 ref={tituloRef} tabIndex={-1}>
            {TITULOS[tipo]}
          </h1>
          <button type="button" className="botao-data" onClick={() => setFolha('data')} aria-label={`Data: ${diaCurto(data)}. Trocar data`}>
            <CalendarDays size={17} strokeWidth={2.2} aria-hidden="true" />
            {diaCurto(data)}
          </button>
        </header>

        <div className="segmentado" role="group" aria-label="Tipo de lançamento">
          {TIPOS.map((opcao) => (
            <button key={opcao.tipo} type="button" aria-pressed={tipo === opcao.tipo} onClick={() => setTipo(opcao.tipo)}>
              {opcao.rotulo}
            </button>
          ))}
        </div>

        <div className="valor-area">
          <output ref={valorRef} tabIndex={-1} className="valor num" aria-live="polite" aria-label={`Valor: ${formatarReais(centavos)}`}>
            {/* A chave muda a cada tentativa de salvar sem valor, para o tremor repetir. */}
            <span key={pedirValor} className={`valor-corpo${centavos === 0 && pedirValor > 0 ? ' valor-pedido' : ''}`}>
              <span className="valor-moeda">R$</span>
              <span className="valor-numero">
                {corpoDigitado}
                {ultimoDigito && (
                  <span key={toques} className="digito-novo">
                    {ultimoDigito}
                  </span>
                )}
                <span className="valor-falta">{faltaDigitar}</span>
              </span>
            </span>
          </output>
          {centavos === 0 && pedirValor > 0 && (
            <p className="dica-valor" role="alert">
              Digite o valor
            </p>
          )}
        </div>

        {tipo === 'terceiro' ? (
          <div className="linha-escolhas" role="group" aria-label="Pessoa">
            {pessoasNaLinha.map((item) => (
              <button key={item.id} type="button" className="escolha" aria-pressed={item.id === pessoaId} onClick={() => setPessoaId(item.id)}>
                <Avatar nome={item.nome} />
                <span>{primeiroNome(item.nome)}</span>
              </button>
            ))}
            {pessoasOrdenadas.length > 4 ? (
              <button type="button" className="escolha" onClick={() => setFolha('pessoas')}>
                <span className="icone-categoria icone-neutro" aria-hidden="true">
                  <LayoutGrid size={22} strokeWidth={2} />
                </span>
                <span>Todas</span>
              </button>
            ) : (
              <button type="button" className="escolha" aria-label="Nova pessoa" onClick={() => setFolha('novaPessoa')}>
                <span className="icone-categoria icone-neutro" aria-hidden="true">
                  <UserPlus size={22} strokeWidth={2} />
                </span>
                <span>Nova</span>
              </button>
            )}
          </div>
        ) : (
          <div className="linha-escolhas" role="group" aria-label="Categoria">
            {categoriasNaLinha.map((categoria) => (
              <button
                key={categoria.id}
                type="button"
                className="escolha"
                aria-pressed={categoria.id === categoriaId}
                onClick={() => setEscolhaCategoria((atual) => ({ ...atual, [tipoCategoria]: categoria.id }))}
              >
                <IconeCategoria id={categoria.id} />
                <span>{categoria.nome}</span>
              </button>
            ))}
            {categoriasOrdenadas.length > 4 && (
              <button type="button" className="escolha" onClick={() => setFolha('categorias')}>
                <span className="icone-categoria icone-neutro" aria-hidden="true">
                  <LayoutGrid size={22} strokeWidth={2} />
                </span>
                <span>Mais</span>
              </button>
            )}
          </div>
        )}

        <div className="grupo">
          {tipo === 'despesa' && (
            <Linha rotulo="Pagamento" aoTocar={() => setFolha('pagamento')}>
              {forma === 'credito' ? (cartao ? nomeDoCartao(cartao) : 'Cadastrar cartão') : NOMES_FORMA[forma]}
            </Linha>
          )}
          {tipo === 'terceiro' && (
            <Linha rotulo="Cartão" aoTocar={() => setFolha(listaCartoes.length > 0 ? 'cartao' : 'novoCartao')}>
              {cartao ? nomeDoCartao(cartao) : 'Cadastrar cartão'}
            </Linha>
          )}
          {usaParcelas && (
            <Linha rotulo="Parcelas" aoTocar={() => setFolha('parcelas')}>
              {quantidadeParcelas === 1 ? 'À vista' : centavos > 0 ? descreverParcelas(centavos, quantidadeParcelas) : `${quantidadeParcelas}x`}
            </Linha>
          )}
          {tipo === 'terceiro' && (
            <Linha rotulo="1ª parcela" aoTocar={() => setFolha('mes')}>
              {mesCurto(primeiraParcela)}
            </Linha>
          )}
          <label className="linha">
            <span className="linha-rotulo">Descrição</span>
            <input
              className="linha-campo"
              value={descricao}
              onChange={(evento) => setDescricao(evento.target.value)}
              onKeyDown={(evento) => evento.key === 'Enter' && evento.currentTarget.blur()}
              placeholder="Opcional"
              maxLength={80}
              enterKeyHint="done"
              autoComplete="off"
            />
          </label>
        </div>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
      </div>

      <div className="lancamento-base">
        {/* A confirmação da divisão fica presa acima do teclado: visível em qualquer altura de tela. */}
        {tipo === 'terceiro' && (
          <p className="nota">
            Não entra nos seus gastos ·{' '}
            {quantidadeParcelas > 1
              ? `faturas de ${mesCurto(primeiraParcela)} a ${mesCurto(somarMeses(primeiraParcela, quantidadeParcelas - 1))}`
              : `fatura de ${mesCurto(primeiraParcela)}`}
          </p>
        )}
        <Teclado aoTeclar={teclarValor} aoLimpar={() => setEntrada('')} />
        <button type="button" className="botao-principal" disabled={salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : rotuloSalvar}
        </button>
      </div>

      <Folha aberta={folha === 'data'} titulo="Data" aoFechar={fechar}>
        <div className="opcoes">
          {[
            { dia: hoje(), rotulo: 'Hoje' },
            { dia: ontem(), rotulo: 'Ontem' },
          ].map((opcao) => (
            <Opcao key={opcao.rotulo} marcada={data === opcao.dia} aoTocar={() => (setData(opcao.dia), fechar())}>
              {opcao.rotulo}
            </Opcao>
          ))}
          <label className="opcao opcao-campo">
            <span>Outra data</span>
            <input type="date" value={data} onChange={(evento) => evento.target.value && (setData(evento.target.value), fechar())} />
          </label>
        </div>
      </Folha>

      <Folha aberta={folha === 'categorias'} titulo="Categoria" aoFechar={fechar}>
        <div className="grade-categorias">
          {categoriasOrdenadas.map((categoria) => (
            <button
              key={categoria.id}
              type="button"
              className="escolha"
              aria-pressed={categoria.id === categoriaId}
              onClick={() => {
                setEscolhaCategoria((atual) => ({ ...atual, [tipoCategoria]: categoria.id }))
                fechar()
              }}
            >
              <IconeCategoria id={categoria.id} />
              <span>{categoria.nome}</span>
            </button>
          ))}
        </div>
      </Folha>

      <Folha aberta={folha === 'pagamento' || folha === 'cartao'} titulo={folha === 'cartao' ? 'Cartão' : 'Pagamento'} aoFechar={fechar}>
        <div className="opcoes">
          {listaCartoes.map((item) => (
            <Opcao
              key={item.id}
              icone={<CreditCard size={20} strokeWidth={2} />}
              detalhe="Crédito"
              marcada={usaCartao && item.id === cartaoId}
              aoTocar={() => {
                setEscolhaForma('credito')
                setEscolhaCartao(item.id)
                fechar()
              }}
            >
              {nomeDoCartao(item)}
            </Opcao>
          ))}
          {folha === 'pagamento' &&
            (['debito', 'pix', 'dinheiro'] as const).map((opcao) => {
              const Icone = ICONES_FORMA[opcao]
              return (
                <Opcao key={opcao} icone={<Icone size={20} strokeWidth={2} />} marcada={forma === opcao} aoTocar={() => (setEscolhaForma(opcao), fechar())}>
                  {NOMES_FORMA[opcao]}
                </Opcao>
              )
            })}
          <Opcao icone={<Plus size={20} strokeWidth={2.2} />} acao aoTocar={() => setFolha('novoCartao')}>
            Adicionar cartão de crédito
          </Opcao>
        </div>
      </Folha>

      <Folha aberta={folha === 'novoCartao'} titulo="Novo cartão de crédito" aoFechar={fechar}>
        <NovoCartao
          aoSalvar={(id) => {
            setEscolhaForma('credito')
            setEscolhaCartao(id)
            fechar()
          }}
        />
      </Folha>

      <Folha aberta={folha === 'parcelas'} titulo="Parcelas" aoFechar={fechar}>
        <div className="opcoes">
          {OPCOES_PARCELAS.map((quantidade) => {
            const [primeira, demais] = centavos > 0 ? dividirParcelas(centavos, quantidade) : []
            const detalhe =
              centavos === 0
                ? undefined
                : quantidade === 1
                  ? formatarReais(centavos)
                  : primeira === demais
                    ? `de ${formatarReais(demais)}`
                    : `1ª ${formatarReais(primeira)}, demais ${formatarReais(demais)}`
            return (
              <Opcao key={quantidade} marcada={quantidadeParcelas === quantidade} detalhe={detalhe} aoTocar={() => (setParcelas(quantidade), fechar())}>
                {quantidade === 1 ? 'À vista' : `${quantidade}x`}
              </Opcao>
            )
          })}
        </div>
      </Folha>

      <Folha aberta={folha === 'mes'} titulo="Mês da 1ª parcela" aoFechar={fechar}>
        <div className="opcoes">
          {Array.from({ length: 13 }, (_, indice) => somarMeses(mesAtual(), indice)).map((mes) => (
            <Opcao
              key={mes}
              marcada={mes === primeiraParcela}
              detalhe={quantidadeParcelas > 1 ? `última em ${mesCurto(somarMeses(mes, quantidadeParcelas - 1))}` : undefined}
              aoTocar={() => (setPrimeiraParcela(mes), fechar())}
            >
              <span className="primeira-maiuscula">{mesLongo(mes)}</span>
            </Opcao>
          ))}
        </div>
      </Folha>

      <Folha aberta={folha === 'pessoas'} titulo="Pessoa" aoFechar={fechar}>
        <div className="opcoes">
          <Opcao icone={<UserPlus size={20} strokeWidth={2} />} acao aoTocar={() => setFolha('novaPessoa')}>
            Nova pessoa
          </Opcao>
          {pessoasOrdenadas.map((item) => (
            <Opcao key={item.id} icone={<Avatar nome={item.nome} tamanho={32} />} marcada={item.id === pessoaId} aoTocar={() => (setPessoaId(item.id), fechar())}>
              {item.nome}
            </Opcao>
          ))}
        </div>
      </Folha>

      <Folha aberta={folha === 'novaPessoa'} titulo="Nova pessoa" aoFechar={fechar}>
        <NovaPessoa
          aoSalvar={(id) => {
            setPessoaId(id)
            fechar()
          }}
        />
      </Folha>
    </main>
  )
}

function Linha({ rotulo, aoTocar, children }: { rotulo: string; aoTocar: () => void; children: ReactNode }) {
  return (
    <button type="button" className="linha" onClick={aoTocar}>
      <span className="linha-rotulo">{rotulo}</span>
      <span className="linha-valor">
        {children}
        <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
      </span>
    </button>
  )
}

function Opcao({
  marcada = false,
  acao = false,
  icone,
  detalhe,
  aoTocar,
  children,
}: {
  marcada?: boolean
  acao?: boolean
  icone?: ReactNode
  detalhe?: string
  aoTocar: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className={`opcao${acao ? ' opcao-acao' : ''}`} aria-pressed={acao ? undefined : marcada} onClick={aoTocar}>
      {icone && (
        <span className="opcao-icone" aria-hidden="true">
          {icone}
        </span>
      )}
      <span className="opcao-texto">
        <span>{children}</span>
        {detalhe && <span className="opcao-detalhe num">{detalhe}</span>}
      </span>
      {marcada && <Check className="opcao-marca" size={20} strokeWidth={2.6} aria-hidden="true" />}
    </button>
  )
}

function NovoCartao({ aoSalvar }: { aoSalvar: (id: string) => void }) {
  const [apelido, setApelido] = useState('')
  const [final, setFinal] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!apelido.trim()) return setErro('Dê um nome ao cartão para reconhecê-lo na lista.')
    if (!/^\d{4}$/.test(final)) return setErro('Digite os 4 últimos números do cartão.')
    aoSalvar(await adicionarCartao(apelido, final))
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Nome do cartão</span>
        <input value={apelido} onChange={(evento) => setApelido(evento.target.value)} placeholder="Ex.: Cartão da casa" maxLength={30} autoFocus />
      </label>
      <label className="campo">
        <span>4 últimos números</span>
        <input
          className="num"
          value={final}
          onChange={(evento) => setFinal(evento.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          placeholder="0000"
          autoComplete="off"
        />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal">
        Salvar cartão
      </button>
    </form>
  )
}

function NovaPessoa({ aoSalvar }: { aoSalvar: (id: string) => void }) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!nome.trim()) return setErro('Digite o nome de quem fez a compra.')
    aoSalvar(await adicionarPessoa(nome))
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Nome</span>
        <input value={nome} onChange={(evento) => setNome(evento.target.value)} placeholder="Quem comprou no seu cartão" maxLength={40} autoFocus autoComplete="off" />
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal">
        Salvar pessoa
      </button>
    </form>
  )
}
