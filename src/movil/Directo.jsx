import { useEffect, useRef, useState } from 'react'

// Lo que se ve en el proyector, foto tras foto. Se pide la siguiente sin esperar la anterior, para que no vaya a saltos.
// Por internet se piden menos: el puente gratuito tiene un límite diario
const CADA = window.location.pathname.startsWith('/s/') ? 400 : 90

export default function Directo({ suena }) {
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
    pedir()
    const reloj = setInterval(pedir, suena ? CADA : 1500)
    return () => {
      vivo = false
      clearInterval(reloj)
      if (anterior) setTimeout(URL.revokeObjectURL, 3000, anterior)
    }
  }, [suena])
  return <span ref={marco} className="directo">{foto && <img src={foto} alt="Lo que se ve en el proyector" />}</span>
}
