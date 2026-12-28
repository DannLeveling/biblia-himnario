import { useEffect, useEffectEvent, useState } from 'react'
import Icono from './Iconos.jsx'
import Cartel from './Cartel.jsx'
import Fondos from './Fondos.jsx'
import { escenaAnuncio, finDe } from './anuncios.js'
import { abrirItem, cambiarItem, siguienteItem, tomarOrden } from './culto.js'
import { useOrden } from './ordenes.js'
import { abrirProyector, mostrar, usePantalla } from './pantalla.js'
import { ponerMusica, quitarMusica } from './sonido.js'
import { urlFondo } from './util.js'

const NOMBRES = { texto: 'Anuncio', imagen: 'Imagen', cuenta: 'Cuenta regresiva' }

// Editor de lo que no es himno ni pasaje: textos, imágenes y cuenta regresiva
export default function Anuncio({ orden, manejadorRef }) {
  const [d, setD] = useState(orden.item)
  const pantalla = usePantalla()
  const vivo = pantalla.escena?.clave === d.clave
  const fin = vivo ? pantalla.escena.fin : null // cuándo termina la cuenta que se empezó
  const escena = { ...escenaAnuncio(d, fin), clave: d.clave }

  // Se guarda en la lista y, si está en pantalla, se ve al momento
  const cambiar = (parte) => {
    const nuevo = { ...d, ...parte }
    setD(nuevo)
    cambiarItem(d.clave, parte)
    if (!vivo) return
    let f = fin
    if (d.tipo === 'cuenta' && ('por' in parte || 'minutos' in parte || 'hora' in parte)) f = finDe(nuevo)
    mostrar({ ...escenaAnuncio(nuevo, f), clave: d.clave })
    if (d.tipo === 'cuenta') nuevo.musica && f > Date.now() ? ponerMusica(nuevo.volumen, f) : quitarMusica()
  }

  const proyectar = () => {
    const f = d.tipo === 'cuenta' ? finDe(d) : null
    mostrar({ ...escenaAnuncio(d, f), clave: d.clave })
    if (f && d.musica && f > Date.now()) ponerMusica(d.volumen, f)
    if (!pantalla.abierto) abrirProyector()
  }

  const cumplir = useEffectEvent(() => { if (tomarOrden(orden)) proyectar() })
  useEffect(() => { cumplir() }, [orden.n])

  useOrden('editar-anuncio', ({ clave, parte }) => (clave === d.clave ? cambiar(parte) : cambiarItem(clave, parte)))

  const alTecla = useEffectEvent((tecla) => {
    if (tecla === 'Enter') { proyectar(); return true }
    if (tecla !== 'ArrowRight' && tecla !== 'PageDown') return false
    const item = siguienteItem()
    if (item) abrirItem(item, true)
    return true
  })
  useEffect(() => {
    const fn = (tecla) => alTecla(tecla)
    manejadorRef.current = fn
    return () => { if (manejadorRef.current === fn) manejadorRef.current = null }
  }, [manejadorRef])

  return (
    <div className="seccion">
      <main className="biblia anuncio">
        <header>
          <h1 className="crece">{NOMBRES[d.tipo]}</h1>
          <span className="visor-estado" data-vivo={vivo && pantalla.abierto}>
            <span className="luz" />{vivo && pantalla.abierto ? (pantalla.negro ? 'Pantalla en negro' : 'En pantalla') : 'Sin proyectar'}
          </span>
          <button className="btn principal" onClick={proyectar} title="Proyectar (Enter)">
            <Icono n="pantalla" />{d.tipo === 'cuenta' ? (vivo ? 'Empezar de nuevo' : 'Empezar') : 'Proyectar'}
          </button>
        </header>
        <div className="anuncio-pantalla">
          {d.tipo === 'imagen'
            ? <img src={urlFondo(d.imagen)} alt={d.titulo} />
            : <Cartel e={escena} muestra={d.por === 'minutos' ? d.minutos * 60000 : 0} />}
        </div>
      </main>

      <aside className="visor formulario" aria-label="Contenido">
        <label>
          <span>{d.tipo === 'imagen' ? 'Nombre en la lista' : 'Título'}</span>
          <input type="text" value={d.titulo} onChange={e => cambiar({ titulo: e.target.value })} autoFocus={d.tipo === 'texto' && !d.titulo} />
        </label>
        {d.tipo === 'texto' && (
          <label>
            <span>Texto</span>
            <textarea rows="7" value={d.texto} onChange={e => cambiar({ texto: e.target.value })} />
          </label>
        )}
        {d.tipo === 'cuenta' && (
          <>
            <div className="segmentos" role="group" aria-label="Cómo termina">
              {[['minutos', 'Por minutos'], ['hora', 'Hasta una hora']].map(([id, nombre]) => (
                <button key={id} aria-pressed={d.por === id} onClick={() => cambiar({ por: id })}>{nombre}</button>
              ))}
            </div>
            {d.por === 'minutos'
              ? (
                <label>
                  <span>Minutos</span>
                  <input type="number" min="1" max="180" value={d.minutos} onChange={e => cambiar({ minutos: Math.min(180, Math.max(1, Number(e.target.value) || 1)) })} />
                </label>
                )
              : (
                <label>
                  <span>Hora de inicio</span>
                  <input type="time" value={d.hora} onChange={e => { if (e.target.value) cambiar({ hora: e.target.value }) }} />
                </label>
                )}
            <label className="visor-opcion">
              <input type="checkbox" checked={d.musica} onChange={e => { cambiar({ musica: e.target.checked }); e.target.blur() }} />
              <span>Música suave<small>Himnos instrumentales. Se apaga poco a poco al terminar.</small></span>
            </label>
            {d.musica && (
              <label className="oscuridad">
                <Icono n="volumen" />
                <input type="range" min="0.05" max="1" step="0.05" aria-label="Volumen de la música" value={d.volumen} onChange={e => cambiar({ volumen: Number(e.target.value) })} onPointerUp={e => e.target.blur()} />
              </label>
            )}
          </>
        )}
        {d.tipo !== 'imagen' && (
          <section className="aspecto" aria-label="Fondo">
            <Fondos fondo={d.fondo} oscuro={d.oscuro} usar={fondo => cambiar({ fondo })} oscurecer={oscuro => cambiar({ oscuro })} />
          </section>
        )}
      </aside>
    </div>
  )
}
