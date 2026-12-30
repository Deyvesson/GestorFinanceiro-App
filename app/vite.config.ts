import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Em desenvolvimento, /api vai para o Functions local (cd api && npm start, porta 7171).
  server: {
    proxy: { '/api': 'http://localhost:7171' },
  },
  plugins: [
    react(),
    // O lançamento funciona offline: o app inteiro fica no aparelho e os dados no IndexedDB.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'GestorFinanceiro',
        short_name: 'Gestor',
        description: 'Lance seus gastos em segundos e acompanhe cartões, contas e quem te deve.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        background_color: '#f2f2f7',
        theme_color: '#f2f2f7',
        icons: [
          { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
})
