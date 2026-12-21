import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { validateProductionApiUrl } from './src/services/productionConfig.js'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (command === 'build') validateProductionApiUrl(env.VITE_API_URL)

  return {
    plugins: [react(), tailwindcss()],
  }
})
