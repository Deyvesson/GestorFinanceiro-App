import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { iniciarConta } from './dados/conta'
import './index.css'

void iniciarConta()

// Em desenvolvimento, expõe o banco local para inspeção pelo console.
if (import.meta.env.DEV) {
  import('./dados/db').then((modulo) => Object.assign(window, { __gestor: modulo }))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
