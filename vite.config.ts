import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Preview, and so the browser tests, run under the same security headers as the deployed site.
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))

export default defineConfig({
  preview: { headers },
  plugins: [
    react(),
    VitePWA({
      // The app decides when to reload, so an update can never interrupt a capture or a recording.
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'icons/*.svg', 'samples/*.jpg', 'cameras/**/*.webp'],
      manifest: {
        name: 'Grain', short_name: 'Grain', description: 'A film camera for your phone. Everything stays on the device.',
        id: '/', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait',
        background_color: '#000000', theme_color: '#000000', categories: ['photo'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'], navigateFallback: '/index.html', cleanupOutdatedCaches: true },
    }),
  ],
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'zustand', 'zustand/middleware', 'dexie', 'dexie-react-hooks', 'motion/react', 'lucide-react'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
} as Parameters<typeof defineConfig>[0])
