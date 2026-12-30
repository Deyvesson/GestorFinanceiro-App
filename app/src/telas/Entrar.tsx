import { Eye, EyeOff } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { mensagemDeErro } from '../dados/api'
import { criarConta, entrar } from '../dados/conta'

/**
 * Login próprio do app. Na primeira vez (nenhuma conta no servidor) vira o formulário de criar
 * a conta, que pede o código de criação de uso único configurado na Azure.
 */
export default function Entrar({ existeConta, motivo }: { existeConta: boolean | null; motivo: 'expirou' | null }) {
  const criando = existeConta === false
  const [nome, setNome] = useState('')
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [verSenha, setVerSenha] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (enviando) return
    setErro(null)
    if (criando && senha.length < 8) {
      setErro('A senha precisa de pelo menos 8 caracteres.')
      return
    }
    setEnviando(true)
    try {
      if (criando) await criarConta({ nome: nome.trim(), usuario: usuario.trim(), senha, codigo: codigo.trim() })
      else await entrar(usuario.trim(), senha)
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setEnviando(false)
    }
  }

  return (
    <main className="entrar">
      <img className="entrar-icone" src="/favicon.svg" alt="" width={56} height={56} />
      <h1>{criando ? 'Criar sua conta' : 'Entrar'}</h1>
      <p className="entrar-texto">
        {motivo === 'expirou'
          ? 'Sua sessão expirou. Entre de novo para continuar sincronizando; nada do que está no aparelho se perde.'
          : criando
            ? 'É a única conta do app. Seus lançamentos ficam no aparelho e vão para a nuvem quando houver internet.'
            : 'Seus lançamentos ficam no aparelho e vão para a nuvem quando houver internet.'}
      </p>

      <form className="formulario" onSubmit={enviar} noValidate>
        {criando && (
          <label className="campo">
            Seu nome
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={60} required />
          </label>
        )}
        <label className="campo">
          Usuário
          <input
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={40}
            required
          />
        </label>
        <label className="campo">
          Senha
          <span className="campo-senha">
            <input
              type={verSenha ? 'text' : 'password'}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete={criando ? 'new-password' : 'current-password'}
              minLength={criando ? 8 : undefined}
              maxLength={200}
              required
            />
            <button
              type="button"
              className="campo-olho"
              aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'}
              aria-pressed={verSenha}
              onClick={() => setVerSenha((atual) => !atual)}
            >
              {verSenha ? <EyeOff size={20} strokeWidth={2} /> : <Eye size={20} strokeWidth={2} />}
            </button>
          </span>
          {criando && <span className="campo-dica">Pelo menos 8 caracteres.</span>}
        </label>
        {criando && (
          <label className="campo">
            Código de criação
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              autoComplete="one-time-code"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
            <span className="campo-dica">Vale uma vez só, para criar a conta.</span>
          </label>
        )}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="botao-principal" disabled={enviando}>
          {enviando ? (criando ? 'Criando…' : 'Entrando…') : criando ? 'Criar conta' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
