import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

// Chaque build écrit un identifiant unique dans dist/sw.js : sans cela le fichier ne change jamais,
// le navigateur ne voit pas de nouvelle version et la fenêtre de mise à jour n'apparaît pas.
const swVersion = () => ({
  name: 'sw-version',
  apply: 'build',
  closeBundle() {
    const file = path.resolve('dist/sw.js')
    if (!fs.existsSync(file)) return
    const build = Date.now().toString(36)
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/const VERSION = '[^']*'/, `const VERSION = 'b-${build}'`))
  }
})

// Le serveur JSON (server/index.js) est démarré avec Vite : un seul `npm run dev`.
export default defineConfig({
  plugins: [
    react(),
    swVersion(),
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
