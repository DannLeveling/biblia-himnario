// Puente por internet: cloudflared da una dirección pública temporal que llega a esta PC desde cualquier red
const { spawn } = require('child_process')

const DIRECCION = /https:\/\/[\w.-]+\.trycloudflare\.com/
const esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms))

function crear({ programa, puerto, alCambiar }) {
  let proceso = null
  let reintento = null
  let encendido = false
  let fallos = 0
  let estado = { fase: 'apagado', url: null } // apagado | abriendo | listo | cortado | falla

  const poner = (parte) => {
    estado = { ...estado, ...parte }
    alCambiar()
  }

  // La dirección tarda un poco en existir: se muestra cuando ya responde
  async function comprobar(url, mio) {
    for (let i = 0; i < 12 && proceso === mio; i++) {
      const r = await fetch(`${url}/icono.png`, { signal: AbortSignal.timeout(6000) }).catch(() => null)
      if (r?.ok) break
      await esperar(2000)
    }
    if (proceso !== mio) return
    fallos = 0
    poner({ fase: 'listo', url })
  }

  function abrir() {
    clearTimeout(reintento)
    // http2: muchas redes bloquean UDP, que es lo que usaría por defecto
    const mio = spawn(programa, ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', `http://127.0.0.1:${puerto}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    proceso = mio
    let url = null
    let comprobada = false
    let resto = ''
    mio.stderr.setEncoding('utf8')
    mio.stderr.on('data', texto => {
      const lineas = (resto + texto).split('\n')
      resto = lineas.pop()
      if (proceso !== mio) return
      for (const linea of lineas) {
        url ??= DIRECCION.exec(linea)?.[0] ?? null
        if (/Registered tunnel connection/.test(linea) && url) {
          if (comprobada) poner({ fase: 'listo' })
          else { comprobada = true; comprobar(url, mio) }
        } else if (/Retrying connection|Unregistered tunnel/.test(linea) && estado.fase === 'listo') poner({ fase: 'cortado' })
        // La dirección caducó: hay que pedir otra
        else if (/Unauthorized: Tunnel not found/i.test(linea)) mio.kill()
      }
    })
    const alTerminar = () => {
      if (proceso !== mio) return
      proceso = null
      if (!encendido) return
      fallos++
      poner({ fase: 'falla', url: null })
      reintento = setTimeout(abrir, Math.min(30000, 4000 * fallos))
    }
    mio.once('error', alTerminar)
    mio.once('exit', alTerminar)
  }

  return {
    info: () => estado,
    encender() {
      if (encendido) return
      encendido = true
      fallos = 0
      poner({ fase: 'abriendo', url: null })
      abrir()
    },
    apagar() {
      encendido = false
      clearTimeout(reintento)
      const p = proceso
      proceso = null
      p?.kill()
      estado = { fase: 'apagado', url: null }
    }
  }
}

module.exports = { crear }
