import Icono from './Iconos.jsx'

const iconoVolumen = (nivel) => (nivel <= 0 ? 'silencio' : nivel < 0.5 ? 'volumenBajo' : 'volumen')

export default function Volumen({ nivel, cambiar, nombre = 'Volumen' }) {
  return (
    <label className="volumen" title={nivel <= 0 ? 'Sin volumen' : `${nombre}: ${Math.round(nivel * 100)}%`}>
      <Icono n={iconoVolumen(nivel)} />
      <input
        className="nivel" type="range" min="0" max="1" step="0.02" value={nivel} aria-label={nombre}
        onChange={e => cambiar(Number(e.target.value))} onPointerUp={e => e.target.blur()}
      />
    </label>
  )
}
