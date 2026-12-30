import { useEffect, useMemo, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import { itemCuenta, itemImagen, itemTexto } from './anuncios.js'
import { leerCita, prepararLibros } from './citas.js'
import {
  abrirItem, agregar, elegirLista, eliminarLista, itemHimno, itemPasaje, listaActual, mover, nuevaLista, quitar,
  nombreDe, renombrar, siguienteItem, useCulto
} from './culto.js'
import { normalizar } from './util.js'

const MAX_HIMNOS = 8

export default function Culto() {
  const culto = useCulto()
  const lista = listaActual(culto)
  const siguiente = siguienteItem(culto)
  const [himnos, setHimnos] = useState([])
  const [libros, setLibros] = useState([])
  const [texto, setTexto] = useState('')
  const [cita, setCita] = useState({ texto: '', item: null })
  const [nombre, setNombre] = useState(null) // null: no se está renombrando
  const [borrando, setBorrando] = useState(false)
  const [arrastre, setArrastre] = useState(null) // { clave, sobre }
  const caja = useRef(null)

  useEffect(() => {
    window.himnario.listar().then(hs => setHimnos(hs.map(h => ({ ...h, norm: normalizar(h.titulo) }))))
    window.biblia.libros().then(ls => setLibros(prepararLibros(ls)))
  }, [])

  // Una cita solo se ofrece si existe
  useEffect(() => {
    const c = leerCita(libros, texto)
    if (!c) return
    let vigente = true
    const revisar = async () => {
      let { capitulo, desde, hasta } = c
      const caps = await window.biblia.capitulos(c.libro.id)
      if (caps.length === 1 && !desde && capitulo > 1) { desde = hasta = capitulo; capitulo = 1 }
      const cap = caps.find(x => x.numero === capitulo)
      const total = cap ? (await window.biblia.versiculos(cap.id)).length : 0
      const existe = cap && (!desde || desde <= total)
      if (vigente) setCita({ texto, item: existe ? itemPasaje(c.libro, capitulo, desde, desde && Math.min(Math.max(desde, hasta), total)) : null })
    }
    revisar()
    return () => { vigente = false }
  }, [texto, libros])

  const opciones = useMemo(() => {
    const q = normalizar(texto)
    if (!q) return []
    const num = /^(?:himno )?(\d+)$/.exec(q)?.[1]
    const hs = himnos.filter(h => (num ? String(h.numero).startsWith(String(Number(num))) : h.norm.includes(q)))
    return [
      ...(cita.texto === texto && cita.item ? [cita.item] : []),
      ...hs.slice(0, MAX_HIMNOS).map(h => itemHimno(h)),
      itemTexto(texto.trim()),
      { tipo: 'nota', titulo: texto.trim() }
    ]
  }, [texto, himnos, cita])

  const elegir = (item) => {
    agregar(item)
    setTexto('')
    caja.current.focus()
  }

  const soltar = () => {
    if (arrastre?.sobre != null) mover(arrastre.clave, arrastre.sobre)
    setArrastre(null)
  }

  const agregarImagenes = async () => {
    const nuevas = await window.fondo.agregar(true)
    const ya = lista?.items.filter(i => i.tipo === 'imagen').length ?? 0
    if (nuevas.length) agregar(...nuevas.map((n, i) => itemImagen(n, ya + i + 1)))
  }

  const ICONOS = { pasaje: 'biblia', texto: 'letra', imagen: 'imagen', cuenta: 'reloj', video: 'video', nota: 'nota' }
  const icono = (i) => ICONOS[i.tipo] ?? i.modo ?? 'himno'

  return (
    <aside className="panel culto">
      <div className="panel-cabeza">
        <div className="categoria">
          {nombre !== null
            ? (
              <input
                className="nombre-lista" aria-label="Nombre de la lista" autoFocus value={nombre}
                onChange={e => setNombre(e.target.value)} onFocus={e => e.target.select()}
                onBlur={() => { if (nombre !== null) renombrar(nombre); setNombre(null) }}
                onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setNombre(null) }}
              />
              )
            : (
              <select aria-label="Lista del culto" value={lista?.id ?? ''} disabled={!lista} onChange={e => { elegirLista(Number(e.target.value)); setBorrando(false); e.target.blur() }}>
                {!lista && <option value="">Todavía no hay listas</option>}
                {culto.listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select>
              )}
          <button className="btn icono" onClick={() => { nuevaLista(); setBorrando(false) }} title="Nueva lista" aria-label="Nueva lista"><Icono n="mas" t={16} /></button>
        </div>
        {lista && (borrando
          ? (
            <div className="grupo borrar-lista">
              <span className="crece">¿Eliminar esta lista?</span>
              <button className="btn" onClick={() => { eliminarLista(lista.id); setBorrando(false) }}>Eliminar</button>
              <button className="btn" onClick={() => setBorrando(false)}>No</button>
            </div>
            )
          : (
            <div className="grupo">
              <button className="filtro" onClick={() => setNombre(lista.nombre)}><Icono n="lapiz" t={14} />Renombrar</button>
              <button className="filtro" onClick={() => window.copia.exportar(lista.id)} title="Guardar solo esta lista para abrirla en otra computadora"><Icono n="enviar" t={14} />Enviar</button>
              <button className="filtro" onClick={() => setBorrando(true)}><Icono n="borrar" t={14} />Eliminar</button>
            </div>
            ))}
        <label className="buscador">
          <Icono n="mas" t={16} />
          <input
            ref={caja} type="search" placeholder="Agregar: 8, jn 3 16 o texto" aria-label="Agregar himno, cita o nota"
            value={texto} onChange={e => setTexto(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && opciones.length) elegir(opciones[0])
              if (e.key === 'Escape') { setTexto(''); e.target.blur() }
            }}
          />
        </label>
        <div className="agregar-anuncio">
          <button className="btn" onClick={() => agregar(itemTexto())} title="Texto para proyectar: bienvenida, avisos, tema del sermón"><Icono n="letra" t={15} />Texto</button>
          <button className="btn" onClick={agregarImagenes} title="Imágenes para proyectar"><Icono n="imagen" t={15} />Imagen</button>
          <button className="btn" onClick={() => agregar(itemCuenta())} title="Cuenta regresiva antes de empezar"><Icono n="reloj" t={15} />Cuenta</button>
        </div>
      </div>

      {texto.trim()
        ? (
          <div className="lista">
            {opciones.map((o, i) => (
              <button key={i} className="fila" onClick={() => elegir(o)}>
                <Icono n={icono(o)} t={16} />
                <span className="crece">{o.tipo === 'nota' ? <>Nota: «{o.titulo}»<small>Solo la ves tú</small></> : o.tipo === 'texto' ? <>Anuncio: «{o.titulo}»<small>Para proyectar</small></> : nombreDe(o)}</span>
              </button>
            ))}
          </div>
          )
        : (
          <ol className="lista orden-culto" onDragOver={e => e.preventDefault()} onDrop={soltar}>
            {lista?.items.map((item, i) => (
              <li
                key={item.clave} draggable data-tipo={item.tipo}
                data-sobre={arrastre && arrastre.clave !== item.clave && arrastre.sobre === i ? true : undefined}
                aria-current={culto.orden?.item.clave === item.clave || undefined}
                onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; setArrastre({ clave: item.clave, sobre: null }) }}
                onDragOver={() => { if (arrastre && arrastre.sobre !== i) setArrastre({ ...arrastre, sobre: i }) }}
                onDragEnd={() => setArrastre(null)}
              >
                <button className="abrir" disabled={item.tipo === 'nota'} onClick={() => abrirItem(item)} title={item.tipo === 'nota' ? undefined : 'Abrir sin proyectar'}>
                  <Icono n={icono(item)} t={16} /><span className="crece">{nombreDe(item)}</span>
                </button>
                <span className="acciones">
                  <button disabled={i === 0} onClick={() => mover(item.clave, i - 1)} title="Subir" aria-label="Subir"><Icono n="subir" t={15} /></button>
                  <button disabled={i === lista.items.length - 1} onClick={() => mover(item.clave, i + 1)} title="Bajar" aria-label="Bajar"><Icono n="bajar" t={15} /></button>
                  <button onClick={() => quitar(item.clave)} title="Quitar de la lista" aria-label="Quitar de la lista"><Icono n="cerrar" t={15} /></button>
                </span>
                {item.tipo !== 'nota' && (
                  <button className="proyectar" onClick={() => abrirItem(item, true)} title="Proyectar ahora" aria-label="Proyectar ahora"><Icono n="pantalla" t={16} /></button>
                )}
              </li>
            ))}
            {!lista?.items.length && (
              <li className="vacio">Agrega el orden del culto con el cuadro de arriba, o con el botón «Al culto» del Himnario, la Biblia y los Videos.</li>
            )}
          </ol>
          )}

      {siguiente && !texto.trim() && (
        <button className="btn principal siguiente" onClick={() => abrirItem(siguiente, true)} title="Proyectar lo que sigue (tecla N)">
          <Icono n="pantalla" /><span className="crece recorte">{culto.orden ? 'Sigue' : 'Empezar'}: {nombreDe(siguiente)}</span>
        </button>
      )}
    </aside>
  )
}
