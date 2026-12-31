// Dónde viven la base, los audios y las imágenes.
// En desarrollo, en la carpeta del proyecto. En la app instalada, en una carpeta aparte
// (%LOCALAPPDATA%\BibliaHimnario) que las actualizaciones nunca tocan.
const { app, BrowserWindow, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const DATOS = !app.isPackaged
  ? __dirname
  : process.env.APP_DATOS || path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'BibliaHimnario')

const rutas = {
  base: path.join(DATOS, 'database', 'iglesia.db'),
  audio: path.join(DATOS, 'audio', 'himnos'),
  laminas: path.join(DATOS, 'laminas'),
  fondos: path.join(DATOS, 'fondos'),
  videos: path.join(DATOS, 'videos'),
  musica: path.join(DATOS, 'musica')
}

const RELATIVA_BASE = path.join('database', 'iglesia.db')
const esContenido = (dir) => Boolean(dir) && fs.existsSync(path.join(dir, RELATIVA_BASE)) && fs.existsSync(path.join(dir, 'laminas'))

// El instalador anota la carpeta desde la que se ejecutó: al lado suele estar "contenido"
function contenidoJuntoAlInstalador() {
  try {
    const origen = fs.readFileSync(path.join(process.resourcesPath, 'origen.txt'), 'utf16le').replace(/^\uFEFF/, '').trim()
    return path.join(origen, 'contenido')
  } catch {
    return null
  }
}

async function pedirContenido() {
  for (;;) {
    const { response } = await dialog.showMessageBox({
      type: 'info', title: 'Biblia e Himnario', buttons: ['Elegir carpeta', 'Salir'], cancelId: 1, noLink: true,
      message: 'Falta copiar los himnos y la Biblia',
      detail: 'Elige la carpeta «contenido» que viene junto al instalador (por ejemplo, en la memoria USB). Solo se hace una vez.'
    })
    if (response === 1) return null
    const r = await dialog.showOpenDialog({ title: 'Elegir la carpeta «contenido»', properties: ['openDirectory'] })
    if (r.canceled) continue
    const dir = [r.filePaths[0], path.join(r.filePaths[0], 'contenido')].find(esContenido)
    if (dir) return dir
    dialog.showErrorBox('Esa carpeta no es', 'Busca la que tiene adentro las carpetas audio, database, fondos y laminas.')
  }
}

const PAGINA = `<!doctype html><meta charset="utf-8"><title>Biblia e Himnario</title>
<style>body{margin:0;height:100vh;display:grid;place-content:center;gap:14px;background:#15171c;color:#eceae4;font:15px 'Segoe UI',sans-serif;text-align:center}
h1{font-size:19px;margin:0}progress{width:340px;height:10px;accent-color:#d9b36c}p{margin:0;color:#a4a8b3}</style>
<h1>Copiando himnos y Biblia</h1><progress max="1" value="0"></progress><p>Preparando</p>`

// Copia todo; si se interrumpe, la próxima vez continúa donde quedó. La base va al final: marca que está completo
async function copiar(origen) {
  const archivos = []
  const recorrer = async (rel) => {
    for (const e of await fs.promises.readdir(path.join(origen, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name)
      if (e.isDirectory()) await recorrer(r)
      else archivos.push({ rel: r, bytes: (await fs.promises.stat(path.join(origen, r))).size })
    }
  }
  for (const d of ['audio', 'laminas', 'fondos']) if (fs.existsSync(path.join(origen, d))) await recorrer(d)
  archivos.push({ rel: RELATIVA_BASE, bytes: (await fs.promises.stat(path.join(origen, RELATIVA_BASE))).size })

  const total = archivos.reduce((s, a) => s + a.bytes, 0)
  await fs.promises.mkdir(DATOS, { recursive: true })
  const disco = await fs.promises.statfs(DATOS)
  const nuevos = await Promise.all(archivos.map(a =>
    fs.promises.stat(path.join(DATOS, a.rel)).then(s => (s.size === a.bytes ? 0 : a.bytes), () => a.bytes)))
  const falta = nuevos.reduce((s, b) => s + b, 0) - disco.bavail * disco.bsize
  if (falta > 0) {
    throw new Error(`No hay espacio en el disco: faltan unos ${Math.ceil(falta / 1e9)} GB.`)
  }

  const win = new BrowserWindow({
    width: 480, height: 230, resizable: false, maximizable: false, backgroundColor: '#15171c', title: 'Biblia e Himnario',
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  })
  let cerrada = false
  win.on('closed', () => { cerrada = true })
  try {
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGINA)}`)
    let hecho = 0
    let ultimo = 0
    for (const [i, a] of archivos.entries()) {
      if (cerrada) return false
      const destino = path.join(DATOS, a.rel)
      if (nuevos[i] || a.rel === RELATIVA_BASE) {
        await fs.promises.mkdir(path.dirname(destino), { recursive: true })
        await fs.promises.copyFile(path.join(origen, a.rel), `${destino}.parte`)
        await fs.promises.rename(`${destino}.parte`, destino)
      }
      hecho += a.bytes
      if (Date.now() - ultimo > 150 && !cerrada) {
        ultimo = Date.now()
        win.setProgressBar(hecho / total)
        const texto = `${(hecho / 1e9).toFixed(1)} de ${(total / 1e9).toFixed(1)} GB`
        await win.webContents.executeJavaScript(
          `document.querySelector('progress').value=${hecho / total};document.querySelector('p').textContent=${JSON.stringify(texto)}`)
      }
    }
    return true
  } finally {
    if (!cerrada) setImmediate(() => win.destroy()) // después de abrir la ventana principal
  }
}

// Devuelve false si no hay contenido y la persona prefiere salir
async function preparar() {
  if (!app.isPackaged || fs.existsSync(rutas.base)) return true
  const junto = contenidoJuntoAlInstalador()
  const origen = esContenido(junto) ? junto : await pedirContenido()
  if (!origen) return false
  try {
    return await copiar(origen)
  } catch (e) {
    dialog.showErrorBox('No se pudo copiar el contenido', `${e.message}\n\nVuelve a abrir la app para continuar donde se quedó.`)
    return false
  }
}

module.exports = { rutas, preparar }
