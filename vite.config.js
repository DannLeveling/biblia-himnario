import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './', // la app instalada abre dist/index.html como archivo
  plugins: [react()],
  build: {
    target: ['chrome111', 'safari16.4'], // movil.html se abre en el navegador del celular
    rolldownOptions: { input: ['index.html', 'movil.html'] }
  },
  server: { port: 5173, strictPort: true }
})
