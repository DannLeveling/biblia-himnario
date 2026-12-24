import { useEffect, useState } from 'react'
import Icono from './Iconos.jsx'
import { COLORES, TAMANOS, cssFondo } from './aspecto.js'

// Cómo se ven los versículos en el proyector: letra, fondo y versión
export default function Aspecto({ estilo, cambiar }) {
  const [imagenes, setImagenes] = useState([])
  useEffect(() => { window.fondo.listar().then(setImagenes) }, [])

  const usar = (fondo) => {
    window.fondo.usar(fondo)
    cambiar({ fondo })
  }
  const agregar = async () => {
    const nuevas = await window.fondo.agregar()
    if (!nuevas.length) return
    setImagenes(await window.fondo.listar())
    usar(nuevas.at(-1))
  }
  const quitar = async (archivo) => {
    if (!await window.fondo.quitar(archivo)) return
    setImagenes(imagenes.filter(i => i !== archivo))
    if (estilo.fondo === archivo) usar(COLORES[0][0])
  }

  const muestra = (fondo, nombre) => (
    <button
      className="muestra" aria-pressed={estilo.fondo === fondo} aria-label={nombre} title={nombre}
      style={cssFondo(fondo, 0)} onClick={() => usar(fondo)}
    />
  )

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

      <h2>Fondo</h2>
      <label className="oscuridad">
        <span>Oscurecer</span>
        <input
          type="range" min="0" max="90" step="5" value={estilo.oscuro}
          onChange={e => cambiar({ oscuro: Number(e.target.value) })} onPointerUp={e => e.target.blur()}
        />
        <span className="tiempo">{estilo.oscuro}%</span>
      </label>
      <div className="muestras">
        {imagenes.map(i => (
          <div key={i}>
            {muestra(i, 'Usar esta imagen')}
            <button className="quitar" aria-label="Quitar esta imagen" title="Quitar (va a la Papelera)" onClick={() => quitar(i)}><Icono n="cerrar" t={12} /></button>
          </div>
        ))}
        {COLORES.map(([id, nombre]) => <div key={id}>{muestra(id, nombre)}</div>)}
        <div><button className="muestra agregar" onClick={agregar} title="Agregar imágenes" aria-label="Agregar imágenes"><Icono n="mas" /></button></div>
      </div>
    </section>
  )
}
