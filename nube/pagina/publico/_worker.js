// Dirección pública del puente: lleva a cada PC y a sus celulares a su sala (nube/puente.js)
const RUTA = /^\/s\/([0-9a-f]{32})(\/.*)$/

const salaDe = async (secreto) => {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secreto))
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('')
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url)
    if (pathname === '/pc') {
      // El nombre de la sala sale del secreto: solo la PC que lo tiene puede ocuparla
      const secreto = req.headers.get('x-secreto') ?? ''
      if (req.headers.get('upgrade') !== 'websocket' || secreto.length < 32) return new Response(null, { status: 400 })
      return env.SALAS.getByName(await salaDe(secreto)).fetch(req)
    }
    const sala = RUTA.exec(pathname)?.[1]
    return sala ? env.SALAS.getByName(sala).fetch(req) : new Response('Biblia e Himnario', { status: 404 })
  }
}
