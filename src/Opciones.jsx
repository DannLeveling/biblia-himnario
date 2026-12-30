import { useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import Icono from './Iconos.jsx'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

function Pantallas() {
  const [{ elegida, pantallas }, setDatos] = useState({ elegida: null, pantallas: [] })
  const leer = () => window.proyector.pantallas().then(setDatos)
  useEffect(() => { leer() }, [])
  const elegir = async (id) => {
    await window.proyector.elegirPantalla(id)
    leer()
  }
  return (
    <section>
      <h2>Dónde proyectar</h2>
      <div className="opciones-lista" role="radiogroup" aria-label="Pantalla del proyector">
        <button role="radio" aria-checked={elegida === null} onClick={() => elegir(null)}>
          <span className="crece">Automático<small>La pantalla donde no está esta ventana</small></span>
        </button>
        {pantallas.map(p => (
          <button key={p.id} role="radio" aria-checked={elegida === p.id} onClick={() => elegir(p.id)}>
            <span className="num">{p.numero}</span>
            <span className="crece">{p.nombre}<small>{p.ancho} x {p.alto}{p.controles && ', aquí están los controles'}</small></span>
          </button>
        ))}
      </div>
      <div className="grupo">
        <button className="btn" onClick={() => window.proyector.identificar()}><Icono n="pantalla" />Ver el número en cada pantalla</button>
        <button className="btn" onClick={leer}>Volver a buscar</button>
      </div>
    </section>
  )
}

function Celular({ celulares }) {
  const [info, setInfo] = useState({})
  const [porWifi, setPorWifi] = useState(false)
  useEffect(() => { window.remoto.info().then(setInfo); return window.remoto.alCambiar(setInfo) }, [])
  const url = porWifi ? info.url : info.internet?.url
  const qr = useMemo(() => {
    if (!url) return null
    const q = qrcode(0, 'M')
    q.addData(url)
    q.make()
    return q.createDataURL(5, 10)
  }, [url])
  const renovar = async () => {
    if (window.confirm('Los celulares conectados quedarán fuera y tendrán que escanear el código nuevo. ¿Cambiar el código?')) setInfo(await window.remoto.renovar())
  }
  return (
    <section>
      <h2>Usar el celular</h2>
      <label className="visor-opcion">
        <input type="checkbox" checked={Boolean(info.activo)} onChange={async e => setInfo(await window.remoto.activar(e.target.checked))} />
        <span>Permitir que el celular maneje la app<small>Funciona desde cualquier red, también con datos móviles. Esta computadora necesita internet.</small></span>
      </label>
      {info.error && <p className="nota error">{info.error}</p>}
      {info.activo && (
        <div className="grupo" role="group" aria-label="Forma de conectar">
          <button className="btn" aria-pressed={!porWifi} onClick={() => setPorWifi(false)}>Cualquier red</button>
          <button className="btn" aria-pressed={porWifi} onClick={() => setPorWifi(true)}>Mismo wifi, sin internet</button>
        </div>
      )}
      {info.activo && !url && <p className="nota">Esta computadora no está conectada a ninguna red.</p>}
      {info.activo && qr && (
        <div className="qr">
          <img src={qr} alt="Código para abrir el control en el celular" />
          <div>
            <p><strong>{celulares ? `${celulares} ${celulares === 1 ? 'celular conectado' : 'celulares conectados'}` : 'Escanéalo con la cámara del celular.'}</strong></p>
            {!porWifi && info.internet.fase === 'cortado' && <p className="nota error">Esta computadora no llega a internet. Se sigue intentando; mientras tanto puedes usar «Mismo wifi».</p>}
            <p>{porWifi ? 'Si Windows pregunta, permite el acceso en redes privadas.' : 'Este código es siempre el mismo. Para abrirlo sin escanear, en el menú del navegador elige «Agregar a pantalla de inicio».'}</p>
            <p className="suave">Quien tenga el código puede manejar todo. Compártelo solo con los encargados.</p>
            <button className="btn" onClick={renovar}>Cambiar el código</button>
            <code>{url}</code>
          </div>
        </div>
      )}
    </section>
  )
}

function Copias() {
  const [aviso, setAviso] = useState(null) // { texto, mal }
  const [revision, setRevision] = useState(null)
  const [ocupado, setOcupado] = useState(false)

  const exportar = async () => {
    const r = await window.copia.exportar()
    if (r) setAviso(r.error ? { texto: r.error, mal: true } : { texto: `Guardado: ${plural(r.tiempos, 'himno', 'himnos')} con tiempos y ${plural(r.listas, 'lista', 'listas')}.` })
  }
  const elegir = async () => {
    const r = await window.copia.elegir()
    if (!r) return
    setAviso(r.error ? { texto: r.error, mal: true } : null)
    setRevision(r.error ? null : r)
  }
  const aplicar = async (preferirArchivo) => {
    setOcupado(true)
    const r = await window.copia.aplicar(preferirArchivo)
    if (!r.error) return window.location.reload() // todo se vuelve a leer
    setOcupado(false)
    setRevision(null)
    setAviso({ texto: r.error, mal: true })
  }

  const nada = revision && !revision.tiempos && !revision.listas && !revision.favoritos
  return (
    <section>
      <h2>Pasar a otra computadora</h2>
      <p className="suave">Guarda en un archivo tus tiempos corregidos, listas del culto y favoritos. Ábrelo en la otra computadora; también sirve de respaldo.</p>
      <div className="grupo">
        <button className="btn" onClick={exportar}><Icono n="bajada" />Guardar copia</button>
        <button className="btn" onClick={elegir}><Icono n="abrir" />Abrir copia</button>
      </div>
      {aviso && <p className={`nota ${aviso.mal ? 'error' : ''}`} role="status">{aviso.texto}</p>}
      {revision && (
        <div className="revision" role="status">
          <p>
            Copia del {new Date(revision.fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}.{' '}
            {nada ? 'Ya tienes todo lo que trae.' : `Trae ${plural(revision.tiempos, 'himno', 'himnos')} con tiempos nuevos o distintos, ${plural(revision.listas, 'lista nueva', 'listas nuevas')} y ${plural(revision.favoritos, 'favorito', 'favoritos')}.`}
          </p>
          {revision.chocan > 0 && <p>{plural(revision.chocan, 'himno también lo corregiste', 'himnos también los corregiste')} aquí, con otros tiempos. ¿Cuáles usas?</p>}
          <div className="grupo">
            {!nada && (revision.chocan > 0
              ? (
                <>
                  <button className="btn principal" disabled={ocupado} onClick={() => aplicar(true)}>Los del archivo</button>
                  <button className="btn" disabled={ocupado} onClick={() => aplicar(false)}>Los de aquí</button>
                </>
                )
              : <button className="btn principal" disabled={ocupado} onClick={() => aplicar(false)}>Importar</button>)}
            <button className="btn" disabled={ocupado} onClick={() => setRevision(null)}>{nada ? 'Cerrar' : 'Cancelar'}</button>
          </div>
          {!nada && <p className="suave">Tus listas no se borran. Antes de importar se guarda un respaldo.</p>}
        </div>
      )}
    </section>
  )
}

function Versiones({ alCambiar }) {
  const [{ activa, versiones }, setDatos] = useState({ activa: 0, versiones: [] })
  const [error, setError] = useState('')
  const [quitando, setQuitando] = useState(null)
  const leer = async () => {
    const d = await window.biblia.versiones()
    setDatos(d)
    alCambiar(d)
  }
  useEffect(() => { window.biblia.versiones().then(setDatos) }, [])
  const usar = async (id) => { await window.biblia.usarVersion(id); leer() }
  const importar = async () => {
    const r = await window.biblia.importarVersion()
    if (!r) return
    setError(r.error ?? '')
    if (r.id) leer()
  }
  return (
    <section>
      <h2>Versiones de la Biblia</h2>
      <div className="opciones-lista" role="radiogroup" aria-label="Versión de la Biblia">
        {versiones.map(v => (
          <div key={v.id}>
            <button role="radio" aria-checked={activa === v.id} aria-label={`Usar ${v.nombre}`} onClick={() => usar(v.id)}>
              {v.id === 0 && <span className="crece">{v.nombre}<small>{v.credito}</small></span>}
            </button>
            {v.id !== 0 && (quitando === v.id
              ? (
                <>
                  <span className="crece">¿Quitar {v.nombre}?</span>
                  <button className="btn" onClick={async () => { await window.biblia.quitarVersion(v.id); setQuitando(null); leer() }}>Quitar</button>
                  <button className="btn" onClick={() => setQuitando(null)}>No</button>
                </>
                )
              : (
                <>
                  <span className="crece">
                    <input
                      type="text" defaultValue={v.nombre} aria-label="Nombre de la versión" onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }}
                      onBlur={async e => { await window.biblia.renombrarVersion(v.id, e.target.value); leer() }}
                    />
                    {v.credito && <small>{v.credito}</small>}
                  </span>
                  <button className="btn icono" onClick={() => setQuitando(v.id)} title="Quitar esta versión" aria-label={`Quitar ${v.nombre}`}><Icono n="borrar" t={16} /></button>
                </>
                ))}
          </div>
        ))}
      </div>
      {error && <p className="nota error">{error}</p>}
      <button className="btn" onClick={importar}><Icono n="mas" />Agregar versión</button>
      <p className="suave">Acepta archivos JSON con los 66 libros o TXT en formato VPL. Usa solo textos que tu iglesia tenga permiso de proyectar.</p>
    </section>
  )
}

