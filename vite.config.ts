import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['logo-negativ.png', 'icons/apple-touch-icon.png'],
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Anzeige von PDF, Word usw. wird erst beim ersten Öffnen geladen, nicht auf jedes Handy im Voraus
        globIgnores: ['assets/reader/**', 'pdfjs/**'],
      },
      manifest: {
        name: 'Rundai.Team',
        short_name: 'Rundai.Team',
        description: 'Team-App des Bodenmaiser Hof',
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F2EDE3',
        theme_color: '#2D2D2A',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    rollupOptions: { output: {
      chunkFileNames: (c) => (c.name.startsWith('workbox-window') ? 'assets/[name]-[hash].js' : 'assets/reader/[name]-[hash].js'),
    } },
  },
  worker: {
    format: 'es',
    rollupOptions: { output: { entryFileNames: 'assets/reader/[name]-[hash].js' } },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
