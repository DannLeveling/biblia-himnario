import { tamanoDe } from './aspecto.js'

// Parte un versículo larguísimo en trozos parecidos, cortando en la puntuación
function partir(v, limite) {
  const n = Math.ceil(v.texto.length / limite)
  const trozos = []
  let resto = v.texto
  for (let faltan = n; faltan > 1; faltan--) {
    const meta = resto.length / faltan
    const cortes = [...resto.matchAll(/[.;:,?!)] /g)].map(m => m.index + 1)
    const corte = cortes.reduce((a, b) => (Math.abs(b - meta) < Math.abs(a - meta) ? b : a), cortes[0] ?? Math.ceil(meta))
    trozos.push(resto.slice(0, corte).trim())
    resto = resto.slice(corte).trim()
  }
  return [...trozos, resto].map((texto, i) => ({ id: `${v.id}-${i}`, numero: v.numero, texto, parte: i + 1, partes: n }))
}

function llenar(trozos, limite) {
  const paginas = []
  let largo = Infinity
  for (const t of trozos) {
    // Un versículo partido nunca comparte diapositiva con sus propias partes
    if (largo + t.texto.length > limite || t.partes > 1) { paginas.push([]); largo = 0 }
    paginas.at(-1).push(t)
    largo = t.partes > 1 ? Infinity : largo + t.texto.length
  }
  return paginas
}

// Reparte los versículos en las menos diapositivas posibles y lo más parejas que se pueda
function paginar(versiculos, limite) {
  const trozos = versiculos.flatMap(v => partir(v, limite))
  const mejor = llenar(trozos, limite)
  let min = 0
  let max = limite
  while (max - min > 4) {
    const medio = (min + max) / 2
    if (llenar(trozos, medio).length > mejor.length) min = medio
    else max = medio
  }
  return llenar(trozos, max)
}

export function crearPaginas(libro, capitulo, versiculos, estilo, version) {
  return paginar(versiculos, tamanoDe(estilo.tamano).limite).map(trozos => {
    const [a, z] = [trozos[0], trozos.at(-1)]
    const referencia = `${libro.nombre} ${capitulo.numero}:${a.numero}${z.numero > a.numero ? `-${z.numero}` : ''}`
    const parte = a.partes > 1 ? `${a.parte} de ${a.partes}` : null
    return {
      tipo: 'versiculos', versiculos: trozos, numerar: versiculos.length > 1, referencia, parte, estilo, version,
      registro: { tipo: 'versiculo', id: versiculos[0].id }, texto: trozos.map(t => t.texto).join('\n'),
      resumen: parte ? `${referencia} (${parte})` : referencia
    }
  })
}
