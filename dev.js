// Abre Electron contra el servidor de desarrollo de Vite (npm run dev)
const { spawn } = require('child_process')
spawn(require('electron'), ['.'], { stdio: 'inherit', env: { ...process.env, APP_DEV_URL: 'http://localhost:5173' } })
  .on('exit', (codigo) => process.exit(codigo ?? 0))
