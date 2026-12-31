import Icono from './Iconos.jsx'
import Reloj from './Reloj.jsx'
import './controlCuenta.css'

const PASOS = [[10, '10 s', '10 segundos'], [30, '30 s', '30 segundos'], [60, '1 min', '1 minuto'], [300, '5 min', '5 minutos'], [600, '10 min', '10 minutos']]

// Maneja la cuenta que está en pantalla, sin reiniciarla. Lo usan la PC y el celular
export default function ControlCuenta({ fin, queda, pausar, sumar }) {
  const pausada = queda != null
  const fila = (signo, nombre, icono) => (
    <div className="cuenta-pasos" role="group" aria-label={`${nombre} tiempo`}>
      <span><Icono n={icono} t={15} />{nombre}</span>
      {PASOS.map(([seg, corto, largo]) => <button type="button" key={seg} aria-label={`${nombre} ${largo}`} onClick={() => sumar(signo * seg)}>{corto}</button>)}
    </div>
  )
  return (
    <section className="control-cuenta" aria-label="Manejar la cuenta">
      <div className="cuenta-mando">
        <Reloj fin={fin} queda={queda} />
        <button type="button" className={pausada ? 'btn principal' : 'btn'} onClick={() => pausar(!pausada)}><Icono n={pausada ? 'reproducir' : 'pausa'} t={18} />{pausada ? 'Seguir' : 'Pausar'}</button>
      </div>
      <div className="cuenta-filas">
        {fila(1, 'Agregar', 'mas')}
        {fila(-1, 'Quitar', 'menos')}
      </div>
    </section>
  )
}
