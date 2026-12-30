import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'
import { formatoTiempo } from '../util.js'
import BotonAgregar from './BotonAgregar.jsx'
import { pedir } from './conexion.js'

const aItem = (v) => ({
  tipo: 'video', titulo: v.titulo ?? v.nombre, ...((v.yt ?? v.id) && { yt: v.yt ?? v.id }), ...(v.archivo && { archivo: v.archivo }), ...(v.serie && { serie: v.serie, fecha: v.fecha })
})
const mandar = (hacer, valor) => pedir('video-mando', { hacer, valor })

function Control({ video, desfase }) {
  const [ahora, setAhora] = useState(Date.now)
  const [arrastre, setArrastre] = useState(null)
  const [nivel, setNivel] = useState(null)
  const suena = video.fase === 'sonando'
  useEffect(() => {
    if (!suena) return
    const id = setInterval(() => setAhora(Date.now()), 400)
    return () => clearInterval(id)
  }, [suena])
  const pos = arrastre ?? Math.min(video.dur, video.pos + (suena ? Math.max(0, ahora + desfase - video.en) / 1000 : 0))
  const soltar = () => { if (arrastre !== null) mandar('ir', arrastre); setArrastre(null) }
  const soltarNivel = () => { if (nivel !== null) mandar('volumen', nivel); setNivel(null) }
  return (
    <div className="control-video">
      <p className="recorte">{video.error ?? video.titulo}</p>
      <div className="audio">
        <button className="btn icono" aria-label="Retroceder 10 segundos" onClick={() => mandar('saltar', -10)}><Icono n="atras10" t={20} /></button>
        <button className="redondo" aria-label={suena ? 'Pausar' : 'Reproducir'} onClick={() => mandar('alternar')}><Icono n={suena ? 'pausa' : 'reproducir'} t={22} /></button>
        <button className="btn icono" aria-label="Adelantar 10 segundos" onClick={() => mandar('saltar', 10)}><Icono n="adelante10" t={20} /></button>
        <span className="tiempo">{formatoTiempo(pos)}</span>
        <input type="range" aria-label="Posición del video" min="0" max={video.dur || 1} step="1" value={pos} onChange={e => setArrastre(Number(e.target.value))} onPointerUp={soltar} onTouchEnd={soltar} />
        <Icono n="volumen" t={18} />
        <input className="nivel" type="range" aria-label="Volumen" min="0" max="1" step="0.05" value={nivel ?? video.volumen} onChange={e => setNivel(Number(e.target.value))} onPointerUp={soltarNivel} onTouchEnd={soltarNivel} />
      </div>
    </div>
  )
}

export default function Videos({ pc }) {
  const [enlace, setEnlace] = useState('')
  const { semana, guardados, archivos } = pc.videos
  const sueltos = archivos.filter(a => !semana.some(s => s.archivo === a.archivo))
  const fila = (v, nombre, linea, listo = true) => (
    <div key={`${v.serie ?? ''}${v.archivo ?? v.id}`} className="paso">
      <button className="renglon" disabled={!listo} onClick={() => pedir('video', { item: aItem(v) })}>
        <Icono n="video" t={20} /><span>{nombre}<small>{linea}</small></span>{listo && <Icono n="pantalla" t={18} />}
      </button>
      {listo && <BotonAgregar item={{ que: 'video', item: aItem(v) }} />}
    </div>
  )
  return (
    <>
      <form className="cabeza" onSubmit={e => { e.preventDefault(); pedir('video-enlace', { texto: enlace }); setEnlace('') }}>
        <input className="crece" type="text" inputMode="url" placeholder="Pega un enlace de YouTube" aria-label="Enlace de YouTube" value={enlace} onChange={e => setEnlace(e.target.value)} />
        <button className="btn principal" disabled={!/youtu\.?be/.test(enlace)}><Icono n="pantalla" />Proyectar</button>
      </form>
      <div className="lista">
        <h2>Este sábado</h2>
        {semana.map(s => fila(s, s.nombre, s.archivo ? 'Descargado' : s.yt ? 'Desde YouTube' : 'Todavía no sale', Boolean(s.archivo || s.yt)))}
        {guardados.length + sueltos.length > 0 && <h2>Guardados</h2>}
        {guardados.map(g => fila(g, g.titulo, g.canal))}
        {sueltos.map(a => fila(a, a.titulo, 'En la computadora'))}
      </div>
      {pc.video && <Control video={pc.video} desfase={pc.desfase} />}
    </>
  )
}
