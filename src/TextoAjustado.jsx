import { useLayoutEffect, useRef } from 'react'

// Busca el tamaño de letra más grande que cabe en la pantalla
export default function TextoAjustado({ children, maximo }) {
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
