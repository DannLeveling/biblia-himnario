import { useEffect, useRef, useState } from 'react'

// Copia en vivo de la ventana del proyector: es la misma imagen, así que siempre va a la par
export default function EnVivo() {
  const video = useRef(null)
  const [listo, setListo] = useState(false)
  useEffect(() => {
    let vivo = true
    let reintento = null
    let flujo = null
    const pedir = async () => {
      try {
        const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 960 }, height: { max: 540 }, frameRate: { max: 30 }, cursor: 'never' }, audio: false })
        if (!vivo) return s.getTracks().forEach(t => t.stop())
        flujo = s
        s.getVideoTracks()[0].onended = () => { setListo(false); if (vivo) reintento = setTimeout(pedir, 800) }
        video.current.srcObject = s
      } catch {
        if (vivo) reintento = setTimeout(pedir, 800) // el proyector todavía se está abriendo
      }
    }
    pedir()
    return () => {
      vivo = false
      clearTimeout(reintento)
      flujo?.getTracks().forEach(t => t.stop())
    }
  }, [])
  return <video ref={video} className="en-vivo" data-listo={listo || undefined} autoPlay muted playsInline onPlaying={() => setListo(true)} />
}
