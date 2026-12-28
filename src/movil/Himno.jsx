import { useEffect, useRef, useState } from 'react'
import Icono from '../Iconos.jsx'
import { MODOS, urlLamina } from '../laminas.js'
import { formatoTiempo } from '../util.js'
import BotonAgregar from './BotonAgregar.jsx'
import { datos, pedir } from './conexion.js'

function Audio({ himno, volumen }) {
  const [ahora, setAhora] = useState(Date.now)
  const [arrastre, setArrastre] = useState(null) // se mueve la barra sin soltar
  const [nivel, setNivel] = useState(null)
  useEffect(() => {
    if (!himno.sonando) return
    const id = setInterval(() => setAhora(Date.now()), 400)
    return () => clearInterval(id)
  }, [himno.sonando])
  const pos = arrastre ?? Math.min(himno.dur, himno.pos + (himno.sonando ? Math.max(0, ahora - himno.recibido) / 1000 : 0))
  const soltar = () => {
    if (arrastre === null) return
    pedir('musica', { hacer: 'buscar', t: arrastre - himno.desfase })
    setArrastre(null)
  }
  const soltarNivel = () => {
    if (nivel !== null) pedir('volumen', { nivel })
    setNivel(null)
  }
  return (
    <div className="audio">
      <button className="redondo" aria-label={himno.sonando ? 'Pausar' : 'Reproducir'} onClick={() => pedir('musica', { hacer: 'alternar' })}><Icono n={himno.sonando ? 'pausa' : 'reproducir'} t={22} /></button>
      <span className="tiempo">{formatoTiempo(pos)}</span>
      <input type="range" aria-label="Posición de la música" min="0" max={himno.dur || 1} step="0.5" value={pos} onChange={e => setArrastre(Number(e.target.value))} onPointerUp={soltar} onTouchEnd={soltar} />
      <button className="btn" disabled={!himno.sonando} onClick={() => pedir('musica', { hacer: 'terminar' })}><Icono n="desvanecer" t={18} />Terminar suave</button>
      <Icono n="volumen" t={18} />
      <input className="nivel" type="range" aria-label="Volumen" min="0" max="1" step="0.05" value={nivel ?? volumen} onChange={e => setNivel(Number(e.target.value))} onPointerUp={soltarNivel} onTouchEnd={soltarNivel} />
    </div>
  )
}

export default function Himno({ id, pc, volver, favorito, alMarcar }) {
  const [himno, setHimno] = useState(null)
  const [elegido, setElegido] = useState(() => localStorage.getItem('modo-movil') ?? 'cantado')
  const tira = useRef(null)
  useEffect(() => { datos('himnos:abrir', id).then(setHimno).catch(volver) }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const vivo = pc.himno?.activa && pc.himno.id === id && pc.himno.idx >= 0 && pc.pantalla.escena?.tipo === 'lamina' && pc.pantalla.abierto
  const modo = vivo ? pc.himno.modo : elegido
  const idx = vivo ? pc.himno.idx : -1
  useEffect(() => { tira.current?.children[idx]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [idx, himno])

  if (!himno) return <p className="vacio">Abriendo</p>
  const elegirModo = (m) => {
    setElegido(m)
    localStorage.setItem('modo-movil', m)
    if (vivo) pedir('modo', { modo: m })
  }
  const proyectar = (lamina = 0) => pedir('himno', { id, modo, lamina })

  return (
    <>
      <header className="cabeza">
        <button className="btn icono" onClick={volver} aria-label="Volver a buscar"><Icono n="volver" /></button>
        <h1><b>{himno.numero}</b> {himno.titulo}</h1>
        <button className="btn icono" aria-pressed={favorito} aria-label="Favorito" onClick={alMarcar}><Icono n={favorito ? 'estrellaLlena' : 'estrella'} /></button>
        <BotonAgregar item={{ que: 'himno', id, numero: himno.numero, titulo: himno.titulo, modo }} />
      </header>
      <div className="fila-modos">
        <div className="fichas" role="group" aria-label="Versión">
          {MODOS.map(([m, nombre]) => (
            <button key={m} aria-pressed={modo === m} disabled={m !== 'letra' && !himno.pistas.some(p => p.tipo === m)} onClick={() => elegirModo(m)}><Icono n={m} t={17} />{nombre}</button>
          ))}
        </div>
        {!vivo && <button className="btn principal" onClick={() => proyectar()}><Icono n="pantalla" />Proyectar</button>}
      </div>
      <div className="tira" ref={tira}>
        {himno.laminas.map((l, i) => (
          <button key={i} data-tipo={l.tipo} aria-current={i === idx || undefined} onClick={() => (vivo ? pedir('lamina', { i }) : proyectar(i))}>
            <img src={urlLamina(l.imagen)} alt={l.texto} loading="lazy" /><span>{l.etiqueta}</span>
          </button>
        ))}
      </div>
      {vivo && pc.himno.conAudio && <Audio himno={pc.himno} volumen={pc.volumen} />}
    </>
  )
}
