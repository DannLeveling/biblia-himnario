import { useEffect, useState } from 'react'
import Icono from './Iconos.jsx'
import './musica.css'

const mismo = (a, b) => (a && b ? (a.yt ? a.yt === b.yt : a.archivo === b.archivo) : !a && !b)

// Con qué suena la cuenta: himnos al azar, un audio propio o una música de YouTube. Lo usan la PC y el celular.
// `api`: { listar, quitar, explorar, consultar } y `children(alAgregar)` es el botón para traer un archivo
export default function ElegirMusica({ pista, guardados, poner, api, children }) {
  const [abierto, setAbierto] = useState(false)
  const [propias, setPropias] = useState([])
  const [texto, setTexto] = useState('')
  const [pila, setPila] = useState([]) // resultados y, encima, la lista abierta
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [quitando, setQuitando] = useState(null)
  const vista = pila.at(-1)

  const leer = () => api.listar().then(setPropias, () => {})
  useEffect(() => { if (abierto) leer() }, [abierto]) // eslint-disable-line react-hooks/exhaustive-deps

  const pedir = async (fn) => {
    setOcupado(true)
    setAviso('')
    const r = await fn().catch(() => ({ error: 'No se pudo. Intenta otra vez.' }))
    setOcupado(false)
    if (r?.error) { setAviso(r.error); return null }
    return r
  }
  const usar = (nueva) => { poner(nueva); setPila([]); setTexto(''); setAviso(''); setAbierto(false) }
  const explorar = async (que, encima) => {
    const r = await pedir(() => api.explorar(que))
    if (r) setPila(p => (encima ? [...p, r] : [r]))
  }
  // Antes de usarla se comprueba que su dueño permita ponerla fuera de YouTube
  const usarYoutube = async (id) => {
    const v = await pedir(() => api.consultar(id))
    if (v) usar({ yt: v.id, titulo: v.titulo })
  }
  const buscar = (e) => {
    e.preventDefault()
    const t = texto.trim()
    if (!t || ocupado) return
    document.activeElement?.blur()
    if (/youtu\.?be/.test(t) && !/\/playlist\?/.test(t)) usarYoutube(t)
    else explorar({ texto: t })
  }
  const agregada = (r) => {
    if (r?.error) return setAviso(r.error)
    if (r?.archivo) usar({ archivo: r.archivo, titulo: r.titulo })
  }
  const quitar = async (m) => {
    if (quitando !== m.archivo) return setQuitando(m.archivo)
    setQuitando(null)
    if (!await api.quitar(m.archivo).catch(() => false)) return setAviso('Esa música se está usando. Quítala después.')
    if (pista?.archivo === m.archivo) poner(null)
    leer()
  }

  const opcion = (p, nombre, icono, extra) => (
    <div key={p?.yt ?? p?.archivo ?? 'himnos'} className="musica-fila" aria-current={mismo(p, pista) || undefined}>
      <button type="button" className="musica-usar" onClick={() => usar(p)}><Icono n={icono} t={17} /><span>{nombre}</span>{mismo(p, pista) && <Icono n="marcar" t={17} />}</button>
      {extra}
    </div>
  )
  return (
    <div className="musica">
      <button type="button" className="btn musica-actual" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <Icono n={pista?.yt ? 'video' : 'instrumental'} t={18} /><span>{pista?.titulo ?? 'Himnos instrumentales'}</span><b>{abierto ? 'Cerrar' : 'Cambiar'}</b>
      </button>
      {abierto && (
        <div className="musica-caja">
          <form onSubmit={buscar}>
            <input type="search" enterKeyHint="search" placeholder="Buscar en YouTube" aria-label="Buscar música en YouTube" value={texto} onChange={e => setTexto(e.target.value)} />
            <button className="btn" disabled={!texto.trim() || ocupado} aria-label="Buscar"><Icono n="buscar" t={17} /></button>
          </form>
          {(ocupado || aviso) && <p role="status">{ocupado ? 'Un momento' : aviso}</p>}
          {vista
            ? (
              <>
                <button type="button" className="btn" onClick={() => setPila(p => p.slice(0, -1))}><Icono n="volver" t={16} />Volver</button>
                <div className="musica-lista">
                  {vista.items.map(v => (
                    <button type="button" key={v.lista ?? v.id} className="musica-usar" disabled={ocupado} onClick={() => (v.lista ? explorar({ lista: v.lista, v: v.v }, true) : usarYoutube(v.id))}>
                      {(v.v ?? v.id) && <img src={`https://i.ytimg.com/vi/${v.v ?? v.id}/mqdefault.jpg`} alt="" loading="lazy" />}
                      <span>{v.titulo}<small>{v.lista ? 'Lista: ábrela para escoger' : [v.dur, v.canal].filter(Boolean).join(' · ')}</small></span>
                    </button>
                  ))}
                </div>
              </>
              )
            : (
              <>
                {children(agregada)}
                <div className="musica-lista">
                  {opcion(null, 'Himnos instrumentales al azar', 'instrumental')}
                  {propias.map(m => opcion(m, m.titulo, 'instrumental', (
                    <button type="button" className="musica-quitar" data-seguro={quitando === m.archivo || undefined} onClick={() => quitar(m)} title="Quitar. El archivo va a la Papelera" aria-label={`Quitar ${m.titulo}`}>{quitando === m.archivo ? 'Quitar' : <Icono n="cerrar" t={15} />}</button>
                  )))}
                  {guardados.map(g => opcion({ yt: g.id, titulo: g.titulo }, g.titulo, 'video'))}
                </div>
              </>
              )}
        </div>
      )}
      {pista?.yt && !abierto && <small>De YouTube: necesita internet. Si no hay, suenan los himnos.</small>}
    </div>
  )
}
