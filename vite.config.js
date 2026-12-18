import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le serveur JSON (server/index.js) est démarré avec Vite : un seul `npm run dev`.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'json-api-server',
      async configureServer() {
        const { startApiServer } = await import('./server/index.js')
        startApiServer(3210)
      }
    }
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:3210'
    }
  }
})
