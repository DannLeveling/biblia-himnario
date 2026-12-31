// Videos: los de cada sábado (Probad y Ved, Adoración Infantil), los guardados de YouTube y los archivos propios.
// Solo se descarga lo que la iglesia publica para descargar. YouTube se reproduce en su propio reproductor
const { net } = require('electron')
const http = require('http')
const path = require('path')
const { esAudio } = require('./musica')
const fs = require('fs')

const SERIES = {
  probad: { nombre: 'Probad y Ved', canal: 'UCrpQvEe2VuTlXGpAgPC-BAg', es: /probad y ved/i },
  infantil: { nombre: 'Adoración Infantil', canal: 'UCYkNYOSptxPE6ggRx2TWCBQ', es: /adoraci[oó]n/i }
}
const OFICIAL = 'https://www.adventistas.org/es/mayordomiacristiana/proyecto/probad-y-ved/'
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const EXTENSIONES = ['mp4', 'm4v', 'mov', 'webm']
const SUBIDA_MAX = 4e9
const MINUTO = 60000

const aTexto = (d) => d.toLocaleDateString('sv')
const masDias = (fecha, n) => { const d = new Date(`${fecha}T12:00`); d.setDate(d.getDate() + n); return aTexto(d) }
const sabadoDesde = (d) => masDias(aTexto(d), 6 - d.getDay()) // hoy, si es sábado

