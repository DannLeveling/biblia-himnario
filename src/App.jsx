import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import Anuncio from './Anuncio.jsx'
import Anuncios from './Anuncios.jsx'
import Biblia from './Biblia.jsx'
import Culto from './Culto.jsx'
import Himnario from './Himnario.jsx'
import Videos from './Videos.jsx'
import Opciones from './Opciones.jsx'
import { cambiarAnuncio, pausarCuenta, sumarTiempo } from './anuncioVivo.js'
import { esAnuncio, itemImagen } from './anuncios.js'
import {
  abrirItem, elegirLista, eliminarLista, guardarItems, listaActual, mover, nuevaLista, quitar, renombrar, siguienteItem, useCulto
} from './culto.js'
import { itemHimno, itemPasaje, nombreDe } from './items.js'
import { publicar, useOrden } from './ordenes.js'
import { abrirProyector, alternarNegro, cerrarProyector, usePantalla } from './pantalla.js'
import { estaEditando } from './util.js'
import { useVideo } from './video.js'
import './estilos.css'

const SECCIONES = [['himnario', 'Himnario', 'himno'], ['biblia', 'Biblia', 'biblia'], ['videos', 'Videos', 'video'], ['anuncios', 'Anuncios', 'letra'], ['culto', 'Culto', 'culto']]

function descripcion({ escena, negro }) {
  if (negro) return 'Pantalla en negro'
  return escena?.resumen ?? 'Nada proyectado todavía'
}

