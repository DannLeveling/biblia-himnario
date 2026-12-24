// Control desde el celular: una página en la red wifi de la iglesia. Apagado hasta que se active en Opciones
const http = require('http')
const os = require('os')
const { randomBytes, timingSafeEqual } = require('crypto')

const PUERTO = 8642
const TECLAS = new Set(['ArrowRight', 'ArrowLeft', ' ', 'b', 'n'])
const VIRTUAL = /vethernet|virtual|vmware|wsl|docker|loopback|bluetooth|vpn|tailscale|zerotier/i

const direccion = () => {
  const ips = Object.entries(os.networkInterfaces())
    .flatMap(([nombre, redes]) => redes.filter(r => r.family === 'IPv4' && !r.internal && !r.address.startsWith('169.254.'))
      .map(r => ({ ip: r.address, virtual: VIRTUAL.test(nombre) })))
    .sort((a, b) => a.virtual - b.virtual || b.ip.startsWith('192.168.') - a.ip.startsWith('192.168.'))
  return ips[0]?.ip ?? null
}

const PAGINA = `<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><title>Control del proyector</title>
<style>
*{box-sizing:border-box;margin:0}body{height:100dvh;display:flex;flex-direction:column;gap:12px;padding:16px;background:#15171c;color:#eceae4;font:16px/1.4 system-ui,sans-serif;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#e{color:#a4a8b3;font-size:14px}#t{font-weight:600;font-size:18px}#x{flex:1;min-height:0;overflow:auto;white-space:pre-line;font-size:19px;color:#d5d3cc}
button{font:inherit;font-weight:600;color:inherit;background:#242832;border:1px solid #323743;border-radius:14px;min-height:58px;display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 12px}
button:active{background:#362e20;border-color:#d9b36c}button:disabled{opacity:.4}button[aria-pressed=true]{color:#d9b36c;border-color:#d9b36c}
.f{display:grid;grid-template-columns:1fr 1fr;gap:12px}.g{grid-template-columns:1fr 2fr}.g button{min-height:110px}#s{background:#d9b36c;color:#1c160a;border-color:#d9b36c}
svg{width:28px;height:28px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#q span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}[hidden]{display:none!important}
</style>
<p id="e">Conectando</p><p id="t"></p><div id="x"></div>
<button id="q" data-k="n" hidden><span></span></button>
<div class="f"><button data-k=" "><svg viewBox="0 0 24 24"><path d="M5 5v14l8-7zM17 5v14M21 5v14"/></svg>Música</button><button id="b" data-k="b"><svg viewBox="0 0 24 24"><path d="M2 2l20 20M17 17H4a2 2 0 0 1-2-2V5M8 3h12a2 2 0 0 1 2 2v10M8 21h8M12 17v4"/></svg>Negro</button></div>
<div class="f g"><button data-k="ArrowLeft" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><button id="s" data-k="ArrowRight">Siguiente<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button></div>
<script>
const k=location.hash.slice(1),$=i=>document.getElementById(i);let ver=-1
const pedir=(r,o={})=>fetch(r,{...o,headers:{'x-clave':k}})
async function leer(){try{const r=await pedir('/estado');if(r.status==403){$('e').textContent='Vuelve a escanear el código en la computadora';return}
const d=await r.json();$('e').textContent=!d.abierto?'Proyector cerrado':d.negro?'Pantalla en negro':'En pantalla';$('b').setAttribute('aria-pressed',!!d.negro)
if(d.n!==ver){ver=d.n;$('t').textContent=d.ahora||'Nada proyectado todavía';$('x').textContent=d.texto||'';$('x').scrollTop=0;$('q').hidden=!d.sigue;$('q').firstChild.textContent='Sigue: '+(d.sigue||'')}}
catch{$('e').textContent='Sin conexión con la computadora'}}
document.querySelectorAll('button').forEach(b=>b.onclick=async()=>{navigator.vibrate&&navigator.vibrate(15);try{await pedir('/tecla',{method:'POST',body:b.dataset.k})}catch{}setTimeout(leer,120)})
;(async function ciclo(){await leer();setTimeout(ciclo,900)})()
</script></html>`

function crear({ alPulsar, clave }) {
  let servidor = null
  let estado = { n: 0, abierto: false }
  let error = null

  const autorizado = (req) => {
    const dada = Buffer.from(String(req.headers['x-clave'] ?? ''))
    const buena = Buffer.from(clave)
    return dada.length === buena.length && timingSafeEqual(dada, buena)
  }

  const atender = (req, res) => {
    const responder = (codigo, cuerpo = '', tipo = 'text/plain') => {
      res.writeHead(codigo, { 'Content-Type': `${tipo}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' })
      res.end(cuerpo)
    }
    if (req.method === 'GET' && req.url === '/') return responder(200, PAGINA, 'text/html')
    if (!autorizado(req)) return responder(403)
    if (req.method === 'GET' && req.url === '/estado') return responder(200, JSON.stringify(estado), 'application/json')
    if (req.method !== 'POST' || req.url !== '/tecla') return responder(404)
    let tecla = ''
    req.on('data', d => { tecla += d; if (tecla.length > 20) req.destroy() })
    req.on('end', () => {
      if (!TECLAS.has(tecla)) return responder(400)
      alPulsar(tecla)
      responder(204)
    })
  }

  const info = () => {
    const ip = servidor && direccion()
    return { activo: Boolean(servidor), error, url: ip ? `http://${ip}:${PUERTO}/#${clave}` : null }
  }

  const encender = () => new Promise(resolve => {
    if (servidor) return resolve(info())
    error = null
    const s = http.createServer(atender)
    s.once('error', (e) => {
      error = e.code === 'EADDRINUSE' ? 'Otro programa está usando la conexión que necesita el control.' : 'No se pudo activar el control.'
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

  return { encender, apagar, info, poner: (e) => { estado = { ...e, n: estado.n + 1 } } }
}

module.exports = { crear, nuevaClave: () => randomBytes(9).toString('base64url') }
