// Lo que puede ir en la lista del culto. Lo usan la PC y el celular
import { itemTexto } from './anuncios.js'
import { leerCita } from './citas.js'
import { normalizar } from './util.js'

const MAX_HIMNOS = 8
const ICONOS = { pasaje: 'biblia', texto: 'letra', imagen: 'imagen', cuenta: 'reloj', video: 'video', nota: 'nota' }
export const iconoDe = (i) => ICONOS[i.tipo] ?? i.modo ?? 'himno'
export const nombreDe = (i) => (i.tipo === 'himno' ? `${i.numero}. ${i.titulo}` : i.titulo || i.texto?.split('\n')[0] || 'Anuncio sin título')

export const itemHimno = (h, modo) => ({ tipo: 'himno', himnoId: h.id, numero: h.numero, titulo: h.titulo, modo })
export const itemPasaje = (libro, capitulo, desde, hasta) => ({
  tipo: 'pasaje', libroId: libro.id, capitulo, desde, hasta,
  titulo: `${libro.nombre} ${capitulo}${desde ? `:${desde}${hasta > desde ? `-${hasta}` : ''}` : ''}`
})

// El pasaje de una cita escrita, solo si existe. `leer`: cómo pedir capítulos y versículos
export async function pasajeDe(libros, texto, leer) {
  const c = leerCita(libros, texto)
  if (!c) return null
  let { capitulo, desde, hasta } = c
  const caps = await leer.capitulos(c.libro.id)
  if (caps.length === 1 && !desde && capitulo > 1) { desde = hasta = capitulo; capitulo = 1 }
  const cap = caps.find(x => x.numero === capitulo)
  const total = cap ? (await leer.versiculos(cap.id)).length : 0
  if (!cap || desde > total) return null
  return itemPasaje(c.libro, capitulo, desde, desde && Math.min(Math.max(desde, hasta), total))
}

// Qué se puede agregar con lo escrito: la cita, himnos, un anuncio o una nota
export function opcionesDe(texto, himnos, pasaje) {
  const q = normalizar(texto)
  if (!q) return []
  const num = /^(?:himno )?(\d+)$/.exec(q)?.[1]
  const hs = himnos.filter(h => (num ? String(h.numero).startsWith(String(Number(num))) : h.norm.includes(q)))
  return [
    ...(pasaje ? [pasaje] : []), ...hs.slice(0, MAX_HIMNOS).map(h => itemHimno(h)),
    itemTexto(texto.trim()), { tipo: 'nota', titulo: texto.trim() }
  ]
}
