import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { mindBundlePlugin } from './mindTargets.js'

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  const editor = new URL('./targetEditorPlugin.js', import.meta.url)
  const localPlugins = command === 'serve' && existsSync(editor)
    ? [(await import(editor.href)).default()]
    : []
  return {
  base: '/AR-SCANNER/',
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
  plugins: [
    react(), ...localPlugins, mindBundlePlugin()
  ],
  server: {
    host: '0.0.0.0',
    port: 5173
  }
  }
})
