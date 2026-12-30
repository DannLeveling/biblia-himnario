import { useState } from 'react'
import Icono from '../Iconos.jsx'
import { pedir } from './conexion.js'

const ICONOS = { pasaje: 'biblia', texto: 'letra', imagen: 'imagen', cuenta: 'reloj', video: 'video', nota: 'nota' }
const nombreDe = (i) => (i.tipo === 'himno' ? `${i.numero}. ${i.titulo}` : i.titulo || i.texto?.split('\n')[0] || 'Anuncio sin título')

export default function Culto({ pc, ir }) {
  const [editando, setEditando] = useState(false)
  const { id, listas, items, actual } = pc.culto
  return (
    <>
      <header className="cabeza">
        {listas.length > 0
          ? <select aria-label="Lista del culto" value={id ?? ''} onChange={e => pedir('culto-lista', { id: Number(e.target.value) })}>{listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select>
          : <h1>Orden del culto</h1>}
        {items.length > 0 && <button className="btn" aria-pressed={editando} onClick={() => setEditando(!editando)}><Icono n={editando ? 'marcar' : 'lapiz'} />{editando ? 'Listo' : 'Ordenar'}</button>}
        <button className="btn" onClick={() => pedir('culto-nueva')}><Icono n="mas" />Nueva</button>
      </header>
      <div className="lista">
        {items.map((i, n) => (
          <div key={i.clave} className="paso" data-tipo={i.tipo} aria-current={actual === i.clave || undefined}>
            <button className="renglon" disabled={editando || i.tipo === 'nota'} onClick={() => pedir('culto-abrir', { clave: i.clave })}>
              <Icono n={ICONOS[i.tipo] ?? i.modo ?? 'himno'} t={20} /><span>{nombreDe(i)}{i.tipo === 'nota' && <small>Nota, no se proyecta</small>}</span>
              {!editando && i.tipo !== 'nota' && <Icono n="pantalla" t={18} />}
            </button>
            {editando && (
              <>
                <button className="btn icono" aria-label="Subir" disabled={n === 0} onClick={() => pedir('culto-mover', { clave: i.clave, destino: n - 1 })}><Icono n="subir" /></button>
                <button className="btn icono" aria-label="Bajar" disabled={n === items.length - 1} onClick={() => pedir('culto-mover', { clave: i.clave, destino: n + 1 })}><Icono n="bajar" /></button>
                <button className="btn icono" aria-label="Quitar de la lista" onClick={() => pedir('culto-quitar', { clave: i.clave })}><Icono n="borrar" /></button>
              </>
            )}
          </div>
        ))}
        {!items.length && (
          <div className="vacio">
            <p>La lista está vacía. Abre un himno o un pasaje y toca «Al culto».</p>
            <div className="botones"><button className="btn" onClick={() => ir('himnos')}><Icono n="himno" />Buscar himnos</button><button className="btn" onClick={() => ir('biblia')}><Icono n="biblia" />Abrir la Biblia</button></div>
          </div>
        )}
      </div>
    </>
  )
}
