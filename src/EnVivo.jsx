import { useEffect, useRef, useState } from 'react'
import { soltarCaptura, tomarCaptura } from './captura.js'

// Lo que se ve en el proyector: es la misma imagen, así que siempre va a la par
export default function EnVivo() {
  const video = useRef(null)
  const [listo, setListo] = useState(false)
  useEffect(() => {
    let vivo = true
    let tomada = false
    let reintento = null
    const pedir = async () => {
      try {
        const s = await tomarCaptura()
        if (!vivo) return soltarCaptura()
        tomada = true
        s.getVideoTracks()[0].addEventListener('ended', () => {
          if (!vivo) return
          tomada = false
          soltarCaptura()
          setListo(false)
          reintento = setTimeout(pedir, 800)
        })
        video.current.srcObject = s
      } catch {
        if (vivo) reintento = setTimeout(pedir, 800) // el proyector todavía se está abriendo
      }
    }
    pedir()
    return () => {
      vivo = false
      clearTimeout(reintento)
      if (tomada) soltarCaptura()
    }
  }, [])
  return <video ref={video} className="en-vivo" data-listo={listo || undefined} autoPlay muted playsInline onPlaying={() => setListo(true)} />
}
