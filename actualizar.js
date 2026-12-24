// Actualizaciones desde GitHub: se descargan solas y se instalan al cerrar la app, nunca en pleno culto
const { app, ipcMain } = require('electron')

let lista = null // versión ya descargada

function iniciar(avisar) {
  ipcMain.handle('app:version', () => ({ actual: app.getVersion(), lista }))
  if (!app.isPackaged) return
  const { autoUpdater } = require('electron-updater')
  autoUpdater.logger = null
  autoUpdater.on('error', () => {}) // sin internet no pasa nada: se reintenta después
  autoUpdater.on('update-downloaded', ({ version }) => {
    lista = version
    avisar('app:actualizacion', version)
  })
  ipcMain.handle('app:actualizar', () => { if (lista) autoUpdater.quitAndInstall(true, true) })
  const buscar = () => { if (!lista) autoUpdater.checkForUpdates().catch(() => {}) }
  setTimeout(buscar, 8000)
  setInterval(buscar, 6 * 60 * 60 * 1000)
}

module.exports = { iniciar }
