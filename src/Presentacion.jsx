import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import BotonCulto from './BotonCulto.jsx'
import AjusteTiempos from './AjusteTiempos.jsx'
import Transporte from './Transporte.jsx'
import { MODOS, crearLaminas, escenaDe, urlLamina } from './laminas.js'
import { itemHimno } from './culto.js'
import { abrirProyector, mostrar, usePantalla } from './pantalla.js'

export default function Presentacion({ himno, activa, manejadorRef, alGuardar, presentarYa, modoInicial, alCambiarModo }) {
  const pistas = useMemo(() => new Map(himno.pistas.map(p => [p.tipo, p])), [himno.pistas])
  const [modo, setModo] = useState(() => {
    const previo = modoInicial ?? localStorage.getItem('modo') ?? 'cantado'
    return previo === 'letra' || pistas.has(previo) ? previo : 'letra'
  })
  const [sincronizar, setSincronizar] = useState(true)
  const [ajustando, setAjustando] = useState(false)
  const [sonando, setSonando] = useState(false)
  const [error, setError] = useState(false)
  const [idx, setIdx] = useState(-1) // -1: todavía no se proyectó nada de este himno
  const pantalla = usePantalla()
  const audio = useRef(null)
  const pendiente = useRef(null) // posición a aplicar cuando el audio termine de cargar
  const rejilla = useRef(null)

  const laminas = useMemo(() => crearLaminas(himno), [himno])
  const pista = pistas.get(modo)
  const desfase = pista?.desfase ?? 0
  const sigueAudio = Boolean(pista) && sincronizar

  // Todo se mide en el tiempo de la versión cantada; el desfase corrige las otras pistas
  const reloj = () => pendiente.current?.t ?? (audio.current?.currentTime ?? 0) - desfase

  const buscar = (t) => {
    const a = audio.current
    if (!a || !pista) return
    if (a.readyState >= 1) a.currentTime = Math.max(0, t + desfase)
    else pendiente.current = { sonar: false, ...pendiente.current, t }
  }

  const reproducir = () => {
    const a = audio.current
    if (!a || !pista) return
    if (a.readyState >= 1) a.play().catch(() => setSonando(false))
    else pendiente.current = { t: 0, ...pendiente.current, sonar: true }
  }

  const alCargar = () => {
    const p = pendiente.current
    pendiente.current = null
    if (!p) return
    audio.current.currentTime = Math.max(0, p.t + desfase)
    if (p.sonar) reproducir()
  }

  const poner = (i) => {
    setIdx(i)
    mostrar(escenaDe(himno, laminas[i]))
  }

  const irA = (i) => {
    if (i < 0 || i >= laminas.length) return
    poner(i)
    if (sigueAudio) buscar(laminas[i].inicio)
  }

  const alternar = () => {
    if (!pista) return
    if (sonando) audio.current.pause()
    else {
      if (audio.current.ended && !ajustando) buscar(0)
      reproducir()
    }
  }

  const presentar = () => {
    abrirProyector()
    irA(0)
    if (pista) {
      buscar(0)
      reproducir()
    }
  }

  const cambiarModo = (nuevo) => {
    if (nuevo === modo) return
    // Se conserva el punto del himno y si estaba sonando
    pendiente.current = nuevo === 'letra' ? null : { t: pista ? reloj() : Math.max(0, laminas[idx]?.inicio ?? 0), sonar: sonando }
    audio.current.pause()
    setError(false)
    setModo(nuevo)
    if (alCambiarModo) alCambiarModo(nuevo)
    else localStorage.setItem('modo', nuevo)
  }

  const alPresentar = useEffectEvent(presentar)
  useEffect(() => { if (presentarYa) alPresentar() }, [presentarYa])

  const avanzarConAudio = useEffectEvent(() => {
    if (!sigueAudio || ajustando || pendiente.current || audio.current.seeking) return
    const t = reloj() + 0.05 // margen por el redondeo al saltar
    const i = laminas.findLastIndex(l => l.inicio <= t)
    if (i >= 0 && i !== idx) poner(i)
  })

  useEffect(() => {
    if (!sonando) return
    const id = setInterval(avanzarConAudio, 100)
    return () => clearInterval(id)
  }, [sonando])

  // Al pasar a la Biblia la música se detiene para que no cambie la pantalla
  useEffect(() => {
    if (!activa) audio.current?.pause()
  }, [activa])

  useEffect(() => {
    rejilla.current?.children[idx]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [idx])

  const alTecla = useEffectEvent((tecla) => {
    if (tecla === ' ') { alternar(); return true }
    if (ajustando) return false
    if (tecla === 'ArrowRight' || tecla === 'PageDown') { irA(idx + 1); return true }
    if (tecla === 'ArrowLeft' || tecla === 'PageUp') { irA(idx - 1); return true }
    if (tecla === 'Home') { irA(0); return true }
    return false
  })

  useEffect(() => {
    if (!activa) return
    const fn = (tecla) => alTecla(tecla)
    manejadorRef.current = fn
    return () => { if (manejadorRef.current === fn) manejadorRef.current = null }
  }, [activa, manejadorRef])

  return (
    <main className="himno">
      <audio
        ref={audio} preload="auto"
        src={pista ? `media://audio/${pista.archivo}` : undefined}
        onLoadedMetadata={alCargar}
        onPlay={() => setSonando(true)} onPause={() => setSonando(false)} onEnded={() => setSonando(false)}
        onError={() => { if (pista) { setError(true); setSonando(false); pendiente.current = null } }}
      />

      <header className="himno-cabeza">
        <span className="himno-numero">{himno.numero}</span>
        <div className="crece">
          <h1>{himno.titulo}</h1>
          <p>{himno.categoria}</p>
        </div>
        <BotonCulto crear={() => itemHimno(himno, modo)} />
        <button className="btn" aria-pressed={ajustando} disabled={!pista} onClick={() => setAjustando(!ajustando)}>
          <Icono n="reloj" />Ajustar tiempos
        </button>
        <button className="btn principal" onClick={presentar}><Icono n="pantalla" />Presentar</button>
      </header>

      <div className="modos" role="radiogroup" aria-label="Versión del himno">
        {MODOS.map(([id, nombre, detalle]) => (
          <button
            key={id} role="radio" aria-checked={modo === id}
            disabled={id !== 'letra' && !pistas.has(id)} onClick={() => cambiarModo(id)}
          >
            <Icono n={id} t={20} />
            <span><strong>{nombre}</strong><small>{detalle}</small></span>
          </button>
        ))}
      </div>

      {error && <p className="nota error">No se encontró el audio de esta versión. Revisa la carpeta audio/himnos.</p>}
      {himno.estado === 'revisar' && !ajustando && (
        <p className="nota"><Icono n="reloj" t={16} />Los tiempos de este himno son aproximados. Escúchalo y corrígelos con Ajustar tiempos.</p>
      )}

      {ajustando && pista
        ? (
          <AjusteTiempos
            laminas={laminas} sonando={sonando} reloj={reloj} buscar={buscar} reproducir={reproducir}
            alCancelar={() => setAjustando(false)}
            alGuardar={async (nuevas) => {
              await window.himnario.guardarLaminas(himno.id, nuevas)
              alGuardar(nuevas)
              setIdx(-1)
              setAjustando(false)
            }}
          />
          )
        : (
          <div className="rejilla" ref={rejilla}>
            {laminas.map((l, i) => (
              <button
                key={l.clave} className={`lamina ${l.tipo}`}
                aria-current={i === idx || undefined} onClick={() => irA(i)}
              >
                <img src={urlLamina(l.imagen)} alt={l.texto} loading="lazy" decoding="async" draggable="false" />
                <span className="pie">
                  <span>{l.etiqueta}</span>
                  {i === idx && <em>{pantalla.abierto ? 'En pantalla' : 'Actual'}</em>}
                </span>
              </button>
            ))}
          </div>
          )}

      <Transporte
        audioRef={audio} pista={pista} desfase={desfase} laminas={laminas} idx={idx}
        sonando={sonando} alternar={alternar} buscar={(t) => {
          buscar(t)
          if (!sigueAudio || ajustando) return
          const i = laminas.findLastIndex(l => l.inicio <= t + 0.05)
          if (i >= 0 && i !== idx) poner(i)
        }}
        irA={irA} bloqueado={ajustando}
        sincronizar={sincronizar} setSincronizar={setSincronizar}
      />
    </main>
  )
}
