import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'
import { pedir } from './conexion.js'

// Agrega lo que se está viendo a la lista del culto
export default function BotonAgregar({ item, disabled }) {
  const [listo, setListo] = useState(0)
  useEffect(() => {
    if (!listo) return
    const id = setTimeout(() => setListo(0), 1600)
    return () => clearTimeout(id)
  }, [listo])
  return (
    <button className="btn" disabled={disabled} onClick={async () => { if (await pedir('culto-agregar', item)) setListo(n => n + 1) }}>
      <Icono n={listo ? 'marcar' : 'mas'} /><span aria-live="polite">{listo ? 'Agregado' : 'Al culto'}</span>
    </button>
  )
}
