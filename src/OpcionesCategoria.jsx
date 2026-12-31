export default function OpcionesCategoria({ grupos, total }) {
  return (
    <>
      <option value="">Todas las categorías ({total})</option>
      {grupos.map(g => (g.subs.size
        ? (
          <optgroup key={g.nombre} label={g.nombre}>
            <option value={g.nombre}>{g.nombre}: todo ({g.total})</option>
            {[...g.subs].map(([sub, n]) => <option key={sub} value={`${g.nombre}: ${sub}`}>{sub} ({n})</option>)}
          </optgroup>
          )
        : <option key={g.nombre} value={g.nombre}>{g.nombre} ({g.total})</option>
      ))}
    </>
  )
}
