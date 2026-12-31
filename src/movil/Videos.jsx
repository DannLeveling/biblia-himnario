import { useEffect, useRef, useState } from 'react'
import Icono from '../Iconos.jsx'
import { formatoTiempo } from '../util.js'
import BotonAgregar from './BotonAgregar.jsx'
import BotonSeguro from './BotonSeguro.jsx'
import Directo from './Directo.jsx'
import VolumenMovil from './Volumen.jsx'
import { datos, pedir, subirVideo } from './conexion.js'

const aItem = (v) => ({
  tipo: 'video', titulo: v.titulo ?? v.nombre, ...((v.yt ?? v.id) && { yt: v.yt ?? v.id }), ...(v.archivo && { archivo: v.archivo }), ...(v.serie && { serie: v.serie, fecha: v.fecha })
})
const mandar = (hacer, valor, vibrar) => pedir('video-mando', { hacer, valor }, vibrar)
const diaDe = (fecha) => new Date(`${fecha}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })

function Control({ video, desfase, abierto }) {
  const [ahora, setAhora] = useState(Date.now)
  const [arrastre, setArrastre] = useState(null)
  const suena = video.fase === 'sonando'
  useEffect(() => {
    if (!suena) return
    const id = setInterval(() => setAhora(Date.now()), 400)
    return () => clearInterval(id)
  }, [suena])
  const pos = arrastre ?? Math.min(video.dur, video.pos + (suena ? Math.max(0, ahora + desfase - video.en) / 1000 : 0))
  const soltar = () => { if (arrastre !== null) mandar('ir', arrastre); setArrastre(null) }
  return (
    <div className="control-video">
      {abierto && !video.error && video.fase !== 'cargando' && <div className="directo-vertical"><Directo key={video.vez} suena={suena} /></div>}
      <div className="control-titulo">
        <p className="recorte">{video.error ?? video.titulo}</p>
        <button aria-pressed={Boolean(video.repetir)} onClick={() => mandar('repetir', !video.repetir)}><Icono n="repetir" t={16} />Repetir</button>
        <button disabled={!suena} onClick={() => mandar('terminar')}><Icono n="desvanecer" t={16} />Terminar suave</button>
      </div>
      <div className="audio">
        <button className="btn icono" aria-label="Retroceder 10 segundos" onClick={() => mandar('saltar', -10)}><Icono n="atras10" t={20} /></button>
        <button className="redondo" aria-label={suena ? 'Pausar' : 'Reproducir'} onClick={() => mandar('alternar')}><Icono n={suena ? 'pausa' : 'reproducir'} t={22} /></button>
        <button className="btn icono" aria-label="Adelantar 10 segundos" onClick={() => mandar('saltar', 10)}><Icono n="adelante10" t={20} /></button>
        <span className="tiempo">{formatoTiempo(pos)}</span>
        <input type="range" aria-label="Posición del video" min="0" max={video.dur || 1} step="1" value={pos} onChange={e => setArrastre(Number(e.target.value))} onPointerUp={soltar} onTouchEnd={soltar} />
        <VolumenMovil nivel={video.volumen} mandar={nivel => mandar('volumen', nivel, false)} />
      </div>
    </div>
  )
}

// Sube un video del celular a la computadora
function Subir({ serie, nombre = 'Subir un video del celular' }) {
  const [envio, setEnvio] = useState(null) // { nombre, parte, listo, error }
  const [caduca, setCaduca] = useState(false)
  const vigente = useRef(0)
  const elegir = async (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    const mio = ++vigente.current
    const seguir = () => vigente.current === mio
    setEnvio({ nombre: archivo.name, parte: 0 })
    const r = await subirVideo(archivo, { caduca, serie, seguir, alAvanzar: (parte) => { if (seguir()) setEnvio({ nombre: archivo.name, parte }) } })
    if (seguir()) setEnvio({ nombre: archivo.name, ...r })
  }
  const enviando = envio && !envio.listo && !envio.error
  return (
    <div className="subir-video">
      {!enviando && (
        <>
          <label className="btn elegir-foto"><Icono n="enviar" />{nombre}<input type="file" accept="video/*" onChange={elegir} /></label>
          {!serie && <label className="opcion"><input type="checkbox" checked={caduca} onChange={e => setCaduca(e.target.checked)} />Borrarlo al pasar el sábado</label>}
        </>
      )}
      {enviando && (
        <div className="aviso-envio">
          <p className="recorte">Enviando {envio.nombre}: {Math.floor(envio.parte * 100)}%</p>
          <progress max="1" value={envio.parte} />
          <div className="botones"><small>No cierres esta página ni apagues la pantalla.</small><button className="btn" onClick={() => { vigente.current++; setEnvio(null) }}>Cancelar</button></div>
        </div>
      )}
      {envio?.error && <p className="aviso-envio" role="status">{envio.error}</p>}
      {envio?.listo && (
        <div className="aviso-envio botones" role="status">
          <span className="crece">Ya está en la computadora</span>
          <button className="btn principal" onClick={() => { pedir('video', { item: aItem(envio.listo) }); setEnvio(null) }}><Icono n="pantalla" />Proyectar</button>
        </div>
      )}
    </div>
  )
}

export default function Videos({ pc }) {
  const [texto, setTexto] = useState('')
  const [pila, setPila] = useState([]) // resultados y, encima, la lista abierta
  const [aviso, setAviso] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [editando, setEditando] = useState(false)
  const { semana, guardados, archivos, sabado, auto, revisando, sinRed } = pc.videos
  const sueltos = archivos.filter(a => !semana.some(s => s.archivo === a.archivo))
  const vista = pila.at(-1)

  const explorar = async (que, encima) => {
    setOcupado(true)
    setAviso(null)
    const r = await datos('videos:explorar', que).catch(() => ({ error: 'No llegó a la computadora. Intenta otra vez.' }))
    setOcupado(false)
    if (r.error) return setAviso(r.error)
    setPila(p => (encima ? [...p, r] : [r]))
  }
  const abrirEnlace = async (t) => {
    setOcupado(true)
    setAviso(null)
    const v = await datos('videos:consultar', t).catch(() => ({ error: 'No llegó a la computadora. Intenta otra vez.' }))
    setOcupado(false)
    if (v.error) return setAviso(v.error)
    setTexto('')
    setPila([{ titulo: 'El video del enlace', items: [v] }])
  }
  const pedirDatos = (...args) => datos(...args).then(r => { if (r === false) setAviso('Ese video se está usando. Proyecta otra cosa y quítalo después.') }, () => setAviso('No llegó a la computadora. Intenta otra vez.'))
  const enviar = (e) => {
    e.preventDefault()
    document.activeElement?.blur()
    const t = texto.trim()
    if (!t) return
    if (/youtu\.?be/.test(t) && !/\/playlist\?/.test(t)) abrirEnlace(t)
    else explorar({ texto: t })
  }

  const fila = (v, nombre, linea, listo = true, extra = null) => (
    <div key={`${v.serie ?? ''}${v.archivo ?? v.id}`} className="paso">
      <button className="renglon" disabled={!listo} onClick={() => pedir('video', { item: aItem(v) })}>
        <Icono n="video" t={20} /><span>{nombre}<small>{linea}</small></span>{listo && <Icono n="pantalla" t={18} />}
      </button>
      {extra ?? (listo && <BotonAgregar item={{ que: 'video', item: aItem(v) }} />)}
    </div>
  )
  const resultado = (v) => {
    const guardado = guardados.some(g => g.id === v.id)
    return (
      <div key={v.lista ?? v.id} className="paso resultado">
        <button className="renglon" onClick={() => (v.lista ? explorar({ lista: v.lista, v: v.v }, true) : pedir('video', { item: aItem(v) }))}>
          {(v.v ?? v.id) && <img src={`https://i.ytimg.com/vi/${v.v ?? v.id}/mqdefault.jpg`} alt="" loading="lazy" />}
          <span>{v.titulo}<small>{v.lista ? 'Lista: toca para ver sus videos' : [v.dur, v.canal].filter(Boolean).join(' · ')}</small></span>
          <Icono n={v.lista ? 'siguiente' : 'pantalla'} t={18} />
        </button>
        {!v.lista && (
          <>
            <button className="btn icono" aria-pressed={guardado} aria-label={guardado ? 'Quitar de guardados' : 'Guardar'} onClick={() => datos(guardado ? 'videos:quitarGuardado' : 'videos:guardar', v.id).then(r => setAviso(r?.error ?? null), () => {})}><Icono n={guardado ? 'estrellaLlena' : 'estrella'} t={18} /></button>
            <BotonAgregar item={{ que: 'video', item: aItem(v) }} />
          </>
        )}
      </div>
    )
  }
  return (
    <>
      <form className="cabeza" onSubmit={enviar}>
        <input className="crece" type="search" enterKeyHint="search" placeholder="Buscar en YouTube o pegar enlace" aria-label="Buscar en YouTube o pegar un enlace" value={texto} onChange={e => setTexto(e.target.value)} />
        <button className="btn principal" disabled={!texto.trim() || ocupado}><Icono n="buscar" />{ocupado ? 'Buscando' : 'Buscar'}</button>
      </form>
      {aviso && <p className="aviso-envio" role="status">{aviso}</p>}
      {vista && (
        <div className="lista" key={pila.length}>
          <div className="cabeza">
            <button className="btn" onClick={() => setPila(p => p.slice(0, -1))}><Icono n="volver" />Volver</button>
            <h2 className="crece recorte">{vista.titulo}</h2>
          </div>
          {vista.items.map(resultado)}
        </div>
      )}
      <div className="lista" hidden={Boolean(vista)}>
        <h2>{sabado ? `Sábado ${diaDe(sabado)}` : 'Este sábado'}</h2>
        {semana.map(s => fila(s, s.nombre, s.archivo ? 'Descargado, no necesita internet' : s.fase === 'bajando' ? `Descargando ${s.porciento}%` : s.fase === 'error' ? s.error : s.yt ? 'Desde YouTube' : 'Todavía no sale', Boolean(s.archivo || s.yt)))}
        <label className="opcion"><input type="checkbox" checked={Boolean(auto)} onChange={e => pedirDatos('videos:auto', e.target.checked)} />Descargar Probad y Ved cada semana</label>
        <div className="botones"><button className="btn" disabled={revisando} onClick={() => pedirDatos('videos:revisar')}><Icono n="repetir" />{revisando ? 'Buscando' : sinRed ? 'Sin internet. Buscar otra vez' : 'Buscar los de este sábado'}</button></div>
        {semana.some(s => s.serie === 'infantil' && !s.archivo) && <Subir serie="infantil" nombre="Subir Adoración Infantil" />}
        <div className="cabeza titulo-lista">
          <h2 className="crece">Guardados</h2>
          {guardados.length + sueltos.length > 0 && <button className="btn" aria-pressed={editando} onClick={() => setEditando(!editando)}><Icono n={editando ? 'marcar' : 'lapiz'} />{editando ? 'Listo' : 'Editar'}</button>}
        </div>
        {guardados.map(g => fila(g, g.titulo, g.canal, true, editando ? <BotonSeguro corto nombre="Quitar de guardados" hacer={() => pedirDatos('videos:quitarGuardado', g.id)} /> : null))}
        {sueltos.map(a => fila(a, a.titulo, a.fecha ? `Se borra después del ${diaDe(a.fecha)}` : 'En la computadora', true, editando
          ? (
            <>
              <button className="btn icono" aria-pressed={Boolean(a.fecha)} aria-label="Borrarlo al pasar este sábado" onClick={() => pedirDatos('videos:caducar', a.archivo, !a.fecha)}><Icono n="reloj" /></button>
              <BotonSeguro corto nombre="Quitar video" hacer={() => pedirDatos('videos:quitarArchivo', a.archivo)} />
            </>
            )
          : null))}
        <Subir />
      </div>
      {pc.video && <Control video={pc.video} desfase={pc.desfase} abierto={pc.pantalla.abierto} />}
    </>
  )
}
