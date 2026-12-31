import { useEffect, useRef, useState } from 'react'
import Icono from '../Iconos.jsx'
import { subirVideo } from './conexion.js'

// Manda un audio del celular a la computadora
export default function SubirMusica({ alAgregar }) {
  const [parte, setParte] = useState(null)
  const vigente = useRef(0)
  useEffect(() => () => { vigente.current = -1 }, [])
  const elegir = async (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    const mio = ++vigente.current
    const seguir = () => vigente.current === mio
    setParte(0)
    const r = await subirVideo(archivo, { serie: 'musica', seguir, alAvanzar: (p) => { if (seguir()) setParte(p) } })
    if (!seguir()) return
    setParte(null)
    alAgregar(r.listo ?? r)
  }
  if (parte === null) return <label className="btn elegir-foto"><Icono n="enviar" />Enviar un audio del celular<input type="file" accept="audio/*" onChange={elegir} /></label>
  return <div className="botones"><span className="crece">Enviando: {Math.floor(parte * 100)}%</span><button className="btn" onClick={() => { vigente.current++; setParte(null) }}>Cancelar</button></div>
}
