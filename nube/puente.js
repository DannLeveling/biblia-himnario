// Puente en Cloudflare: cada PC mantiene abierta su sala y los celulares llegan a ella por /s/<sala>/.
// Aquí no se guarda nada: solo se pasan las preguntas a la PC y sus respuestas al celular.
import { DurableObject } from 'cloudflare:workers'

const RUTA = /^\/s\/([0-9a-f]{32})(\/.*)$/
const MAXIMO = 12 * 1024 * 1024
const TROZO = 512 * 1024
const PASAN = ['cookie', 'x-clave', 'content-type']
const VUELVEN = ['content-type', 'cache-control', 'set-cookie', 'x-content-type-options', 'x-frame-options']

const ESPERA = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Biblia e Himnario</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:8px;padding:24px;text-align:center;font:18px system-ui;background:#15171c;color:#e9e7e1}h1{font-size:24px;margin:0}p{margin:0;color:#a5a8b0;max-width:32em}</style>
<h1>La computadora no está conectada</h1><p>Abre Biblia e Himnario en la computadora y revisa que tenga internet. Esta página entra sola cuando esté lista.</p>
<script>setTimeout(()=>location.reload(),4000)</script></html>`

// Solo se llega por la página (nube/pagina), que es la que tiene dirección pública
export default { fetch: () => new Response(null, { status: 404 }) }

// Mensajes: 4 bytes de número de pregunta, 1 de tipo (0 cabecera, 1 trozo, 2 fin, 3 cancelada) y el contenido
const armar = (n, tipo, datos = new Uint8Array()) => {
  const m = new Uint8Array(5 + datos.length)
  new DataView(m.buffer).setUint32(0, n)
  m[4] = tipo
  m.set(datos, 5)
  return m
}

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.preguntas = new Map()
    this.numero = 0
    // La PC pregunta si sigue la conexión y se le contesta sin despertar la sala
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  async fetch(req) {
    const url = new URL(req.url)
    if (url.pathname === '/pc') {
      for (const ws of this.ctx.getWebSockets()) ws.close(4001, 'Otra conexion')
      this.soltar()
      const [cliente, servidor] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(servidor)
      return new Response(null, { status: 101, webSocket: cliente })
    }
    const [, sala, ruta] = RUTA.exec(url.pathname)
    const pc = this.ctx.getWebSockets().find(ws => ws.readyState === 1)
    if (!pc) return this.sinPC(req, ruta)
    if (Number(req.headers.get('content-length')) > MAXIMO) return new Response(null, { status: 413 })
    const cuerpo = req.body ? new Uint8Array(await req.arrayBuffer()) : new Uint8Array()
    if (cuerpo.length > MAXIMO) return new Response(null, { status: 413 })

    const n = this.numero = (this.numero + 1) >>> 0
    const cabeceras = Object.fromEntries(PASAN.map(c => [c, req.headers.get(c)]).filter(([, v]) => v !== null))
    const respuesta = new Promise(resolve => this.preguntas.set(n, { resolve, partes: [], cabeza: null }))
    const limite = setTimeout(() => this.preguntas.get(n)?.resolve(null), 30000)
    try {
      pc.send(armar(n, 0, new TextEncoder().encode(JSON.stringify({ metodo: req.method, ruta: ruta + url.search, base: `/s/${sala}/`, cabeceras }))))
      for (let i = 0; i < cuerpo.length; i += TROZO) pc.send(armar(n, 1, cuerpo.subarray(i, i + TROZO)))
      pc.send(armar(n, 2))
      const r = await respuesta
      if (!r) return this.sinPC(req, ruta)
      return new Response([204, 304].includes(r.cabeza.codigo) ? null : new Blob(r.partes), { status: r.cabeza.codigo, headers: r.cabeza.cabeceras })
    } catch {
      return this.sinPC(req, ruta)
    } finally {
      clearTimeout(limite)
      this.preguntas.delete(n)
    }
  }

  sinPC(req, ruta) {
    return ruta === '/' && req.method === 'GET'
      ? new Response(ESPERA, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
      : new Response(null, { status: 503 })
  }

  webSocketMessage(ws, mensaje) {
    if (typeof mensaje === 'string') return
    const n = new DataView(mensaje).getUint32(0)
    const tipo = new Uint8Array(mensaje, 4, 1)[0]
    const p = this.preguntas.get(n)
    if (!p) return
    if (tipo === 0) {
      const { codigo, cabeceras } = JSON.parse(new TextDecoder().decode(mensaje.slice(5)))
      p.cabeza = { codigo, cabeceras: Object.fromEntries(Object.entries(cabeceras).filter(([c]) => VUELVEN.includes(c))) }
    } else if (tipo === 1) p.partes.push(mensaje.slice(5))
    else if (tipo === 2) p.resolve(p.cabeza && p)
    else p.resolve(null)
  }

  soltar() {
    for (const p of this.preguntas.values()) p.resolve(null)
  }
  webSocketClose(ws, codigo) {
    try { ws.close(codigo === 1006 ? 1011 : codigo) } catch { /* ya estaba cerrada */ }
    if (!this.ctx.getWebSockets().some(w => w !== ws && w.readyState === 1)) this.soltar()
  }
  webSocketError() { this.soltar() }
}
