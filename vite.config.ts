import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { MARCA } from './src/marca.ts'

// Manifest do app instalável (PWA): sem ele o iPhone não recebe push.
const manifest = JSON.stringify({
  name: MARCA.nome,
  short_name: MARCA.nome,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: MARCA.corFundo,
  theme_color: MARCA.corFundo,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // <title> e manifest vêm de src/marca.ts, para o nome existir num lugar só
    {
      name: 'marca',
      transformIndexHtml: (html) => html.replaceAll('{{nome}}', MARCA.nome).replaceAll('{{corFundo}}', MARCA.corFundo),
      configureServer(server) {
        server.middlewares.use('/manifest.webmanifest', (_req, res) => {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(manifest)
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest })
      },
    },
  ],
  test: {
    // Dois grupos de testes:
    // - unit: rápidos, sem banco; rodam com `npm test`
    // - db: precisam de um Postgres com as migrações; rodam com `npm run test:db`
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['supabase/tests/**/*.test.ts'],
          environment: 'node',
          // um arquivo por vez: os testes do banco não devem disputar a conexão
          fileParallelism: false,
        },
      },
    ],
  },
})