const AVISOS = {
  buscando: () => 'Buscando actualizaciones.',
  bajando: v => `Descargando la versión ${v.version}: ${v.porciento} %. Puedes seguir usando la app.`,
  lista: v => `La versión ${v.version} está lista. Se instala sola al cerrar la app, o ahora si quieres.`,
  aldia: () => 'Tienes la última versión.',
  error: () => 'No se pudo buscar o descargar la actualización. Revisa que la computadora tenga internet e inténtalo otra vez.',
  desarrollo: () => 'Esta copia se abrió con npm start y no se actualiza sola. Las actualizaciones son para la app instalada.'
}

function Acerca({ version }) {
  const { fase } = version
  const ocupado = fase === 'buscando' || fase === 'bajando'
  return (
    <section>
      <h2>Versión y actualizaciones</h2>
      <p>Biblia e Himnario <strong>{version.actual}</strong></p>
      {AVISOS[fase] && <p className={`nota${fase === 'error' ? ' error' : ''}`} role="status">{AVISOS[fase](version)}</p>}
      {fase === 'lista'
        ? <button className="btn principal" onClick={() => window.app.actualizar()}>Cerrar e instalar ahora</button>
        : fase !== 'desarrollo' && <button className="btn" disabled={ocupado} onClick={() => window.app.buscar()}>Buscar actualizaciones</button>}
    </section>
  )
}

export default function Opciones({ version, ir, celulares, alCerrar, alCambiarVersion }) {
  const dialogo = useRef(null)
  useEffect(() => { dialogo.current.showModal() }, [])
  const deCelular = ir === 'celular'
  return (
    <dialog className="opciones" ref={dialogo} onClose={alCerrar} aria-labelledby="titulo-opciones">
      <header>
        <h1 id="titulo-opciones" className="crece">{deCelular ? 'Celular' : 'Opciones'}</h1>
        <button className="btn icono" onClick={() => dialogo.current.close()} aria-label="Cerrar" title="Cerrar (Esc)"><Icono n="cerrar" /></button>
      </header>
      <div className="opciones-cuerpo">
        {deCelular
          ? <Celular celulares={celulares} />
          : (
            <>
              <Pantallas />
              <Copias />
              <Versiones alCambiar={alCambiarVersion} />
              <Acerca version={version} />
            </>
            )}
      </div>
    </dialog>
  )
}
