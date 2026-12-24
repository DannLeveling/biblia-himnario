import { useLayoutEffect, useRef } from 'react'
import { cssFondo, tamanoDe } from './aspecto.js'
import './versiculos.css'

// Busca el tamaño de letra más grande que cabe en la pantalla
function TextoAjustado({ children, maximo }) {
  const caja = useRef(null)
  const texto = useRef(null)

  useLayoutEffect(() => {
    const ajustar = () => {
      const alto = caja.current.parentElement.clientHeight
      let min = alto * 0.02
      let max = alto * maximo
      for (let i = 0; i < 9; i++) {
        const t = (min + max) / 2
        texto.current.style.fontSize = `${t}px`
        const cabe = texto.current.scrollHeight <= caja.current.clientHeight &&
          texto.current.scrollWidth <= caja.current.clientWidth
        if (cabe) min = t
        else max = t
      }
      texto.current.style.fontSize = `${min}px`
    }
    ajustar()
    const vigia = new ResizeObserver(ajustar)
    vigia.observe(caja.current)
    return () => vigia.disconnect()
  }, [children, maximo])

  return <div className="caja" ref={caja}><div className="texto" ref={texto}>{children}</div></div>
}

// Se ve igual en el proyector que en la vista previa: todo se mide según su marco
export default function Versiculos({ e }) {
  return (
    <div
      className="escena-marco"
      style={cssFondo(e.estilo.fondo, e.estilo.oscuro)}
    ><div className="escena" data-alinear={e.estilo.alinear}>
      <TextoAjustado maximo={tamanoDe(e.estilo.tamano).maximo}>
        {e.versiculos.map(v => (
          <span key={v.id}>{e.numerar && !(v.parte > 1) && <sup>{v.numero}</sup>}{v.texto} </span>
        ))}
      </TextoAjustado>
      <footer className="referencia">{e.referencia}{e.parte && <small>{e.parte}</small>}{e.estilo.version && <small>Reina-Valera 1909</small>}</footer>
    </div></div>
  )
}
