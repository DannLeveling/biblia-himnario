import { useEffect, useRef, useState } from 'react'

// Por el mismo wifi se ve en vivo: foto tras foto, sin esperar la anterior para que no vaya a saltos.
// Por internet solo una foto al empezar y al pausar: el puente gratuito tiene un límite diario y lo necesitan los controles
const POR_INTERNET = window.location.pathname.startsWith('/s/')

export default function Directo({ suena, imagen }) {
  const marco = useRef(null)
  const [foto, setFoto] = useState(null)
  useEffect(() => {
    let vivo = true
    let numero = 0
    let mostrada = 0
    let enCamino = 0
    let anterior = null
    const pedir = async () => {
      // En vertical una de las dos vistas está escondida: esa no pide nada
      if (enCamino > 2 || document.hidden || !marco.current?.offsetParent) return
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
    if (!POR_INTERNET) pedir()
    // El primer instante suele ser negro: la foto única espera un poco
    const reloj = POR_INTERNET ? setTimeout(pedir, suena ? 2500 : 500) : setInterval(pedir, suena ? 90 : 1500)
    return () => {
      vivo = false
      clearInterval(reloj)
      clearTimeout(reloj)
      if (anterior) setTimeout(URL.revokeObjectURL, 3000, anterior)
    }
  }, [suena])
  return <span ref={marco} className="directo">{(foto ?? imagen) && <img src={foto ?? imagen} alt="Lo que se ve en el proyector" />}</span>
}
