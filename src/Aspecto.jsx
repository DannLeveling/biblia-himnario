import Icono from './Iconos.jsx'
import Fondos from './Fondos.jsx'
import { TAMANOS } from './aspecto.js'

// Cómo se ven los versículos en el proyector: letra, fondo y versión
export default function Aspecto({ estilo, cambiar, versiones, cambiarVersion }) {
  const usar = (fondo) => {
    window.fondo.usar(fondo)
    cambiar({ fondo })
  }

  return (
    <section className="aspecto" aria-label="Aspecto en el proyector">
      <h2>Letra</h2>
      <div className="grupo">
        <div className="segmentos crece" role="group" aria-label="Tamaño de letra">
          {TAMANOS.map(([id, nombre, , , t]) => (
            <button key={id} aria-pressed={estilo.tamano === id} title={`Letra ${nombre}`} aria-label={`Letra ${nombre}`} style={{ fontSize: t }} onClick={() => cambiar({ tamano: id })}>A</button>
          ))}
        </div>
        <div className="segmentos" role="group" aria-label="Alineación">
          {[['center', 'centrado', 'Centrado'], ['left', 'letra', 'A la izquierda']].map(([id, icono, nombre]) => (
            <button key={id} aria-pressed={estilo.alinear === id} title={nombre} aria-label={nombre} onClick={() => cambiar({ alinear: id })}><Icono n={icono} t={16} /></button>
          ))}
        </div>
      </div>
      <label className="visor-opcion">
        <input type="checkbox" checked={estilo.version} onChange={e => { cambiar({ version: e.target.checked }); e.target.blur() }} />
        <span>Mostrar la versión junto a la cita</span>
      </label>

      <h2>Versión</h2>
      <select className="elegir-version" aria-label="Versión de la Biblia" value={versiones.activa} onChange={e => { cambiarVersion(Number(e.target.value)); e.target.blur() }}>
        {versiones.versiones.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
      </select>
      <Fondos fondo={estilo.fondo} oscuro={estilo.oscuro} usar={usar} oscurecer={oscuro => cambiar({ oscuro })} />
    </section>
  )
}
