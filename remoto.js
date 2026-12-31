// App del celular: la PC la entrega, por el wifi o por internet, y recibe sus órdenes. Apagado hasta activarlo en Opciones
const http = require('http')
const os = require('os')
const dgram = require('dgram')
const path = require('path')
const fs = require('fs')
const { randomBytes, timingSafeEqual } = require('crypto')

const PUERTO = 8642
const ESPERA = 10000
const MB = 1024 * 1024
const VIRTUAL = /vethernet|virtual|vmware|vmnet|wsl|docker|loopback|bluetooth|vpn|tailscale|zerotier|hamachi|radmin|wireguard|openvpn/i
// Windows suele llamar "Ethernet 2" a las redes de VirtualBox, VMware o Hyper-V: su MAC las delata
const MAC_VIRTUAL = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:1c:14|00:15:5d|00:ff:)/i
const WIFI = /wi-?fi|wlan|inal[aá]mbric|wireless/i
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml'
}
// Sin start_url: el acceso directo guarda la dirección completa, con la clave
const BASE = /^\/s\/[0-9a-f]{32}\/$/
const MANIFIESTO = JSON.stringify({
  name: 'Biblia e Himnario', short_name: 'Himnario', display: 'fullscreen', orientation: 'landscape',
  background_color: '#15171c', theme_color: '#15171c', icons: [{ src: './icono.png', sizes: '256x256', type: 'image/png' }]
})

// La IP con la que esta PC sale a la red. Conectar un socket UDP no manda nada: solo consulta las rutas
const ipDeSalida = () => new Promise(resolve => {
  const s = dgram.createSocket('udp4')
  const fin = (ip) => { s.close(); resolve(ip) }
  s.once('error', () => fin(null))
  s.connect(53, '1.1.1.1', (e) => fin(e ? null : s.address().address))
})

// La red del wifi o del cable, nunca una virtual si hay otra: el celular no llega a esas
function elegirIp(interfaces, salida) {
  const puntos = (r) => (r.virtual ? 0 : 8) + (r.ip === salida ? 4 : 0) + (WIFI.test(r.nombre) ? 2 : 0) + (r.ip.startsWith('192.168.') ? 1 : 0)
  return Object.entries(interfaces)
    .flatMap(([nombre, redes]) => redes.filter(r => r.family === 'IPv4' && !r.internal && !r.address.startsWith('169.254.'))
      .map(r => ({ nombre, ip: r.address, virtual: VIRTUAL.test(nombre) || MAC_VIRTUAL.test(r.mac) })))
    .sort((a, b) => puntos(b) - puntos(a))[0]?.ip ?? null
}

