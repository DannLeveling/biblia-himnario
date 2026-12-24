import { normalizar } from './util.js'

// Abreviaturas usuales, además de las de la base y del comienzo del nombre ("1 cor")
const ALIAS = {
  Génesis: 'gn', Éxodo: 'ex', Levítico: 'lv', Números: 'nm nu', Deuteronomio: 'dt de', Josué: 'jos', Jueces: 'jc',
  Rut: 'rt', '1 Samuel': '1s 1sm', '2 Samuel': '2s 2sm', '1 Reyes': '1r 1re', '2 Reyes': '2r 2re',
  '1 Crónicas': '1cr', '2 Crónicas': '2cr', Nehemías: 'ne', Ester: 'est', Job: 'jb', Salmos: 'sal sl ps',
  Proverbios: 'pr prov', Eclesiastés: 'ec', Cantares: 'cnt ct cantardeloscantares', Isaías: 'is', Jeremías: 'jr',
  Lamentaciones: 'lm', Ezequiel: 'ez', Daniel: 'dn', Oseas: 'os', Joel: 'jl', Amós: 'am', Miqueas: 'mi',
  Nahúm: 'na', Habacuc: 'hab', Sofonías: 'so', Hageo: 'hg', Zacarías: 'za zc', Malaquías: 'ml',
  Mateo: 'mt', Marcos: 'mc mr', Lucas: 'lc', Juan: 'jn', Hechos: 'hch hechosdelosapostoles', Romanos: 'ro rm',
  '1 Corintios': '1co', '2 Corintios': '2co', Gálatas: 'ga', Efesios: 'ef', Filipenses: 'fil flp', Colosenses: 'col',
  '1 Tesalonicenses': '1ts', '2 Tesalonicenses': '2ts', '1 Timoteo': '1ti 1tm', '2 Timoteo': '2ti 2tm', Tito: 'tt',
  Filemón: 'flm', Hebreos: 'he', Santiago: 'stg st', '1 Pedro': '1p', '2 Pedro': '2p', '1 Juan': '1jn',
  '2 Juan': '2jn', '3 Juan': '3jn', Judas: 'jds', Apocalipsis: 'ap'
}

// Grupos de la cuadrícula: hasta qué libro llega cada uno
const GRUPOS = [
  [5, 'ley', 'Ley'], [17, 'historia', 'Históricos'], [22, 'poesia', 'Poéticos'], [27, 'mayores', 'Profetas mayores'],
  [39, 'menores', 'Profetas menores'], [44, 'evangelios', 'Evangelios y Hechos'], [65, 'cartas', 'Cartas'], [66, 'profecia', 'Profecía']
]
const CORTOS = ('Gén Éxo Lev Núm Deut Jos Jue Rut 1Sam 2Sam 1Rey 2Rey 1Cró 2Cró Esd Neh Est Job Sal Prov Ecl Cant Isa Jer Lam Eze Dan ' +
  'Ose Joel Amós Abd Jon Miq Nah Hab Sof Hag Zac Mal Mat Mar Luc Juan Hech Rom 1Cor 2Cor Gál Efe Fil Col 1Tes 2Tes 1Tim 2Tim ' +
  'Tito Flm Heb Sant 1Ped 2Ped 1Jn 2Jn 3Jn Jud Apoc').split(' ').map(c => c.replace(/^(\d)/, '$1 '))

const compacto = (t) => normalizar(t).replaceAll(' ', '')

export const prepararLibros = (libros) => libros.map((l, i) => ({
  ...l,
  corto: CORTOS[i],
  grupo: GRUPOS.find(g => i < g[0])[1],
  nombreGrupo: GRUPOS.find(g => i < g[0])[2],
  clave: compacto(l.nombre),
  alias: new Set([compacto(l.abreviatura), ...(ALIAS[l.nombre] ?? '').split(' ')])
}))

export function buscarLibro(libros, texto) {
  const q = compacto(texto).replace(/^san(?=.)/, '').replace(/^(iii|ii|i)(?=corint|pedro|juan|timot|tesal|samuel|reyes|cronic)/, r => r.length)
  if (!q) return undefined
  return libros.find(l => l.clave === q) ?? libros.find(l => l.alias.has(q)) ??
    (q.length > 1 ? libros.find(l => l.clave.startsWith(q)) : undefined)
}

// "Juan 3:16-18", "jn 3 16", "1co13.4", "Salmos 23" → { libro, capitulo, desde, hasta }
export function leerCita(libros, texto) {
  const m = /^([1-3]? ?[a-zñ][a-zñ ]*?) ?(\d+)(?: (\d+)(?: (?:al? )?(\d+))?)?$/.exec(normalizar(texto))
  const libro = m && buscarLibro(libros, m[1])
  if (!libro) return null
  const [capitulo, desde, hasta] = m.slice(2).map(n => (n ? Number(n) : null))
  return { libro, capitulo, desde, hasta: hasta ?? desde }
}
