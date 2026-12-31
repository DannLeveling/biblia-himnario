import { useState } from 'react'
import ControlCuenta from '../ControlCuenta.jsx'
import ElegirMusica from '../ElegirMusica.jsx'
import Encuadre from '../Encuadre.jsx'
import Icono from '../Iconos.jsx'
import LugarCuenta from '../LugarCuenta.jsx'
import { TAMANOS_CUENTA, conCuenta, esAnuncio, itemCuenta, itemTexto, nivelDe, ponerCuenta } from '../anuncios.js'
import { iconoDe, nombreDe } from '../items.js'
import { urlFondo } from '../util.js'
import BotonSeguro from './BotonSeguro.jsx'
import Fondos from './Fondos.jsx'
import VolumenMovil from './Volumen.jsx'
import { useArrastre } from '../arrastre.js'
import { datos, pedir, subirFoto } from './conexion.js'
import SubirMusica from './SubirMusica.jsx'

const MUSICA = {
  listar: () => datos('musica:listar'), quitar: (a) => datos('musica:quitar', a), explorar: (q) => datos('videos:explorar', q), consultar: (t) => datos('videos:consultar', t)
}
const MINUTOS = [1, 3, 5, 10, 15, 20, 30]
const TITULOS = { texto: 'Texto', cuenta: 'Cuenta regresiva', imagen: 'Imagen' }

// Los que ya están en la lista se cambian al momento, también en el proyector. Los nuevos se guardan al final
function Editor({ inicial, guardados, control, cerrar, avisar }) {
  const [d, setD] = useState(inicial)
  const { clave } = inicial
  const [, mandar] = useArrastre(parte => pedir('anuncio-editar', { clave, parte }, false))
  const cambiar = (parte) => {
    setD(x => ({ ...x, ...parte }))
    if (clave) mandar(parte)
  }
  const guardar = async (proyectar) => {
    const ok = clave ? await pedir('culto-abrir', { clave }) : await pedir('culto-agregar', { que: 'item', item: d, proyectar })
    if (!ok) return avisar('No llegó a la computadora. Intenta otra vez.')
    if (clave) return
    avisar(proyectar ? 'Ya está en la pantalla y en la lista del culto.' : 'Guardado en la lista del culto.')
    cerrar()
  }
  const cuenta = conCuenta(d)
  const lleno = d.tipo !== 'texto' || d.titulo.trim() || d.texto.trim()

  return (
    <>
      <header className="cabeza">
        <button className="btn icono" onClick={cerrar} aria-label="Volver"><Icono n="volver" /></button>
        <h1>{TITULOS[d.tipo]}</h1>
        {clave
          ? <BotonSeguro corto nombre="Quitar de la lista" hacer={() => { pedir('culto-quitar', { clave }); cerrar() }} />
          : <button className="btn" disabled={!lleno} onClick={() => guardar(false)}><Icono n="mas" />Guardar</button>}
        <button className="btn principal" disabled={!lleno} onClick={() => guardar(true)}><Icono n="pantalla" />{d.tipo === 'cuenta' ? 'Empezar' : 'Proyectar'}</button>
      </header>
      {cuenta && control}
      <div className={d.tipo === 'imagen' ? 'editor-foto' : 'lista ajustes'}>
        <input type="text" placeholder={d.tipo === 'imagen' ? 'Nombre en la lista' : 'Título, por ejemplo: Bienvenidos'} aria-label="Título" value={d.titulo} onChange={e => cambiar({ titulo: e.target.value })} />
        {d.tipo === 'imagen' && <Encuadre imagen={urlFondo(d.imagen)} vista={d.vista} cambiar={vista => cambiar({ vista })} />}
        {d.tipo === 'texto' && <textarea rows="4" placeholder="Texto (opcional)" aria-label="Texto" value={d.texto} onChange={e => cambiar({ texto: e.target.value })} />}
        {d.tipo === 'texto' && <label className="opcion"><input type="checkbox" checked={cuenta} onChange={e => cambiar(ponerCuenta(d, e.target.checked))} />Agregar cuenta regresiva</label>}
        {cuenta && d.tipo === 'texto' && (
          <>
            <LugarCuenta lugar={d.lugar} cambiar={lugar => cambiar({ lugar })} />
            <div className="fichas" role="group" aria-label="Tamaño de la cuenta">{TAMANOS_CUENTA.map(([id, nombre]) => <button key={id} aria-pressed={d.tamano === id} onClick={() => cambiar({ tamano: id })}>{nombre}</button>)}</div>
          </>
        )}
        {cuenta && (
          <>
            <div className="fichas" role="group" aria-label="Cómo termina">
              <button aria-pressed={d.por === 'minutos'} onClick={() => cambiar({ por: 'minutos' })}>Por minutos</button>
              <button aria-pressed={d.por === 'hora'} onClick={() => cambiar({ por: 'hora' })}>Hasta una hora</button>
              {d.por === 'hora' && <input type="time" aria-label="Hora de inicio" value={d.hora} onChange={e => { if (e.target.value) cambiar({ hora: e.target.value }) }} />}
              {d.por === 'minutos' && <input type="number" inputMode="numeric" min="1" max="180" aria-label="Minutos" value={d.minutos} onFocus={e => e.target.select()} onChange={e => cambiar({ minutos: Math.min(180, Math.max(1, Number(e.target.value) || 1)) })} />}
            </div>
            {d.por === 'minutos' && <div className="cuadros minutos">{MINUTOS.map(m => <button key={m} aria-pressed={d.minutos === m} onClick={() => cambiar({ minutos: m })}>{m}</button>)}</div>}
            <label className="opcion"><input type="checkbox" checked={d.musica} onChange={e => cambiar({ musica: e.target.checked })} />Con música de fondo</label>
            {d.musica && <ElegirMusica pista={d.pista} guardados={guardados} poner={pista => cambiar({ pista })} api={MUSICA}>{alAgregar => <SubirMusica alAgregar={alAgregar} />}</ElegirMusica>}
            {d.musica && <div className="audio suelto"><VolumenMovil nivel={nivelDe(d)} nombre="Volumen de la música" mandar={async nivel => cambiar({ nivel })} /></div>}
          </>
        )}
        {d.tipo !== 'imagen' && <><h2>Fondo</h2><Fondos fondo={d.fondo} oscuro={d.oscuro} poner={cambiar} /></>}
      </div>
    </>
  )
}

