import { useEffect, useRef, useState } from 'react'
import { alLlegar, pedir } from './conexion.js'

// Por el mismo wifi llega video directo de la PC; si ese celular no puede recibirlo, fotos seguidas.
// Por internet solo una foto al empezar y al pausar: el puente gratuito tiene un límite diario y lo necesitan los controles
const POR_INTERNET = window.location.pathname.startsWith('/s/')
const ESPERA = 6000

// Devuelve cómo cerrarlo
function conectarVideo(elemento, alListo, alFallar) {
  const id = Math.random().toString(36).slice(2)
  const c = new RTCPeerConnection()
  let abierto = true
  const cerrar = () => {
    if (!abierto) return
    abierto = false
    clearTimeout(limite)
    soltar()
    c.close()
    pedir('directo', { id, fin: true }, false)
  }
  const fallar = () => { if (abierto) { cerrar(); alFallar() } }
  const limite = setTimeout(fallar, ESPERA)
  const soltar = alLlegar('directo', (todas) => {
    const mia = todas.find(r => r.id === id)
    if (mia && c.signalingState === 'have-local-offer') c.setRemoteDescription({ type: 'answer', sdp: mia.respuesta }).catch(fallar)
  })
  c.ontrack = (e) => { elemento.srcObject = new MediaStream([e.track]) }
  c.onconnectionstatechange = () => { if (c.connectionState === 'failed') fallar() }
  elemento.onplaying = () => { clearTimeout(limite); if (abierto) alListo() }
  const ofrecer = async () => {
    c.addTransceiver('video', { direction: 'recvonly' })
    await c.setLocalDescription(await c.createOffer())
    await new Promise(resolve => {
      if (c.iceGatheringState === 'complete') return resolve()
      c.onicegatheringstatechange = () => { if (c.iceGatheringState === 'complete') resolve() }
      setTimeout(resolve, 1000)
    })
    if (abierto) await pedir('directo', { id, oferta: c.localDescription.sdp }, false)
  }
  ofrecer().catch(fallar)
  return cerrar
}

export default function Directo({ suena, imagen }) {
  const marco = useRef(null)
  const video = useRef(null)
  const [foto, setFoto] = useState(null)
  const [visible, setVisible] = useState(false)
  const [conVideo, setConVideo] = useState(!POR_INTERNET && 'RTCPeerConnection' in window)
  const [listo, setListo] = useState(false)

  // En vertical una de las dos vistas está escondida, y con la pantalla apagada nadie mira: no se pide nada
  useEffect(() => {
    const mirar = () => setVisible(!document.hidden && Boolean(marco.current?.offsetParent))
    const primera = setTimeout(mirar)
    window.addEventListener('resize', mirar)
    document.addEventListener('visibilitychange', mirar)
    return () => {
      clearTimeout(primera)
      window.removeEventListener('resize', mirar)
      document.removeEventListener('visibilitychange', mirar)
    }
  }, [])

  useEffect(() => {
    if (!visible || !conVideo) return
    const cerrar = conectarVideo(video.current, () => setListo(true), () => { setListo(false); setConVideo(false) })
    return () => { cerrar(); setListo(false) }
  }, [visible, conVideo])

  useEffect(() => {
    if (!visible || conVideo) return
    let vivo = true
    let numero = 0
    let mostrada = 0
    let enCamino = 0
    let anterior = null
    const pedirFoto = async () => {
      if (enCamino > 2) return
      const n = ++numero
      enCamino++
      try {
        const r = await fetch('./vista', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
        const datos = r.status === 200 && await r.blob()
        if (!vivo || !datos || n < mostrada) return
        mostrada = n
        const url = URL.createObjectURL(datos)
        setFoto(url)
        if (anterior) setTimeout(URL.revokeObjectURL, 1000, anterior)
        anterior = url
      } catch { /* la siguiente llegará */ } finally { enCamino-- }
    }
    if (!POR_INTERNET) pedirFoto()
    // El primer instante suele ser negro: la foto única espera un poco
    const reloj = POR_INTERNET ? setTimeout(pedirFoto, suena ? 2500 : 500) : setInterval(pedirFoto, suena ? 90 : 1500)
    return () => {
      vivo = false
      clearInterval(reloj)
      clearTimeout(reloj)
      if (anterior) setTimeout(URL.revokeObjectURL, 3000, anterior)
    }
  }, [suena, visible, conVideo])

  return (
    <span ref={marco} className="directo">
      {(foto ?? imagen) && <img src={foto ?? imagen} alt="Lo que se ve en el proyector" />}
      {conVideo && <video ref={video} data-listo={listo || undefined} autoPlay muted playsInline />}
    </span>
  )
}
