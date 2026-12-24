import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import Biblia from './Biblia.jsx'
import Culto from './Culto.jsx'
import Himnario from './Himnario.jsx'
import { abrirItem, siguienteItem, useCulto } from './culto.js'
import { abrirProyector, alternarNegro, cerrarProyector, usePantalla } from './pantalla.js'
import { estaEditando } from './util.js'
import './estilos.css'

const SECCIONES = [['himnario', 'Himnario', 'himno'], ['biblia', 'Biblia', 'biblia'], ['culto', 'Culto', 'culto']]

function descripcion({ escena, negro }) {
  if (negro) return 'Pantalla en negro'
  return escena?.resumen ?? 'Nada proyectado todavía'
}

export default function App() {
  const [seccion, setSeccion] = useState(() => localStorage.getItem('seccion') ?? 'himnario')
  const pantalla = usePantalla()
  const [version, setVersion] = useState({})
  const [actualizando, setActualizando] = useState(false) // pide confirmar: la app se cierra un momento
  const { orden } = useCulto()
  const manejadorRef = useRef(null) // teclas de la sección visible

  // En Culto, su lista reemplaza al panel izquierdo y al lado se ve el himno o el pasaje abierto
  const enCulto = seccion === 'culto'
  const vista = !enCulto ? seccion : { himno: 'himnario', pasaje: 'biblia' }[orden?.item.tipo]
  const ordenDe = (tipo) => (orden?.item.tipo === tipo ? orden : null)

  const comun = useEffectEvent((tecla) => {
    if (tecla === 'b' || tecla === 'B' || tecla === '.') { alternarNegro(); return true }
    if (tecla === 'Escape') { cerrarProyector(); return true }
    if (enCulto && (tecla === 'n' || tecla === 'N')) {
      const item = siguienteItem()
      if (item) abrirItem(item, true)
      return true
    }
    return manejadorRef.current?.(tecla) ?? false
  })

  useEffect(() => {
    const alPulsar = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || estaEditando(e.target)) return
      if (comun(e.key)) e.preventDefault()
    }
    window.addEventListener('keydown', alPulsar)
    const soltar = window.proyector.alPulsarTecla(tecla => comun(tecla))
    return () => {
      window.removeEventListener('keydown', alPulsar)
      soltar()
    }
  }, [])

  useEffect(() => {
    window.app.version().then(setVersion)
    return window.app.alHaberActualizacion(lista => setVersion(v => ({ ...v, lista })))
  }, [])

  const cambiarSeccion = (s) => {
    setSeccion(s)
    localStorage.setItem('seccion', s)
  }

  return (
    <div className="app">
      <header className="barra" title={version.actual && `Versión ${version.actual}`}>
        <nav className="secciones" aria-label="Secciones">
          {SECCIONES.map(([id, nombre, icono]) => (
            <button key={id} aria-current={seccion === id ? 'page' : undefined} onClick={() => cambiarSeccion(id)}>
              <Icono n={icono} />{nombre}
            </button>
          ))}
        </nav>

        <div className="al-aire" data-activo={pantalla.abierto && !pantalla.negro && Boolean(pantalla.escena)}>
          <span className="luz" />
          <span className="recorte">{pantalla.abierto ? descripcion(pantalla) : 'Proyector cerrado'}</span>
        </div>

        <div className="grupo">
          {version.lista && (actualizando
            ? (
              <>
                <span>Se cerrará un momento</span>
                <button className="btn principal" onClick={() => window.app.actualizar()}>Actualizar ahora</button>
                <button className="btn" onClick={() => setActualizando(false)}>Después</button>
              </>
              )
            : (
              <button className="btn" onClick={() => setActualizando(true)} title={`Tienes la ${version.actual}. Si no la instalas ahora, se instala sola al cerrar la app.`}>
                <Icono n="bajada" />Versión {version.lista}
              </button>
              ))}
          <button
            className="btn" aria-pressed={pantalla.negro} onClick={alternarNegro}
            disabled={!pantalla.abierto} title="Pantalla en negro (tecla B)"
          >
            <Icono n="negro" />Negro
          </button>
          {pantalla.abierto
            ? <button className="btn" onClick={cerrarProyector} title="Cerrar proyector (Esc)"><Icono n="cerrar" />Cerrar proyector</button>
            : <button className="btn" onClick={abrirProyector}><Icono n="pantalla" />Abrir proyector</button>}
        </div>
      </header>

      <div className="cuerpo">
        {enCulto && <Culto />}
        {/* Las dos secciones siguen montadas: al volver, todo está donde se dejó */}
        <Himnario activa={vista === 'himnario'} enCulto={enCulto} orden={ordenDe('himno')} manejadorRef={manejadorRef} />
        <Biblia activa={vista === 'biblia'} enCulto={enCulto} orden={ordenDe('pasaje')} manejadorRef={manejadorRef} />
        {!vista && (
          <main className="inicio">
            <Icono n="culto" t={40} />
            <h1>Prepara el orden del culto</h1>
            <p>Agrega himnos, citas y notas en la lista. Se guarda sola.</p>
            <dl>
              <dt>Clic en la lista</dt><dd>Abrir sin proyectar</dd>
              <dt><Icono n="pantalla" /></dt><dd>Proyectar en ese momento</dd>
              <dt><kbd>N</kbd></dt><dd>Proyectar lo que sigue</dd>
            </dl>
          </main>
        )}
      </div>
    </div>
  )
}
