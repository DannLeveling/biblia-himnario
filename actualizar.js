// Actualizaciones desde GitHub: se descargan solas y se instalan al cerrar la app, nunca en pleno culto
const { app, ipcMain } = require('electron')

// fase: null | buscando | bajando | lista | aldia | error | desarrollo (abierta con npm start)
let estado = { fase: null, version: null, porciento: 0 }

function iniciar(avisar) {
  const poner = (parte) => {
    estado = { ...estado, ...parte }
    avisar('app:actualizacion', estado)
  }
  ipcMain.handle('app:version', () => ({ actual: app.getVersion(), ...estado }))
  if (!app.isPackaged) {
    estado.fase = 'desarrollo'
    ipcMain.handle('app:buscar', () => {})
    return
  }
  const { autoUpdater } = require('electron-updater')
  autoUpdater.logger = null
  autoUpdater.on('update-available', ({ version }) => poner({ fase: 'bajando', version, porciento: 0 }))
  autoUpdater.on('update-not-available', () => poner({ fase: 'aldia' }))
  autoUpdater.on('download-progress', ({ percent }) => {
    const porciento = Math.floor(percent)
    if (porciento !== estado.porciento) poner({ porciento })
  })
  autoUpdater.on('update-downloaded', ({ version }) => poner({ fase: 'lista', version }))
  // Sin internet no pasa nada: se reintenta después o con el botón de Opciones
  autoUpdater.on('error', () => { if (estado.fase !== 'lista') poner({ fase: 'error' }) })

  const buscar = () => {
    if (['buscando', 'bajando', 'lista'].includes(estado.fase)) return
    poner({ fase: 'buscando' })
    autoUpdater.checkForUpdates().catch(() => {}) // el aviso lo da el evento "error"
  }
  ipcMain.handle('app:buscar', buscar)
  ipcMain.handle('app:actualizar', () => { if (estado.fase === 'lista') autoUpdater.quitAndInstall(true, true) })
  setTimeout(buscar, 8000)
  setInterval(buscar, 6 * 60 * 60 * 1000)
}

module.exports = { iniciar }
