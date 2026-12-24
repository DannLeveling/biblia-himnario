const { app, BrowserWindow, Menu, dialog, ipcMain, nativeImage, protocol, screen, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const { Readable } = require('stream')
const Database = require('better-sqlite3')
const { rutas, preparar } = require('./datos')
const actualizar = require('./actualizar')

const DEV_URL = process.env.APP_DEV_URL // solo lo define "npm run dev"
const DIR_FONDOS = rutas.fondos

let db = null // se abre al arrancar, cuando ya está el contenido

let ventana = null
let proyector = null
let escena = { tipo: 'negro' } // lo último enviado: el proyector lo pide al abrir

// Las consultas se preparan una sola vez y se reutilizan
const consultas = new Map()
const sql = (texto) => {
  if (!consultas.has(texto)) consultas.set(texto, db.prepare(texto))
  return consultas.get(texto)
}

const normalizar = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()


// ===================== BIBLIA =====================
ipcMain.handle('biblia:libros', () => sql('SELECT * FROM libros ORDER BY orden').all())

ipcMain.handle('biblia:capitulos', (_, libroId) =>
  sql('SELECT * FROM capitulos WHERE libro_id = ? ORDER BY numero').all(libroId))

ipcMain.handle('biblia:versiculos', (_, capituloId) =>
  sql('SELECT id, numero, texto FROM versiculos WHERE capitulo_id = ? ORDER BY numero').all(capituloId))

// Los nombres antiguos se igualan a los de hoy: Ephraim = Efraín, Nazareth = Nazaret, Ezechîas = Ezequías
const plegar = (t) => normalizar(t.toLowerCase().replace(/ch(?=[îê])/g, 'qu').replace(/ch(?=[âôû])/g, 'c'))
  .replace(/ph/g, 'f').replace(/th/g, 't').replace(/m\b/g, 'n').replace(/bet lehen/g, 'belen')

let indiceBiblia = null
ipcMain.handle('biblia:buscar', (_, texto) => {
  const q = plegar(texto)
  if (q.length < 3) return { total: 0, filas: [] }
  indiceBiblia ??= sql('SELECT id, texto FROM versiculos ORDER BY id').all().map(v => ({ id: v.id, norm: ` ${plegar(v.texto)}` }))
  // Primero la frase tal cual; después los versículos con todas las palabras en cualquier orden
  const palabras = q.split(' ').map(p => ` ${p}`)
  const frase = []
  const sueltas = []
  for (const v of indiceBiblia) {
    if (v.norm.includes(` ${q}`)) frase.push(v.id)
    else if (palabras.length > 1 && palabras.every(p => v.norm.includes(p))) sueltas.push(v.id)
  }
  const una = sql(`
    SELECT v.id, v.numero, v.texto, c.numero AS capitulo, l.nombre AS libro
    FROM versiculos v
    JOIN capitulos c ON c.id = v.capitulo_id
    JOIN libros l ON l.id = c.libro_id
    WHERE v.id = ?
  `)
  const ids = frase.concat(sueltas)
  return { total: ids.length, filas: ids.slice(0, 100).map(id => una.get(id)) }
})

// ===================== HIMNARIO =====================
ipcMain.handle('himnos:listar', () =>
  sql(`
    SELECT h.id, h.numero, h.titulo, h.tiempos_estado AS estado,
           h.categoria_id AS categoriaId, c.nombre AS categoria
    FROM himnos h LEFT JOIN categorias c ON c.id = h.categoria_id
    ORDER BY h.numero
  `).all())

ipcMain.handle('himnos:abrir', (_, id) => ({
  ...sql(`
    SELECT h.id, h.numero, h.titulo, h.autor, h.tiempos_estado AS estado,
           c.nombre AS categoria
    FROM himnos h LEFT JOIN categorias c ON c.id = h.categoria_id
    WHERE h.id = ?
  `).get(id),
  pistas: sql('SELECT tipo, archivo, desfase FROM audio_pistas WHERE himno_id = ?').all(id),
  laminas: sql('SELECT tipo, etiqueta, texto, imagen, inicio FROM laminas WHERE himno_id = ? ORDER BY orden').all(id)
}))

// Índice de letras en memoria: se arma en la primera búsqueda
let indiceLetras = null
ipcMain.handle('himnos:buscarLetra', (_, texto) => {
  const q = normalizar(texto)
  if (q.length < 3) return []
  indiceLetras ??= sql('SELECT himno_id, letra FROM estrofas ORDER BY himno_id, numero').all()
    .map(e => ({ id: e.himno_id, letra: e.letra, norm: normalizar(e.letra) }))
  const res = new Map()
  for (const e of indiceLetras) {
    if (res.has(e.id) || !e.norm.includes(q)) continue
    const lineas = e.letra.split(/\r?\n/)
    res.set(e.id, lineas.find(l => normalizar(l).includes(q)) ?? lineas[0])
    if (res.size === 60) break
  }
  return [...res].map(([id, linea]) => ({ id, linea }))
})

const guardarLaminas = (himnoId, laminas) => db.transaction(() => {
  sql('DELETE FROM laminas WHERE himno_id = ?').run(himnoId)
  laminas.forEach((l, orden) =>
    sql('INSERT INTO laminas (himno_id, orden, tipo, etiqueta, texto, imagen, inicio) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(himnoId, orden, l.tipo, l.etiqueta, l.texto, l.imagen, l.inicio))
  sql("UPDATE himnos SET tiempos_estado = 'manual' WHERE id = ?").run(himnoId)
})()
ipcMain.handle('himnos:guardarLaminas', (_, himnoId, laminas) => guardarLaminas(himnoId, laminas))

// ===================== FONDOS DE LA BIBLIA =====================
const ES_IMAGEN = /\.(jpe?g|png|webp)$/i
const ANCHO_MAX = 1920

const listarFondos = async () =>
  (await fs.promises.readdir(DIR_FONDOS).catch(() => [])).filter(f => ES_IMAGEN.test(f)).sort()

ipcMain.handle('fondo:leer', () =>
  sql("SELECT valor FROM configuracion WHERE clave = 'fondo_proyector'").get()?.valor ?? null)
ipcMain.handle('fondo:listar', listarFondos)
ipcMain.handle('fondo:usar', (_, fondo) => {
  sql(`INSERT OR REPLACE INTO configuracion (clave, valor, descripcion)
       VALUES ('fondo_proyector', ?, 'Fondo de los versículos')`).run(fondo)
})

// Copia la imagen a fondos/, reducida si es enorme
async function guardarFondo(origen, base) {
  await fs.promises.mkdir(DIR_FONDOS, { recursive: true })
  const img = nativeImage.createFromPath(origen) // vacía si es webp: se copia tal cual
  if (img.isEmpty() && !/\.webp$/i.test(origen)) throw new Error('Imagen dañada')
  if (!img.isEmpty() && img.getSize().width > ANCHO_MAX) {
    const datos = img.resize({ width: ANCHO_MAX, quality: 'good' }).toJPEG(86)
    await fs.promises.writeFile(path.join(DIR_FONDOS, `${base}.jpg`), datos)
    return `${base}.jpg`
  }
  const nombre = base + path.extname(origen).toLowerCase()
  await fs.promises.copyFile(origen, path.join(DIR_FONDOS, nombre))
  return nombre
}

ipcMain.handle('fondo:agregar', async () => {
  const r = await dialog.showOpenDialog(ventana, {
    title: 'Agregar imágenes de fondo',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
  })
  const nuevas = []
  const malas = []
  for (const [i, origen] of (r.canceled ? [] : r.filePaths).entries()) {
    try {
      nuevas.push(await guardarFondo(origen, `general_${Date.now()}_${i}`))
    } catch {
      malas.push(path.basename(origen))
    }
  }
  if (malas.length) dialog.showErrorBox('No se pudieron usar algunas imágenes', `Están dañadas o no son imágenes:\n${malas.join('\n')}`)
  return nuevas
})

ipcMain.handle('fondo:quitar', async (_, archivo) => {
  if (!(await listarFondos()).includes(archivo)) return false
  return shell.trashItem(path.join(DIR_FONDOS, archivo)).then(() => true, () => false)
})

// ===================== LISTAS DEL CULTO =====================
ipcMain.handle('culto:listar', () =>
  sql('SELECT id, nombre, items FROM lista_presentacion ORDER BY id DESC').all()
    .map(l => ({ ...l, items: JSON.parse(l.items) })))
ipcMain.handle('culto:guardar', (_, { id, nombre, items }) => {
  const datos = JSON.stringify(items)
  if (!id) return Number(sql('INSERT INTO lista_presentacion (nombre, items) VALUES (?, ?)').run(nombre, datos).lastInsertRowid)
  sql('UPDATE lista_presentacion SET nombre = ?, items = ? WHERE id = ?').run(nombre, datos, id)
  return id
})
ipcMain.handle('culto:eliminar', (_, id) => { sql('DELETE FROM lista_presentacion WHERE id = ?').run(id) })

// ===================== VENTANAS =====================
const cargar = (win, hash) =>
  DEV_URL ? win.loadURL(`${DEV_URL}/#${hash}`) : win.loadFile(path.join(__dirname, 'dist', 'index.html'), { hash })

const preferencias = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  backgroundThrottling: false // la letra debe avanzar aunque la ventana quede detrás
}

const avisar = (canal, dato) => {
  if (ventana && !ventana.isDestroyed()) ventana.webContents.send(canal, dato)
}

function abrirProyector() {
  if (proyector) return
  // Con dos pantallas se proyecta en la que NO tiene los controles
  const propia = screen.getDisplayMatching(ventana.getBounds())
  const destino = screen.getAllDisplays().find(d => d.id !== propia.id) ?? propia
  proyector = new BrowserWindow({
    ...destino.bounds,
    show: false,
    frame: false,
    backgroundColor: '#000000',
    title: 'Proyector',
    webPreferences: preferencias
  })
  proyector.once('ready-to-show', () => {
    if (!proyector) return
    proyector.setFullScreen(true)
    proyector.show()
    // Con dos pantallas el teclado se queda en los controles
    if (destino.id !== propia.id) ventana?.focus()
  })
  proyector.on('closed', () => {
    proyector = null
    avisar('proyector:estado', false)
  })
  cargar(proyector, 'proyector')
  avisar('proyector:estado', true)
}

ipcMain.handle('proyector:abrir', abrirProyector)
ipcMain.handle('proyector:cerrar', () => proyector?.close())
ipcMain.handle('proyector:abierto', () => Boolean(proyector))
ipcMain.handle('proyector:escena', () => escena)
ipcMain.on('proyector:enviar', (_, datos) => {
  escena = datos
  proyector?.webContents.send('proyector:datos', datos)
})
// Con una sola pantalla el proyector tapa los controles: sus teclas se reenvían
ipcMain.on('proyector:tecla', (_, tecla) => avisar('proyector:tecla', tecla))

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 940,
    minHeight: 600,
    show: false,
    backgroundColor: '#15171c',
    title: 'Biblia e Himnario',
    webPreferences: preferencias
  })
  ventana.once('ready-to-show', () => ventana.show())
  ventana.on('closed', () => {
    ventana = null
    proyector?.close()
  })
  cargar(ventana, '')
}

