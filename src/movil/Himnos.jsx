import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import Icono from '../Iconos.jsx'
import OpcionesCategoria from '../OpcionesCategoria.jsx'
import { agrupar, esDe } from '../categorias.js'
import { haceCuanto, normalizar } from '../util.js'
import BotonSeguro from './BotonSeguro.jsx'
import Himno from './Himno.jsx'
import { datos } from './conexion.js'

const FORMAS = [['numero', 'Número'], ['palabras', 'Título o letra'], ['favoritos', 'Favoritos'], ['cantados', 'Cantados']]

export default function Himnos({ pc, himnos, abierto, abrir }) {
  const [forma, setForma] = useState('numero')
  const [numero, setNumero] = useState('')
  const [texto, setTexto] = useState('')
  const [categoria, setCategoria] = useState('')
  const [porLetra, setPorLetra] = useState({ q: '', filas: [] })
  const [marcas, setMarcas] = useState({ favoritos: [], cantados: [] })
  const q = useDeferredValue(normalizar(texto))

  const leerMarcas = () => datos('marcas:himnos').then(setMarcas).catch(() => {})
  useEffect(() => { leerMarcas() }, [forma, abierto, pc.sesion])

  useEffect(() => {
    if (q.length < 3) return
    const id = setTimeout(() => datos('himnos:buscarLetra', q).then(filas => setPorLetra({ q, filas })).catch(() => {}), 250)
    return () => clearTimeout(id)
  }, [q])

  const porId = useMemo(() => new Map(himnos.map(h => [h.id, h])), [himnos])
  const grupos = useMemo(() => agrupar(himnos), [himnos])

  const lista = useMemo(() => {
    if (forma === 'numero') return himnos.filter(h => String(h.numero).startsWith(numero))
    if (forma === 'favoritos') return himnos.filter(h => marcas.favoritos.includes(h.id))
    if (forma === 'cantados') return marcas.cantados.filter(c => porId.has(c.id)).map(c => ({ ...porId.get(c.id), linea: `${haceCuanto(c.fecha)}${c.veces > 1 ? `, ${c.veces} veces en total` : ''}` }))
    const base = himnos.filter(h => esDe(h, categoria))
    if (!q) return base
    const titulos = base.filter(h => h.norm.includes(q))
    const ya = new Set(titulos.map(h => h.id))
    const deBase = new Set(base.map(h => h.id))
    const letras = porLetra.q === q ? porLetra.filas.filter(f => deBase.has(f.id) && !ya.has(f.id)).map(f => ({ ...porId.get(f.id), linea: f.linea })) : []
    return [...titulos, ...letras]
  }, [forma, numero, himnos, marcas, porId, categoria, q, porLetra])

  if (abierto) {
    return (
      <Himno
        key={abierto} id={abierto} pc={pc} volver={() => abrir(null)}
        favorito={marcas.favoritos.includes(abierto)} alMarcar={async () => { await datos('marcas:alternar', 'himno', abierto); leerMarcas() }}
      />
    )
  }

  const exacto = himnos.find(h => String(h.numero) === numero)
  const VACIO = { favoritos: 'Abre un himno y toca la estrella para tenerlo aquí.', cantados: 'Aquí aparecen los himnos que se proyecten.' }
  return (
    <>
      <div className="fichas" role="group" aria-label="Cómo buscar">
        {FORMAS.map(([id, nombre]) => <button key={id} aria-pressed={forma === id} onClick={() => setForma(id)}>{nombre}</button>)}
      </div>
      {forma === 'palabras' && (
        <div className="fila-busqueda">
          <input type="search" enterKeyHint="search" placeholder="Escribe parte del título o la letra" aria-label="Título o letra" value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }} />
          <select aria-label="Categoría" value={categoria} onChange={e => setCategoria(e.target.value)}>
            <OpcionesCategoria grupos={grupos} total={himnos.length} />
          </select>
        </div>
      )}
      <div className="buscar-himno">
        {forma === 'numero' && (
          <div className="teclado">
            <output aria-label="Número">{numero || <span>Número</span>}</output>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(n => (
              <button key={n} onClick={() => setNumero(a => (a + n).slice(-3))}>{n}</button>
            ))}
            <button aria-label="Borrar" onClick={() => setNumero(a => a.slice(0, -1))}><Icono n="retroceso" t={22} /></button>
            <button onClick={() => setNumero(a => (a ? (a + '0').slice(-3) : a))}>0</button>
            <button className="principal" disabled={!exacto} onClick={() => { abrir(exacto.id); setNumero('') }}>Abrir</button>
          </div>
        )}
        <div className="lista" key={`${forma} ${categoria}`}>
          {lista.map(h => (
            <button key={h.id} className="renglon" onClick={() => abrir(h.id)}>
              <b>{h.numero}</b><span>{h.titulo}{h.linea && <small>{h.linea}</small>}</span>
            </button>
          ))}
          {himnos.length > 0 && !lista.length && <p className="vacio">{VACIO[forma] ?? 'Ningún himno coincide.'}</p>}
          {forma === 'cantados' && lista.length > 0 && <div className="botones al-final"><BotonSeguro nombre="Borrar historial" hacer={async () => { await datos('marcas:borrarHistorial', 'himno').catch(() => {}); leerMarcas() }} /></div>}
        </div>
      </div>
    </>
  )
}
