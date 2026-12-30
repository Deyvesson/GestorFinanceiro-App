import { useEffect } from 'react'
import { useConta } from './dados/conta'
import { iniciarSincronizacao, pararSincronizacao } from './dados/sincronizacao'
import { useCaminho } from './rotas'
import Contas from './telas/Contas'
import Entrar from './telas/Entrar'
import Faturas from './telas/Faturas'
import Inicio from './telas/Inicio'
import Lancamento from './telas/Lancamento'
import Receber from './telas/Receber'

export default function App() {
  const conta = useConta()
  const caminho = useCaminho()

  useEffect(() => {
    if (conta.fase !== 'pronto') return
    iniciarSincronizacao()
    return pararSincronizacao
  }, [conta.fase])

  // Enquanto lê a conta lembrada (milissegundos), não pisca a tela de entrar.
  if (conta.fase === 'verificando') return null
  if (conta.fase === 'entrar') return <Entrar existeConta={conta.existeConta} motivo={conta.motivo} />
  if (caminho === '/lancar') return <Lancamento key={location.search} />
  if (caminho === '/receber') return <Receber />
  if (caminho === '/faturas') return <Faturas key={location.search} />
  if (caminho === '/contas') return <Contas />
  return <Inicio usuario={conta.usuario} />
}
