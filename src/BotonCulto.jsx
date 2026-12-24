import { useEffect, useState } from 'react'
import Icono from './Iconos.jsx'
import { agregar, listaActual, useCulto } from './culto.js'

// Agrega lo que se está viendo a la lista elegida en la sección Culto
export default function BotonCulto({ crear, disabled }) {
  const lista = listaActual(useCulto())
  const [listo, setListo] = useState(0)
  useEffect(() => {
    if (!listo) return
    const id = setTimeout(() => setListo(0), 1600)
    return () => clearTimeout(id)
  }, [listo])

  return (
    <button
      className="btn" disabled={disabled} title={`Agregar a «${lista?.nombre ?? 'una lista nueva'}»`}
      onClick={() => { agregar(crear()); setListo(n => n + 1) }}
    >
      <Icono n={listo ? 'marcar' : 'mas'} /><span aria-live="polite">{listo ? 'Agregado' : 'Al culto'}</span>
    </button>
  )
}
