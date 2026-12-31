// Las categorías se llaman "Grupo: Subcategoría"; algunas son solo "Grupo"
export const esDe = (h, categoria) =>
  !categoria || h.categoria === categoria || Boolean(h.categoria?.startsWith(`${categoria}: `))

export function agrupar(himnos) {
  const grupos = new Map()
  const ordenados = himnos.filter(h => h.categoria).sort((a, b) => a.categoriaId - b.categoriaId)
  for (const { categoria } of ordenados) {
    const [nombre, sub] = categoria.split(': ')
    if (!grupos.has(nombre)) grupos.set(nombre, { nombre, total: 0, subs: new Map() })
    const g = grupos.get(nombre)
    g.total++
    if (sub) g.subs.set(sub, (g.subs.get(sub) ?? 0) + 1)
  }
  return [...grupos.values()]
}
