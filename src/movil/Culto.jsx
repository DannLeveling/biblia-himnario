import { useEffect, useMemo, useState } from 'react'
import Icono from '../Iconos.jsx'
import { esAnuncio } from '../anuncios.js'
import { iconoDe, nombreDe, opcionesDe, pasajeDe } from '../items.js'
import BotonSeguro from './BotonSeguro.jsx'
import { datos, pedir } from './conexion.js'

const LEER = { capitulos: id => datos('biblia:capitulos', id), versiculos: id => datos('biblia:versiculos', id) }

export default function Culto({ pc, himnos, libros, ir, editarAnuncio }) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const [cita, setCita] = useState({ texto: '', item: null })
  const [nombre, setNombre] = useState(null) // null: no se está renombrando
  const { id, listas, items, actual } = pc.culto
  const lista = listas.find(l => l.id === id)

  useEffect(() => {
    let vigente = true
    const espera = setTimeout(() => pasajeDe(libros, texto, LEER).then(item => { if (vigente) setCita({ texto, item }) }).catch(() => {}), 200)
    return () => { vigente = false; clearTimeout(espera) }
  }, [texto, libros])
  const opciones = useMemo(() => opcionesDe(texto, himnos, cita.texto === texto ? cita.item : null), [texto, himnos, cita])
  const elegir = async (item) => {
    if (await pedir('culto-agregar', { que: 'item', item })) setTexto('')
  }
  const renombrar = () => {
    if (nombre?.trim()) pedir('culto-renombrar', { nombre: nombre.trim() })
    setNombre(null)
  }

  return (
    <>
      <header className="cabeza">
        {nombre !== null
          ? <input className="crece" type="text" autoFocus aria-label="Nombre de la lista" value={nombre} onChange={e => setNombre(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') renombrar() }} />
          : listas.length > 0
            ? <select aria-label="Lista del culto" value={id ?? ''} onChange={e => pedir('culto-lista', { id: Number(e.target.value) })}>{listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select>
            : <h1>Orden del culto</h1>}
        {nombre !== null
          ? <button className="btn principal" onClick={renombrar}>Guardar</button>
          : (
            <>
              {lista && <button className="btn" aria-pressed={editando} onClick={() => setEditando(!editando)}><Icono n={editando ? 'marcar' : 'lapiz'} />{editando ? 'Listo' : 'Editar'}</button>}
              <button className="btn" onClick={() => pedir('culto-nueva')}><Icono n="mas" />Nueva</button>
            </>
            )}
      </header>
      {editando && lista && nombre === null && (
        <div className="botones">
          <button className="btn" onClick={() => setNombre(lista.nombre)}><Icono n="lapiz" />Cambiar nombre</button>
          <BotonSeguro key={id} nombre="Eliminar lista" hacer={() => { pedir('culto-eliminar', { id }); setEditando(false) }} />
        </div>
      )}
      {!editando && (
        <div className="fila-busqueda">
          <input type="search" enterKeyHint="done" placeholder="Agregar: 8, jn 3 16, un texto o una nota" aria-label="Agregar himno, cita, anuncio o nota" value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }} />
        </div>
      )}
      {texto.trim() && !editando
        ? (
          <div className="lista">
            {opciones.map((o, i) => (
              <button key={i} className="renglon" onClick={() => elegir(o)}>
                <Icono n={iconoDe(o)} t={20} /><span>{o.tipo === 'nota' ? `Nota: «${o.titulo}»` : o.tipo === 'texto' ? `Anuncio: «${o.titulo}»` : nombreDe(o)}{o.tipo === 'nota' && <small>Solo la ven los encargados</small>}{o.tipo === 'texto' && <small>Para proyectar</small>}</span><Icono n="mas" t={18} />
              </button>
            ))}
          </div>
          )
        : (
          <div className="lista">
            {items.map((i, n) => (
              <div key={i.clave} className="paso" data-tipo={i.tipo} aria-current={actual === i.clave || undefined}>
                <button className="renglon" disabled={editando || i.tipo === 'nota'} onClick={() => pedir('culto-abrir', { clave: i.clave })}>
                  <Icono n={iconoDe(i)} t={20} /><span>{nombreDe(i)}{i.tipo === 'nota' && <small>Nota, no se proyecta</small>}</span>
                  {!editando && i.tipo !== 'nota' && <Icono n="pantalla" t={18} />}
                </button>
                {editando && (
                  <>
                    {esAnuncio(i.tipo) && <button className="btn icono" aria-label="Editar anuncio" onClick={() => editarAnuncio(i.clave)}><Icono n="lapiz" /></button>}
                    <button className="btn icono" aria-label="Subir" disabled={n === 0} onClick={() => pedir('culto-mover', { clave: i.clave, destino: n - 1 })}><Icono n="subir" /></button>
                    <button className="btn icono" aria-label="Bajar" disabled={n === items.length - 1} onClick={() => pedir('culto-mover', { clave: i.clave, destino: n + 1 })}><Icono n="bajar" /></button>
                    <button className="btn icono" aria-label="Quitar de la lista" onClick={() => pedir('culto-quitar', { clave: i.clave })}><Icono n="borrar" /></button>
                  </>
                )}
              </div>
            ))}
            {!items.length && (
              <div className="vacio">
                <p>La lista está vacía. Escribe arriba qué agregar, o toca «Al culto» en un himno, un pasaje o un video.</p>
                <div className="botones"><button className="btn" onClick={() => ir('himnos')}><Icono n="himno" />Buscar himnos</button><button className="btn" onClick={() => ir('biblia')}><Icono n="biblia" />Abrir la Biblia</button></div>
              </div>
            )}
          </div>
          )}
    </>
  )
}
