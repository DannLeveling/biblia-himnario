// Conexión por internet: la PC se une a su sala en el puente (nube/puente.js), que le pasa lo que piden los celulares.
// La dirección es siempre la misma para cada PC
const http = require('http')
const tls = require('tls')
const { createHash, randomBytes, X509Certificate } = require('crypto')

const TROZO = 512 * 1024
const MAXIMO = 12 * 1024 * 1024

// Windows guarda certificados raíz ya vencidos y Electron los usa aunque exista el vigente ("certificate has expired").
// Se confía en los mismos, sin los vencidos
function quitarVencidos() {
  const vigente = (pem) => {
    try { return new Date(new X509Certificate(pem).validTo) > Date.now() } catch { return false }
  }
  const todos = new Set([...tls.getCACertificates('bundled'), ...tls.getCACertificates('system')])
  tls.setDefaultCACertificates([...todos].filter(vigente))
}

function crear({ servidor, secreto, puerto, alCambiar }) {
  try { quitarVencidos() } catch { /* se queda con los de siempre */ }
  const sala = createHash('sha256').update(secreto).digest('hex').slice(0, 32)
  const url = `${servidor}/s/${sala}/`
  let ws = null
  let reintento = null
  let latido = null
  let encendido = false
  let fallos = 0
  let fase = 'apagado' // apagado | abriendo | listo | cortado
  const preguntas = new Map()

  const poner = (nueva) => {
    if (fase === nueva) return
    fase = nueva
    alCambiar()
  }

  const enviar = (mio, n, tipo, datos = Buffer.alloc(0)) => {
    if (mio.readyState !== WebSocket.OPEN) return
    const cabeza = Buffer.alloc(5)
    cabeza.writeUInt32BE(n)
    cabeza[4] = tipo
    mio.send(Buffer.concat([cabeza, datos]))
  }

  // Cada pregunta se le hace al mismo servidor que atiende por wifi
  function preguntar(mio, n, { pedido, partes }) {
    const req = http.request({
      host: '127.0.0.1', port: puerto, method: pedido.metodo, path: pedido.ruta,
      headers: { ...pedido.cabeceras, 'x-base': pedido.base, 'content-length': partes.reduce((t, p) => t + p.length, 0) }
    }, res => {
      enviar(mio, n, 0, Buffer.from(JSON.stringify({ codigo: res.statusCode, cabeceras: { ...res.headers, ...(res.headers['set-cookie'] && { 'set-cookie': res.headers['set-cookie'][0] }) } })))
      res.on('data', d => { for (let i = 0; i < d.length; i += TROZO) enviar(mio, n, 1, d.subarray(i, i + TROZO)) })
      res.on('end', () => enviar(mio, n, 2))
      res.on('error', () => enviar(mio, n, 3))
    })
    req.on('error', () => enviar(mio, n, 3))
    req.end(Buffer.concat(partes))
  }

  function recibir(mio, mensaje) {
    const n = mensaje.readUInt32BE(0)
    const datos = mensaje.subarray(5)
    if (mensaje[4] === 0) return preguntas.set(n, { pedido: JSON.parse(datos.toString('utf8')), partes: [], total: 0 })
    const p = preguntas.get(n)
    if (!p) return
    if (mensaje[4] === 1) {
      p.total += datos.length
      if (p.total > MAXIMO) { preguntas.delete(n); enviar(mio, n, 3) } else p.partes.push(datos)
      return
    }
    preguntas.delete(n)
    if (mensaje[4] === 2) preguntar(mio, n, p)
  }

  function abrir() {
    clearTimeout(reintento)
    const mio = ws = new WebSocket(`${servidor.replace(/^http/, 'ws')}/pc`, { headers: { 'x-secreto': secreto } })
    mio.binaryType = 'arraybuffer'
    let vivo = Date.now()
    let terminado = false
    const terminar = (codigo) => {
      if (terminado) return
      terminado = true
      clearInterval(latido)
      if (ws !== mio) return
      ws = null
      preguntas.clear()
      if (!encendido) return
      fallos++
      poner('cortado')
      // 4001: la misma sala se abrió en otro lado; no pelear por ella
      reintento = setTimeout(abrir, codigo === 4001 ? 30000 : Math.min(15000, 1000 * fallos))
    }
    // Sin noticias la conexión está muerta aunque el sistema no lo diga (cambio de wifi, laptop suspendida)
    clearInterval(latido)
    latido = setInterval(() => {
      if (Date.now() - vivo > 25000) { terminar(); mio.close() } else if (mio.readyState === WebSocket.OPEN) mio.send('ping')
    }, 10000)
    mio.onopen = () => { if (ws === mio) { vivo = Date.now(); fallos = 0; poner('listo') } else mio.close() }
    mio.onmessage = ({ data }) => {
      vivo = Date.now()
      if (ws === mio && typeof data !== 'string') recibir(mio, Buffer.from(data))
    }
    mio.onclose = (e) => terminar(e.code)
    mio.onerror = () => terminar()
  }

  return {
    info: () => ({ fase, url }),
    encender() {
      if (encendido) return
      encendido = true
      fallos = 0
      poner('abriendo')
      abrir()
    },
    apagar() {
      encendido = false
      clearTimeout(reintento)
      clearInterval(latido)
      const mio = ws
      ws = null
      fase = 'apagado'
      preguntas.clear()
      mio?.close()
    }
  }
}

module.exports = { crear, nuevoSecreto: () => randomBytes(32).toString('hex') }
