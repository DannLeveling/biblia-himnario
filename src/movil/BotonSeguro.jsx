import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'

// Para borrar: el primer toque pregunta y el segundo lo hace
export default function BotonSeguro({ hacer, icono = 'borrar', nombre, corto = false }) {
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    if (!seguro) return
    const id = setTimeout(() => setSeguro(false), 3500)
    return () => clearTimeout(id)
  }, [seguro])
  return (
    <button className={`btn ${corto && !seguro ? 'icono' : ''}`} data-seguro={seguro || undefined} aria-label={seguro ? `Toca otra vez: ${nombre}` : nombre} onClick={() => { if (seguro) hacer(); setSeguro(!seguro) }}>
      {seguro ? '¿Seguro?' : <><Icono n={icono} />{!corto && nombre}</>}
    </button>
  )
}
