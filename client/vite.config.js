import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA: l'app si installa sul telefono e funziona offline (la lista è già in localStorage).
    // Solo l'import da screenshot richiede la rete, perché passa dal server.
    VitePWA({
      // il nuovo service worker si attiva da solo: non c'è stato da perdere,
      // la lista è salvata in localStorage a ogni modifica
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'SortApp',
        short_name: 'SortApp',
        description: "L'amico che non ti dice mai \"boh, scegli tu\".",
        lang: 'it',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#0f0f13',
        theme_color: '#0f0f13',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // le chiamate al server (/api/...) non vanno mai servite dalla cache
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
})
