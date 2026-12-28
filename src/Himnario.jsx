import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import Presentacion from './Presentacion.jsx'
import { cambiarItem, tomarOrden } from './culto.js'
import { usePantalla } from './pantalla.js'
import { haceCuanto, normalizar } from './util.js'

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
  const [filtro, setFiltro] = useState(null) // null | 'favoritos' | 'cantados' | 'revisar'
  const [marcas, setMarcas] = useState({ favoritos: [], cantados: [] })
  const [categoria, setCategoria] = useState('') // grupo entero o "Grupo: Subcategoría"
  const consulta = useDeferredValue(normalizar(busqueda))
  const [item, setItem] = useState(null) // de la lista del culto, si se abrió desde ahí
  const [presentar, setPresentar] = useState(null) // orden del culto o del celular que pide proyectar
  const pedido = useRef(0)

  useEffect(() => {
    window.himnario.listar().then(hs => setHimnos(hs.map(h => ({ ...h, norm: normalizar(h.titulo) }))))
  }, [])

  // Lo cantado cambia al proyectar: se vuelve a leer al volver aquí, al abrir otro himno o al cerrar el proyector
  const { abierto } = usePantalla()
  const leerMarcas = () => window.marcas.himnos().then(setMarcas)
  useEffect(() => { leerMarcas() }, [activa, abierto, himno?.id, filtro])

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
  const favoritos = useMemo(() => {
    const ids = new Set(marcas.favoritos)
    return deCategoria.filter(h => ids.has(h.id))
  }, [deCategoria, marcas])
  const cantados = useMemo(() => {
    const porId = new Map(deCategoria.map(h => [h.id, h]))
    return marcas.cantados.filter(c => porId.has(c.id)).map(c => ({ ...porId.get(c.id), linea: `${haceCuanto(c.fecha)}${c.veces > 1 ? `, ${c.veces} veces en total` : ''}` }))
  }, [deCategoria, marcas])
  const visibles = useMemo(
    () => filtrar({ favoritos, cantados, revisar: porRevisar }[filtro] ?? deCategoria, consulta),
    [deCategoria, porRevisar, favoritos, cantados, filtro, consulta]
  )
  const porLetra = useMemo(() => {
    if (filtro || enLetra.consulta !== consulta) return []
    const ya = new Set(visibles.map(h => h.id))
    const porId = new Map(deCategoria.map(h => [h.id, h]))
    return enLetra.filas.filter(f => porId.has(f.id) && !ya.has(f.id)).map(f => ({ ...porId.get(f.id), linea: f.linea }))
  }, [enLetra, consulta, visibles, deCategoria, filtro])

  const abrir = async (h, deCulto = null, pedir = null) => {
    if (h.id === himno?.id && !deCulto && !pedir) return
    const n = ++pedido.current // si se pulsan varios seguidos, gana el último
    const datos = h.id === himno?.id ? himno : await window.himnario.abrir(h.id)
    if (n !== pedido.current) return
    setHimno(datos)
    setItem(deCulto)
    setPresentar(pedir)
  }

  const cumplir = useEffectEvent((o) => {
    const proyectar = tomarOrden(o)
    if (o.item.clave || proyectar) abrir({ id: o.item.himnoId }, o.item.clave ? o.item : null, proyectar ? o : null)
  })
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
          <div className="filtros">
            {[['favoritos', 'estrella', 'Favoritos'], ['cantados', 'reloj', 'Cantados'], ...(porRevisar.length || filtro === 'revisar' ? [['revisar', 'lapiz', `Por revisar (${porRevisar.length})`]] : [])].map(([id, icono, nombre]) => (
              <button key={id} className="filtro" aria-pressed={filtro === id} onClick={() => setFiltro(filtro === id ? null : id)}><Icono n={icono} t={14} />{nombre}</button>
            ))}
          </div>
        </div>
        <div className="lista" key={`${categoria} ${filtro}`}>
          {visibles.map(fila)}
          {porLetra.length > 0 && <h3>En la letra</h3>}
          {porLetra.map(fila)}
          {himnos.length > 0 && !visibles.length && !porLetra.length && (
            <p className="vacio">{!consulta && filtro === 'favoritos' ? 'Marca un himno con la estrella para tenerlo aquí.' : !consulta && filtro === 'cantados' ? 'Aquí aparecen los himnos que proyectes, del más reciente al más antiguo.' : 'Ningún himno coincide.'} {consulta && (categoria ? 'Prueba a quitar el filtro de categoría.' : 'Prueba con otra palabra o con el número.')}</p>
          )}
          {filtro === 'cantados' && cantados.length > 0 && (
            <button className="filtro borrar-historial" onClick={async () => { await window.marcas.borrarHistorial('himno'); leerMarcas() }}><Icono n="borrar" t={14} />Borrar historial</button>
          )}
        </div>
      </aside>

      {himno
        ? (
          <Presentacion
            key={item?.clave ?? (presentar ? `celular ${presentar.n}` : himno.id)} himno={himno} activa={activa} manejadorRef={manejadorRef}
            alGuardar={alGuardar} presentarYa={presentar}
            modoInicial={(item ?? presentar?.item)?.modo}
            favorito={marcas.favoritos.includes(himno.id)} cantado={marcas.cantados.find(c => c.id === himno.id)}
            alMarcar={async () => { await window.marcas.alternar('himno', himno.id); leerMarcas() }}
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
