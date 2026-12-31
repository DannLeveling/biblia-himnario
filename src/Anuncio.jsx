import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import Cartel from './Cartel.jsx'
import ControlCuenta from './ControlCuenta.jsx'
import ElegirMusica from './ElegirMusica.jsx'
import Encuadre from './Encuadre.jsx'
import Fondos from './Fondos.jsx'
import LugarCuenta from './LugarCuenta.jsx'
import Volumen from './Volumen.jsx'
import { cambiarAnuncio, pausarCuenta, proyectarAnuncio, sumarTiempo } from './anuncioVivo.js'
import { TAMANOS_CUENTA, conCuenta, escenaAnuncio, nivelDe, ponerCuenta } from './anuncios.js'
import { useArrastre } from './arrastre.js'
import { abrirItem, listaActual, siguienteItem, tomarOrden } from './culto.js'
import { usePantalla } from './pantalla.js'
import { urlFondo } from './util.js'
import { useVideo } from './video.js'

const MUSICA = { ...window.musica, explorar: window.videos.explorar, consultar: window.videos.consultar }
const NOMBRES = { texto: 'Anuncio', imagen: 'Imagen', cuenta: 'Cuenta regresiva' }

// Editor de lo que no es himno ni pasaje: textos, imágenes y cuenta regresiva
export default function Anuncio({ orden, enCulto, manejadorRef, editorRef }) {
  // En la lista está lo último que se escribió; la orden guarda cómo era al abrirlo
  const [d, setD] = useState(() => listaActual()?.items.find(i => i.clave === orden.item.clave) ?? orden.item)
  const pantalla = usePantalla()
  const { lista } = useVideo()
  const vivo = pantalla.escena?.clave === d.clave
  const fin = vivo ? pantalla.escena.fin : null // cuándo termina la cuenta que se empezó
  const queda = vivo ? pantalla.escena.queda : undefined // si está en pausa
  const escena = { ...escenaAnuncio(d, fin), queda, clave: d.clave }

  // Siempre sobre lo último, aunque lleguen dos cambios antes de volver a dibujar
  const ultimo = useRef(d)
  const cambiar = (parte) => {
    ultimo.current = cambiarAnuncio(ultimo.current, parte)
    setD(ultimo.current)
  }
  const proyectar = () => proyectarAnuncio(ultimo.current)
  // Al mover la imagen llegan muchos cambios por segundo: se guardan de a pocos, siempre sobre lo último
  const [vista, moverVista] = useArrastre(async v => editorRef.current?.cambiar({ vista: v }))
  const cuenta = conCuenta(d)

  const cumplir = useEffectEvent(() => { if (tomarOrden(orden)) proyectar() })
  useEffect(() => { cumplir() }, [orden.n])

  // Lo que se cambia desde el celular también se ve aquí
  useEffect(() => {
    editorRef.current = { d, cambiar }
    return () => { editorRef.current = null }
  })

  const alTecla = useEffectEvent((tecla) => {
    if (tecla === 'Enter') { proyectar(); return true }
    if (tecla === ' ' && fin) { pausarCuenta(queda == null); return true }
    if (!enCulto) return false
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
            <Icono n="pantalla" />{cuenta && vivo ? 'Empezar de nuevo' : d.tipo === 'cuenta' ? 'Empezar' : 'Proyectar'}
          </button>
        </header>
        <div className="anuncio-pantalla">
          {d.tipo === 'imagen'
            ? <Encuadre imagen={urlFondo(d.imagen)} vista={vista ?? d.vista} cambiar={moverVista} />
            : <Cartel e={escena} muestra={d.por === 'minutos' ? d.minutos * 60000 : 0} />}
        </div>
        {cuenta && fin && <ControlCuenta fin={fin} queda={queda} pausar={pausarCuenta} sumar={sumarTiempo} />}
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
        {d.tipo === 'imagen' && <p className="suave">Acerca con la rueda del mouse o con doble clic, y arrastra para moverla. Si está en pantalla, se mueve también ahí.</p>}
        {d.tipo === 'texto' && (
          <label className="visor-opcion">
            <input type="checkbox" checked={cuenta} onChange={e => { cambiar(ponerCuenta(d, e.target.checked)); e.target.blur() }} />
            <span>Agregar cuenta regresiva<small>Empieza cuando proyectas el texto.</small></span>
          </label>
        )}
        {cuenta && d.tipo === 'texto' && (
          <>
            <LugarCuenta lugar={d.lugar} cambiar={lugar => cambiar({ lugar })} />
            <div className="segmentos" role="group" aria-label="Tamaño de la cuenta">
              {TAMANOS_CUENTA.map(([id, nombre]) => <button key={id} aria-pressed={d.tamano === id} onClick={() => cambiar({ tamano: id })}>{nombre}</button>)}
            </div>
          </>
        )}
        {cuenta && (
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
              <span>Música de fondo<small>Se apaga poco a poco al terminar la cuenta.</small></span>
            </label>
            {d.musica && (
              <>
                <ElegirMusica pista={d.pista} guardados={lista.guardados} poner={pista => cambiar({ pista })} api={MUSICA}>
                  {alAgregar => <button className="btn" onClick={() => window.musica.agregar().then(alAgregar)}><Icono n="abrir" t={16} />Elegir de la computadora</button>}
                </ElegirMusica>
                <Volumen nivel={nivelDe(d)} cambiar={nivel => cambiar({ nivel })} nombre="Volumen de la música" />
              </>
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
