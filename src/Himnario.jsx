import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import Presentacion from './Presentacion.jsx'
import { cambiarItem } from './culto.js'
import { normalizar } from './util.js'

function filtrar(himnos, consulta) {
  if (!consulta) return himnos
  if (/^\d+$/.test(consulta)) {
    // El número exacto primero: "12" antes que "120"
    return himnos.filter(h => String(h.numero).startsWith(String(Number(consulta))))
  }
  return himnos.filter(h => h.norm.includes(consulta))
}

// Las categorías se llaman "Grupo: Subcategoría"; algunas son solo "Grupo"
const esDe = (h, categoria) =>
  !categoria || h.categoria === categoria || Boolean(h.categoria?.startsWith(`${categoria}: `))

function agrupar(himnos) {
  const grupos = new Map()
  const ordenados = himnos.filter(h => h.categoria).sort((a, b) => a.categoriaId - b.categoriaId)
  for (const { categoria } of ordenados) {
    const [nombre, sub] = categoria.split(': ')
    if (!grupos.has(nombre)) grupos.set(nombre, { nombre, total: 0, subs: new Map() })
    const g = grupos.get(nombre)
    g.total++
    if (sub) g.subs.set(sub, (g.subs.get(sub) ?? 0) + 1)
  }
  return [...grupos.values()]
}

