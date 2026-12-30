import { useEffect, useEffectEvent, useRef, useState } from 'react'

const ERRORES = {
  2: 'Ese enlace no es válido.', 5: 'YouTube no pudo reproducir ese video.', 100: 'Ese video ya no está en YouTube.',
  101: 'El dueño de ese video no permite verlo fuera de YouTube.', 150: 'El dueño de ese video no permite verlo fuera de YouTube.',
  red: 'No hay conexión con YouTube.'
}
// Lo que tarda YouTube en quitar su icono del centro después de empezar, saltar o seguir
const OCULTAR = 4600

// El video en la pantalla del público: sin controles. Obedece a la ventana principal y le cuenta por dónde va
export default function VideoProyectado({ e, negro }) {
  const marco = useRef(null)
  const local = useRef(null)
  const estado = useRef({ fase: 'cargando', pos: 0, dur: 0, volumen: e.volumen, repetir: e.repetir, seguia: false })
  const reloj = useRef(null)
  const bajada = useRef(null)
  const [tapado, setTapado] = useState(true)

  const contar = (parte) => {
    Object.assign(estado.current, parte)
    const { fase, pos, dur, error } = estado.current
    window.videos.contar({ vez: e.vez, fase, pos, dur, error })
  }
  const mandar = (hacer, valor) => {
    if (e.youtube) return marco.current?.contentWindow.postMessage({ hacer, valor }, '*')
    const v = local.current
    if (!v) return
    if (hacer === 'seguir') v.play().catch(() => {})
    if (hacer === 'pausar') v.pause()
    if (hacer === 'ir') v.currentTime = valor
    if (hacer === 'volumen') v.volume = valor
  }
  const tapar = () => { clearTimeout(reloj.current); reloj.current = null; setTapado(true) }
  const destapar = (ms) => { reloj.current ??= setTimeout(() => setTapado(false), ms) }

  const alAvanzar = ({ fase, pos, dur }) => {
    const antes = estado.current.fase
    if (fase === 'fin' && estado.current.repetir) {
      mandar('ir', 0)
      mandar('seguir')
      if (e.youtube) tapar()
      return contar({ fase: 'cargando', pos: 0, dur })
    }
    contar({ fase, pos, dur })
    if (e.youtube) {
      if (fase === 'sonando') { if (antes !== 'sonando') tapar(); destapar(OCULTAR) } else tapar()
    } else if (fase === 'fin') tapar()
    else if (fase !== 'cargando') destapar(0) // un video propio queda quieto en la pausa, sin nada encima
  }

  const obedecer = ({ vez, hacer, valor }) => {
    if (vez !== e.vez) return
    const s = estado.current
    clearInterval(bajada.current)
    if (hacer === 'terminar') {
      const t0 = Date.now()
      bajada.current = setInterval(() => {
        const resta = 1 - (Date.now() - t0) / 3000
        if (resta > 0) return mandar('volumen', s.volumen * resta)
        clearInterval(bajada.current)
        mandar('pausar')
        setTimeout(mandar, 300, 'volumen', s.volumen)
      }, 60)
      return
    }
    mandar('volumen', hacer === 'volumen' ? valor : s.volumen)
    if (hacer === 'volumen') s.volumen = valor
    else if (hacer === 'repetir') s.repetir = valor
    else {
      if (e.youtube) tapar() // antes de que aparezca su icono
      if (hacer === 'seguir' && s.fase === 'fin') mandar('ir', 0)
      mandar(hacer, valor)
    }
  }

  const alRecibir = useEffectEvent(obedecer)
  const alHablar = useEffectEvent((ev) => {
    if (!marco.current || ev.source !== marco.current.contentWindow) return
    if (ev.data.error) { tapar(); contar({ fase: 'error', error: ERRORES[ev.data.error] ?? ERRORES[5] }) } else if (estado.current.fase !== 'error') alAvanzar(ev.data)
  })
  const alTardar = useEffectEvent(() => {
    if (estado.current.fase === 'cargando' && !estado.current.dur) contar({ fase: 'error', error: 'YouTube no responde. Revisa el internet.' })
  })
  useEffect(() => {
    const soltar = window.videos.alMandar(o => alRecibir(o))
    const oir = (ev) => alHablar(ev)
    window.addEventListener('message', oir)
    const limite = setTimeout(() => alTardar(), 20000)
    return () => {
      soltar()
      window.removeEventListener('message', oir)
      clearTimeout(limite)
      clearTimeout(reloj.current)
      clearInterval(bajada.current)
    }
  }, [])

  // En negro se pausa; al volver sigue si estaba sonando
  const alCambiarNegro = useEffectEvent(() => {
    const s = estado.current
    if (negro) { s.seguia = s.fase === 'sonando' || s.fase === 'cargando'; mandar('pausar') } else if (s.seguia) { s.seguia = false; mandar('seguir') }
  })
  useEffect(() => { alCambiarNegro() }, [negro])

  const deLocal = (fase) => (ev) => alAvanzar({ fase: fase ?? estado.current.fase, pos: ev.target.currentTime, dur: ev.target.duration || 0 })
  return (
    <div className="video">
      {e.youtube
        ? <iframe ref={marco} src={e.pagina} allow="autoplay; encrypted-media" title={e.titulo} tabIndex={-1} />
        : (
          <video
            ref={local} src={e.archivo} autoPlay onLoadedMetadata={ev => { ev.target.volume = estado.current.volumen }}
            onPlaying={deLocal('sonando')} onPause={ev => { if (!ev.target.ended) deLocal('pausa')(ev) }} onEnded={deLocal('fin')}
            onTimeUpdate={deLocal()} onSeeked={deLocal()}
            onError={() => { tapar(); contar({ fase: 'error', error: 'No se pudo abrir ese video.' }) }}
          />
          )}
      <div className="telon" data-tapado={tapado || negro || undefined} />
    </div>
  )
}