// «Probad y Ved 2027 (02/Ene)» y «26 de #diciembre de #2026» → 2027-01-02 y 2026-12-26
function leerFecha(titulo) {
  const t = titulo.toLowerCase().replaceAll('#', '')
  const dia = /(\d{1,2})\s*(?:\/|de\s)\s*(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)/.exec(t)
  const anio = /\b20\d\d\b/.exec(t)
  if (!dia || !anio) return null
  const mes = MESES.indexOf(dia[2].replace('set', 'sep')) + 1
  return `${anio[0]}-${String(mes).padStart(2, '0')}-${dia[1].padStart(2, '0')}`
}

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const limpiar = (t) => t.replace(/&(?:#(\d+)|(\w+));/g, (todo, n, e) => (n ? String.fromCodePoint(n) : ENTIDADES[e] ?? todo)).trim()

// Sin emojis, almohadillas ni barras sueltas
const ordenar = (t) => t.replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200D|\uFE0F|#/gu, '').replace(/\s+/g, ' ').replace(/^[\s|]+|[\s|]+$/g, '') || t

// Acepta el enlace en cualquiera de sus formas, o solo el código
function leerId(texto) {
  const t = String(texto ?? '').trim()
  if (/^[\w-]{11}$/.test(t)) return t
  return /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/.exec(t)?.[1] ?? null
}

// Lista de reproducción de un enlace: { lista, v }. Las que empiezan con RD son mezclas que arma YouTube
function leerLista(texto) {
  const t = String(texto ?? '').trim()
  const lista = /^https?:\/\/([\w-]+\.)*youtu(\.be|be\.com)\//.test(t) && /[?&]list=([\w-]{2,80})/.exec(t)?.[1]
  return lista ? { lista, v: leerId(t) } : null
}

// Lo que se tocó en la ventana de YouTube. Casi todos los videos traen ahora una mezcla automática en su enlace
// (list=RD…): eso sigue siendo un video. Solo es lista si se abre una lista de verdad
function leerEleccion(url) {
  const id = leerId(url)
  const lista = leerLista(url)
  if (lista && /\/playlist\?/.test(url)) return { lista: lista.lista, v: /[?&]v=([\w-]{11})(?![\w-])/.exec(url)?.[1] ?? null }
  if (lista && id && !lista.lista.startsWith('RD') && !/[?&]index=/.test(url)) return lista
  return id ? { id } : null
}
// En la ventana de YouTube la tarjeta dice qué es: la de una lista o mezcla muestra varias imágenes apiladas
const CLICS = `addEventListener('click', e => {
  const a = e.target.closest?.('a[href]')
  const u = a && new URL(a.href)
  if (!u || u.pathname !== '/watch') return
  const v = u.searchParams.get('v'), l = u.searchParams.get('list')
  const es = 'yt-lockup-view-model, ytd-video-renderer, ytd-rich-item-renderer, ytd-radio-renderer, ytd-playlist-renderer, ytd-compact-radio-renderer, ytd-compact-playlist-renderer'
  // Al pasar el mouse, una vista previa tapa la tarjeta: se busca debajo
  const tarjeta = a.closest(es) ?? document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest(es)).find(Boolean)
  const esLista = l && tarjeta && (/RADIO|PLAYLIST/.test(tarjeta.tagName) || tarjeta.querySelector('yt-collection-thumbnail-view-model, yt-collections-stack'))
  if (!v && !esLista) return
  e.preventDefault()
  e.stopImmediatePropagation()
  location.href = esLista ? '/playlist?list=' + l + (v ? '&v=' + v : '') : '/watch?v=' + v
}, true)`

// Las páginas de YouTube traen sus datos en un JSON; de ahí salen los resultados y las listas
const leerPagina = (html) => {
  const m = /var ytInitialData = (\{.*?\});<\/script>/s.exec(html)
  return m ? JSON.parse(m[1]) : null
}
const texto = (t) => ordenar(t?.simpleText ?? t?.content ?? t?.runs?.map(r => r.text).join('') ?? '')
const ficha = (v) => ({ id: v.videoId, titulo: texto(v.title), canal: texto(v.shortBylineText ?? v.longBylineText), dur: texto(v.lengthText) })
function leerResultados(datos) {
  const items = []
  const mirar = (x) => {
    if (!x || typeof x !== 'object') return
    if (x.videoRenderer?.videoId) return items.push(ficha(x.videoRenderer))
    const l = x.lockupViewModel
    const m = l?.metadata?.lockupMetadataViewModel
    if (m && /PLAYLIST|VIDEO/.test(l.contentType)) {
      const canal = texto(m.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text)
      const v = /"videoId":"([\w-]{11})"/.exec(JSON.stringify(l))?.[1] ?? null
      return items.push(l.contentType.includes('PLAYLIST') ? { lista: l.contentId, v, titulo: texto(m.title), canal } : { id: l.contentId, titulo: texto(m.title), canal, dur: '' })
    }
    Object.values(x).forEach(mirar)
  }
  mirar(datos)
  const vistos = new Set()
  return items.filter(i => i.titulo && !vistos.has(i.id ?? i.lista) && vistos.add(i.id ?? i.lista))
}

// Se ejecuta dentro del reproductor de YouTube, solo en el proyector: quita la capa de botones, títulos y subtítulos,
// y los anuncios de la respuesta antes de que el reproductor la lea, como hacen los navegadores con bloqueador
const LIMPIEZA = `(() => {
  const s = document.createElement('style')
  s.textContent = '#player-controls,#movie_player>:not(.html5-video-container){display:none!important}'
  document.head.append(s)
  const quitar = (o) => {
    for (const r of [o, o?.playerResponse]) if (r?.videoDetails || r?.playabilityStatus) for (const k of ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams']) delete r[k]
    return o
  }
  const leer = JSON.parse
  JSON.parse = function (...a) { return quitar(leer.apply(this, a)) }
  const json = Response.prototype.json
  Response.prototype.json = function () { return json.call(this).then(quitar) }
})()`
const esReproductor = (url) => /^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//.test(url)

// El reproductor necesita una página http propia: YouTube no acepta que lo abra un archivo.
// La franja del título y del logo queda fuera de la pantalla; el video se ve completo
const PAGINA = `<!doctype html><meta charset="utf-8"><meta name="referrer" content="strict-origin-when-cross-origin">
<style>body{margin:0;background:#000;overflow:hidden}iframe{position:fixed;top:-130px;left:50%;transform:translateX(-50%);width:min(100vw,177.78vh);height:calc(100vh + 260px);border:0}</style>
<div id="p"></div><script>
const q=new URLSearchParams(location.search),decir=d=>parent.postMessage(d,'*');let y
const fases={'-1':'cargando',0:'fin',1:'sonando',2:'pausa',3:'cargando',5:'cargando'}
const contar=()=>decir({fase:fases[y.getPlayerState()],pos:y.getCurrentTime()||0,dur:y.getDuration()||0})
function onYouTubeIframeAPIReady(){y=new YT.Player('p',{playerVars:{autoplay:1,controls:0,disablekb:1,fs:0,rel:0,iv_load_policy:3,playsinline:1,hl:'es',origin:location.origin},
events:{onReady(){y.setVolume(q.get('volumen')*100);setTimeout(()=>{y.loadVideoById(q.get('v'));setInterval(contar,250)},150)},onStateChange:contar,onError(e){decir({error:e.data})}}})}
addEventListener('message',e=>{if(e.source!==parent||!y?.playVideo)return;const{hacer,valor}=e.data
if(hacer==='seguir')y.playVideo();if(hacer==='pausar')y.pauseVideo();if(hacer==='ir')y.seekTo(valor,true);if(hacer==='volumen')y.setVolume(valor*100)})
</script><script src="https://www.youtube.com/iframe_api" onerror="decir({error:'red'})"></script>`

function crear({ dir, leer, guardar, avisar, guardarMusica }) {
  const datos = { guardados: [], archivos: [], canales: {}, enlaces: {}, auto: true, ...JSON.parse(leer() ?? '{}') }
  const bajando = {} // fecha: { fase, porciento, error }
  let sinRed = false
  let enCurso = null
  let corte = null // detiene la descarga
  let enEspera = false // se está usando YouTube: la descarga le deja todo el internet
  let puerto = null

  const anotar = () => { guardar(JSON.stringify(datos)); avisar(estado()) }
  const archivoDe = (serie, fecha) => datos.archivos.find(a => a.serie === serie && a.fecha === fecha)
  const publicado = (serie, fecha) => datos.canales[serie]?.find(v => v.fecha === fecha)

  function estado() {
    const sabado = sabadoDesde(new Date())
    return {
      sabado, auto: datos.auto, sinRed, revisando: Boolean(enCurso), puerto,
      semana: Object.entries(SERIES).map(([serie, { nombre }]) => {
        const v = publicado(serie, sabado)
        const a = archivoDe(serie, sabado)
        return { serie, nombre, fecha: sabado, titulo: v?.titulo ?? a?.titulo ?? null, yt: v?.id ?? null, archivo: a?.archivo ?? null, ...(serie === 'probad' && !a && bajando[sabado]) }
      }),
      guardados: datos.guardados,
      archivos: datos.archivos
    }
  }

  // Se borra solo lo que ya pasó de fecha. Si está abierto, Windows no deja: se intenta después
  async function borrarVencidos() {
    const hoy = aTexto(new Date())
    const quedan = []
    for (const a of datos.archivos) {
      const ruta = path.join(dir, a.archivo)
      const vencido = a.fecha && a.fecha < hoy
      const fuera = vencido ? await fs.promises.unlink(ruta).then(() => true, e => e.code === 'ENOENT') : !fs.existsSync(ruta)
      if (!fuera) quedan.push(a)
    }
    // Descargas a medias de sábados que ya pasaron, y videos que un celular no terminó de mandar
    for (const f of await fs.promises.readdir(dir).catch(() => [])) {
      const fecha = /^probad-(\d{4}-\d\d-\d\d)\.mp4\.parte$/.exec(f)?.[1]
      if (fecha && fecha < hoy) await fs.promises.unlink(path.join(dir, f)).catch(() => {})
      if (/^subida_\w+\.parte$/.test(f)) {
        const s = await fs.promises.stat(path.join(dir, f)).catch(() => null)
        if (s && Date.now() - s.mtimeMs > 24 * 60 * MINUTO) await fs.promises.unlink(path.join(dir, f)).catch(() => {})
      }
    }
    if (quedan.length !== datos.archivos.length) { datos.archivos = quedan; anotar() }
  }

  const pedirTexto = async (url) => {
    const r = await net.fetch(url, { signal: AbortSignal.timeout(20000) })
    if (!r.ok) throw new Error(`${r.status}`)
    return r.text()
  }

  async function leerCanales() {
    const desde = masDias(aTexto(new Date()), -7)
    await Promise.all(Object.entries(SERIES).map(async ([serie, { canal, es }]) => {
      const xml = await pedirTexto(`https://www.youtube.com/feeds/videos.xml?channel_id=${canal}`)
      const nuevos = xml.split('<entry>').slice(1).flatMap(e => {
        const id = /<yt:videoId>([\w-]{11})</.exec(e)?.[1]
        const titulo = limpiar(/<title>([^<]*)/.exec(e)?.[1] ?? '')
        const fecha = leerFecha(titulo)
        return id && fecha && es.test(titulo) ? [{ id, fecha, titulo: ordenar(titulo) }] : []
      })
      const ya = new Set(nuevos.map(v => v.fecha))
      datos.canales[serie] = [...nuevos, ...(datos.canales[serie] ?? []).filter(v => !ya.has(v.fecha))].filter(v => v.fecha >= desde)
    }))
  }

  // La página del proyecto lleva a la del trimestre, y ahí cada video trae su fecha: 01-02-27_preciosa-palabra.mp4
  async function buscarEnlaces() {
    const paginas = new Set((await pedirTexto(OFICIAL)).match(/https:\/\/downloads\.adventistas\.org\/es\/[^"'\s<>]*probad-y-ved[^"'\s<>]*/g) ?? [])
    const hoy = aTexto(new Date())
    const enlaces = Object.fromEntries(Object.entries(datos.enlaces).filter(([f]) => f >= hoy))
    for (const p of [...paginas].slice(0, 4)) {
      const html = await pedirTexto(p).catch(() => '')
      for (const [url, mes, dia, anio] of html.matchAll(/https:\/\/[^"'\s<>]+\/(\d\d)-(\d\d)-(\d\d)_[^"'\s<>/]+\.mp4/g)) {
        if (`20${anio}-${mes}-${dia}` >= hoy) enlaces[`20${anio}-${mes}-${dia}`] = url
      }
    }
    datos.enlaces = enlaces
  }

  // Si se corta, la próxima vez sigue donde quedó
  async function bajar(fecha, url) {
    const archivo = `probad-${fecha}.mp4`
    const parte = path.join(dir, `${archivo}.parte`)
    await fs.promises.mkdir(dir, { recursive: true })
    const desde = (await fs.promises.stat(parte).catch(() => null))?.size ?? 0
    corte = new AbortController()
    const mio = corte
    let limite = setTimeout(() => mio.abort(), MINUTO)
    let salida = null
    try {
      const r = await net.fetch(url, { headers: desde ? { Range: `bytes=${desde}-` } : {}, signal: mio.signal })
      if (r.status === 416) await fs.promises.unlink(parte)
      if (!r.ok) throw new Error(`${r.status}`)
      let hecho = r.status === 206 ? desde : 0
      const total = hecho + Number(r.headers.get('content-length'))
      const disco = await fs.promises.statfs(dir)
      if (disco.bavail * disco.bsize < total - hecho + 500e6) throw new Error('espacio')
      salida = await fs.promises.open(parte, hecho ? 'a' : 'w')
      let ultimo = 0
      for await (const trozo of r.body) {
        clearTimeout(limite)
        limite = setTimeout(() => mio.abort(), MINUTO)
        await salida.write(trozo)
        hecho += trozo.length
        if (Date.now() - ultimo > 500) {
          ultimo = Date.now()
          bajando[fecha] = { fase: 'bajando', porciento: Math.floor(hecho / total * 100) }
          avisar(estado())
        }
      }
      if (hecho !== total) throw new Error('incompleto')
      await salida.close()
      salida = null
      const f = await fs.promises.open(parte)
      const { buffer } = await f.read(Buffer.alloc(12), 0, 12, 0).finally(() => f.close())
      if (buffer.toString('latin1', 4, 8) !== 'ftyp') { await fs.promises.unlink(parte); throw new Error('no es un video') }
      await fs.promises.rename(parte, path.join(dir, archivo))
      delete bajando[fecha]
      const nombre = publicado('probad', fecha)?.titulo ?? path.basename(url, '.mp4').slice(9).replaceAll('-', ' ').replace(/^./, l => l.toUpperCase())
      datos.archivos.push({ archivo, titulo: nombre, fecha, serie: 'probad' })
      anotar()
    } finally {
      clearTimeout(limite)
      await salida?.close().catch(() => {})
    }
  }

  async function trabajar() {
    await borrarVencidos()
    try {
      await leerCanales()
      sinRed = false
    } catch { sinRed = true }
    anotar()
    if (!datos.auto || sinRed) return
    // El sábado ya se deja listo también el siguiente: hay computadoras que solo se abren ese día
    const sabado = sabadoDesde(new Date())
    const fechas = [sabado, ...(sabado === aTexto(new Date()) ? [masDias(sabado, 7)] : [])].filter(f => !archivoDe('probad', f))
    if (!fechas.length) return
    if (fechas.some(f => !datos.enlaces[f])) await buscarEnlaces().catch(() => {})
    for (const f of fechas) {
      if (!datos.auto) return
      if (enEspera) { bajando[f] = { fase: 'espera' }; continue }
      if (!datos.enlaces[f]) { bajando[f] = { fase: 'sin-descarga' }; continue }
      bajando[f] = { fase: 'bajando', porciento: 0 }
      avisar(estado())
      try {
        await bajar(f, datos.enlaces[f])
      } catch (e) {
        bajando[f] = enEspera ? { fase: 'espera' } : datos.auto ? { fase: 'error', error: e.message === 'espacio' ? 'No hay espacio en el disco' : 'La descarga se cortó; se intentará de nuevo' } : undefined
        if (/^4\d\d$/.test(e.message)) delete datos.enlaces[f] // quizá cambió de dirección
      }
    }
  }
  const revisar = () => {
    enCurso ??= trabajar().catch(() => {}).finally(() => { enCurso = null; anotar() })
    return enCurso
  }

  // Título del video y si su dueño permite mostrarlo fuera de YouTube
  async function consultar(texto) {
    const id = leerId(texto)
    if (!id) return { error: 'Ese enlace no es de un video de YouTube.' }
    const conocido = datos.guardados.find(g => g.id === id)
    if (conocido) return conocido
    try {
      const r = await net.fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(12000) })
      if (r.status === 401 || r.status === 403) return { error: 'El dueño de ese video no permite verlo fuera de YouTube.' }
      if (!r.ok) return { error: 'No se encontró ese video.' }
      const v = await r.json()
      return { id, titulo: ordenar(String(v.title)), canal: String(v.author_name) }
    } catch {
      return { error: 'No hay conexión con YouTube.' }
    }
  }

  const pedirPagina = async (ruta) => leerPagina(await pedirTexto(`https://www.youtube.com/${ruta}&hl=es`))

  // YouTube muestra hasta 200 videos alrededor del que se pide: se avanza desde el último hasta que no salgan nuevos
  async function abrirLista({ lista, v }) {
    const mezcla = lista.startsWith('RD')
    let titulo = ''
    let desde = v
    if (!mezcla) {
      const p = await pedirPagina(`playlist?list=${lista}`)
      titulo = p?.metadata?.playlistMetadataRenderer?.title ?? ''
      desde = leerResultados(p)[0]?.id ?? v
    } else if (!desde && lista.length === 13) desde = lista.slice(2)
    const items = new Map()
    for (let n = 0; desde && n < (mezcla ? 1 : 6); n++) {
      const panel = (await pedirPagina(`watch?v=${desde}&list=${lista}`))?.contents?.twoColumnWatchNextResults?.playlist?.playlist
      const antes = items.size
      titulo ||= panel?.title ?? ''
      for (const { playlistPanelVideoRenderer: r } of panel?.contents ?? []) if (r?.videoId && r.lengthText) items.set(r.videoId, ficha(r))
      if (items.size === antes || items.size < 190) break
      desde = [...items.keys()].at(-1)
    }
    return items.size ? { titulo: ordenar(titulo) || 'Lista', items: [...items.values()] } : { error: 'Esa lista es privada o ya no está en YouTube.' }
  }

  // Busca en YouTube o abre una lista, para elegir desde la app o el celular
  async function explorar({ texto: t, lista, v } = {}) {
    try {
      const l = lista ? leerLista(`https://www.youtube.com/watch?list=${lista}${v ? `&v=${v}` : ''}`) : leerLista(t)
      if (l) return await abrirLista(l)
      const buscado = String(t ?? '').trim().slice(0, 120)
      if (!buscado) return { error: 'Escribe qué quieres buscar.' }
      const items = leerResultados(await pedirPagina(`results?search_query=${encodeURIComponent(buscado)}`))
      return items.length ? { titulo: `Resultados de «${buscado}»`, items } : { error: 'No se encontró nada con esas palabras.' }
    } catch (e) {
      if (/^4\d\d$/.test(e.message)) return { error: 'Esa lista es privada o ya no está en YouTube.' }
      return { error: 'No hay conexión con YouTube.' }
    }
  }

  // Un video, o un audio para la cuenta regresiva, que manda el celular por partes: si una no llega, se repite solo esa
  const terminadas = new Map()
  async function recibir({ id, desde, total, nombre, caduca, serie }, trozo) {
    if (!/^[a-z0-9]{6,24}$/.test(id) || !(desde >= 0) || !(total > 0)) return { error: 'No se pudo recibir ese video.' }
    if (terminadas.has(id)) return { listo: terminadas.get(id) }
    const ext = path.extname(nombre).toLowerCase()
    const esMusica = serie === 'musica'
    if (esMusica && !esAudio(nombre)) return { error: 'Ese archivo no es de audio. Tiene que ser MP3, M4A, WAV u OGG.' }
    if (!esMusica && !EXTENSIONES.includes(ext.slice(1))) return { error: 'Ese tipo de video no se puede usar. Tiene que ser MP4, MOV o WEBM.' }
    if (total > SUBIDA_MAX) return { error: 'Ese video es muy grande. El máximo es 4 GB.' }
    const parte = path.join(dir, `subida_${id}.parte`)
    await fs.promises.mkdir(dir, { recursive: true })
    const hecho = desde ? (await fs.promises.stat(parte).catch(() => null))?.size ?? 0 : 0
    if (desde > hecho) return { recibido: hecho }
    if (!desde) {
      const disco = await fs.promises.statfs(dir)
      if (disco.bavail * disco.bsize < total + 500e6) return { error: 'No hay espacio en el disco de la computadora.' }
      const tipo = trozo.toString('latin1', 4, 8)
      if (!esMusica && (ext === '.webm' ? trozo.readUInt32BE(0) !== 0x1A45DFA3 : !['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(tipo))) return { error: 'Ese archivo no es un video.' }
    }
    const f = await fs.promises.open(parte, desde ? 'r+' : 'w')
    try { await f.write(trozo, 0, trozo.length, desde) } finally { await f.close() }
    if (desde + trozo.length < total) return { recibido: desde + trozo.length }
    if (esMusica) {
      const listo = await guardarMusica(nombre, destino => fs.promises.rename(parte, destino))
      terminadas.set(id, listo)
      return { listo }
    }
    const archivo = `archivo_${Date.now()}${ext}`
    await fs.promises.rename(parte, path.join(dir, archivo))
    const nuevo = { archivo, titulo: path.basename(nombre, path.extname(nombre)).slice(0, 120) || 'Video del celular', fecha: caduca || serie ? sabadoDesde(new Date()) : null, serie: serie === 'infantil' ? serie : null }
    terminadas.set(id, nuevo)
    datos.archivos.push(nuevo)
    anotar()
    return { listo: nuevo }
  }

  return {
    estado, revisar, consultar, explorar, recibir,
    iniciar() {
      const s = http.createServer((req, res) => {
        res.writeHead(req.url.startsWith('/?') ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(req.url.startsWith('/?') ? PAGINA : '')
      })
      s.on('error', () => {})
      s.listen(0, '127.0.0.1', () => { puerto = s.address().port; avisar(estado()) })
      s.unref()
      setTimeout(revisar, 6000)
      setInterval(revisar, 30 * MINUTO).unref()
    },
    async guardar(texto) {
      const v = await consultar(texto)
      if (v.error) return v
      datos.guardados = [v, ...datos.guardados.filter(g => g.id !== v.id)]
      anotar()
      return v
    },
    ceder(si) {
      if (si === enEspera) return
      enEspera = si
      if (si) corte?.abort()
      else if (enCurso) enCurso.then(revisar)
      else revisar()
    },
    quitarGuardado(id) { datos.guardados = datos.guardados.filter(g => g.id !== id); anotar() },
    ponerAuto(si) {
      datos.auto = Boolean(si)
      if (si) revisar()
      else { corte?.abort(); for (const f of Object.keys(bajando)) delete bajando[f] }
      anotar()
    },
    // Copia el video a la app. Con `serie` reemplaza al de este sábado y se borra al pasar la fecha
    async agregar(origen, serie = null) {
      const ext = path.extname(origen).toLowerCase()
      const fecha = serie ? sabadoDesde(new Date()) : null
      const archivo = `archivo_${Date.now()}${ext}`
      await fs.promises.mkdir(dir, { recursive: true })
      const parte = path.join(dir, `${archivo}.parte`)
      try {
        await fs.promises.copyFile(origen, parte)
        await fs.promises.rename(parte, path.join(dir, archivo))
      } catch (e) {
        await fs.promises.unlink(parte).catch(() => {})
        return { error: e.code === 'ENOSPC' ? 'No hay espacio en el disco.' : 'No se pudo copiar ese video.' }
      }
      const nuevo = { archivo, titulo: path.basename(origen, path.extname(origen)), fecha, serie }
      datos.archivos.push(nuevo)
      anotar()
      return nuevo
    },
    caducar(archivo, si) {
      datos.archivos = datos.archivos.map(a => (a.archivo === archivo ? { ...a, fecha: si ? sabadoDesde(new Date()) : null } : a))
      anotar()
    },
    rutaDe: (archivo) => (datos.archivos.some(a => a.archivo === archivo) ? path.join(dir, archivo) : null),
    olvidar(archivo) { datos.archivos = datos.archivos.filter(a => a.archivo !== archivo); anotar() }
  }
}

module.exports = { CLICS, LIMPIEZA, leerEleccion, esReproductor, crear, leerFecha, leerId, leerLista, ordenar, sabadoDesde, EXTENSIONES }
