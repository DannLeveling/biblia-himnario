import Volumen from '../Volumen.jsx'
import { useArrastre } from '../arrastre.js'

// Se oye mientras se arrastra. `mandar`: recibe el nivel y devuelve cuándo llegó
export default function VolumenMovil({ nivel, mandar, nombre }) {
  const [local, mover] = useArrastre(mandar)
  return <Volumen nivel={local ?? nivel} cambiar={mover} nombre={nombre} />
}
