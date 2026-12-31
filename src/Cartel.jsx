import { cssFondo } from './aspecto.js'
import Reloj from './Reloj.jsx'
import TextoAjustado from './TextoAjustado.jsx'
import './versiculos.css'

// Anuncios y cuenta regresiva. `muestra`: milisegundos que se ven antes de empezar
export default function Cartel({ e, muestra = 0 }) {
  const { lugar, tamano } = e.cuenta ?? {}
  const reloj = lugar && <span className="cuenta-texto" data-lugar={lugar} data-tamano={tamano}><Reloj fin={e.fin} queda={e.queda} muestra={muestra} /></span>
  return (
    <div className="escena-marco" style={cssFondo(e.estilo.fondo, e.estilo.oscuro)}>
      <div className="escena" data-alinear="center">
        {e.tipo === 'cuenta'
          ? <div className="cuenta-atras"><span>{e.titulo}</span><Reloj fin={e.fin} queda={e.queda} muestra={muestra} /></div>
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