export default function App() {
  const [seccion, setSeccion] = useState(() => localStorage.getItem('seccion') ?? 'himnario')
  const pantalla = usePantalla()
  const [version, setVersion] = useState({})
  const [actualizando, setActualizando] = useState(false) // pide confirmar: la app se cierra un momento
  const [opciones, setOpciones] = useState(null) // null | 'todo' | 'celular'
  const [remota, setRemota] = useState(null) // himno o pasaje que pidió el celular
  const [celulares, setCelulares] = useState(0)
  const [versiones, setVersiones] = useState({ activa: 0, versiones: [] })
  const culto = useCulto()
  const { vivo } = useVideo()
  const { orden } = culto
  const manejadorRef = useRef(null) // teclas de la sección visible
  const editorRef = useRef(null) // el anuncio que se está editando

  // En Culto, su lista reemplaza al panel izquierdo y al lado se ve el himno o el pasaje abierto
  const enCulto = seccion === 'culto'
  const enAnuncios = seccion === 'anuncios'
  const vista = enAnuncios ? null : !enCulto ? seccion : { himno: 'himnario', pasaje: 'biblia', video: 'videos' }[orden?.item.tipo]
  const anuncio = (enCulto || enAnuncios) && esAnuncio(orden?.item.tipo) && listaActual(culto)?.items.some(i => i.clave === orden.item.clave)
  const ordenDe = (tipo) => {
    const o = enCulto ? orden : remota
    return o?.item.tipo === tipo ? o : null
  }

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
    window.biblia.versiones().then(setVersiones)
    return window.app.alHaberActualizacion(e => setVersion(v => ({ ...v, ...e })))
  }, [])

  const cambiarVersion = async (id) => {
    await window.biblia.usarVersion(id)
    setVersiones(await window.biblia.versiones())
  }

  const cambiarSeccion = (s) => {
    setSeccion(s)
    setRemota(null)
    localStorage.setItem('seccion', s)
  }

  // ---- Celular: lo que ve ----
  useEffect(() => { window.remoto.info().then(i => setCelulares(i.conectados)); return window.remoto.alConectar(setCelulares) }, [])
  useEffect(() => { publicar('pantalla', pantalla) }, [pantalla])
  useEffect(() => { publicar('version', version) }, [version])
  useEffect(() => { publicar('versiones', versiones) }, [versiones])
  useEffect(() => {
    const sigue = siguienteItem(culto)
    publicar('culto', {
      id: culto.id, listas: culto.listas.map(l => ({ id: l.id, nombre: l.nombre })), items: listaActual(culto)?.items ?? [],
      actual: enCulto || anuncio ? orden?.item.clave ?? null : null, sigue: sigue && { clave: sigue.clave, nombre: nombreDe(sigue) }
    })
  }, [culto, orden, enCulto, anuncio])

  // ---- Celular: lo que pide ----
  const pedir = (item, para) => {
    cambiarSeccion(para)
    setRemota({ n: Date.now(), item, proyectar: true })
  }
  const proyectarItem = (item) => {
    cambiarSeccion('culto')
    abrirItem(item, true)
  }
  const crearItem = ({ que, ...d }) => ({
    himno: () => itemHimno(d, d.modo),
    pasaje: () => itemPasaje({ id: d.libroId, nombre: d.nombre }, d.capitulo, d.desde, d.hasta),
    item: () => d.item,
    video: () => ({ ...d.item, tipo: 'video' }),
    imagen: () => itemImagen(d.imagen, (listaActual(culto)?.items.filter(i => i.tipo === 'imagen').length ?? 0) + 1)
  })[que]()
  useOrden('himno', ({ id, modo, lamina }) => pedir({ tipo: 'himno', himnoId: id, modo, lamina }, 'himnario'))
  useOrden('pasaje', (p) => pedir({ tipo: 'pasaje', ...p }, 'biblia'))
  useOrden('video', ({ item }) => pedir({ ...item, tipo: 'video' }, 'videos'))
  useOrden('mover-pantalla', ({ paso }) => manejadorRef.current?.(paso > 0 ? 'ArrowRight' : 'ArrowLeft'))
  useOrden('proyector', ({ abrir }) => (abrir ? abrirProyector() : cerrarProyector()))
  useOrden('negro', alternarNegro)
  useOrden('version', ({ id }) => cambiarVersion(id))
  useOrden('culto-abrir', ({ clave }) => {
    const item = listaActual(culto)?.items.find(i => i.clave === clave)
    if (item) proyectarItem(item)
  })
  useOrden('culto-agregar', async ({ proyectar, ...d }) => {
    const item = await guardarItems([crearItem(d)])
    if (proyectar) proyectarItem(item)
  })
  useOrden('anuncio-editar', ({ clave, parte }) => {
    const editor = editorRef.current
    if (editor?.d.clave === clave) return editor.cambiar(parte)
    const item = listaActual(culto)?.items.find(i => i.clave === clave)
    if (item) cambiarAnuncio(item, parte)
  })
  useOrden('cuenta', ({ pausar, sumar }) => (sumar ? sumarTiempo(Number(sumar)) : pausarCuenta(Boolean(pausar))))
  useOrden('culto-quitar', ({ clave }) => quitar(clave))
  useOrden('culto-mover', ({ clave, destino }) => mover(clave, destino))
  useOrden('culto-lista', ({ id }) => elegirLista(id))
  useOrden('culto-nueva', nuevaLista)
  useOrden('culto-renombrar', ({ nombre }) => renombrar(String(nombre)))
  useOrden('culto-eliminar', ({ id }) => eliminarLista(id))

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
          <span className="recorte">{pantalla.abierto ? `${descripcion(pantalla)}${(vivo?.fase === 'pausa' || pantalla.escena?.queda != null) && !pantalla.negro ? ' (en pausa)' : ''}` : 'Proyector cerrado'}</span>
        </div>

        <div className="grupo">
          {version.fase === 'lista' && (actualizando
            ? (
              <>
                <span>Se cerrará un momento</span>
                <button className="btn principal" onClick={() => window.app.actualizar()}>Actualizar ahora</button>
                <button className="btn" onClick={() => setActualizando(false)}>Después</button>
              </>
              )
            : (
              <button className="btn" onClick={() => setActualizando(true)} title={`Tienes la ${version.actual}. Si no la instalas ahora, se instala sola al cerrar la app.`}>
                <Icono n="bajada" />Versión {version.version}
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
          <button className="btn icono" data-conectado={celulares > 0 || undefined} onClick={() => setOpciones('celular')} aria-label="Usar el celular" title={celulares ? `${celulares} ${celulares === 1 ? 'celular conectado' : 'celulares conectados'}` : 'Usar el celular como control'}><Icono n="celular" /></button>
          <button className="btn icono" onClick={() => setOpciones('todo')} aria-label="Opciones" title="Opciones: pantalla, copias y versiones"><Icono n="opciones" /></button>
        </div>
      </header>

      <div className="cuerpo">
        {enCulto && <Culto />}
        {enAnuncios && <Anuncios />}
        {/* Las dos secciones siguen montadas: al volver, todo está donde se dejó */}
        <Himnario activa={vista === 'himnario'} enCulto={enCulto} orden={ordenDe('himno')} manejadorRef={manejadorRef} />
        <Biblia activa={vista === 'biblia'} enCulto={enCulto} orden={ordenDe('pasaje')} manejadorRef={manejadorRef} versiones={versiones} cambiarVersion={cambiarVersion} />
        <Videos activa={vista === 'videos'} enCulto={enCulto} orden={ordenDe('video')} manejadorRef={manejadorRef} />
        {anuncio && <Anuncio key={orden.item.clave} orden={orden} enCulto={enCulto} manejadorRef={manejadorRef} editorRef={editorRef} />}
        {enAnuncios && !anuncio && (
          <main className="inicio">
            <Icono n="letra" t={40} />
            <h1>Proyecta un anuncio</h1>
            <p>Elige a la izquierda un texto, una imagen o una cuenta regresiva. Se guarda en la lista del culto.</p>
          </main>
        )}
        {enCulto && !vista && !anuncio && (
          <main className="inicio">
            <Icono n="culto" t={40} />
            <h1>Prepara el orden del culto</h1>
            <p>Agrega himnos, citas, anuncios y notas en la lista. Se guarda sola.</p>
            <dl>
              <dt>Clic en la lista</dt><dd>Abrir sin proyectar</dd>
              <dt><Icono n="pantalla" /></dt><dd>Proyectar en ese momento</dd>
              <dt><kbd>N</kbd></dt><dd>Proyectar lo que sigue</dd>
            </dl>
          </main>
        )}
      </div>
      {opciones && <Opciones version={version} ir={opciones} celulares={celulares} alCerrar={() => setOpciones(null)} alCambiarVersion={setVersiones} />}
    </div>
  )
}
