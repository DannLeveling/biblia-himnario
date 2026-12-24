import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './', // la app instalada abre dist/index.html como archivo
  plugins: [react()],
  build: { target: 'chrome140' },
  server: { port: 5173, strictPort: true }
})
