import { useEffect, useRef, useState } from 'react'
import Icono from '../Iconos.jsx'
import { TAMANOS } from '../aspecto.js'
import { leerCita } from '../citas.js'
import { haceCuanto } from '../util.js'
import BotonAgregar from './BotonAgregar.jsx'
import BotonSeguro from './BotonSeguro.jsx'
import Fondos from './Fondos.jsx'
import { datos, pedir } from './conexion.js'

function Aspecto({ pc, cerrar, previa, cambiarPrevia }) {
  const e = pc.aspecto
  const poner = (parte) => pedir('aspecto', { parte }, false)
  return (
    <>
      <header className="cabeza"><button className="btn icono" onClick={cerrar} aria-label="Volver"><Icono n="volver" /></button><h1>Letra y fondo</h1></header>
      <div className="lista ajustes">
        <h2>Tamaño de letra</h2>
        <div className="fichas">{TAMANOS.map(([id, nombre]) => <button key={id} aria-pressed={e?.tamano === id} onClick={() => poner({ tamano: id })}>{nombre[0].toUpperCase() + nombre.slice(1)}</button>)}</div>
        <div className="fichas" role="group" aria-label="Alineación">
          {[['center', 'centrado', 'Centrado'], ['left', 'letra', 'A la izquierda']].map(([id, icono, nombre]) => <button key={id} aria-pressed={e?.alinear === id} onClick={() => poner({ alinear: id })}><Icono n={icono} />{nombre}</button>)}
        </div>
        <label className="opcion"><input type="checkbox" checked={Boolean(e?.version)} onChange={x => poner({ version: x.target.checked })} />Mostrar la versión junto a la cita</label>
        <label className="opcion"><input type="checkbox" checked={previa} onChange={x => cambiarPrevia(x.target.checked)} />Elegir el versículo antes de proyectarlo</label>
        {pc.versiones.versiones.length > 1 && (
          <>
            <h2>Versión</h2>
            <div className="fichas">{pc.versiones.versiones.map(v => <button key={v.id} aria-pressed={pc.versiones.activa === v.id} onClick={() => pedir('version', { id: v.id })}>{v.nombre}</button>)}</div>
          </>
        )}
        <h2>Fondo</h2>
        <Fondos fondo={e?.fondo} oscuro={e?.oscuro} poner={poner} />
      </div>
    </>
  )
}

