import Icono from './Iconos.jsx'
import AgregarAnuncio from './AgregarAnuncio.jsx'
import { esAnuncio } from './anuncios.js'
import { abrirItem, elegirLista, listaActual, quitar, useCulto } from './culto.js'
import { iconoDe, nombreDe } from './items.js'

// Los anuncios de la lista del culto, sin lo demás. El editor se abre al lado
export default function Anuncios() {
  const culto = useCulto()
  const lista = listaActual(culto)
  const anuncios = lista?.items.filter(i => esAnuncio(i.tipo)) ?? []
  return (
    <aside className="panel culto">
      <div className="panel-cabeza">
        <AgregarAnuncio />
        {culto.listas.length > 0 && (
          <div className="categoria">
            <select aria-label="Lista del culto" title="Los anuncios se guardan en esta lista del culto" value={lista?.id ?? ''} onChange={e => { elegirLista(Number(e.target.value)); e.target.blur() }}>
              {culto.listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
            </select>
          </div>
        )}
      </div>
      <ol className="lista orden-culto">
        {anuncios.map(item => (
          <li key={item.clave} data-tipo={item.tipo} aria-current={culto.orden?.item.clave === item.clave || undefined}>
            <button className="abrir" onClick={() => abrirItem(item)} title="Abrir sin proyectar"><Icono n={iconoDe(item)} t={16} /><span className="crece">{nombreDe(item)}</span></button>
            <span className="acciones"><button onClick={() => quitar(item.clave)} title="Quitar" aria-label="Quitar"><Icono n="cerrar" t={15} /></button></span>
            <button className="proyectar" onClick={() => abrirItem(item, true)} title="Proyectar ahora" aria-label="Proyectar ahora"><Icono n="pantalla" t={16} /></button>
          </li>
        ))}
        {!anuncios.length && <li className="vacio">Todavía no hay anuncios. Agrega un texto, una imagen o una cuenta regresiva.</li>}
      </ol>
    </aside>
  )
}
