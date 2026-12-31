import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import BotonCulto from './BotonCulto.jsx'
import AjusteTiempos from './AjusteTiempos.jsx'
import Transporte from './Transporte.jsx'
import { MODOS, crearLaminas, escenaDe, urlLamina } from './laminas.js'
import { itemHimno } from './items.js'
import { publicar, useOrden } from './ordenes.js'
import { abrirProyector, mostrar, usePantalla } from './pantalla.js'
import { cancelarDesvanecer, desvanecer } from './sonido.js'
import { haceCuanto } from './util.js'

export default function Presentacion({ himno, activa, manejadorRef, alGuardar, presentarYa, modoInicial, alCambiarModo, favorito, cantado, alMarcar }) {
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
  const [sonido] = useState(() => new Audio()) // fuera de la página: así puede apagarse poco a poco al salir
  const audio = useRef(sonido)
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

  // Mover la barra del audio lleva también la letra
  const saltar = (t) => {
    buscar(t)
    if (!sigueAudio || ajustando) return
    const i = laminas.findLastIndex(l => l.inicio <= t + 0.05)
    if (i >= 0 && i !== idx) poner(i)
  }

  const reproducir = () => {
    const a = audio.current
    if (!a || !pista) return
    cancelarDesvanecer(a)
    if (a.readyState >= 1) a.play().catch(() => setSonando(false))
    else pendiente.current = { t: 0, ...pendiente.current, sonar: true }
  }

  const contar = useEffectEvent(() => {
    const a = audio.current
    publicar('himno', {
      id: himno.id, numero: himno.numero, titulo: himno.titulo, activa, modo, idx, sonando,
      total: laminas.length, sincronizar, conAudio: Boolean(pista), desfase, pos: a.currentTime, dur: a.duration || 0
    })
  })
  const alCargar = useEffectEvent(() => {
    const p = pendiente.current
    pendiente.current = null
    if (!p) return
    audio.current.currentTime = Math.max(0, p.t + desfase)
    if (p.sonar) reproducir()
  })
  const alFallar = useEffectEvent(() => {
    if (!pista) return
    setError(true)
    setSonando(false)
    pendiente.current = null
  })

  useEffect(() => {
    const a = audio.current
    const eventos = {
      loadedmetadata: () => { alCargar(); contar() }, seeked: () => contar(), error: () => alFallar(),
      play: () => setSonando(true), pause: () => setSonando(false), ended: () => setSonando(false)
    }
    for (const [ev, fn] of Object.entries(eventos)) a.addEventListener(ev, fn)
    return () => {
      for (const [ev, fn] of Object.entries(eventos)) a.removeEventListener(ev, fn)
      desvanecer(a, 1800)
    }
  }, [])

  const archivo = pista?.archivo
  useEffect(() => {
    const a = audio.current
    a.preload = 'auto'
    if (archivo) a.src = `media://audio/${archivo}`
    else {
      a.removeAttribute('src')
      a.load()
    }
  }, [archivo])

  const poner = (i) => {
    setIdx(i)
    mostrar(escenaDe(himno, laminas[i], i))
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

  const presentar = (desde = 0) => {
    abrirProyector()
    irA(desde)
    if (pista) {
      buscar(desde ? laminas[desde].inicio : 0)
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

  const alPresentar = useEffectEvent(({ item }) => presentar(laminas[item.lamina] ? item.lamina : 0))
  useEffect(() => { if (presentarYa) alPresentar(presentarYa) }, [presentarYa])

  // Lo que ve y pide el celular
  useEffect(() => { contar() }, [activa, modo, idx, sonando, sincronizar])
  useOrden('sincronizar', ({ si }) => setSincronizar(Boolean(si)))
  useOrden('lamina', ({ i }) => irA(i))
  useOrden('modo', (o) => { if (o.modo === 'letra' || pistas.has(o.modo)) cambiarModo(o.modo) })
  useOrden('musica', ({ hacer, t }) => {
    if (hacer === 'alternar') alternar()
    if (hacer === 'terminar') desvanecer(audio.current, 4000)
    if (hacer === 'buscar') saltar(t)
  })

  const avanzarConAudio = useEffectEvent(() => {
    if (!activa || !sigueAudio || ajustando || pendiente.current || audio.current.seeking) return
    const t = reloj() + 0.05 // margen por el redondeo al saltar
    const i = laminas.findLastIndex(l => l.inicio <= t)
    if (i >= 0 && i !== idx) poner(i)
  })

  useEffect(() => {
    if (!sonando) return
    const id = setInterval(avanzarConAudio, 100)
    return () => clearInterval(id)
  }, [sonando])

  // Al pasar a otra cosa la música se apaga poco a poco y ya no mueve la pantalla
  useEffect(() => {
    if (!activa) desvanecer(audio.current, 1800)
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
      <header className="himno-cabeza">
        <span className="himno-numero">{himno.numero}</span>
        <div className="crece">
          <h1>{himno.titulo}</h1>
          <p>{himno.categoria}{cantado && <span title={`${cantado.veces} en total`}> · Cantado {haceCuanto(cantado.fecha)}</span>}</p>
        </div>
        <button className="btn icono" aria-pressed={favorito} onClick={alMarcar} aria-label="Favorito" title={favorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}>
          <Icono n={favorito ? 'estrellaLlena' : 'estrella'} />
        </button>
        <BotonCulto crear={() => itemHimno(himno, modo)} />
        <button className="btn" aria-pressed={ajustando} disabled={!pista} onClick={() => setAjustando(!ajustando)}>
          <Icono n="reloj" />Ajustar tiempos
        </button>
        <button className="btn principal" onClick={() => presentar()}><Icono n="pantalla" />Presentar</button>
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
          <div className="himno-cuerpo">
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
          <aside className="sigue" aria-label="En pantalla y siguiente">
            {[[idx, pantalla.abierto ? 'En pantalla' : 'Actual'], [idx + 1, 'Sigue']].map(([i, nombre], n) => (
              <figure key={nombre} data-ahora={n === 0 || undefined}>
                <figcaption>{nombre}<span>{laminas[i]?.etiqueta}</span></figcaption>
                {laminas[i] ? <img src={urlLamina(laminas[i].imagen)} alt={laminas[i].texto} /> : <p>{i < 0 ? 'Todavía nada' : 'Fin del himno'}</p>}
              </figure>
            ))}
          </aside>
          </div>
          )}

      <Transporte
        audioRef={audio} pista={pista} desfase={desfase} laminas={laminas} idx={idx}
        sonando={sonando} alternar={alternar} buscar={saltar}
        irA={irA} bloqueado={ajustando} alDesvanecer={() => desvanecer(audio.current, 4000)}
        sincronizar={sincronizar} setSincronizar={setSincronizar}
      />
    </main>
  )
}
