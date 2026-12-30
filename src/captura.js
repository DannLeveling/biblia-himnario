// Copia en vivo de la ventana del proyector. La usan la vista de la app y los celulares del mismo wifi
import { publicar } from './ordenes.js'

let flujo = null // promesa de la captura, compartida
let usos = 0

export async function tomarCaptura() {
  usos++
  try {
    flujo ??= navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 960 }, height: { max: 540 }, frameRate: { max: 30 }, cursor: 'never' }, audio: false })
      .then(s => {
        s.getVideoTracks()[0].addEventListener('ended', () => { flujo = null })
        return s
      })
    return await flujo
  } catch (e) {
    usos--
    flujo = null
    throw e
  }
}
export function soltarCaptura() {
  if (--usos > 0 || !flujo) return
  flujo.then(s => s.getTracks().forEach(t => t.stop()), () => {})
  flujo = null
}

const celulares = new Map() // id: conexión
let respuestas = [] // las últimas: varios celulares suelen pedir a la vez
const cerrar = (id) => {
  const c = celulares.get(id)
  if (!c) return
  celulares.delete(id)
  c.close()
  soltarCaptura()
}

// El celular manda su oferta y la PC le contesta. Después el video va directo entre los dos, sin internet
export async function transmitir({ id, oferta, fin }) {
  cerrar(id)
  if (fin) return
  const captura = await tomarCaptura().catch(() => null)
  if (!captura) return
  const c = new RTCPeerConnection()
  celulares.set(id, c)
  c.onconnectionstatechange = () => { if (['failed', 'closed'].includes(c.connectionState) && celulares.get(id) === c) cerrar(id) }
  try {
    const pista = captura.getVideoTracks()[0]
    pista.addEventListener('ended', () => { if (celulares.get(id) === c) cerrar(id) })
    await c.setRemoteDescription({ type: 'offer', sdp: oferta })
    c.addTrack(pista, captura)
    await c.setLocalDescription(await c.createAnswer())
    await new Promise(resolve => {
      if (c.iceGatheringState === 'complete') return resolve()
      c.onicegatheringstatechange = () => { if (c.iceGatheringState === 'complete') resolve() }
      setTimeout(resolve, 1500)
    })
    // Chrome esconde la IP detrás de un nombre «.local» que algunos celulares no encuentran: se pone la real
    const { url } = await window.remoto.info()
    const ip = url && new URL(url).hostname
    const sdp = c.localDescription.sdp
    if (celulares.get(id) !== c) return
    respuestas = [...respuestas, { id, respuesta: ip ? sdp.replace(/[\w-]+\.local/g, ip) : sdp }].slice(-10)
    publicar('directo', respuestas)
  } catch {
    if (celulares.get(id) === c) cerrar(id)
  }
}
