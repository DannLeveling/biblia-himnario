import { useEffect, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import { publicar, useOrden } from './ordenes.js'
import { formatoTiempo } from './util.js'

export default function Transporte({
  audioRef, pista, desfase, laminas, idx, sonando, alternar, buscar, irA, bloqueado, alDesvanecer, sincronizar, setSincronizar
}) {
  const barra = useRef(null)
  const texto = useRef(null)
  const [duracion, setDuracion] = useState(0)
  const [volumen, setVolumen] = useState(() => Number(localStorage.getItem('volumen') ?? 1))

  useEffect(() => {
    audioRef.current.volume = volumen
    publicar('volumen', volumen)
  }, [audioRef, volumen])
  const cambiarVolumen = (v) => {
    setVolumen(v)
    localStorage.setItem('volumen', v)
  }
  useOrden('volumen', ({ nivel }) => cambiarVolumen(Math.min(1, Math.max(0, Number(nivel) || 0))))

  // El avance se escribe directo en el DOM: no hay que redibujar la vista varias veces por segundo
  useEffect(() => {
    const a = audioRef.current
    const pintar = () => {
      const d = a.duration || 0
      setDuracion(d)
      barra.current.value = a.currentTime
      barra.current.style.setProperty('--avance', `${d ? (a.currentTime / d) * 100 : 0}%`)
      texto.current.textContent = formatoTiempo(a.currentTime)
    }
    pintar()
    const eventos = ['timeupdate', 'seeking', 'loadedmetadata', 'emptied']
    eventos.forEach(ev => a.addEventListener(ev, pintar))
    return () => eventos.forEach(ev => a.removeEventListener(ev, pintar))
  }, [audioRef])

  return (
    <footer className="transporte">
      <div className="grupo">
        <button className="btn icono" onClick={() => irA(idx - 1)} disabled={bloqueado || idx <= 0} aria-label="Diapositiva anterior" title="Anterior (flecha izquierda)">
          <Icono n="anterior" t={22} />
        </button>
        <button className="btn icono tocar" onClick={alternar} disabled={!pista} aria-label={sonando ? 'Pausar' : 'Reproducir'} title="Reproducir o pausar (Espacio)">
          <Icono n={sonando ? 'pausa' : 'reproducir'} t={22} />
        </button>
        <button className="btn icono" onClick={alDesvanecer} disabled={!sonando} aria-label="Terminar suave" title="Terminar suave: baja la música poco a poco">
          <Icono n="desvanecer" t={22} />
        </button>
        <button className="btn icono" onClick={() => irA(idx + 1)} disabled={bloqueado || idx >= laminas.length - 1} aria-label="Diapositiva siguiente" title="Siguiente (flecha derecha)">
          <Icono n="siguiente" t={22} />
        </button>
      </div>

      <div className="linea" hidden={!pista}>
        <span className="tiempo" ref={texto}>0:00</span>
        <div className="pista">
          <input
            ref={barra} type="range" min="0" max={duracion || 1} step="0.1" defaultValue="0" aria-label="Posición del audio"
            onChange={e => buscar(Number(e.target.value) - desfase)} onPointerUp={e => e.target.blur()}
          />
          {duracion > 0 && laminas.slice(1).map(l => (
            <i key={l.clave} style={{ left: `${Math.min(100, Math.max(0, (l.inicio + desfase) / duracion) * 100)}%` }} />
          ))}
        </div>
        <span className="tiempo">{formatoTiempo(duracion)}</span>
        <button
          className="btn icono" aria-pressed={sincronizar}
          onClick={() => setSincronizar(!sincronizar)} aria-label="Letra y audio sincronizados"
          title={sincronizar ? 'La letra sigue al audio. Pulsa para moverla a mano' : 'La letra se mueve a mano. Pulsa para que siga al audio'}
        >
          <Icono n="enlace" />
        </button>
        <label className="volumen" title="Volumen">
          <Icono n="volumen" />
          <input
            type="range" min="0" max="1" step="0.05" value={volumen} aria-label="Volumen" onPointerUp={e => e.target.blur()}
            onChange={e => cambiarVolumen(Number(e.target.value))}
          />
        </label>
      </div>
      {!pista && <p className="sin-audio">Solo letra: avanza con las flechas del teclado o pulsando una diapositiva.</p>}
    </footer>
  )
}
