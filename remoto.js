// App del celular: la PC la entrega por el wifi de la iglesia y recibe sus órdenes. Apagado hasta activarlo en Opciones
const http = require('http')
const os = require('os')
const path = require('path')
const fs = require('fs')
const { randomBytes, timingSafeEqual } = require('crypto')

const PUERTO = 8642
const MB = 1024 * 1024
const VIRTUAL = /vethernet|virtual|vmware|wsl|docker|loopback|bluetooth|vpn|tailscale|zerotier/i
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml'
}
// Sin start_url: el acceso directo guarda la dirección completa, con la clave
const MANIFIESTO = JSON.stringify({
  name: 'Biblia e Himnario', short_name: 'Himnario', display: 'fullscreen', orientation: 'landscape',
  background_color: '#15171c', theme_color: '#15171c', icons: [{ src: '/icono.png', sizes: '256x256', type: 'image/png' }]
})

const direccion = () => {
  const ips = Object.entries(os.networkInterfaces())
    .flatMap(([nombre, redes]) => redes.filter(r => r.family === 'IPv4' && !r.internal && !r.address.startsWith('169.254.'))
      .map(r => ({ ip: r.address, virtual: VIRTUAL.test(nombre) })))
    .sort((a, b) => a.virtual - b.virtual || b.ip.startsWith('192.168.') - a.ip.startsWith('192.168.'))
  return ips[0]?.ip ?? null
}

// `consultas`: funciones que el celular puede llamar; `alOrdenar`: lo demás lo atiende la ventana de la app
function crear({ clave, dirApp, rutas, consultas, alOrdenar, guardarImagen, alConectar }) {
  let servidor = null
  let error = null
  const estado = {}
  const celulares = new Set()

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

  const emitir = (datos) => {
    const texto = `data: ${JSON.stringify({ ...datos, ahora: Date.now() })}\n\n`
    for (const c of celulares) c.write(texto)
  }

  function escuchar(req, res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
    celulares.add(res)
    res.write(`data: ${JSON.stringify({ ...estado, completo: true, ahora: Date.now() })}\n\n`)
    alConectar(celulares.size)
    res.on('close', () => {
      celulares.delete(res)
      alConectar(celulares.size)
    })
  }

  async function atender(req, res) {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    if (req.method === 'GET') {
      // El programa en sí no es secreto; los datos y las imágenes sí piden la clave
      if (ruta === '/') return enviarArchivo(res, dirApp, 'movil.html', 'no-store')
      if (ruta === '/app.webmanifest') return responder(res, 200, MANIFIESTO, 'application/manifest+json')
      if (ruta === '/icono.png' || ruta.startsWith('/assets/')) return enviarArchivo(res, dirApp, ruta.slice(1), 'max-age=86400')
      if (!esClave(galleta(req))) return responder(res, 403)
      if (ruta === '/estado') return escuchar(req, res)
      if (ruta.startsWith('/lamina/')) return enviarArchivo(res, rutas.laminas, ruta.slice(8), 'max-age=86400')
      if (ruta.startsWith('/fondo/')) return enviarArchivo(res, rutas.fondos, ruta.slice(7), 'max-age=86400')
      return responder(res, 404)
    }
    // Las órdenes llevan la clave en una cabecera: otra página web no puede mandarlas
    if (req.method !== 'POST' || !esClave(req.headers['x-clave'])) return responder(res, 403)
    if (ruta === '/entrar') {
      return responder(res, 204, '', 'text/plain', 'no-store', { 'Set-Cookie': `clave=${clave}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Strict` })
    }
    if (ruta === '/imagen') {
      const archivo = await guardarImagen(await leerCuerpo(req, 12 * MB))
      return archivo ? json(res, archivo) : responder(res, 400)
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
    const ip = servidor && direccion()
    return { activo: Boolean(servidor), error, conectados: celulares.size, url: ip ? `http://${ip}:${PUERTO}/#${clave}` : null }
  }

  const encender = () => new Promise(resolve => {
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
  })
  const apagar = () => {
    servidor?.close()
    servidor?.closeAllConnections()
    servidor = null
    return info()
  }

  // Sin noticias por un rato el celular se da cuenta de que perdió la conexión
  setInterval(() => { if (celulares.size) emitir({}) }, 8000).unref()

  return {
    encender, apagar, info,
    poner: ({ clave: parte, valor }) => {
      estado[parte] = valor
      if (celulares.size) emitir({ [parte]: valor })
    }
  }
}

module.exports = { crear, nuevaClave: () => randomBytes(9).toString('base64url') }