// `consultas`: funciones que el celular puede llamar; `alOrdenar`: lo demás lo atiende la ventana de la app
function crear({ clave: inicial, dirApp, rutas, consultas, alOrdenar, guardarImagen, vista, recibirVideo, alConectar, alCambiar }) {
  let clave = inicial
  let servidor = null
  let error = null
  let version = 0
  let aviso = null
  let ip = null
  const arranque = randomBytes(4).toString('hex')
  const estado = {} // parte: { valor, version }
  const esperas = new Set()
  const celulares = new Map()

  const esClave = (dada) => {
    const a = Buffer.from(String(dada ?? ''))
    const b = Buffer.from(clave)
    return a.length === b.length && timingSafeEqual(a, b)
  }
  const galleta = (req) => /(?:^|; )clave=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]

  const leerCuerpo = (req, maximo) => new Promise((resolve, reject) => {
    const partes = []
    let total = 0
    req.on('data', d => {
      total += d.length
      if (total > maximo) { reject(new Error('Muy grande')); req.destroy() } else partes.push(d)
    })
    req.on('end', () => resolve(Buffer.concat(partes)))
    req.on('error', reject)
  })

  async function enviarArchivo(res, raiz, relativa, cache) {
    const archivo = path.join(raiz, relativa)
    const tipo = TIPOS[path.extname(archivo).toLowerCase()]
    if (!tipo || !archivo.startsWith(raiz + path.sep)) return responder(res, 404)
    const datos = await fs.promises.readFile(archivo).catch(() => null)
    if (!datos) return responder(res, 404)
    responder(res, 200, datos, tipo, cache)
  }

  function responder(res, codigo, cuerpo = '', tipo = 'text/plain', cache = 'no-store', extra = {}) {
    res.writeHead(codigo, {
      'Content-Type': tipo, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', ...extra
    })
    res.end(cuerpo)
  }
  const json = (res, datos) => responder(res, 200, JSON.stringify(datos ?? null), 'application/json')

  // El celular pregunta "¿qué cambió desde N?" y la respuesta espera hasta que haya algo nuevo.
  // Así funciona también por internet, donde el puente retiene los avisos en vivo (SSE)
  const novedades = (desde) => {
    const completo = !desde.startsWith(`${arranque}-`)
    const numero = completo ? 0 : Number(desde.slice(arranque.length + 1))
    const partes = Object.entries(estado).filter(([, p]) => p.version > numero)
    return { hay: completo || partes.length > 0, completo, partes: Object.fromEntries(partes.map(([k, p]) => [k, p.valor])) }
  }
  function contestar(espera) {
    esperas.delete(espera)
    clearTimeout(espera.limite)
    const { completo, partes } = novedades(espera.desde)
    json(espera.res, { v: `${arranque}-${version}`, ahora: Date.now(), completo, partes })
  }
  // Un celular cuenta como conectado mientras siga preguntando
  function presente(id, ms) {
    const antes = celulares.size
    clearTimeout(celulares.get(id))
    celulares.set(id, setTimeout(() => { celulares.delete(id); alConectar(celulares.size) }, ms))
    if (celulares.size !== antes) alConectar(celulares.size)
  }
  function escuchar(req, res, busqueda) {
    const id = (busqueda.get('id') ?? '').slice(0, 40)
    const espera = { res, desde: busqueda.get('v') ?? '' }
    presente(id, ESPERA + 8000)
    res.on('close', () => {
      esperas.delete(espera)
      clearTimeout(espera.limite)
      if (celulares.has(id)) presente(id, 8000)
    })
    if (novedades(espera.desde).hay) return contestar(espera)
    espera.limite = setTimeout(contestar, ESPERA, espera)
    esperas.add(espera)
  }

  async function atender(req, res) {
    const { pathname, searchParams } = new URL(req.url, 'http://x')
    const ruta = decodeURIComponent(pathname)
    if (req.method === 'GET') {
      // El programa en sí no es secreto; los datos y las imágenes sí piden la clave
      if (ruta === '/') return enviarArchivo(res, dirApp, 'movil.html', 'no-store')
      if (ruta === '/app.webmanifest') return responder(res, 200, MANIFIESTO, 'application/manifest+json')
      if (ruta === '/icono.png' || ruta.startsWith('/assets/') || ruta.startsWith('/paisajes/')) return enviarArchivo(res, dirApp, ruta.slice(1), 'max-age=86400')
      if (!esClave(galleta(req))) return responder(res, 403)
      if (ruta === '/estado') return escuchar(req, res, searchParams)
      if (ruta === '/vista') {
        const foto = await vista()
        return foto ? responder(res, 200, foto, 'image/jpeg') : responder(res, 204)
      }
      if (ruta.startsWith('/lamina/')) return enviarArchivo(res, rutas.laminas, ruta.slice(8), 'private, max-age=86400')
      if (ruta.startsWith('/fondo/')) return enviarArchivo(res, rutas.fondos, ruta.slice(7), 'private, max-age=86400')
      return responder(res, 404)
    }
    // Las órdenes llevan la clave en una cabecera: otra página web no puede mandarlas
    if (req.method !== 'POST' || !esClave(req.headers['x-clave'])) return responder(res, 403)
    if (ruta === '/entrar') {
      const base = req.headers['x-base'] // llegó por el puente de internet
      const lugar = BASE.test(base) ? `Path=${base}; Secure` : 'Path=/'
      return responder(res, 204, '', 'text/plain', 'no-store', { 'Set-Cookie': `clave=${clave}; ${lugar}; Max-Age=31536000; HttpOnly; SameSite=Strict` })
    }
    if (ruta === '/imagen') {
      const archivo = await guardarImagen(await leerCuerpo(req, 12 * MB), searchParams.get('para') === 'fondo')
      return archivo ? json(res, archivo) : responder(res, 400)
    }
    if (ruta === '/video') {
      const de = (k) => searchParams.get(k) ?? ''
      const d = { id: de('id'), desde: Number(de('desde')), total: Number(de('total')), nombre: de('nombre'), caduca: de('caduca') === 'si', serie: de('serie') || null }
      return json(res, await recibirVideo(d, await leerCuerpo(req, 6 * MB)))
    }
    const cuerpo = JSON.parse((await leerCuerpo(req, MB / 4)).toString('utf8'))
    if (ruta === '/orden') {
      if (typeof cuerpo?.accion !== 'string') return responder(res, 400)
      alOrdenar(cuerpo)
      return responder(res, 204)
    }
    if (ruta === '/datos') {
      const fn = Object.hasOwn(consultas, cuerpo.canal) && consultas[cuerpo.canal]
      return fn && Array.isArray(cuerpo.args) ? json(res, await fn(null, ...cuerpo.args)) : responder(res, 400)
    }
    responder(res, 404)
  }

  const info = () => {
    return { activo: Boolean(servidor), error, conectados: celulares.size, clave: `#${clave}`, url: servidor && ip ? `http://${ip}:${PUERTO}/#${clave}` : null }
  }

  // Si la PC cambia de red, el código del wifi cambia con ella
  const mirarRed = async () => {
    const antes = ip
    ip = elegirIp(os.networkInterfaces(), await ipDeSalida())
    if (servidor && ip !== antes) alCambiar()
  }
  setInterval(() => { if (servidor) mirarRed() }, 5000).unref()

  const encender = () => mirarRed().then(() => new Promise(resolve => {
    if (servidor) return resolve(info())
    error = null
    const s = http.createServer((req, res) => {
      atender(req, res).catch(() => { if (!res.headersSent) responder(res, 400); else res.end() })
    })
    s.once('error', (e) => {
      error = e.code === 'EADDRINUSE' ? 'Otro programa está usando la conexión que necesita el celular.' : 'No se pudo activar la conexión con el celular.'
      servidor = null
      resolve(info())
    })
    s.listen(PUERTO, '0.0.0.0', () => { servidor = s; resolve(info()) })
  }))
  const apagar = () => {
    servidor?.close()
    servidor?.closeAllConnections()
    servidor = null
    return info()
  }

  return {
    encender, apagar, info,
    // Con otra clave, los celulares de antes quedan fuera
    cambiarClave: (nueva) => {
      clave = nueva
      for (const e of [...esperas]) e.res.destroy()
    },
    poner: ({ clave: parte, valor }) => {
      estado[parte] = { valor, version: ++version }
      // Los cambios que llegan juntos salen en una sola respuesta
      aviso ??= setTimeout(() => { aviso = null; [...esperas].forEach(contestar) }, 25)
    }
  }
}

module.exports = { PUERTO, crear, elegirIp, ipDeSalida, nuevaClave: () => randomBytes(9).toString('base64url') }
