const { app, BrowserWindow, Menu, dialog, ipcMain, nativeImage, protocol, screen, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const { Readable } = require('stream')
const Database = require('better-sqlite3')
const { rutas, preparar } = require('./datos')
const actualizar = require('./actualizar')
const biblias = require('./biblias')
const copia = require('./copia')
const remoto = require('./remoto')
const internet = require('./internet')
const musica = require('./musica')
const videos = require('./videos')

const DEV_URL = process.env.APP_DEV_URL // solo lo define "npm run dev"
const DIR_FONDOS = rutas.fondos

// Se crean al arrancar, cuando ya está el contenido
let db = null
let biblia = null
let copias = null
let control = null
let puente = null
let video = null
const PUENTE = 'https://himnario-iglesia.pages.dev'

let ventana = null
let proyector = null
let buscador = null // ventana de YouTube para elegir videos
let escena = { tipo: 'negro' } // lo último enviado: el proyector lo pide al abrir

// Las consultas se preparan una sola vez y se reutilizan
const consultas = new Map()
const sql = (texto) => {
  if (!consultas.has(texto)) consultas.set(texto, db.prepare(texto))
  return consultas.get(texto)
}

const normalizar = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()

// Consultas que también puede hacer el celular
const compartidas = {}
const compartir = (canal, fn) => {
  compartidas[canal] = fn
  ipcMain.handle(canal, fn)
}

const leerConfig = (clave) => sql('SELECT valor FROM configuracion WHERE clave = ?').get(clave)?.valor ?? null
const guardarConfig = (clave, valor, descripcion) => {
  sql('INSERT OR REPLACE INTO configuracion (clave, valor, descripcion) VALUES (?, ?, ?)').run(clave, valor, descripcion)
}

// ===================== BIBLIA =====================
compartir('biblia:libros', () => sql('SELECT * FROM libros ORDER BY orden').all())

compartir('biblia:capitulos', (_, libroId) =>
  sql('SELECT * FROM capitulos WHERE libro_id = ? ORDER BY numero').all(libroId))

compartir('biblia:versiculos', (_, capituloId) => biblia.versiculos(capituloId))

// Los nombres antiguos se igualan a los de hoy: Ephraim = Efraín, Nazareth = Nazaret, Ezechîas = Ezequías
const plegar = (t) => normalizar(t.toLowerCase().replace(/ch(?=[îê])/g, 'qu').replace(/ch(?=[âôû])/g, 'c'))
  .replace(/ph/g, 'f').replace(/th/g, 't').replace(/m\b/g, 'n').replace(/bet lehen/g, 'belen')

let indiceBiblia = null
compartir('biblia:buscar', (_, texto) => {
  const q = plegar(texto)
  if (q.length < 3) return { total: 0, filas: [] }
  indiceBiblia ??= biblia.todos().map(v => ({ ...v, norm: ` ${plegar(v.texto)}` }))
  // Primero la frase tal cual; después los versículos con todas las palabras en cualquier orden
  const palabras = q.split(' ').map(p => ` ${p}`)
  const frase = []
  const sueltas = []
  for (const v of indiceBiblia) {
    if (v.norm.includes(` ${q}`)) frase.push(v)
    else if (palabras.length > 1 && palabras.every(p => v.norm.includes(p))) sueltas.push(v)
  }
  const una = sql(`
    SELECT v.id, v.numero, c.numero AS capitulo, l.nombre AS libro
    FROM versiculos v
    JOIN capitulos c ON c.id = v.capitulo_id
    JOIN libros l ON l.id = c.libro_id
    WHERE v.id = ?
  `)
  const hallados = frase.concat(sueltas)
  return { total: hallados.length, filas: hallados.slice(0, 100).map(v => ({ ...una.get(v.id), texto: v.texto })) }
})

ipcMain.handle('biblia:versiones', () => biblia.listar())
ipcMain.handle('biblia:usarVersion', (_, id) => { biblia.usar(id); indiceBiblia = null })
ipcMain.handle('biblia:renombrarVersion', (_, id, nombre) => biblia.renombrar(id, nombre))
ipcMain.handle('biblia:quitarVersion', (_, id) => { biblia.quitar(id); indiceBiblia = null })
ipcMain.handle('biblia:importarVersion', async () => {
  const r = await dialog.showOpenDialog(ventana, {
    title: 'Agregar una versión de la Biblia', properties: ['openFile'],
    filters: [{ name: 'Biblia en JSON o VPL', extensions: ['json', 'txt'] }]
  })
  if (r.canceled) return null
  try {
    return { id: biblia.importar(r.filePaths[0]) }
  } catch (e) {
    return { error: e instanceof SyntaxError || e instanceof TypeError ? 'No se pudo leer ese archivo.' : e.message }
  }
})

// ===================== HIMNARIO =====================
compartir('himnos:listar', () =>
  sql(`
    SELECT h.id, h.numero, h.titulo, h.tiempos_estado AS estado,
           h.categoria_id AS categoriaId, c.nombre AS categoria
    FROM himnos h LEFT JOIN categorias c ON c.id = h.categoria_id
    ORDER BY h.numero
  `).all())

compartir('himnos:abrir', (_, id) => ({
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
compartir('himnos:buscarLetra', (_, texto) => {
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

ipcMain.handle('himnos:instrumentales', () =>
  sql("SELECT archivo FROM audio_pistas WHERE tipo = 'instrumental'").pluck().all())

// ===================== FAVORITOS E HISTORIAL =====================
// Lo que de verdad salió en la pantalla; repetirlo en el mismo culto no cuenta dos veces
function anotar(registro) {
  if (!registro) return
  const { tipo, id } = registro
  if (sql(`SELECT 1 FROM historial WHERE tipo = ? AND referencia_id = ?
           AND visto_en > datetime('now', 'localtime', '-3 hours')`).get(tipo, id)) return
  sql("INSERT INTO historial (tipo, referencia_id, visto_en) VALUES (?, ?, datetime('now', 'localtime'))").run(tipo, id)
}

compartir('marcas:himnos', () => ({
  favoritos: sql("SELECT referencia_id FROM favoritos WHERE tipo = 'himno'").pluck().all(),
  cantados: sql(`SELECT referencia_id AS id, MAX(visto_en) AS fecha, COUNT(*) AS veces
    FROM historial WHERE tipo = 'himno' GROUP BY referencia_id ORDER BY fecha DESC`).all()
}))
const conCita = (tabla, extra, orden) => `
  SELECT v.id, v.numero AS desde, c.numero AS capitulo, c.libro_id AS libroId, ${extra}
  FROM ${tabla} x JOIN versiculos v ON v.id = x.referencia_id JOIN capitulos c ON c.id = v.capitulo_id
  WHERE x.tipo = 'versiculo' ${orden}`
compartir('marcas:biblia', () => ({
  favoritos: sql(conCita('favoritos', 'CAST(x.nota AS INTEGER) AS hasta', 'ORDER BY c.libro_id, c.numero, v.numero')).all(),
  leidos: sql(conCita('historial', 'MAX(x.visto_en) AS fecha', 'GROUP BY v.id ORDER BY fecha DESC LIMIT 60')).all()
}))
// `nota` guarda hasta qué versículo llega el pasaje
compartir('marcas:alternar', (_, tipo, id, nota = null) => {
  const borrado = sql('DELETE FROM favoritos WHERE tipo = ? AND referencia_id = ? AND nota IS ?').run(tipo, id, nota)
  if (!borrado.changes) sql('INSERT INTO favoritos (tipo, referencia_id, nota) VALUES (?, ?, ?)').run(tipo, id, nota)
})
compartir('marcas:borrarHistorial', (_, tipo) => { sql('DELETE FROM historial WHERE tipo = ?').run(tipo) })

// ===================== FONDOS DE LA BIBLIA =====================
const ES_IMAGEN = /\.(jpe?g|png|webp)$/i
const ANCHO_MAX = 1920
const ANCHO_ANUNCIO = 3840 // las de anuncios se pueden acercar

const listarFondos = async () =>
  (await fs.promises.readdir(DIR_FONDOS).catch(() => [])).filter(f => ES_IMAGEN.test(f) && !f.startsWith('anuncio_')).sort()

ipcMain.handle('fondo:leer', () =>
  leerConfig('fondo_proyector'))
compartir('fondo:listar', listarFondos)
ipcMain.handle('fondo:usar', (_, fondo) => guardarConfig('fondo_proyector', fondo, 'Fondo de los versículos'))

// Copia la imagen a fondos/, reducida si es enorme
async function guardarFondo(origen, base, maximo = ANCHO_MAX) {
  await fs.promises.mkdir(DIR_FONDOS, { recursive: true })
  const img = nativeImage.createFromPath(origen) // vacía si es webp: se copia tal cual
  if (img.isEmpty() && !/\.webp$/i.test(origen)) throw new Error('Imagen dañada')
  if (!img.isEmpty() && img.getSize().width > maximo) {
    const datos = img.resize({ width: maximo, quality: 'good' }).toJPEG(86)
    await fs.promises.writeFile(path.join(DIR_FONDOS, `${base}.jpg`), datos)
    return `${base}.jpg`
  }
  const nombre = base + path.extname(origen).toLowerCase()
  await fs.promises.copyFile(origen, path.join(DIR_FONDOS, nombre))
  return nombre
}

// Las imágenes de los anuncios van aparte: no se ofrecen como fondo
ipcMain.handle('fondo:agregar', async (_, anuncio = false) => {
  const r = await dialog.showOpenDialog(ventana, {
    title: anuncio ? 'Agregar imágenes al culto' : 'Agregar imágenes de fondo',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
  })
  const nuevas = []
  const malas = []
  for (const [i, origen] of (r.canceled ? [] : r.filePaths).entries()) {
    try {
      nuevas.push(await guardarFondo(origen, `${anuncio ? 'anuncio' : 'general'}_${Date.now()}_${i}`, anuncio ? ANCHO_ANUNCIO : ANCHO_MAX))
    } catch {
      malas.push(path.basename(origen))
    }
  }
  if (malas.length) dialog.showErrorBox('No se pudieron usar algunas imágenes', `Están dañadas o no son imágenes:\n${malas.join('\n')}`)
  if (nuevas.length && !anuncio) avisar('fondo:cambio')
  return nuevas
})

compartir('fondo:quitar', async (_, archivo) => {
  if (!(await listarFondos()).includes(archivo)) return false
  return shell.trashItem(path.join(DIR_FONDOS, archivo)).then(() => { avisar('fondo:cambio'); return true }, () => false)
})

// ===================== MÚSICA DE LA CUENTA REGRESIVA =====================
const propia = musica.crear({ dir: rutas.musica, tirar: (ruta) => shell.trashItem(ruta) })
compartir('musica:listar', () => propia.listar())
compartir('musica:quitar', (_, archivo) => propia.quitar(archivo))
ipcMain.handle('musica:agregar', async () => {
  const r = await dialog.showOpenDialog(ventana, {
    title: 'Elegir la música de la cuenta regresiva', properties: ['openFile'], filters: [{ name: 'Audio', extensions: musica.EXTENSIONES }]
  })
  return r.canceled ? null : propia.agregar(r.filePaths[0])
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

// Al arrancar se borran las imágenes de anuncios que ya no están en ninguna lista
async function limpiarAnuncios() {
  const usadas = new Set(sql('SELECT items FROM lista_presentacion').pluck().all().flatMap(i => copia.imagenesDe(JSON.parse(i))))
  for (const f of await fs.promises.readdir(DIR_FONDOS).catch(() => [])) {
    if (f.startsWith('anuncio_') && !usadas.has(f)) await fs.promises.unlink(path.join(DIR_FONDOS, f)).catch(() => {})
  }
}

// ===================== PASAR A OTRA COMPUTADORA =====================
const FILTRO_COPIA = [{ name: 'Copia de Biblia e Himnario', extensions: ['himnario'] }]
let porImportar = null

ipcMain.handle('copia:exportar', async (_, listaId = null) => {
  const nombre = listaId ? sql('SELECT nombre FROM lista_presentacion WHERE id = ?').get(listaId).nombre : `Himnario ${new Date().toLocaleDateString('sv')}`
  const r = await dialog.showSaveDialog(ventana, {
    title: 'Guardar copia', filters: FILTRO_COPIA,
    defaultPath: path.join(app.getPath('documents'), `${nombre.replace(/[<>:"/\\|?*]/g, '-')}.himnario`)
  })
  if (r.canceled) return null
  try {
    return await copias.exportar(r.filePath, listaId)
  } catch {
    return { error: 'No se pudo guardar ahí. Prueba en otra carpeta.' }
  }
})
ipcMain.handle('copia:elegir', async () => {
  const r = await dialog.showOpenDialog(ventana, { title: 'Abrir copia', properties: ['openFile'], filters: FILTRO_COPIA })
  if (r.canceled) return null
  try {
    porImportar = copias.revisar(r.filePaths[0])
    return copias.resumen(porImportar)
  } catch (e) {
    return { error: e.message }
  }
})
ipcMain.handle('copia:aplicar', async (_, preferirArchivo) => {
  try {
    await copias.aplicar(porImportar, preferirArchivo, guardarLaminas)
    porImportar = null
    return {}
  } catch {
    return { error: 'No se pudo importar. No se cambió nada.' }
  }
})

// ===================== VENTANAS =====================
const cargar = (win, hash) =>
  DEV_URL ? win.loadURL(`${DEV_URL}/#${hash}`) : win.loadFile(path.join(__dirname, 'dist', 'index.html'), { hash })

// El video se pide recién cuando el reproductor de YouTube ya está limpio
const limpiarReproductor = (w) => w.webContents.on('frame-created', (_e, { frame }) => {
  frame?.on('dom-ready', () => { if (videos.esReproductor(frame.url)) frame.executeJavaScript(videos.LIMPIEZA).catch(() => {}) })
})

const preferencias = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  backgroundThrottling: false // la letra debe avanzar aunque la ventana quede detrás
}

const avisar = (canal, dato) => {
  if (ventana && !ventana.isDestroyed()) ventana.webContents.send(canal, dato)
}

// La pantalla que se eligió en Opciones, si está conectada. Si no hay: la que NO tiene los controles
function pantallaElegida() {
  const guardada = JSON.parse(leerConfig('pantalla_proyector') ?? 'null')
  if (!guardada) return null
  const todas = screen.getAllDisplays()
  return todas.find(d => d.id === guardada.id) ?? todas.find(d => d.label && d.label === guardada.label) ?? null
}

compartir('proyector:pantallas', () => {
  const propia = ventana && screen.getDisplayMatching(ventana.getBounds()).id
  const elegida = pantallaElegida()?.id ?? null
  return {
    elegida,
    pantallas: screen.getAllDisplays().map((d, i) => ({
      id: d.id, numero: i + 1, nombre: d.label || `Pantalla ${i + 1}`, controles: d.id === propia,
      ancho: Math.round(d.size.width * d.scaleFactor), alto: Math.round(d.size.height * d.scaleFactor)
    }))
  }
})
compartir('proyector:elegirPantalla', (_, id) => {
  const d = screen.getAllDisplays().find(x => x.id === id)
  guardarConfig('pantalla_proyector', JSON.stringify(d ? { id: d.id, label: d.label } : null), 'Pantalla donde se proyecta')
  if (!proyector) return
  proyector.once('closed', () => abrirProyector())
  proyector.close()
})
// Muestra un momento el número de cada pantalla
compartir('proyector:identificar', () => {
  screen.getAllDisplays().forEach((d, i) => {
    const w = new BrowserWindow({
      x: d.bounds.x + 60, y: d.bounds.y + 60, width: 260, height: 260, frame: false, focusable: false, alwaysOnTop: true,
      skipTaskbar: true, resizable: false, backgroundColor: '#d9b36c'
    })
    w.loadURL(`data:text/html,<body style="margin:0;height:100vh;display:grid;place-content:center;font:700 170px Segoe UI;color:%231c160a">${i + 1}`)
    setTimeout(() => { if (!w.isDestroyed()) w.destroy() }, 2500)
  })
})

function abrirProyector() {
  if (proyector) return
  const propia = screen.getDisplayMatching(ventana.getBounds())
  const destino = pantallaElegida() ?? screen.getAllDisplays().find(d => d.id !== propia.id) ?? propia
  proyector = new BrowserWindow({
    ...destino.bounds,
    show: false,
    frame: false,
    backgroundColor: '#000000',
    title: 'Proyector',
    webPreferences: { ...preferencias, autoplayPolicy: 'no-user-gesture-required' } // los videos empiezan solos
  })
  limpiarReproductor(proyector)
  proyector.once('ready-to-show', () => {
    if (!proyector) return
    proyector.setFullScreen(true)
    proyector.show()
    // Con dos pantallas el teclado se queda en los controles
    if (destino.id !== propia.id) ventana?.focus()
  })
  proyector.on('closed', () => {
    proyector = null
    cederInternet()
    avisar('proyector:estado', false)
  })
  cargar(proyector, 'proyector')
  cederInternet()
  avisar('proyector:estado', true)
  anotar(escena.registro)
}

ipcMain.handle('proyector:abrir', abrirProyector)
ipcMain.handle('proyector:cerrar', () => proyector?.close())
ipcMain.handle('proyector:abierto', () => Boolean(proyector))
ipcMain.handle('proyector:escena', () => escena)
ipcMain.on('proyector:enviar', (_, datos) => {
  escena = datos
  cederInternet()
  if (!proyector) return
  proyector.webContents.send('proyector:datos', datos)
  anotar(datos.registro)
})
// Con una sola pantalla el proyector tapa los controles: sus teclas se reenvían
ipcMain.on('proyector:tecla', (_, tecla) => avisar('proyector:tecla', tecla))

// Los controles del video están en la ventana principal; el proyector solo obedece y cuenta por dónde va
ipcMain.on('proyector:video', (_, orden) => proyector?.webContents.send('proyector:video', orden))
ipcMain.on('proyector:video-estado', (_, estado) => avisar('proyector:video-estado', estado))

// Lo que se ve en el proyector, para el celular. Si varios lo piden a la vez, comparten la misma foto
let foto = { en: 0, datos: null }
function fotoDelProyector() {
  if (Date.now() - foto.en < 70) return foto.datos
  const datos = proyector
    ? proyector.webContents.capturePage().then(img => (img.isEmpty() ? null : img.resize({ width: 480, quality: 'good' }).toJPEG(58)), () => null)
    : null
  foto = { en: Date.now(), datos }
  return datos
}

// ===================== VIDEOS =====================
const cederInternet = () => video.ceder(Boolean(buscador || (proyector && escena.youtube)))
compartir('videos:estado', () => video.estado())
compartir('videos:revisar', () => { video.revisar() })
compartir('videos:consultar', (_, texto) => video.consultar(texto))
compartir('videos:explorar', (_, que) => video.explorar(que))
compartir('videos:guardar', (_, texto) => video.guardar(texto))
compartir('videos:quitarGuardado', (_, id) => video.quitarGuardado(id))
compartir('videos:auto', (_, si) => video.ponerAuto(si))
compartir('videos:caducar', (_, archivo, si) => video.caducar(archivo, si))
ipcMain.handle('videos:agregar', async (_, serie = null) => {
  const r = await dialog.showOpenDialog(ventana, {
    title: 'Agregar un video', properties: ['openFile'], filters: [{ name: 'Videos', extensions: videos.EXTENSIONES }]
  })
  return r.canceled ? null : video.agregar(r.filePaths[0], serie)
})
compartir('videos:quitarArchivo', async (_, archivo) => {
  const ruta = video.rutaDe(archivo)
  if (!ruta) return true
  const fuera = await shell.trashItem(ruta).then(() => true, () => !fs.existsSync(ruta))
  if (fuera) video.olvidar(archivo)
  return fuera
})

// YouTube en una ventana aparte, solo para buscar: al tocar un video o una lista se cierra y pasa a la app
ipcMain.handle('videos:buscar', (_, texto = '') => {
  const url = texto ? `https://www.youtube.com/results?search_query=${encodeURIComponent(texto)}` : 'https://www.youtube.com/'
  if (buscador) { buscador.loadURL(url).catch(() => {}); return buscador.focus() }
  const b = ventana.getBounds()
  buscador = new BrowserWindow({
    x: b.x + 40, y: b.y + 40, width: Math.max(900, b.width - 80), height: Math.max(560, b.height - 80), parent: ventana,
    title: 'Elige un video de YouTube', backgroundColor: '#0f0f0f', minimizable: false,
    webPreferences: { partition: 'persist:youtube', contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  const { webContents } = buscador
  webContents.setAudioMuted(true) // que no se oiga en el culto
  webContents.session.setPermissionRequestHandler((_w, _p, responder) => responder(false))
  buscador.on('page-title-updated', e => e.preventDefault())
  cederInternet()
  buscador.on('closed', () => { buscador = null; cederInternet() })
  const elegir = (destino) => {
    const elegido = videos.leerEleccion(destino)
    if (!elegido || !buscador) return false
    avisar('videos:elegido', elegido)
    buscador.destroy()
    return true
  }
  webContents.on('dom-ready', () => webContents.executeJavaScript(videos.CLICS).catch(() => {}))
  webContents.on('will-navigate', (e) => {
    if (elegir(e.url) || !/^https:\/\/([\w-]+\.)*(youtube|google)\.[a-z.]+\//.test(e.url)) e.preventDefault()
  })
  webContents.on('did-navigate-in-page', (_e, destino) => elegir(destino))
  webContents.setWindowOpenHandler(({ url: destino }) => { elegir(destino); return { action: 'deny' } })
  buscador.loadURL(url).catch(() => {})
})

// ===================== CONTROL DESDE EL CELULAR =====================
function iniciarControl() {
  let clave = leerConfig('control_clave')
  if (!clave) guardarConfig('control_clave', clave = remoto.nuevaClave(), 'Clave del control desde el celular')
  control = remoto.crear({
    clave, rutas, consultas: compartidas, dirApp: path.join(__dirname, 'dist'),
    alOrdenar: (orden) => avisar('remoto:orden', orden),
    alConectar: (n) => avisar('remoto:conectados', n),
    alCambiar: () => avisar('remoto:info', infoControl()),
    vista: fotoDelProyector,
    recibirVideo: (d, trozo) => video.recibir(d, trozo),
    guardarImagen: async (datos, esFondo) => {
      const img = nativeImage.createFromBuffer(datos)
      if (img.isEmpty()) return null
      const maximo = esFondo ? ANCHO_MAX : ANCHO_ANUNCIO
      const chica = img.getSize().width > maximo ? img.resize({ width: maximo, quality: 'good' }) : img
      const nombre = `${esFondo ? 'general' : 'anuncio'}_${Date.now()}_0.jpg`
      await fs.promises.mkdir(DIR_FONDOS, { recursive: true })
      await fs.promises.writeFile(path.join(DIR_FONDOS, nombre), chica.toJPEG(86))
      if (esFondo) avisar('fondo:cambio')
      return nombre
    }
  })
  // El secreto define la dirección fija de esta computadora
  let secreto = leerConfig('sala_secreto')
  if (!secreto) guardarConfig('sala_secreto', secreto = internet.nuevoSecreto(), 'Identifica a esta computadora en el puente de internet')
  puente = internet.crear({
    servidor: process.env.APP_PUENTE || PUENTE, secreto, puerto: remoto.PUERTO, alCambiar: () => avisar('remoto:info', infoControl())
  })
  if (leerConfig('control_activo') === 'si') encenderControl()
}
// La clave va después del #: el navegador no la manda al pedir la página
function infoControl() {
  const { fase, url } = puente.info()
  const local = control.info()
  return { ...local, internet: { fase, url: fase !== 'apagado' ? url + local.clave : null } }
}
async function encenderControl() {
  if ((await control.encender()).activo) puente.encender()
  return infoControl()
}
ipcMain.handle('remoto:info', infoControl)
ipcMain.handle('remoto:renovar', () => {
  const clave = remoto.nuevaClave()
  guardarConfig('control_clave', clave, 'Clave del control desde el celular')
  control.cambiarClave(clave)
  return infoControl()
})
ipcMain.handle('remoto:activar', async (_, si) => {
  if (!si) { puente.apagar(); control.apagar() }
  const r = si ? await encenderControl() : infoControl()
  guardarConfig('control_activo', r.activo ? 'si' : 'no', 'Encender el control del celular al abrir la app')
  return r
})
ipcMain.on('remoto:estado', (_, estado) => control?.poner(estado))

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
  limpiarReproductor(ventana) // la música de la cuenta puede venir de YouTube
  ventana.on('closed', () => {
    ventana = null
    proyector?.close()
  })
  // La vista en vivo de la app copia la ventana del proyector, nunca otra cosa de la pantalla
  ventana.webContents.session.setDisplayMediaRequestHandler((_p, responder) => {
    try { responder(proyector ? { video: proyector.webContents.mainFrame } : {}) } catch { /* sin proyector no hay qué copiar */ }
  })
  cargar(ventana, '')
}

// ===================== ARCHIVOS (media://audio/, lamina/, fondo/, video/ y musica/) =====================
protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { secure: true, standard: true, stream: true, supportFetchAPI: true } }
])

const TIPOS = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm'
}

// Entrega el archivo por partes (Range): saltar de estrofa no obliga a leerlo entero
async function servirArchivo(req) {
  const url = new URL(req.url)
  const raiz = { audio: rutas.audio, lamina: rutas.laminas, fondo: rutas.fondos, video: rutas.videos, musica: rutas.musica }[url.hostname]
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
    biblia = biblias.crear(db)
    copias = copia.crear(db, rutas)
    video = videos.crear({
      dir: rutas.videos, guardarMusica: propia.guardar, avisar: (e) => avisar('videos:estado', e),
      leer: () => leerConfig('videos'), guardar: (v) => { if (db.open) guardarConfig('videos', v, 'Videos guardados y descargados') }
    })
    video.iniciar()
    iniciarControl()
    limpiarAnuncios()
    actualizar.iniciar(avisar, compartir)
    listo = true
    protocol.handle('media', servirArchivo)
    crearVentana()
  })
  app.on('window-all-closed', () => { if (listo) app.quit() })
  app.on('quit', () => { puente?.apagar(); db?.close() })
}