export default function Biblia({ pc, libros }) {
  const [libro, setLibro] = useState(null)
  const [capitulos, setCapitulos] = useState([])
  const [capitulo, setCapitulo] = useState(null)
  const [versiculos, setVersiculos] = useState([])
  const [desde, setDesde] = useState(null) // null: de uno en uno | 0: falta el primero | n: falta el último
  const [otra, setOtra] = useState(null) // null | 'buscar' | 'marcas' | 'aspecto'
  const [texto, setTexto] = useState('')
  const [resultado, setResultado] = useState({ aviso: '', filas: [] })
  const [marcas, setMarcas] = useState({ favoritos: [], leidos: [] })
  const [previa, setPrevia] = useState(() => localStorage.getItem('previa-movil') === 'si') // tocar elige, y un botón proyecta
  const [elegido, setElegido] = useState(null) // { desde, hasta }
  const lista = useRef(null)
  const enPC = pc.biblia
  const { activa } = pc.versiones

  const leerMarcas = () => datos('marcas:biblia').then(setMarcas).catch(() => {})
  const abrirLibro = async (l) => {
    const caps = await datos('biblia:capitulos', l.id)
    setLibro(l)
    setCapitulos(caps)
    setCapitulo(null)
    setOtra(null)
    if (caps.length === 1) abrirCapitulo(l, caps[0])
  }
  const abrirCapitulo = async (l, cap) => {
    setVersiculos(await datos('biblia:versiculos', cap.id))
    setLibro(l)
    setCapitulo(cap)
    setDesde(null)
    setElegido(null)
    setOtra(null)
  }
  const proyectar = (l, num, a, z) => pedir('pasaje', { libroId: l.id, capitulo: num, desde: Math.min(a, z), hasta: Math.max(a, z) })
  // Abre el capítulo de una cita y la proyecta
  const irA = async (l, num, a, z) => {
    const caps = await datos('biblia:capitulos', l.id)
    setCapitulos(caps)
    await abrirCapitulo(l, caps.find(c => c.numero === num))
    if (a) proyectar(l, num, a, z ?? a)
  }

  // Capítulo de al lado, aunque sea de otro libro
  const indice = capitulos.findIndex(c => c.id === capitulo?.id)
  const vecino = async (paso) => {
    if (capitulos[indice + paso]) await abrirCapitulo(libro, capitulos[indice + paso])
    else {
      const l = libros[libros.indexOf(libro) + paso]
      const caps = await datos('biblia:capitulos', l.id)
      setCapitulos(caps)
      await abrirCapitulo(l, paso > 0 ? caps[0] : caps.at(-1))
    }
    lista.current?.scrollTo(0, 0)
  }

  // El celular sigue a la PC cuando pasa de capítulo con «Siguiente»
  const vivo = enPC?.vivo && enPC.activa && pc.pantalla.escena?.tipo === 'versiculos'
  const claveVivo = vivo ? `${enPC.libroId}:${enPC.capitulo}` : ''
  useEffect(() => {
    if (!claveVivo || !libros.length) return
    const [l, c] = claveVivo.split(':').map(Number)
    let vigente = true
    datos('biblia:capitulos', l).then(async caps => {
      const cap = caps.find(x => x.numero === c)
      const vs = await datos('biblia:versiculos', cap.id)
      if (!vigente) return
      setLibro(libros.find(x => x.id === l))
      setCapitulos(caps)
      setCapitulo(cap)
      setVersiculos(vs)
    }).catch(() => {})
    return () => { vigente = false }
  }, [claveVivo, libros, activa])

  const esElCapitulo = vivo && enPC.libroId === libro?.id && enPC.capitulo === capitulo?.numero
  const dentro = (r, n) => Boolean(r) && n >= r.desde && n <= r.hasta
  const marcado = (n) => (elegido ? dentro(elegido, n) : esElCapitulo && dentro(enPC, n)) || n === desde
  const pasaje = elegido ?? (esElCapitulo ? enPC : null)
  const primero = esElCapitulo ? enPC.desde : null
  useEffect(() => {
    lista.current?.querySelector(`[data-n="${primero}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [primero, versiculos])

  const tocar = (n) => {
    if (desde === 0) return setDesde(n)
    const a = desde ?? n
    if (previa) setElegido({ desde: Math.min(a, n), hasta: Math.max(a, n) })
    else proyectar(libro, capitulo.numero, a, n)
    setDesde(null)
  }

  useEffect(() => {
    const q = texto.trim()
    if (q.length < 2) return
    const id = setTimeout(async () => {
      try {
        const c = leerCita(libros, q)
        if (c) {
          let { capitulo: num, desde: a, hasta: z } = c
          const caps = await datos('biblia:capitulos', c.libro.id)
          if (caps.length === 1 && !a && num > 1) { a = z = num; num = 1 }
          const cap = caps.find(x => x.numero === num)
          if (!cap) return setResultado({ aviso: `${c.libro.nombre} tiene ${caps.length} capítulos.`, filas: [] })
          const vs = await datos('biblia:versiculos', cap.id)
          if (a && a > vs.length) return setResultado({ aviso: `${c.libro.nombre} ${num} tiene ${vs.length} versículos.`, filas: [] })
          z = a && Math.min(Math.max(a, z), vs.length)
          return setResultado({ aviso: '', filas: [{ id: 'cita', cita: `${c.libro.nombre} ${num}${a ? `:${a}${z > a ? `-${z}` : ''}` : ''}`, texto: a ? vs[a - 1].texto : 'Abrir el capítulo', ir: () => irA(c.libro, num, a, z) }] })
        }
        const { total, filas } = await datos('biblia:buscar', q)
        setResultado({
          aviso: total ? `${total} versículos` : 'Nada coincide. Prueba con otras palabras o con una cita.',
          filas: filas.map(f => ({ id: f.id, cita: `${f.libro} ${f.capitulo}:${f.numero}`, texto: f.texto, ir: () => irA(libros.find(l => l.nombre === f.libro), f.capitulo, f.numero) }))
        })
      } catch { /* sin conexión: ya se avisa en pantalla */ }
    }, 300)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, libros])

  if (otra === 'aspecto') return <Aspecto pc={pc} cerrar={() => setOtra(null)} previa={previa} cambiarPrevia={si => { localStorage.setItem('previa-movil', si ? 'si' : 'no'); setPrevia(si); setElegido(null) }} />

  if (otra === 'buscar') {
    return (
      <>
        <div className="fila-busqueda">
          <button className="btn icono" onClick={() => setOtra(null)} aria-label="Volver"><Icono n="volver" /></button>
          <input type="search" autoFocus enterKeyHint="search" placeholder="Juan 3 16, o palabras del versículo" aria-label="Buscar en la Biblia" value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }} />
        </div>
        <div className="lista">
          {texto.trim().length < 2
            ? <p className="vacio">Al tocar un resultado se proyecta.</p>
            : (
              <>
                {resultado.aviso && <p className="vacio">{resultado.aviso}</p>}
                {resultado.filas.map(f => <button key={f.id} className="renglon" onClick={f.ir}><span><strong>{f.cita}</strong><small>{f.texto}</small></span></button>)}
              </>
              )}
        </div>
      </>
    )
  }

  if (otra === 'marcas') {
    const cita = (m) => `${libros.find(l => l.id === m.libroId)?.nombre} ${m.capitulo}:${m.desde}${m.hasta > m.desde ? `-${m.hasta}` : ''}`
    const fila = (m, i) => <button key={i} className="renglon" onClick={() => irA(libros.find(l => l.id === m.libroId), m.capitulo, m.desde, m.hasta)}><span>{cita(m)}{m.fecha && <small>{haceCuanto(m.fecha)}</small>}</span></button>
    return (
      <>
        <header className="cabeza"><button className="btn icono" onClick={() => setOtra(null)} aria-label="Volver"><Icono n="volver" /></button><h1>Favoritos y leídos</h1></header>
        <div className="lista dos">
          <section><h2>Favoritos</h2>{marcas.favoritos.map(fila)}{!marcas.favoritos.length && <p className="vacio">Proyecta un pasaje y toca la estrella.</p>}</section>
          <section><h2>Leídos hace poco</h2>{marcas.leidos.map(fila)}{!marcas.leidos.length && <p className="vacio">Todavía nada.</p>}{marcas.leidos.length > 0 && <div className="botones al-final"><BotonSeguro nombre="Borrar historial" hacer={async () => { await datos('marcas:borrarHistorial', 'versiculo').catch(() => {}); leerMarcas() }} /></div>}</section>
        </div>
      </>
    )
  }

  const letraYFondo = <button className={`btn corto ${pasaje && capitulo ? 'icono' : ''}`} aria-label="Letra y fondo" onClick={() => setOtra('aspecto')}><Icono n="imagen" />{!(pasaje && capitulo) && <span>Letra y fondo</span>}</button>
  const herramientas = (
    <>
      <button className="btn" onClick={() => setOtra('buscar')}><Icono n="buscar" />Buscar</button>
      <button className="btn icono" aria-label="Favoritos y leídos" onClick={() => { leerMarcas(); setOtra('marcas') }}><Icono n="estrella" /></button>
      {letraYFondo}
    </>
  )

  if (!libro) {
    return (
      <>
        <header className="cabeza"><h1>Elige un libro</h1>{herramientas}</header>
        <div className="lista cuadros libros-movil">
          {libros.map(l => <button key={l.id} data-grupo={l.grupo} aria-label={l.nombre} onClick={() => abrirLibro(l)}>{l.corto}</button>)}
        </div>
      </>
    )
  }

  if (!capitulo) {
    return (
      <>
        <header className="cabeza"><button className="btn icono" onClick={() => setLibro(null)} aria-label="Ver los libros"><Icono n="volver" /></button><h1>{libro.nombre}: elige el capítulo</h1>{letraYFondo}</header>
        <div className="lista cuadros" data-grupo={libro.grupo}>
          {capitulos.map(c => <button key={c.id} onClick={() => abrirCapitulo(libro, c)}>{c.numero}</button>)}
        </div>
      </>
    )
  }

  return (
    <>
      <header className="cabeza">
        <button className="btn icono" onClick={() => { if (capitulos.length > 1) setCapitulo(null); else setLibro(null) }} aria-label="Ver los capítulos"><Icono n="volver" /></button>
        <h1>{libro.nombre.length > 9 ? libro.corto : libro.nombre} {capitulo.numero}</h1>
        <button className="btn" aria-pressed={desde !== null} onClick={() => setDesde(desde === null ? 0 : null)}><Icono n="rango" />{desde === null ? 'Varios' : desde ? 'Toca el último' : 'Toca el primero'}</button>
        {pasaje && (
          <>
            <button className="btn icono" aria-label="Guardar en favoritos" onClick={async () => { await datos('marcas:alternar', 'versiculo', versiculos.find(v => v.numero === pasaje.desde).id, String(pasaje.hasta)); leerMarcas() }}>
              <Icono n={marcas.favoritos.some(f => f.libroId === libro.id && f.capitulo === capitulo.numero && f.desde === pasaje.desde && f.hasta === pasaje.hasta) ? 'estrellaLlena' : 'estrella'} />
            </button>
            <BotonAgregar item={{ que: 'pasaje', libroId: libro.id, nombre: libro.nombre, capitulo: capitulo.numero, desde: pasaje.desde, hasta: pasaje.hasta }} />
          </>
        )}
        {pasaje
          ? (
            <>
              <button className="btn icono" aria-label="Buscar" onClick={() => setOtra('buscar')}><Icono n="buscar" /></button>
              {letraYFondo}
            </>
            )
          : herramientas}
      </header>
      <div className="lista versos" ref={lista}>
        {versiculos.map(v => (
          <button key={v.id} data-n={v.numero} aria-current={marcado(v.numero) || undefined} onClick={() => tocar(v.numero)}><b>{v.numero}</b><span>{v.texto}</span></button>
        ))}
        <div className="botones al-final">
          <button className="btn" disabled={!indice && libro === libros[0]} onClick={() => vecino(-1)}><Icono n="anterior" />Capítulo anterior</button>
          <button className="btn" disabled={indice === capitulos.length - 1 && libro === libros.at(-1)} onClick={() => vecino(1)}>Capítulo siguiente<Icono n="siguiente" /></button>
        </div>
      </div>
      {elegido && (
        <button className="btn principal proyectar-elegido" onClick={() => { proyectar(libro, capitulo.numero, elegido.desde, elegido.hasta); setElegido(null) }}>
          <Icono n="pantalla" />Proyectar {libro.nombre} {capitulo.numero}:{elegido.desde}{elegido.hasta > elegido.desde && `-${elegido.hasta}`}
        </button>
      )}
    </>
  )
}