// ===================== ARCHIVOS (media://audio/, media://lamina/ y media://fondo/) =====================
protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { secure: true, standard: true, stream: true, supportFetchAPI: true } }
])

const TIPOS = {
  '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'
}

// Entrega el archivo por partes (Range): saltar de estrofa no obliga a leerlo entero
async function servirArchivo(req) {
  const url = new URL(req.url)
  const raiz = { audio: rutas.audio, lamina: rutas.laminas, fondo: rutas.fondos }[url.hostname]
  if (!raiz) return new Response(null, { status: 404 })
  const archivo = path.join(raiz, decodeURIComponent(url.pathname))
  if (!archivo.startsWith(raiz + path.sep)) return new Response(null, { status: 403 })

  let size
  try {
    size = (await fs.promises.stat(archivo)).size
  } catch {
    return new Response(null, { status: 404 })
  }
  const headers = {
    'Content-Type': TIPOS[path.extname(archivo).toLowerCase()] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes'
  }
  const rango = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') ?? '')
  const inicio = rango ? Number(rango[1]) : 0
  const fin = rango?.[2] ? Math.min(Number(rango[2]), size - 1) : size - 1
  if (inicio > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  headers['Content-Length'] = String(fin - inicio + 1)
  if (rango) headers['Content-Range'] = `bytes ${inicio}-${fin}/${size}`
  return new Response(Readable.toWeb(fs.createReadStream(archivo, { start: inicio, end: fin })), {
    status: rango ? 206 : 200, headers
  })
}

// ===================== ARRANQUE =====================
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (ventana?.isMinimized()) ventana.restore()
    ventana?.focus()
  })
  let listo = false
  app.whenReady().then(async () => {
    if (!DEV_URL) Menu.setApplicationMenu(null)
    if (!await preparar()) return app.quit()
    db = new Database(rutas.base, { fileMustExist: true })
    db.pragma('journal_mode = WAL')
    actualizar.iniciar(avisar)
    listo = true
    protocol.handle('media', servirArchivo)
    crearVentana()
  })
  app.on('window-all-closed', () => { if (listo) app.quit() })
  app.on('quit', () => db?.close())
}
