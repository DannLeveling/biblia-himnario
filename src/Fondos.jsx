import { useEffect, useState } from 'react'
import Icono from './Iconos.jsx'
import { COLORES, cssFondo } from './aspecto.js'

// Galería de fondos: imágenes propias y colores
export default function Fondos({ fondo, oscuro, usar, oscurecer }) {
  const [imagenes, setImagenes] = useState([])
  useEffect(() => { window.fondo.listar().then(setImagenes) }, [])

  const agregar = async () => {
    const nuevas = await window.fondo.agregar()
    if (!nuevas.length) return
    setImagenes(await window.fondo.listar())
    usar(nuevas.at(-1))
  }
  const quitar = async (archivo) => {
    if (!await window.fondo.quitar(archivo)) return
    setImagenes(imagenes.filter(i => i !== archivo))
    if (fondo === archivo) usar(COLORES[0][0])
  }

  const muestra = (id, nombre) => (
    <button
      className="muestra" aria-pressed={fondo === id} aria-label={nombre} title={nombre}
      style={cssFondo(id, 0)} onClick={() => usar(id)}
    />
  )

  return (
    <>
      <h2>Fondo</h2>
      <label className="oscuridad">
        <span>Oscurecer</span>
        <input
          type="range" min="0" max="90" step="5" value={oscuro}
          onChange={e => oscurecer(Number(e.target.value))} onPointerUp={e => e.target.blur()}
        />
        <span className="tiempo">{oscuro}%</span>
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
    </>
  )
}
