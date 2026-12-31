import { useEffect, useState } from 'react'
import Icono from '../Iconos.jsx'
import { prepararLibros } from '../citas.js'
import { normalizar } from '../util.js'
import Anuncios from './Anuncios.jsx'
import Biblia from './Biblia.jsx'
import Culto from './Culto.jsx'
import Himnos from './Himnos.jsx'
import Mando from './Mando.jsx'
import Opciones from './Opciones.jsx'
import Videos from './Videos.jsx'
import { datos, usePC } from './conexion.js'
import './movil.css'

const SECCIONES = [['culto', 'Culto', 'culto'], ['himnos', 'Himnos', 'himno'], ['biblia', 'Biblia', 'biblia'], ['videos', 'Videos', 'video'], ['anuncios', 'Anuncios', 'letra'], ['opciones', 'Opciones', 'opciones']]

const pantallaCompleta = async () => {
  if (document.fullscreenElement) return document.exitFullscreen()
  await document.documentElement.requestFullscreen()
  await window.screen.orientation?.lock?.('landscape').catch(() => {})
}

export default function Movil() {
  const pc = usePC()
  const [seccion, setSeccion] = useState(() => localStorage.getItem('seccion-movil') ?? 'culto')
  const [himnos, setHimnos] = useState([])
  const [libros, setLibros] = useState([])
  const [abierto, setAbierto] = useState(null) // himno que se está viendo
  const [anuncio, setAnuncio] = useState(null) // anuncio que se está editando

  useEffect(() => {
    if (!pc.sesion) return
    datos('himnos:listar').then(hs => setHimnos(hs.map(h => ({ ...h, norm: normalizar(h.titulo) })))).catch(() => {})
    datos('biblia:libros').then(ls => setLibros(prepararLibros(ls))).catch(() => {})
  }, [pc.sesion])

  const ir = (s) => {
    setSeccion(s)
    localStorage.setItem('seccion-movil', s)
  }
  // Tocar la vista de la pantalla lleva a lo que se está proyectando
  const irALoProyectado = () => {
    const tipo = pc.pantalla.escena?.tipo
    if (tipo === 'versiculos') ir('biblia')
    else if (tipo === 'video') ir('videos')
    else if (tipo === 'lamina' && pc.himno?.activa) { setAbierto(pc.himno.id); ir('himnos') } else ir('culto')
  }

  if (pc.red === 'clave') {
    return (
      <main className="aviso-red">
        <Icono n="celular" t={44} />
        <h1>Escanea el código otra vez</h1>
        <p>En la computadora abre Biblia e Himnario, toca el icono del celular y escanea el código que aparece.</p>
      </main>
    )
  }

  return (
    <div className="movil">
      <nav className="riel" aria-label="Secciones">
        {SECCIONES.map(([id, nombre, icono]) => (
          <button key={id} aria-current={seccion === id ? 'page' : undefined} onClick={() => { if (seccion === id && id === 'himnos') setAbierto(null); ir(id) }}>
            <Icono n={icono} t={22} />{nombre}
          </button>
        ))}
        {document.fullscreenEnabled && (
          <button className="completa" onClick={() => pantallaCompleta().catch(() => {})}><Icono n="completa" t={20} />Completa</button>
        )}
      </nav>

      <main className="contenido">
        <div hidden={seccion !== 'culto'} className="vista"><Culto pc={pc} himnos={himnos} libros={libros} ir={ir} editarAnuncio={clave => { setAnuncio(clave); ir('anuncios') }} /></div>
        <div hidden={seccion !== 'himnos'} className="vista"><Himnos pc={pc} himnos={himnos} abierto={abierto} abrir={setAbierto} /></div>
        <div hidden={seccion !== 'biblia'} className="vista"><Biblia pc={pc} libros={libros} /></div>
        <div hidden={seccion !== 'videos'} className="vista"><Videos pc={pc} /></div>
        <div hidden={seccion !== 'anuncios'} className="vista"><Anuncios pc={pc} editar={anuncio} alEditar={setAnuncio} /></div>
        <div hidden={seccion !== 'opciones'} className="vista"><Opciones pc={pc} activa={seccion === 'opciones'} /></div>
      </main>

      <Mando pc={pc} alTocar={irALoProyectado} />

      {pc.red !== 'lista' && (
        <div className="sin-red" role="status">
          <strong>{pc.red === 'conectando' ? 'Conectando con la computadora' : 'Se perdió la conexión'}</strong>
          {pc.red === 'perdida' && <p>Revisa que el celular tenga internet y que la app siga abierta en la computadora. Se vuelve a conectar sola.</p>}
        </div>
      )}
    </div>
  )
}
