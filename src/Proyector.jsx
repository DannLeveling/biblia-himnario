import { useEffect, useState } from 'react'
import Cartel from './Cartel.jsx'
import VideoProyectado from './VideoProyectado.jsx'
import Versiculos from './Versiculos.jsx'
import './proyector.css'

// Lámina 4:3 completa; los lados se rellenan con la misma imagen desenfocada
const Lamina = ({ imagen, ...resto }) => (
  <div className="lamina" {...resto}>
    <img className="relleno" src={imagen} alt="" />
    <img src={imagen} alt="" />
  </div>
)

export default function Proyector() {
  const [negro, setNegro] = useState(false) // solo tapa el video: al volver sigue donde estaba
  const [{ e, previa, n }, setEscena] = useState({ e: { tipo: 'negro' }, previa: null, n: 0 })

  useEffect(() => {
    let turno = 0
    const poner = async (nueva) => {
      const mio = ++turno
      if (nueva.tipo === 'lamina') {
        // Se cambia cuando la imagen ya está lista: sin parpadeos
        const img = new Image()
        img.src = nueva.imagen
        await img.decode().catch(() => {})
        if (mio !== turno) return
      }
      setNegro(nueva.tipo === 'negro')
      setEscena(a => a.e.tipo === 'video' && (nueva.tipo === 'negro' || nueva.vez === a.e.vez) ? a : ({ e: nueva, previa: a.e.tipo === 'lamina' ? a.e.imagen : null, n: a.n + 1 }))
    }
    const soltar = window.proyector.alRecibir(poner)
    window.proyector.escena().then(poner)
    const alPulsar = (ev) => {
      if (!ev.repeat) window.proyector.enviarTecla(ev.key)
      ev.preventDefault()
    }
    window.addEventListener('keydown', alPulsar)
    return () => {
      turno = -1
      soltar()
      window.removeEventListener('keydown', alPulsar)
    }
  }, [])

  if (e.tipo === 'video') return <main className="proyector"><VideoProyectado key={e.vez} e={e} negro={negro} /></main>
  if (e.tipo === 'negro') return <main className="proyector" />
  const alPulsar = () => window.proyector.enviarTecla('ArrowRight')
  if (e.tipo === 'lamina') {
    return (
      <main className="proyector" onClick={alPulsar}>
        {previa && <Lamina imagen={previa} />}
        <Lamina key={n} imagen={e.imagen} data-nueva />
      </main>
    )
  }
  return (
    <main className="proyector" onClick={alPulsar}>
      {/* Cambiar solo el aspecto no repite la transición */}
      {e.tipo === 'versiculos' ? <Versiculos key={e.resumen} e={e} /> : <Cartel key={e.clave} e={e} />}
    </main>
  )
}
