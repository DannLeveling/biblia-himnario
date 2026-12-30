import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import BotonCulto from './BotonCulto.jsx'
import EnVivo from './EnVivo.jsx'
import { cambiarItem, tomarOrden } from './culto.js'
import { useOrden } from './ordenes.js'
import { usePantalla } from './pantalla.js'
import { formatoTiempo } from './util.js'
import {
  alternarVideo, fuenteDe, irVideo, itemVideo, miniatura, mismoVideo, proyectarVideo, repetirVideo, saltarVideo, terminarVideo,
  useVideo, volumenVideo
} from './video.js'

const FASES = { cargando: 'Cargando', sonando: 'En pantalla', pausa: 'En pausa', fin: 'Terminó', error: 'No se pudo' }
const diaDe = (fecha) => new Date(`${fecha}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' })

function detalle(s) {
  if (s.archivo) return 'Descargado, no necesita internet'
  if (s.fase === 'bajando') return `Descargando ${s.porciento}%`
  if (s.fase === 'espera') return 'La descarga sigue cuando cierres YouTube'
  if (s.fase === 'error') return s.error
  if (s.yt) return 'Listo en YouTube, necesita internet'
  return s.serie === 'infantil' ? 'Todavía no sale. Suelen subirlo el viernes' : 'Todavía no sale'
}

function Controles({ vivo, volumen }) {
  const activo = Boolean(vivo) && vivo.fase !== 'error'
  const dur = vivo?.dur ?? 0
  const pos = Math.min(vivo?.pos ?? 0, dur)
  const suena = vivo?.fase === 'sonando' || vivo?.fase === 'cargando'
  return (
    <footer className="transporte">
      <div className="grupo">
        <button className="btn icono" disabled={!activo} onClick={() => saltarVideo(-10)} aria-label="Retroceder 10 segundos" title="Retroceder 10 segundos (flecha izquierda)"><Icono n="atras10" t={21} /></button>
        <button className="btn icono tocar" disabled={!activo} onClick={alternarVideo} aria-label={suena ? 'Pausar' : 'Reproducir'} title="Reproducir o pausar (Espacio)"><Icono n={suena ? 'pausa' : 'reproducir'} t={22} /></button>
        <button className="btn icono" disabled={!activo} onClick={() => saltarVideo(10)} aria-label="Adelantar 10 segundos" title="Adelantar 10 segundos (flecha derecha)"><Icono n="adelante10" t={21} /></button>
        <button className="btn icono" disabled={vivo?.fase !== 'sonando'} onClick={terminarVideo} aria-label="Terminar suave" title="Terminar suave: baja el sonido poco a poco"><Icono n="desvanecer" t={21} /></button>
      </div>
      <div className="linea">
        <span className="tiempo">{formatoTiempo(pos)}</span>
        <div className="pista">
          <input
            type="range" min="0" max={dur || 1} step="0.5" value={pos} disabled={!activo || !dur} aria-label="Posición del video"
            style={{ '--avance': `${dur ? pos / dur * 100 : 0}%` }} onChange={e => irVideo(Number(e.target.value))} onPointerUp={e => e.target.blur()}
          />
        </div>
        <span className="tiempo">{formatoTiempo(dur)}</span>
        <label className="volumen" title="Volumen">
          <Icono n="volumen" />
          <input type="range" min="0" max="1" step="0.05" value={volumen} aria-label="Volumen" onChange={e => volumenVideo(Number(e.target.value))} onPointerUp={e => e.target.blur()} />
        </label>
      </div>
    </footer>
  )
}

export default function Videos({ activa, enCulto, orden, manejadorRef }) {
  const { vivo, lista, volumen } = useVideo()
  const pantalla = usePantalla()
  const [propio, setPropio] = useState(null) // elegido en esta sección
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [abierta, setAbierta] = useState(null) // lista de YouTube: { titulo, items }
  const caja = useRef(null)

  const item = enCulto ? orden?.item ?? null : propio
  const enVivo = mismoVideo(vivo?.item, item)
  const fuente = item && fuenteDe(item, lista)
  const guardado = item?.yt && lista.guardados.some(g => g.id === item.yt)
  const repetir = Boolean((enVivo ? vivo.item : item)?.repetir)
  const archivo = fuente?.archivo && lista.archivos.find(a => a.archivo === fuente.archivo)

  const abrir = (i) => { setPropio(i); setAviso(null) }
  const proyectar = (i = item) => {
    if (!i) return
    if (!enCulto) setPropio(i)
    setAviso(proyectarVideo(i) ? null : 'Ese video ya no está. Agrégalo otra vez.')
  }

  // Un enlace se abre; otras palabras se buscan en YouTube
  const consultar = async (t) => {
    setOcupado(true)
    const v = await window.videos.consultar(t)
    setOcupado(false)
    if (v.error) return setAviso(v.error)
    setTexto('')
    abrir(itemVideo(v))
  }
  const abrirLista = async (que) => {
    setOcupado(true)
    setAviso(null)
    const l = await window.videos.explorar(que)
    setOcupado(false)
    if (l.error) { setPropio(null); return setAviso(l.error) }
    setTexto('')
    setAbierta(l)
  }
  const enviar = () => {
    const t = texto.trim()
    if (/youtube\.com\/playlist\?/.test(t)) abrirLista({ texto: t })
    else if (/youtu\.?be|^https?:/.test(t)) consultar(t)
    else window.videos.buscar(t)
  }
  const agregar = async (serie = null) => {
    setOcupado(true)
    const v = await window.videos.agregar(serie)
    setOcupado(false)
    if (v?.error) setAviso(v.error)
    else if (v) abrir(itemVideo(v))
  }
  const cambiarRepetir = () => {
    if (enCulto) cambiarItem(item.clave, { repetir: !repetir })
    else setPropio({ ...item, repetir: !repetir })
    if (enVivo) repetirVideo(!repetir)
  }

  const alElegir = useEffectEvent((e) => (e.lista ? abrirLista(e) : consultar(e.id)))
  useEffect(() => window.videos.alElegir(e => alElegir(e)), [])

  const cumplir = useEffectEvent((o) => {
    if (!o.item.clave) setPropio(o.item)
    if (tomarOrden(o)) proyectar(o.item)
  })
  useEffect(() => { if (orden) cumplir(orden) }, [orden])

  useOrden('video-mando', ({ hacer, valor }) => ({
    alternar: alternarVideo, terminar: terminarVideo, saltar: () => saltarVideo(Number(valor) || 0), ir: () => irVideo(Number(valor) || 0),
    volumen: () => volumenVideo(Math.min(1, Math.max(0, Number(valor) || 0))), repetir: () => repetirVideo(Boolean(valor))
  })[hacer]?.())

  const alTecla = useEffectEvent((tecla) => {
    if (tecla === 'Enter') { proyectar(); return true }
    if (tecla === ' ') { if (vivo) alternarVideo(); else proyectar(); return true }
    if (tecla === 'ArrowRight') { saltarVideo(10); return true }
    if (tecla === 'ArrowLeft') { saltarVideo(-10); return true }
    return false
  })
  useEffect(() => {
    if (!activa) return
    const fn = (tecla) => alTecla(tecla)
    manejadorRef.current = fn
    return () => { if (manejadorRef.current === fn) manejadorRef.current = null }
  }, [activa, manejadorRef])

  const fila = (v, nombre, linea, extra) => {
    const i = itemVideo(v)
    return (
      <div key={`${v.serie ?? ''}${v.archivo ?? v.id}`} className="fila-video" aria-current={mismoVideo(propio, i) || undefined}>
        <button className="abrir" disabled={!fuenteDe(i, lista)} onClick={() => abrir(i)} title="Abrir sin proyectar">
          <Icono n={v.archivo ? 'bajada' : 'video'} t={16} /><span className="crece">{nombre}<small>{linea}</small></span>
        </button>
        {extra}
        {fuenteDe(i, lista) && <button className="mini" onClick={() => proyectar(i)} title="Proyectar ahora" aria-label="Proyectar ahora"><Icono n="pantalla" t={16} /></button>}
      </div>
    )
  }

  const sueltos = lista.archivos.filter(a => !lista.semana.some(s => s.archivo === a.archivo))
  return (
    <div className="seccion" hidden={!activa} data-sin-panel={enCulto || undefined}>
      <aside className="panel">
        <div className="panel-cabeza">
          <label className="buscador">
            <Icono n="buscar" t={16} />
            <input
              ref={caja} type="search" placeholder="Buscar en YouTube o pegar enlace" aria-label="Buscar en YouTube o pegar un enlace" value={texto}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { enviar(); e.target.blur() } if (e.key === 'Escape') { setTexto(''); e.target.blur() } }}
            />
          </label>
          <div className="agregar-video">
            <button className="btn" onClick={enviar} disabled={ocupado}><Icono n="video" t={16} />{texto.trim() ? 'Buscar' : 'Abrir YouTube'}</button>
            <button className="btn" onClick={() => agregar()} disabled={ocupado} title="Un video que ya tienes en la computadora"><Icono n="abrir" t={16} />Archivo</button>
          </div>
        </div>
        {abierta && (
          <div className="lista lista-yt">
            <button className="filtro" onClick={() => setAbierta(null)}><Icono n="volver" t={15} />Volver a mis videos</button>
            <h3>{abierta.titulo} ({abierta.items.length})</h3>
            {abierta.items.map(v => fila(v, v.titulo, [v.dur, v.canal].filter(Boolean).join(' · ')))}
          </div>
        )}
        <div className="lista" hidden={Boolean(abierta)}>
          <h3>{lista.sabado ? `Sábado ${diaDe(lista.sabado)}` : 'Este sábado'}</h3>
          {lista.semana.map(s => fila(s, s.nombre, detalle(s), s.serie === 'infantil' && !s.archivo && (
            <button className="mini" disabled={ocupado} onClick={() => agregar('infantil')} title="Usar un archivo para no depender del internet. Se borra al pasar el sábado" aria-label="Usar un archivo de Adoración Infantil"><Icono n="abrir" t={16} /></button>
          )))}
          <label className="visor-opcion opcion-auto">
            <input type="checkbox" checked={Boolean(lista.auto)} onChange={e => { window.videos.auto(e.target.checked); e.target.blur() }} />
            <span>Descargar Probad y Ved cada semana<small>De la página oficial, sin tener que pedirlo. Se borra al pasar el sábado.</small></span>
          </label>
          <button className="filtro" disabled={lista.revisando} onClick={() => window.videos.revisar()}><Icono n="repetir" t={14} />{lista.revisando ? 'Buscando los de este sábado' : lista.sinRed ? 'Sin internet. Buscar otra vez' : 'Buscar los de este sábado'}</button>

          <h3>Guardados</h3>
          {lista.guardados.map(g => fila(g, g.titulo, g.canal, (
            <button className="mini" onClick={() => window.videos.quitarGuardado(g.id)} title="Quitar de guardados" aria-label="Quitar de guardados"><Icono n="cerrar" t={15} /></button>
          )))}
          {sueltos.map(a => fila(a, a.titulo, a.fecha ? `Se borra después del ${diaDe(a.fecha)}` : 'En esta computadora', (
            <button className="mini" onClick={async () => { if (!await window.videos.quitarArchivo(a.archivo)) setAviso('Ese video se está usando. Proyecta otra cosa y quítalo después.') }} title="Quitar. El archivo va a la Papelera" aria-label="Quitar video"><Icono n="cerrar" t={15} /></button>
          )))}
          {!lista.guardados.length && !sueltos.length && <p className="vacio">Aquí quedan las canciones y los fondos musicales que guardes.</p>}
        </div>
      </aside>

      {item
        ? (
          <main className="himno video-abierto">
            <header className="himno-cabeza">
              <div className="crece">
                <h1>{item.titulo}</h1>
                <p>{fuente?.archivo ? 'Guardado en esta computadora' : fuente ? 'Se ve por internet, desde YouTube' : 'Este video ya no está disponible'}</p>
              </div>
              {!enCulto && item.yt && !item.serie && (
                <button className="btn" aria-pressed={Boolean(guardado)} onClick={async () => { if (guardado) window.videos.quitarGuardado(item.yt); else { const r = await window.videos.guardar(item.yt); if (r.error) setAviso(r.error) } }}>
                  <Icono n={guardado ? 'estrellaLlena' : 'estrella'} />{guardado ? 'Guardado' : 'Guardar'}
                </button>
              )}
              <button className="btn" aria-pressed={repetir} onClick={cambiarRepetir} title="Al terminar empieza de nuevo. Útil para fondos musicales"><Icono n="repetir" />Repetir</button>
              {!enCulto && <BotonCulto crear={() => item} />}
              <button className="btn principal" disabled={!fuente} onClick={() => proyectar()} title="Proyectar (Enter)"><Icono n="pantalla" />{enVivo ? 'Desde el inicio' : 'Proyectar'}</button>
            </header>
            {(aviso || (enVivo && vivo.error)) && <p className="nota error">{aviso ?? vivo.error}</p>}
            <div className="anuncio-pantalla video-muestra">
              <button disabled={!fuente} data-vivo={(enVivo && pantalla.abierto && vivo.fase !== 'error') || undefined} data-suena={(enVivo && vivo.fase === 'sonando') || undefined} onClick={() => (enVivo && vivo.fase !== 'error' ? alternarVideo() : proyectar())} aria-label={enVivo ? 'Reproducir o pausar' : 'Proyectar el video'}>
                {fuente?.yt && <img src={miniatura(fuente.yt)} alt="" />}
                {fuente?.archivo && <video key={fuente.archivo} src={`media://video/${encodeURIComponent(fuente.archivo)}#t=8`} preload="metadata" muted />}
                {enVivo && pantalla.abierto && vivo.fase !== 'error' && <EnVivo />}
                <span className="video-boton"><Icono n={enVivo && ['sonando', 'cargando'].includes(vivo.fase) ? 'pausa' : 'reproducir'} t={34} /></span>
              </button>
            </div>
            <div className="video-pie">
              <span className="visor-estado" data-vivo={enVivo && vivo.fase === 'sonando'}><span className="luz" />{!enVivo ? 'Sin proyectar' : pantalla.negro ? 'Pantalla en negro' : FASES[vivo.fase]}</span>
              {archivo && !archivo.serie && (
                <label className="visor-opcion"><input type="checkbox" checked={Boolean(archivo.fecha)} onChange={e => { window.videos.caducar(archivo.archivo, e.target.checked); e.target.blur() }} /><span>Borrarlo al pasar este sábado</span></label>
              )}
            </div>
            <Controles vivo={vivo} volumen={volumen} />
          </main>
          )
        : (
          <main className="himno">
            <div className="inicio">
              <Icono n="video" t={40} />
              <h1>Elige un video</h1>
              <p>{ocupado ? 'Un momento' : aviso ?? (abierta ? 'Escoge uno de la lista de la izquierda.' : null) ?? 'Los de este sábado ya están a la izquierda. Para otros, búscalos en YouTube.'}</p>
              <dl>
                <dt><kbd>Espacio</kbd></dt><dd>Reproducir o pausar</dd>
                <dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Retroceder o adelantar 10 segundos</dd>
                <dt><kbd>B</kbd></dt><dd>Pantalla en negro</dd>
              </dl>
            </div>
            {vivo && <Controles vivo={vivo} volumen={volumen} />}
          </main>
          )}
    </div>
  )
}
