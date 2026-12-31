import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'
import BotonSeguro from './BotonSeguro.jsx'
import { datos } from './conexion.js'

const estadoDe = ({ fase, version, porciento }) => ({
  buscando: 'Buscando', bajando: `Descargando la ${version}: ${porciento}%`, lista: `La ${version} está lista. Si no la instalas ahora, se instala sola al cerrar la app.`,
  aldia: 'Tienes la última versión.', error: 'No se pudo buscar. Revisa el internet de la computadora.', desarrollo: 'Esta copia no se actualiza sola.'
})[fase]

export default function Opciones({ pc, activa }) {
  const [{ elegida, pantallas }, setPantallas] = useState({ elegida: null, pantallas: [] })
  const leer = () => datos('proyector:pantallas').then(setPantallas).catch(() => {})
  useEffect(() => { if (activa) leer() }, [activa])
  const elegir = (id) => datos('proyector:elegirPantalla', id).then(leer, () => {})
  const { version } = pc
  return (
    <>
      <header className="cabeza"><h1>Opciones de la computadora</h1></header>
      <div className="lista ajustes">
        <h2>Dónde proyectar</h2>
        <div className="fichas envolver" role="group" aria-label="Pantalla del proyector">
          <button aria-pressed={elegida === null} onClick={() => elegir(null)}>Automático</button>
          {pantallas.map(p => <button key={p.id} aria-pressed={elegida === p.id} onClick={() => elegir(p.id)}>{p.numero}. {p.nombre}{p.controles && ' (controles)'}</button>)}
        </div>
        <div className="botones">
          <button className="btn" onClick={() => datos('proyector:identificar').catch(() => {})}><Icono n="pantalla" />Ver el número en cada pantalla</button>
          <button className="btn" onClick={leer}><Icono n="repetir" />Volver a buscar</button>
        </div>
        <h2>Versión</h2>
        <p>Biblia e Himnario {version.actual}{estadoDe(version) && <small role="status">{estadoDe(version)}</small>}</p>
        <div className="botones">
          {version.fase === 'lista'
            ? <BotonSeguro icono="bajada" nombre="Cerrar la app e instalar" hacer={() => datos('app:actualizar').catch(() => {})} />
            : <button className="btn" disabled={['buscando', 'bajando', 'desarrollo'].includes(version.fase)} onClick={() => datos('app:buscar').catch(() => {})}><Icono n="repetir" />Buscar actualizaciones</button>}
        </div>
        <p className="vacio">Ajustar los tiempos de los himnos, guardar copias y agregar versiones de la Biblia se hace en la computadora.</p>
      </div>
    </>
  )
}
