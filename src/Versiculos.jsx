import { cssFondo, tamanoDe } from './aspecto.js'
import TextoAjustado from './TextoAjustado.jsx'
import './versiculos.css'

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
      <footer className="referencia">{e.referencia}{e.parte && <small>{e.parte}</small>}{e.estilo.version && <small>{e.version}</small>}</footer>
    </div></div>
  )
}