export default function Himnario({ activa, enCulto, orden, manejadorRef }) {
  const [himnos, setHimnos] = useState([])
  const [himno, setHimno] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [enLetra, setEnLetra] = useState({ consulta: '', filas: [] })
  const [soloRevisar, setSoloRevisar] = useState(false)
  const [categoria, setCategoria] = useState('') // grupo entero o "Grupo: Subcategoría"
  const consulta = useDeferredValue(normalizar(busqueda))
  const [item, setItem] = useState(null) // de la lista del culto, si se abrió desde ahí
  const [presentarYa, setPresentarYa] = useState(0) // número de la orden del culto que pide presentar
  const pedido = useRef(0)

  useEffect(() => {
    window.himnario.listar().then(hs => setHimnos(hs.map(h => ({ ...h, norm: normalizar(h.titulo) }))))
  }, [])

  useEffect(() => {
    if (consulta.length < 3 || /^\d+$/.test(consulta)) return
    const id = setTimeout(async () => {
      const filas = await window.himnario.buscarLetra(consulta)
      setEnLetra({ consulta, filas })
    }, 200)
    return () => clearTimeout(id)
  }, [consulta])

  const grupos = useMemo(() => agrupar(himnos), [himnos])
  const deCategoria = useMemo(() => himnos.filter(h => esDe(h, categoria)), [himnos, categoria])
  const porRevisar = useMemo(() => deCategoria.filter(h => h.estado === 'revisar'), [deCategoria])
  const visibles = useMemo(
    () => filtrar(soloRevisar ? porRevisar : deCategoria, consulta),
    [deCategoria, porRevisar, soloRevisar, consulta]
  )
  const porLetra = useMemo(() => {
    if (soloRevisar || enLetra.consulta !== consulta) return []
    const ya = new Set(visibles.map(h => h.id))
    const porId = new Map(deCategoria.map(h => [h.id, h]))
    return enLetra.filas.filter(f => porId.has(f.id) && !ya.has(f.id)).map(f => ({ ...porId.get(f.id), linea: f.linea }))
  }, [enLetra, consulta, visibles, deCategoria, soloRevisar])

  const abrir = async (h, deCulto = null, presentar = 0) => {
    if (h.id === himno?.id && !deCulto) return
    const n = ++pedido.current // si se pulsan varios seguidos, gana el último
    const datos = h.id === himno?.id ? himno : await window.himnario.abrir(h.id)
    if (n !== pedido.current) return
    setHimno(datos)
    setItem(deCulto)
    setPresentarYa(presentar)
  }

  const cumplir = useEffectEvent((o) => abrir({ id: o.item.himnoId }, o.item, o.proyectar ? o.n : 0))
  useEffect(() => { if (orden) cumplir(orden) }, [orden])

  const alGuardar = (laminas) => {
    setHimno(h => ({ ...h, laminas, estado: 'manual' }))
    setHimnos(hs => hs.map(h => (h.id === himno.id ? { ...h, estado: 'manual' } : h)))
  }

  const fila = (h) => (
    <button key={h.id} className="fila" aria-current={himno?.id === h.id || undefined} onClick={() => abrir(h)}>
      <span className="num">{h.numero}</span>
      <span className="crece">{h.titulo}{h.linea && <small>{h.linea}</small>}</span>
      {h.estado === 'revisar' && <span className="aviso" title="Tiempos por revisar"><Icono n="reloj" t={14} /></span>}
    </button>
  )

  return (
    <div className="seccion" hidden={!activa} data-sin-panel={enCulto || undefined}>
      <aside className="panel">
        <div className="panel-cabeza">
          <label className="buscador">
            <Icono n="buscar" t={16} />
            <input
              type="search" placeholder="Número, título o letra" aria-label="Buscar himno"
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              onKeyDown={e => {
                const primero = visibles[0] ?? porLetra[0]
                if (e.key === 'Enter' && primero) { abrir(primero); e.target.blur() }
                if (e.key === 'Escape') { setBusqueda(''); e.target.blur() }
              }}
            />
          </label>
          <div className="categoria" data-activa={categoria !== ''}>
            <select
              aria-label="Filtrar por categoría" value={categoria}
              onChange={e => { setCategoria(e.target.value); e.target.blur() }}
            >
              <option value="">Todas las categorías ({himnos.length})</option>
              {grupos.map(g => (g.subs.size
                ? (
                  <optgroup key={g.nombre} label={g.nombre}>
                    <option value={g.nombre}>{g.nombre}: todo ({g.total})</option>
                    {[...g.subs].map(([sub, n]) => (
                      <option key={sub} value={`${g.nombre}: ${sub}`}>{sub} ({n})</option>
                    ))}
                  </optgroup>
                  )
                : <option key={g.nombre} value={g.nombre}>{g.nombre} ({g.total})</option>
              ))}
            </select>
            {categoria && (
              <button className="btn icono" title="Quitar el filtro" aria-label="Quitar el filtro" onClick={() => setCategoria('')}>
                <Icono n="cerrar" t={16} />
              </button>
            )}
          </div>
          {(porRevisar.length > 0 || soloRevisar) && (
            <button className="filtro" aria-pressed={soloRevisar} onClick={() => setSoloRevisar(!soloRevisar)}>
              <Icono n="reloj" t={14} />Tiempos por revisar ({porRevisar.length})
            </button>
          )}
        </div>
        <div className="lista" key={categoria}>
          {visibles.map(fila)}
          {porLetra.length > 0 && <h3>En la letra</h3>}
          {porLetra.map(fila)}
          {himnos.length > 0 && !visibles.length && !porLetra.length && (
            <p className="vacio">Ningún himno coincide. {categoria ? 'Prueba a quitar el filtro de categoría.' : 'Prueba con otra palabra o con el número.'}</p>
          )}
        </div>
      </aside>

      {himno
        ? (
          <Presentacion
            key={item?.clave ?? himno.id} himno={himno} activa={activa} manejadorRef={manejadorRef}
            alGuardar={alGuardar} presentarYa={presentarYa}
            modoInicial={item?.modo}
            alCambiarModo={item ? modo => cambiarItem(item.clave, { modo }) : undefined}
          />
          )
        : (
          <main className="inicio">
            <Icono n="himno" t={40} />
            <h1>Elige un himno</h1>
            <p>Escribe su número en el buscador y pulsa Enter.</p>
            <dl>
              <dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Diapositiva anterior o siguiente</dd>
              <dt><kbd>Espacio</kbd></dt><dd>Reproducir o pausar</dd>
              <dt><kbd>B</kbd></dt><dd>Pantalla en negro</dd>
              <dt><kbd>Esc</kbd></dt><dd>Cerrar el proyector</dd>
            </dl>
          </main>
          )}
    </div>
  )
}
