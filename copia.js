// Pasa tiempos, listas y favoritos de una computadora a otra en un solo archivo .himnario
const path = require('path')
const fs = require('fs')

const FORMATO = 'biblia-himnario'
const ES_IMAGEN = /^[\w-]+\.(jpe?g|png|webp)$/i
const TIPOS_LAMINA = ['titulo', 'estrofa', 'coro', 'final']

const imagenesDe = (items) => items.flatMap(i => [i.imagen, i.fondo]).filter(n => typeof n === 'string' && ES_IMAGEN.test(n))

function crear(db, rutas) {
  const laminasDe = db.prepare('SELECT tipo, etiqueta, texto, imagen, inicio FROM laminas WHERE himno_id = ? ORDER BY orden')

  // Sin `listaId` va todo; con él, solo esa lista
  async function exportar(archivo, listaId = null) {
    const listas = db.prepare('SELECT id, nombre, items FROM lista_presentacion ORDER BY id').all()
      .filter(l => !listaId || l.id === listaId)
      .map(l => ({ nombre: l.nombre, items: JSON.parse(l.items) }))
    const imagenes = {}
    for (const n of new Set(imagenesDe(listas.flatMap(l => l.items)))) {
      const datos = await fs.promises.readFile(path.join(rutas.fondos, n)).catch(() => null)
      if (datos) imagenes[n] = datos.toString('base64')
    }
    const datos = { formato: FORMATO, version: 1, fecha: new Date().toISOString(), listas, imagenes }
    if (!listaId) {
      datos.tiempos = db.prepare("SELECT id, numero FROM himnos WHERE tiempos_estado = 'manual' ORDER BY numero").all()
        .map(h => ({ numero: h.numero, laminas: laminasDe.all(h.id) }))
      datos.favoritos = db.prepare(`SELECT f.tipo, COALESCE(h.numero, f.referencia_id) AS ref, f.nota
        FROM favoritos f LEFT JOIN himnos h ON f.tipo = 'himno' AND h.id = f.referencia_id ORDER BY f.id`).all()
    }
    await fs.promises.writeFile(`${archivo}.parte`, JSON.stringify(datos))
    await fs.promises.rename(`${archivo}.parte`, archivo)
    return { tiempos: datos.tiempos?.length ?? 0, listas: listas.length }
  }

  const laminaValida = (l) => TIPOS_LAMINA.includes(l?.tipo) && typeof l.etiqueta === 'string' && typeof l.texto === 'string' &&
    Number.isFinite(l.inicio) && /^[\w-]+\.webp$/.test(l.imagen) && fs.existsSync(path.join(rutas.laminas, l.imagen))

  // Lee el archivo y lo compara con lo que hay, sin cambiar nada todavía
  function revisar(archivo) {
    let datos
    try { datos = JSON.parse(fs.readFileSync(archivo, 'utf8')) } catch { datos = null }
    if (datos?.formato !== FORMATO) throw new Error('Ese archivo no es una copia de Biblia e Himnario.')
    if (datos.version > 1) throw new Error('El archivo es de una versión más nueva de la app. Actualízala primero.')

    const himnos = new Map(db.prepare('SELECT numero, id, tiempos_estado AS estado FROM himnos').all().map(h => [h.numero, h]))
    const tiempos = []
    for (const { numero, laminas } of datos.tiempos ?? []) {
      const h = himnos.get(numero)
      if (!h || !Array.isArray(laminas) || !laminas.length || !laminas.every(laminaValida)) continue
      const limpias = laminas.map(({ tipo, etiqueta, texto, imagen, inicio }) => ({ tipo, etiqueta, texto, imagen, inicio }))
      const iguales = JSON.stringify(laminasDe.all(h.id)) === JSON.stringify(limpias)
      if (iguales && h.estado === 'manual') continue
      tiempos.push({ himnoId: h.id, laminas: limpias, choca: h.estado === 'manual' })
    }

    const firma = (l) => JSON.stringify([l.nombre, l.items.map(i => ({ ...i, clave: null }))])
    const propias = db.prepare('SELECT nombre, items FROM lista_presentacion').all().map(l => ({ nombre: l.nombre, items: JSON.parse(l.items) }))
    const ya = new Set(propias.map(firma))
    const listas = (datos.listas ?? []).filter(l => typeof l?.nombre === 'string' && Array.isArray(l.items)).map(l => ({
      nombre: l.nombre,
      items: l.items.filter(i => typeof i?.titulo === 'string' || i?.tipo === 'imagen').flatMap(i => {
        if (i.tipo !== 'himno') return [i]
        const h = himnos.get(i.numero)
        return h ? [{ ...i, himnoId: h.id }] : []
      })
    })).filter(l => !ya.has(firma(l)))

    const favoritos = (datos.favoritos ?? []).filter(f => ['himno', 'versiculo'].includes(f?.tipo)).flatMap(f => {
      const id = f.tipo === 'himno' ? himnos.get(f.ref)?.id : db.prepare('SELECT id FROM versiculos WHERE id = ?').get(Number(f.ref))?.id
      const nota = f.nota == null ? null : String(f.nota)
      const esta = id && db.prepare('SELECT 1 FROM favoritos WHERE tipo = ? AND referencia_id = ? AND nota IS ?').get(f.tipo, id, nota)
      return id && !esta ? [{ tipo: f.tipo, id, nota }] : []
    })

    return { datos, tiempos, listas, favoritos, nombres: new Set(propias.map(l => l.nombre)) }
  }

  const resumen = (r) => ({
    fecha: r.datos.fecha,
    tiempos: r.tiempos.length,
    chocan: r.tiempos.filter(t => t.choca).length,
    listas: r.listas.length,
    favoritos: r.favoritos.length
  })

  // `preferirArchivo`: qué hacer con los himnos corregidos de distinta forma en las dos computadoras
  async function aplicar(r, preferirArchivo, guardarLaminas) {
    await db.backup(path.join(path.dirname(rutas.base), 'antes-de-importar.db'))
    await fs.promises.mkdir(rutas.fondos, { recursive: true })
    for (const [n, base64] of Object.entries(r.datos.imagenes ?? {})) {
      const destino = path.join(rutas.fondos, n)
      if (ES_IMAGEN.test(n) && !fs.existsSync(destino)) await fs.promises.writeFile(destino, Buffer.from(String(base64), 'base64'))
    }
    db.transaction(() => {
      for (const t of r.tiempos) if (!t.choca || preferirArchivo) guardarLaminas(t.himnoId, t.laminas)
      for (const l of r.listas) {
        let nombre = l.nombre
        for (let n = 2; r.nombres.has(nombre); n++) nombre = `${l.nombre} (${n})`
        r.nombres.add(nombre)
        db.prepare('INSERT INTO lista_presentacion (nombre, items) VALUES (?, ?)').run(nombre, JSON.stringify(l.items))
      }
      for (const f of r.favoritos) db.prepare('INSERT INTO favoritos (tipo, referencia_id, nota) VALUES (?, ?, ?)').run(f.tipo, f.id, f.nota)
    })()
  }

  return { exportar, revisar, resumen, aplicar }
}

module.exports = { crear, imagenesDe }
