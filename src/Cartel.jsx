import { useEffect, useState } from 'react'
import { cssFondo } from './aspecto.js'
import TextoAjustado from './TextoAjustado.jsx'
import './versiculos.css'

function Reloj({ fin, muestra }) {
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => {
    if (!fin) return
    const id = setInterval(() => setAhora(Date.now()), 200)
    return () => clearInterval(id)
  }, [fin])
  const s = Math.max(0, Math.ceil((fin ? fin - ahora : muestra) / 1000))
  const dos = (n) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return <strong className="reloj">{h > 0 && `${h}:`}{h > 0 ? dos(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:{dos(s % 60)}</strong>
}

// Anuncios y cuenta regresiva. `muestra`: milisegundos que se ven antes de empezar
export default function Cartel({ e, muestra = 0 }) {
  const { lugar, tamano } = e.cuenta ?? {}
  const reloj = lugar && <span className="cuenta-texto" data-lugar={lugar} data-tamano={tamano}><Reloj fin={e.fin} muestra={muestra} /></span>
  return (
    <div className="escena-marco" style={cssFondo(e.estilo.fondo, e.estilo.oscuro)}>
      <div className="escena" data-alinear="center">
        {e.tipo === 'cuenta'
          ? <div className="cuenta-atras"><span>{e.titulo}</span><Reloj fin={e.fin} muestra={muestra} /></div>
          : (
            <>
              {lugar?.startsWith('arriba') && reloj}
              <TextoAjustado maximo={e.cuerpo ? 0.09 : 0.15}>
                {e.titulo && <strong className="titular">{e.titulo}</strong>}
                {lugar === 'medio' && reloj}
                {e.cuerpo && <span className="cuerpo-anuncio">{e.cuerpo}</span>}
                {lugar === 'debajo' && reloj}
              </TextoAjustado>
              {lugar?.startsWith('abajo') && reloj}
            </>
            )}
      </div>
    </div>
  )
}
