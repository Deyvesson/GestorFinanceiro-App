import { useLiveQuery } from 'dexie-react-hooks'
import { KeyRound, LogOut, RefreshCw } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { mensagemDeErro } from '../dados/api'
import { sair, trocarSenha, type Usuario } from '../dados/conta'
import { contarPendentes, type EstadoSincronizacao, sincronizarAgora, useSincronizacao } from '../dados/sincronizacao'
import Avatar from './Avatar'
import Folha from './Folha'

type Tela = 'menu' | 'senha' | 'sair'

function quandoFoi(iso: string): string {
  const minutos = Math.floor((Date.now() - Date.parse(iso)) / 60_000)
  if (minutos < 1) return 'agora há pouco'
  if (minutos < 60) return `há ${minutos} min`
  const data = new Date(iso)
  return `às ${String(data.getHours()).padStart(2, '0')}:${String(data.getMinutes()).padStart(2, '0')}`
}

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`
}

function textoDaSincronizacao(sincronizacao: EstadoSincronizacao, pendentes: number): string {
  const esperando = plural(pendentes, 'alteração', 'alterações')
  switch (sincronizacao.situacao) {
    case 'sincronizando':
      return 'Sincronizando…'
    case 'offline':
      return pendentes > 0 ? `Sem internet · ${esperando} esperando` : 'Sem internet agora · tudo salvo no aparelho'
    case 'erro':
      return sincronizacao.mensagem ?? 'Não deu para sincronizar agora.'
    default:
      if (pendentes > 0) return `${esperando} para enviar`
      return sincronizacao.ultimaVez ? `Tudo na nuvem · ${quandoFoi(sincronizacao.ultimaVez)}` : 'Tudo salvo no aparelho'
  }
}

export default function FolhaConta({ aberta, usuario, aoFechar }: { aberta: boolean; usuario: Usuario; aoFechar: () => void }) {
  const [tela, setTela] = useState<Tela>('menu')
  const [aviso, setAviso] = useState<string | null>(null)
  const sincronizacao = useSincronizacao()
  const pendentes = useLiveQuery(contarPendentes, [], 0)

  function fechar() {
    setTela('menu')
    setAviso(null)
    aoFechar()
  }

  const titulo = tela === 'senha' ? 'Trocar senha' : tela === 'sair' ? 'Sair deste aparelho' : 'Conta'

  return (
    <Folha aberta={aberta} titulo={titulo} aoFechar={fechar}>
      {tela === 'menu' && (
        <>
          <div className="opcoes">
            <div className="opcao conta-quem">
              <Avatar nome={usuario.nome} tamanho={40} />
              <span className="opcao-texto">
                <span>{usuario.nome}</span>
                <span className="opcao-detalhe">{usuario.usuario}</span>
              </span>
            </div>
            <button type="button" className="opcao" onClick={() => void sincronizarAgora()} disabled={sincronizacao.situacao === 'sincronizando'}>
              <span className="opcao-icone">
                <RefreshCw size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="opcao-texto">
                <span>Sincronizar agora</span>
                <span className="opcao-detalhe" role="status">
                  {textoDaSincronizacao(sincronizacao, pendentes)}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="opcao"
              onClick={() => {
                setAviso(null)
                setTela('senha')
              }}
            >
              <span className="opcao-icone">
                <KeyRound size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="opcao-texto">Trocar senha</span>
            </button>
            <button
              type="button"
              className="opcao"
              onClick={() => {
                setTela('sair')
                void sincronizarAgora()
              }}
            >
              <span className="opcao-icone">
                <LogOut size={20} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="opcao-texto">Sair deste aparelho</span>
            </button>
          </div>
          {aviso && (
            <p className="folha-texto" role="status">
              {aviso}
            </p>
          )}
        </>
      )}

      {tela === 'senha' && (
        <TrocarSenha
          aoCancelar={() => setTela('menu')}
          aoTrocar={() => {
            setAviso('Senha trocada. Os outros aparelhos vão pedir para entrar de novo.')
            setTela('menu')
          }}
        />
      )}

      {tela === 'sair' && <ConfirmarSaida pendentes={pendentes} sincronizacao={sincronizacao} aoCancelar={() => setTela('menu')} />}
    </Folha>
  )
}

function TrocarSenha({ aoCancelar, aoTrocar }: { aoCancelar: () => void; aoTrocar: () => void }) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (enviando) return
    if (nova.length < 8) {
      setErro('A nova senha precisa de pelo menos 8 caracteres.')
      return
    }
    setErro(null)
    setEnviando(true)
    try {
      await trocarSenha(atual, nova)
      aoTrocar()
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setEnviando(false)
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        Senha atual
        <input type="password" value={atual} onChange={(e) => setAtual(e.target.value)} autoComplete="current-password" required />
      </label>
      <label className="campo">
        Nova senha
        <input type="password" value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" minLength={8} required />
        <span className="campo-dica">Pelo menos 8 caracteres.</span>
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-principal" disabled={enviando}>
        {enviando ? 'Trocando…' : 'Trocar senha'}
      </button>
      <button type="button" className="botao-secundario" onClick={aoCancelar}>
        Cancelar
      </button>
    </form>
  )
}

function ConfirmarSaida({
  pendentes,
  sincronizacao,
  aoCancelar,
}: {
  pendentes: number
  sincronizacao: EstadoSincronizacao
  aoCancelar: () => void
}) {
  const [saindo, setSaindo] = useState(false)
  const esperando = sincronizacao.situacao === 'sincronizando'

  return (
    <div className="formulario">
      <p className="folha-texto">
        {esperando
          ? 'Enviando o que falta para a nuvem…'
          : pendentes > 0
            ? `${plural(pendentes, 'alteração ainda não foi', 'alterações ainda não foram')} para a nuvem. Se sair agora, ${pendentes === 1 ? 'ela se perde' : 'elas se perdem'}. Conecte à internet e espere sincronizar antes de sair.`
            : 'Tudo já está na nuvem. Sair apaga os dados só deste aparelho; ao entrar de novo, eles voltam.'}
      </p>
      <button
        type="button"
        className="botao-principal botao-perigo"
        disabled={saindo || esperando}
        onClick={async () => {
          setSaindo(true)
          await sair()
        }}
      >
        {saindo ? 'Saindo…' : pendentes > 0 ? 'Sair e perder as alterações' : 'Sair'}
      </button>
      <button type="button" className="botao-secundario" onClick={aoCancelar}>
        Cancelar
      </button>
    </div>
  )
}
