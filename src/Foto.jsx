import { useLayoutEffect, useRef, useState } from 'react'
import { ENTERA, encuadrar } from './encuadre.js'
import './foto.css'

// Imagen de un anuncio con su acercamiento; los lados libres se rellenan con la misma imagen desenfocada.
// `alMedir` recibe { prop, W, H } para poder moverla con el dedo o el mouse
export default function Foto({ imagen, vista = ENTERA, alMedir, ...resto }) {
  const marco = useRef(null)
  const [tam, setTam] = useState(null)
  const [prop, setProp] = useState(null)
  useLayoutEffect(() => {
    const medir = () => setTam({ W: marco.current.clientWidth, H: marco.current.clientHeight })
    medir()
    const vigia = new ResizeObserver(medir)
    vigia.observe(marco.current)
    return () => vigia.disconnect()
  }, [])
  useLayoutEffect(() => { if (tam && prop) alMedir?.({ prop, ...tam }) }, [tam, prop, alMedir])

  const e = tam && prop ? encuadrar(vista, prop, tam.W, tam.H) : null
  return (
    <div className="foto" ref={marco} {...resto}>
      <img className="foto-relleno" src={imagen} alt="" draggable="false" />
      <img
        className="foto-imagen" src={imagen} alt="" draggable="false"
        onLoad={ev => setProp(ev.target.naturalWidth / ev.target.naturalHeight)}
        style={e
          ? { width: e.ancho, height: e.alto, transform: `translate(-50%, -50%) translate(${(0.5 - e.x) * e.ancho * e.z}px, ${(0.5 - e.y) * e.alto * e.z}px) scale(${e.z})` }
          : { visibility: 'hidden' }}
      />
    </div>
  )
}