export default function Anuncios({ pc, editar, alEditar }) {
  const [nuevo, setNuevo] = useState(null)
  const [aviso, setAviso] = useState('')
  const anuncios = pc.culto.items.filter(i => esAnuncio(i.tipo))
  const abierto = anuncios.find(i => i.clave === editar) ?? nuevo

  const { escena } = pc.pantalla
  const control = escena?.fin && (
    <ControlCuenta
      fin={escena.fin - pc.desfase} queda={escena.queda}
      pausar={si => pedir('cuenta', { pausar: si })} sumar={seg => pedir('cuenta', { sumar: seg })}
    />
  )

  if (abierto) {
    return <Editor key={abierto.clave ?? 'nuevo'} inicial={abierto} guardados={pc.videos.guardados} control={escena?.clave === abierto.clave && control} avisar={setAviso} cerrar={() => { setNuevo(null); alEditar(null) }} />
  }
  const foto = async (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    setAviso('Enviando la foto')
    try {
      const ok = await pedir('culto-agregar', { que: 'imagen', imagen: await subirFoto(archivo), proyectar: true })
      setAviso(ok ? 'Ya está en la pantalla y en la lista del culto.' : 'No llegó a la computadora. Intenta otra vez.')
    } catch {
      setAviso('No se pudo usar esa foto. Prueba con otra.')
    }
  }
  const crear = (item) => { setAviso(''); setNuevo(item) }
  return (
    <>
      <div className="tres">
        <button className="btn" onClick={() => crear(itemTexto())}><Icono n="letra" />Texto</button>
        <label className="btn elegir-foto"><Icono n="imagen" />Foto<input type="file" accept="image/*" aria-label="Proyectar una foto" onChange={foto} /></label>
        <button className="btn" onClick={() => crear(itemCuenta())}><Icono n="reloj" />Cuenta</button>
      </div>
      {aviso && <p className="aviso-envio" role="status">{aviso}</p>}
      {control}
      <div className="lista">
        {anuncios.map(i => (
          <div key={i.clave} className="paso" aria-current={pc.culto.actual === i.clave || undefined}>
            <button className="renglon" onClick={() => pedir('culto-abrir', { clave: i.clave })}><Icono n={iconoDe(i)} t={20} /><span>{nombreDe(i)}</span><Icono n="pantalla" t={18} /></button>
            <button className="btn icono" aria-label={`Editar ${nombreDe(i)}`} onClick={() => { setAviso(''); alEditar(i.clave) }}><Icono n="lapiz" /></button>
          </div>
        ))}
        {!anuncios.length && <p className="vacio">Escribe un texto, manda una foto o pon una cuenta regresiva. Los que guardes quedan aquí y en la lista del culto.</p>}
      </div>
    </>
  )
}
