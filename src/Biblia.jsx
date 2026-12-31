import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Aspecto from './Aspecto.jsx'
import BotonCulto from './BotonCulto.jsx'
import Icono from './Iconos.jsx'
import Versiculos from './Versiculos.jsx'
import { abrirProyector, mostrar, usePantalla } from './pantalla.js'
import { tomarOrden } from './culto.js'
import { itemPasaje } from './items.js'
import { publicar, useOrden } from './ordenes.js'
import { crearPaginas } from './pasajes.js'
import { guardarEstilo, leerEstilo } from './aspecto.js'
import { haceCuanto } from './util.js'
import { buscarLibro, leerCita, prepararLibros } from './citas.js'

export default function Biblia({ activa, enCulto, orden, manejadorRef, versiones, cambiarVersion }) {
  const [libros, setLibros] = useState([])
  const [libro, setLibro] = useState(null)
  const [capitulos, setCapitulos] = useState([])
  const [capitulo, setCapitulo] = useState(null)
  const [versiculos, setVersiculos] = useState([])
  const [pasaje, setPasaje] = useState(null) // { desde, hasta, paginas, i }: lo elegido, ya en diapositivas
  const [previa, setPrevia] = useState(() => localStorage.getItem('vista-previa') === 'si') // ver antes de proyectar
  const [eligiendo, setEligiendo] = useState(null) // null | 'inicio' | número inicial
  const [busqueda, setBusqueda] = useState('')
  const [resultados, setResultados] = useState([])
  const [aviso, setAviso] = useState('') // qué se encontró, o por qué no
  const [estilo, setEstilo] = useState(leerEstilo)
  const [lista, setLista] = useState('libros') // libros | favoritos | leidos
  const [marcas, setMarcas] = useState({ favoritos: [], leidos: [] })
  const version = versiones.versiones.find(v => v.id === versiones.activa)?.nombre
  const texto = useRef(null)
  const pedido = useRef(0)
  const pantalla = usePantalla()
  const escena = pasaje?.paginas[pasaje.i]
  const vivo = Boolean(escena) && pantalla.escena === escena

  useEffect(() => {
    window.fondo.leer().then(fondo => setEstilo(e => ({ ...e, fondo })))
    window.biblia.libros().then(ls => setLibros(prepararLibros(ls)))
  }, [])

  const leerMarcas = () => window.marcas.biblia().then(setMarcas)
  useEffect(() => { leerMarcas() }, [activa, lista, pantalla.abierto])

  // Con otra versión, el capítulo abierto y lo que está en pantalla cambian al momento
  const alCambiarVersion = useEffectEvent(async () => {
    if (!capitulo) return
    const n = ++pedido.current
    const vs = await window.biblia.versiculos(capitulo.id)
    if (n !== pedido.current) return
    setVersiculos(vs)
    rehacer(estilo, vs)
  })
  useEffect(() => { alCambiarVersion() }, [versiones.activa, version])

  const grupos = useMemo(() => [
    ['Antiguo Testamento', libros.filter(l => l.testamento === 'Antiguo')],
    ['Nuevo Testamento', libros.filter(l => l.testamento !== 'Antiguo')]
  ], [libros])

  const abrirLibro = async (l) => {
    const n = ++pedido.current
    const caps = await window.biblia.capitulos(l.id)
    if (n !== pedido.current) return
    setLibro(l)
    setCapitulos(caps)
    setCapitulo(null)
    setPasaje(null)
    setEligiendo(null)
  }

  // Abre el capítulo; `elegir` recibe sus versículos y dice cuáles tomar: [desde, hasta, opciones]
  const abrirCapitulo = async (l, caps, cap, elegir = null) => {
    const n = ++pedido.current
    const vs = await window.biblia.versiculos(cap.id)
    if (n !== pedido.current) return
    setLibro(l)
    setCapitulos(caps)
    setCapitulo(cap)
    setVersiculos(vs)
    setPasaje(null)
    setEligiendo(null)
    if (!elegir) return
    const [desde, hasta, opciones] = elegir(vs)
    tomar(desde, hasta, opciones, l, cap, vs)
  }

  // Prepara un pasaje y lo proyecta, salvo que se quiera ver antes
  const tomar = (a, b, { final = false, proyectar = !previa } = {}, l = libro, cap = capitulo, vs = versiculos) => {
    const [desde, hasta] = a <= b ? [a, b] : [b, a]
    const elegidos = vs.filter(v => v.numero >= desde && v.numero <= hasta)
    if (!elegidos.length) return
    const paginas = crearPaginas(l, cap, elegidos, estilo, version)
    const i = final ? paginas.length - 1 : 0
    setPasaje({ desde, hasta: elegidos.at(-1).numero, paginas, i })
    setEligiendo(null)
    if (proyectar) mostrar(paginas[i])
  }

  const proyectar = () => {
    mostrar(escena)
    if (!pantalla.abierto) abrirProyector()
  }

  // Pasaje pedido desde la lista del culto
  const cumplir = useEffectEvent(async (o) => {
    const { item } = o
    const ya = tomarOrden(o)
    if (!item.clave && !ya) return
    const l = libros.find(x => x.id === item.libroId)
    const caps = await window.biblia.capitulos(l.id)
    await abrirCapitulo(l, caps, caps.find(c => c.numero === item.capitulo),
      item.desde ? () => [item.desde, item.hasta, { proyectar: ya }] : ya ? vs => [1, vs.length, { proyectar: true }] : null)
    if (ya) abrirProyector()
  })
  const hayLibros = libros.length > 0
  useEffect(() => { if (orden && hayLibros) cumplir(orden) }, [orden, hayLibros])

  // Capítulo de al lado, aunque sea de otro libro
  const vecino = async (paso) => {
    const cap = capitulos[capitulos.indexOf(capitulo) + paso]
    if (cap) return [libro, capitulos, cap]
    const l = libros[libros.indexOf(libro) + paso]
    if (!l) return null
    const caps = await window.biblia.capitulos(l.id)
    return [l, caps, paso > 0 ? caps[0] : caps.at(-1)]
  }

  const irCapitulo = async (paso, elegir) => {
    const destino = await vecino(paso)
    if (destino) abrirCapitulo(...destino, elegir)
  }

  // Siguiente o anterior: diapositiva del pasaje, después versículo, después capítulo
  const avanzar = (paso) => {
    if (!pasaje) return tomar(versiculos[0].numero, versiculos[0].numero)
    const opciones = { final: paso < 0, proyectar: vivo || !previa }
    const i = pasaje.i + paso
    if (pasaje.paginas[i]) {
      setPasaje({ ...pasaje, i })
      if (opciones.proyectar) mostrar(pasaje.paginas[i])
      return
    }
    const n = paso > 0 ? pasaje.hasta + 1 : pasaje.desde - 1
    if (versiculos.some(v => v.numero === n)) return tomar(n, n, opciones)
    irCapitulo(paso, vs => {
      const v = (paso > 0 ? vs[0] : vs.at(-1)).numero
      return [v, v, opciones]
    })
  }

  // Los cambios de aspecto se ven al momento, sin perder la parte en la que se está
  const cambiarEstilo = (parte) => {
    const nuevo = { ...estilo, ...parte }
    setEstilo(nuevo)
    guardarEstilo(nuevo)
    rehacer(nuevo)
  }
  const rehacer = (nuevo, vs = versiculos) => {
    if (!pasaje) return
    const elegidos = vs.filter(v => v.numero >= pasaje.desde && v.numero <= pasaje.hasta)
    const paginas = crearPaginas(libro, capitulo, elegidos, nuevo, version)
    const i = Math.max(0, paginas.findIndex(p => p.versiculos.at(-1).numero >= escena.versiculos[0].numero))
    setPasaje({ ...pasaje, paginas, i })
    if (vivo) mostrar(paginas[i])
  }

  // Lo que ve y pide el celular
  useOrden('aspecto', ({ parte }) => {
    if (parte.fondo) window.fondo.usar(parte.fondo)
    cambiarEstilo(parte)
  })
  useEffect(() => { publicar('aspecto', estilo) }, [estilo])
  const capituloNumero = capitulo?.numero
  useEffect(() => {
    publicar('biblia', pasaje && {
      libroId: libro.id, capitulo: capituloNumero, desde: pasaje.desde, hasta: pasaje.hasta,
      parte: pasaje.i + 1, partes: pasaje.paginas.length, activa, vivo
    })
  }, [pasaje, libro, capituloNumero, activa, vivo])

  const alternarPrevia = () => {
    localStorage.setItem('vista-previa', previa ? 'no' : 'si')
    setPrevia(!previa)
  }

  const numeroActual = escena?.versiculos[0].numero
  useEffect(() => {
    if (numeroActual) texto.current?.querySelector('[data-actual]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [numeroActual, versiculos])

  const pulsar = (v, conMayus) => {
    if (conMayus && pasaje) tomar(pasaje.desde, v.numero)
    else if (eligiendo === 'inicio') setEligiendo(v.numero)
    else if (eligiendo !== null) tomar(eligiendo, v.numero)
    else tomar(v.numero, v.numero)
  }

  // Búsqueda: una cita ("Juan 3:16-18", "jn 3 16", "Salmos 23"), un libro o palabras del texto
  useEffect(() => {
    const q = busqueda.trim()
    let vigente = true
    const poner = (lista, texto = '') => {
      if (!vigente) return
      setResultados(lista)
      setAviso(texto)
    }
    const buscarCita = async ({ libro: l, capitulo: num, desde, hasta }) => {
      const caps = await window.biblia.capitulos(l.id)
      // "Judas 3" es el versículo 3: el libro tiene un solo capítulo
      if (caps.length === 1 && !desde && num > 1) { desde = hasta = num; num = 1 }
      const cap = caps.find(c => c.numero === num)
      if (!cap) return poner([], `${l.nombre} tiene ${caps.length} ${caps.length === 1 ? 'capítulo' : 'capítulos'}.`)
      const vs = await window.biblia.versiculos(cap.id)
      const v = vs.find(x => x.numero === desde)
      if (desde !== null && !v) return poner([], `${l.nombre} ${num} tiene ${vs.length} versículos.`)
      const fin = Math.min(hasta, vs.length)
      poner([{
        id: 'ref',
        referencia: `${l.nombre} ${num}${v ? `:${desde}${fin > desde ? `-${fin}` : ''}` : ''}`,
        texto: v?.texto ?? 'Abrir el capítulo',
        ir: () => abrirCapitulo(l, caps, cap, v ? () => [desde, Math.max(desde, fin)] : null)
      }])
    }
    const id = setTimeout(async () => {
      if (q.length < 2) return poner([])
      const cita = leerCita(libros, q)
      if (cita) return buscarCita(cita)
      const l = buscarLibro(libros, q)
      const delLibro = l ? [{ id: 'libro', referencia: l.nombre, texto: 'Abrir el libro', ir: () => abrirLibro(l) }] : []
      const { total, filas } = await window.biblia.buscar(q)
      poner([...delLibro, ...filas.map(f => ({
        id: f.id,
        referencia: `${f.libro} ${f.capitulo}:${f.numero}`,
        texto: f.texto,
        ir: async () => {
          const lib = libros.find(x => x.nombre === f.libro)
          const caps = await window.biblia.capitulos(lib.id)
          abrirCapitulo(lib, caps, caps.find(c => c.numero === f.capitulo), () => [f.numero, f.numero])
        }
      }))], total > filas.length ? `${total} versículos; se muestran los primeros ${filas.length}` : total ? `${total} ${total === 1 ? 'versículo' : 'versículos'}` : '')
    }, 180)
    return () => { vigente = false; clearTimeout(id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda, libros])

  const elegir = (r) => {
    r.ir()
    setBusqueda('')
    setResultados([])
    setAviso('')
  }

  const alTecla = useEffectEvent((tecla) => {
    if (!capitulo || !versiculos.length) return false
    if (tecla === 'Enter' && escena) { proyectar(); return true }
    const paso = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[tecla]
    if (!paso) return false
    avanzar(paso)
    return true
  })

  useEffect(() => {
    if (!activa) return
    const fn = (tecla) => alTecla(tecla)
    manejadorRef.current = fn
    return () => { if (manejadorRef.current === fn) manejadorRef.current = null }
  }, [activa, manejadorRef])

  const abrirMarca = async ({ libroId, capitulo: num, desde, hasta }) => {
    const l = libros.find(x => x.id === libroId)
    const caps = await window.biblia.capitulos(l.id)
    abrirCapitulo(l, caps, caps.find(c => c.numero === num), () => [desde, hasta ?? desde])
  }
  const citaDe = (m) => `${libros.find(l => l.id === m.libroId)?.nombre} ${m.capitulo}:${m.desde}${m.hasta > m.desde ? `-${m.hasta}` : ''}`
  const primero = pasaje && versiculos.find(v => v.numero === pasaje.desde)
  const favorito = Boolean(primero) && marcas.favoritos.some(f => f.id === primero.id && f.hasta === pasaje.hasta)
  const alternarFavorito = async () => {
    await window.marcas.alternar('versiculo', primero.id, String(pasaje.hasta))
    leerMarcas()
  }

  // Lo que saldrá con la flecha derecha
  const siguiente = useMemo(() => {
    if (!pasaje) return null
    if (pasaje.paginas[pasaje.i + 1]) return pasaje.paginas[pasaje.i + 1]
    const v = versiculos.find(x => x.numero === pasaje.hasta + 1)
    return v ? crearPaginas(libro, capitulo, [v], estilo, version)[0] : null
  }, [pasaje, versiculos, libro, capitulo, estilo, version])

  const elegido = (v) => pasaje && v.numero >= pasaje.desde && v.numero <= pasaje.hasta
  const actual = (v) => escena?.versiculos.some(t => t.numero === v.numero)
  const esPrimero = libro === libros[0] && capitulo === capitulos[0]
  const esUltimo = libro === libros.at(-1) && capitulo === capitulos.at(-1)

  return (
    <div className="seccion" hidden={!activa} data-sin-panel={enCulto || undefined}>
      <aside className="panel">
        <div className="panel-cabeza">
          <label className="buscador">
            <Icono n="buscar" t={16} />
            <input
              type="search" placeholder="Juan 3:16, jn 3 16 o palabras" aria-label="Buscar en la Biblia"
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && resultados[0]) { elegir(resultados[0]); e.target.blur() }
                if (e.key === 'Escape') { setBusqueda(''); e.target.blur() }
              }}
            />
          </label>
          <div className="filtros">
            {[['favoritos', 'estrella', 'Favoritos'], ['leidos', 'reloj', 'Leídos']].map(([id, icono, nombre]) => (
              <button key={id} className="filtro" aria-pressed={lista === id} onClick={() => setLista(lista === id ? 'libros' : id)}><Icono n={icono} t={14} />{nombre}</button>
            ))}
          </div>
        </div>
        <div className="lista">
          {busqueda.trim().length >= 2
            ? (
              <>
                {aviso && <p className="cuenta">{aviso}</p>}
                {resultados.map(r => (
                  <button key={r.id} className="fila" onClick={() => elegir(r)}>
                    <span className="crece"><strong>{r.referencia}</strong><small>{r.texto}</small></span>
                  </button>
                ))}
                {!resultados.length && !aviso && <p className="vacio">Sin resultados. Prueba «Salmos 23:1» o menos palabras.</p>}
              </>
              )
            : lista !== 'libros'
              ? (
                <>
                  {marcas[lista].map((m, i) => (
                    <button key={i} className="fila" onClick={() => abrirMarca(m)}>
                      <span className="crece">{citaDe(m)}{m.fecha && <small>{haceCuanto(m.fecha)}</small>}</span>
                    </button>
                  ))}
                  {!marcas[lista].length && <p className="vacio">{lista === 'favoritos' ? 'Elige un pasaje y márcalo con la estrella para tenerlo aquí.' : 'Aquí aparecen los versículos que proyectes.'}</p>}
                  {lista === 'leidos' && marcas.leidos.length > 0 && (
                    <button className="filtro borrar-historial" onClick={async () => { await window.marcas.borrarHistorial('versiculo'); leerMarcas() }}><Icono n="borrar" t={14} />Borrar historial</button>
                  )}
                </>
                )
              : grupos.map(([nombre, ls]) => (
              <section key={nombre}>
                <h3>{nombre}</h3>
                <div className="libros">
                  {ls.map(l => (
                    <button
                      key={l.id} data-grupo={l.grupo} title={`${l.nombre} (${l.nombreGrupo})`} aria-label={l.nombre}
                      aria-current={libro?.id === l.id || undefined} onClick={() => abrirLibro(l)}
                    >{l.corto}</button>
                  ))}
                </div>
              </section>
            ))}
        </div>
      </aside>

      {!libro && (
        <main className="biblia">
          <div>
            <h1>Elige un libro</h1>
            <p className="suave">O escribe una cita como «Juan 3:16-18» y pulsa Enter.</p>
          </div>
          <div className="estante">
            {[...Map.groupBy(libros, l => l.nombreGrupo)].map(([nombre, ls]) => (
              <section key={nombre} data-grupo={ls[0].grupo}>
                <h2>{nombre}</h2>
                <div>{ls.map(l => <button key={l.id} onClick={() => abrirLibro(l)}>{l.nombre}</button>)}</div>
              </section>
            ))}
          </div>
        </main>
      )}

      {libro && !capitulo && (
        <main className="biblia">
          <header>
            <button className="btn icono" onClick={() => setLibro(null)} aria-label="Ver todos los libros" title="Ver todos los libros"><Icono n="volver" /></button>
            <h1>{libro.nombre}</h1>
            <span className="grupo-libro" data-grupo={libro.grupo}>{libro.nombreGrupo}</span>
          </header>
          <div className="capitulos" data-grupo={libro.grupo}>
            {capitulos.map(c => <button key={c.id} onClick={() => abrirCapitulo(libro, capitulos, c)}>{c.numero}</button>)}
          </div>
        </main>
      )}

      {libro && capitulo && (
        <main className="biblia">
          <header>
            <button className="btn icono" onClick={() => { setCapitulo(null); setPasaje(null) }} aria-label="Ver capítulos" title="Ver capítulos"><Icono n="volver" /></button>
            <h1>{libro.nombre}</h1>
            <div className="crece">
              <select
                className="saltar" aria-label="Capítulo" title="Ir a otro capítulo" value={capitulo.id}
                onChange={e => { abrirCapitulo(libro, capitulos, capitulos.find(c => c.id === Number(e.target.value))); e.target.blur() }}
              >
                {capitulos.map(c => <option key={c.id} value={c.id}>{c.numero}</option>)}
              </select>
            </div>
            <button className="btn" title="Elegir varios versículos seguidos" aria-pressed={eligiendo !== null} onClick={() => setEligiendo(eligiendo === null ? 'inicio' : null)}>
              <Icono n="rango" />
              {eligiendo === null ? 'Varios versículos' : eligiendo === 'inicio' ? 'Elige el primero' : `Desde el ${eligiendo}, elige el último`}
            </button>
            <button className="btn icono" disabled={esPrimero} onClick={() => irCapitulo(-1)} aria-label="Capítulo anterior" title="Capítulo anterior"><Icono n="anterior" /></button>
            <button className="btn icono" disabled={esUltimo} onClick={() => irCapitulo(1)} aria-label="Capítulo siguiente" title="Capítulo siguiente"><Icono n="siguiente" /></button>
          </header>
          <div className="versiculos" ref={texto}>
            {versiculos.map(v => (
              <button
                key={v.id} aria-current={elegido(v) || undefined} data-actual={actual(v) || undefined} data-inicio={eligiendo === v.numero || undefined}
                onClick={e => pulsar(v, e.shiftKey)}
              >
                <span className="num">{v.numero}</span><span>{v.texto}</span>
              </button>
            ))}
          </div>
        </main>
      )}

      {libro && capitulo && (
        <aside className="visor" aria-label="Vista previa">
          <div className="visor-estado" data-vivo={vivo && pantalla.abierto}>
            <span className="luz" />{!escena ? 'Nada elegido' : vivo && pantalla.abierto ? (pantalla.negro ? 'Pantalla en negro' : 'En pantalla') : 'Sin proyectar'}
          </div>
          <div className="visor-pantalla">
            {escena ? <Versiculos e={escena} /> : <p>Elige un versículo para ver cómo quedará.</p>}
          </div>
          <div className="grupo visor-mover">
            <button className="btn icono" disabled={!escena} onClick={() => avanzar(-1)} aria-label="Anterior" title="Anterior (flecha izquierda)"><Icono n="anterior" /></button>
            <span className="crece">{pasaje?.paginas.length > 1 ? `Parte ${pasaje.i + 1} de ${pasaje.paginas.length}` : escena?.referencia}</span>
            <button className="btn icono" onClick={() => avanzar(1)} aria-label="Siguiente" title="Siguiente (flecha derecha)"><Icono n="siguiente" /></button>
          </div>
          {pasaje && (
            <div className="visor-sigue">
              <div className="visor-pantalla">{siguiente ? <Versiculos e={siguiente} /> : <p>{esUltimo ? 'Fin' : 'Capítulo siguiente'}</p>}</div>
              <span>Sigue<small>{siguiente?.referencia}</small></span>
            </div>
          )}
          <div className="grupo visor-guardar">
            <BotonCulto disabled={!pasaje} crear={() => itemPasaje(libro, capitulo.numero, pasaje.desde, pasaje.hasta)} />
            <button className="btn icono" disabled={!pasaje} aria-pressed={favorito} onClick={alternarFavorito} aria-label="Favorito" title={favorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}>
              <Icono n={favorito ? 'estrellaLlena' : 'estrella'} />
            </button>
          </div>
          <button className="btn principal" disabled={!escena || (vivo && pantalla.abierto && !pantalla.negro)} onClick={proyectar} title="Proyectar (Enter)">
            <Icono n="pantalla" />Proyectar
          </button>
          <label className="visor-opcion">
            <input type="checkbox" checked={previa} onChange={e => { alternarPrevia(); e.target.blur() }} />
            <span>Ver antes de proyectar<small>{previa ? 'Al pulsar un versículo solo se prepara. Enter lo proyecta.' : 'Al pulsar un versículo sale directo en la pantalla.'}</small></span>
          </label>
          <Aspecto estilo={estilo} cambiar={cambiarEstilo} versiones={versiones} cambiarVersion={cambiarVersion} />
        </aside>
      )}
    </div>
  )
}
