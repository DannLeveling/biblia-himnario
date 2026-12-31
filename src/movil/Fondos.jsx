import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'
import { COLORES, PAISAJES, cssFondo } from '../aspecto.js'
import BotonSeguro from './BotonSeguro.jsx'
import { useArrastre } from '../arrastre.js'
import { datos, subirFoto } from './conexion.js'

// Los mismos fondos de la PC, y fotos nuevas desde el celular. `poner` recibe { fondo } u { oscuro }
export default function Fondos({ fondo, oscuro, poner }) {
  const [imagenes, setImagenes] = useState([])
  const [aviso, setAviso] = useState('')
  const [local, mover] = useArrastre(v => poner({ oscuro: v }))
  const leer = () => datos('fondo:listar').then(setImagenes).catch(() => {})
  useEffect(() => { leer() }, [])

  const agregar = async (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    setAviso('Enviando la foto')
    try {
      poner({ fondo: await subirFoto(archivo, true) })
      setAviso('')
      leer()
    } catch {
      setAviso('No se pudo usar esa foto. Prueba con otra.')
    }
  }
  const quitar = async () => {
    if (await datos('fondo:quitar', fondo).catch(() => false)) poner({ fondo: COLORES[0][0] })
    leer()
  }
  const nivel = local ?? oscuro ?? 60
  return (
    <>
      <div className="fondos">
        {[...imagenes.map(i => [i, 'Imagen']), ...PAISAJES, ...COLORES].map(([id, nombre]) => (
          <button key={id} aria-label={nombre} aria-pressed={fondo === id} style={cssFondo(id, 0, true)} onClick={() => poner({ fondo: id })} />
        ))}
      </div>
      <div className="botones">
        <label className="btn elegir-foto"><Icono n="mas" />Agregar una foto<input type="file" accept="image/*" aria-label="Agregar una foto como fondo" onChange={agregar} /></label>
        {imagenes.includes(fondo) && <BotonSeguro key={fondo} nombre="Quitar esta imagen" hacer={quitar} />}
      </div>
      {aviso && <p className="aviso-envio" role="status">{aviso}</p>}
      <label className="deslizar"><span>Oscurecer</span><input type="range" min="0" max="90" step="5" aria-label="Oscurecer el fondo" value={nivel} onChange={x => mover(Number(x.target.value))} /><span className="tiempo">{nivel}%</span></label>
    </>
  )
}
