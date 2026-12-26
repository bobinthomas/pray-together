import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
// @ts-expect-error A plain script without types.
import { devSignIn } from './scripts/dev-sign-in.mjs'

export default defineConfig({
  plugins: [
    devSignIn(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'PrayTogether',
        short_name: 'PrayTogether',
        description: 'Connect with others for communal Rosary prayer',
        theme_color: '#1e3a5f',
        background_color: '#f8f6f1',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        importScripts: ['push-sw.js'],
        // Large, and only of use in a live room, which needs a connection anyway.
        globIgnores: ['**/realtimekit-*.js'],
        // Signing in goes through the server, so it must not get the saved app page.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some((id) => id.includes('@cloudflare/realtimekit'))
            ? 'assets/realtimekit-[hash].js'
            : 'assets/[name]-[hash].js',
      },
    },
  },
  // The server runs next to this one: npm run dev:api
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
