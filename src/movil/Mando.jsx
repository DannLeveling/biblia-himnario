import Cartel from '../Cartel.jsx'
import Foto from '../Foto.jsx'
import Icono from '../Iconos.jsx'
import Versiculos from '../Versiculos.jsx'
import Directo from './Directo.jsx'
import { pedir } from './conexion.js'

const local = (url) => url.replace('media://', './')

function Vista({ escena, desfase, directo, suena }) {
  if (escena.tipo === 'lamina') return <img src={local(escena.imagen)} alt={escena.texto ?? escena.resumen} />
  if (escena.tipo === 'foto') return <Foto imagen={local(escena.imagen)} vista={escena.vista} />
  if (directo) return <Directo key={escena.vez} suena={suena} imagen={escena.imagen} />
  if (escena.tipo === 'video') return escena.imagen ? <img src={escena.imagen} alt={escena.titulo} /> : <span>{escena.titulo}</span>
  if (escena.tipo === 'versiculos') return <Versiculos e={escena} />
  return <Cartel e={escena.fin ? { ...escena, fin: escena.fin - desfase } : escena} />
}

// Siempre a la mano: qué se ve en el proyector y los botones para moverlo
export default function Mando({ pc, alTocar }) {
  const { abierto, negro, escena } = pc.pantalla
  const { himno } = pc
  const video = escena?.tipo === 'video' ? pc.video : null
  const suena = video ? video.fase === 'sonando' : himno?.activa && himno.sonando
  const conMusica = himno?.activa && himno.conAudio && escena?.tipo === 'lamina'
  const movible = escena && (escena.tipo === 'versiculos' || (himno?.activa && himno.idx >= 0))
  const alFinal = himno?.activa && escena?.tipo === 'lamina' && himno.idx >= himno.total - 1

  return (
    <aside className="mando" aria-label="Proyector">
      <button className="encendido" data-abierto={abierto} onClick={() => pedir('proyector', { abrir: !abierto })}>
        <span className="luz" /><span className="crece">{abierto ? 'Proyector abierto' : 'Proyector cerrado'}</span><strong>{abierto ? 'Cerrar' : 'Abrir'}</strong>
      </button>
      <button className="mini-pantalla" onClick={alTocar} aria-label={escena ? `En pantalla: ${escena.resumen}` : 'Nada en pantalla'}>
        {escena ? <Vista escena={escena} desfase={pc.desfase} directo={Boolean(video && abierto && !video.error && video.fase !== 'cargando')} suena={suena} /> : <span>Aquí verás lo que está en la pantalla</span>}
        {negro && <span className="tapado">Pantalla en negro</span>}
      </button>
      <p className="recorte ahora">{escena?.resumen ?? 'Nada proyectado todavía'}</p>
      <div className="mando-fila">
        <button aria-pressed={Boolean(negro)} disabled={!abierto} onClick={() => pedir('negro')}><Icono n="negro" t={20} />{negro ? 'Mostrar' : 'Negro'}</button>
        {escena?.fin
          ? <button onClick={() => pedir('cuenta', { pausar: escena.queda == null })}><Icono n={escena.queda == null ? 'pausa' : 'reproducir'} t={20} />{escena.queda == null ? 'Pausar' : 'Seguir'}</button>
          : <button disabled={!conMusica && !video} onClick={() => pedir(video ? 'video-mando' : 'musica', { hacer: 'alternar' })}><Icono n={suena ? 'pausa' : 'reproducir'} t={20} />{suena ? 'Pausar' : video ? 'Seguir' : 'Música'}</button>}
      </div>
      {pc.culto.sigue && (pc.culto.actual || !escena) && (
        <button className="lo-que-sigue" data-destacar={alFinal || undefined} onClick={() => pedir('culto-abrir', { clave: pc.culto.sigue.clave })}>
          <span className="recorte">{pc.culto.actual ? 'Sigue' : 'Empezar'}: {pc.culto.sigue.nombre}</span>
        </button>
      )}
      <div className="mando-fila grandes">
        <button disabled={!movible} aria-label="Anterior" onClick={() => pedir('mover-pantalla', { paso: -1 })}><Icono n="anterior" t={30} /></button>
        <button className="principal" disabled={!movible || alFinal} onClick={() => pedir('mover-pantalla', { paso: 1 })}>Siguiente<Icono n="siguiente" t={26} /></button>
      </div>
    </aside>
  )
}
