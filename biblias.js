// Otras versiones de la Biblia, cargadas desde un archivo. La Reina-Valera 1909 es la base y nunca se toca
const path = require('path')
const fs = require('fs')

const PROPIA = 'Reina-Valera 1909'
const OMITIDO = '(Este versículo no aparece en esta versión)'

// Códigos de libro del formato VPL («GEN 1:1 En el principio…»)
const CODIGOS = ('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN ' +
  'HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI ' +
  'TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV').split(' ')
const OTROS = { SOL: 'SNG', EZE: 'EZK', JOE: 'JOL', NAH: 'NAM', MAR: 'MRK', JOH: 'JHN', PHI: 'PHP', JAM: 'JAS', '1JO': '1JN', '2JO': '2JN', '3JO': '3JN' }

// Devuelve [{ libro: 0-65, capitulo, numero, texto }]
function leer(contenido) {
  const texto = contenido.replace(/^\uFEFF/, '')
  if (/^\s*[[{]/.test(texto)) {
    const libros = JSON.parse(texto)
    if (!Array.isArray(libros) || libros.length !== 66) throw new Error('El archivo debe traer los 66 libros.')
    return libros.flatMap((l, libro) => l.chapters.flatMap((vs, c) =>
      vs.map((t, v) => ({ libro, capitulo: c + 1, numero: v + 1, texto: String(t) }))))
  }
  const filas = []
  for (const m of texto.matchAll(/^([1-3A-Z]{3}) (\d+):(\d+) (.*)$/gm)) {
    const libro = CODIGOS.indexOf(OTROS[m[1]] ?? m[1])
    if (libro >= 0) filas.push({ libro, capitulo: Number(m[2]), numero: Number(m[3]), texto: m[4] })
  }
  return filas
}

const limpiar = (t) => t.replace(/<[^>]*>|¶/g, '').replace(/\s+/g, ' ').trim()

function crear(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS versiones (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, credito TEXT);
    CREATE TABLE IF NOT EXISTS textos_version (
      version_id INTEGER NOT NULL REFERENCES versiones(id), versiculo_id INTEGER NOT NULL REFERENCES versiculos(id),
      texto TEXT NOT NULL, PRIMARY KEY (version_id, versiculo_id)
    ) WITHOUT ROWID;
  `)
  const leerActiva = () => {
    const id = Number(db.prepare("SELECT valor FROM configuracion WHERE clave = 'version_activa'").get()?.valor) || 0
    return db.prepare('SELECT 1 FROM versiones WHERE id = ?').get(id) ? id : 0
  }
  let activa = leerActiva()

  const usar = (id) => {
    db.prepare(`INSERT OR REPLACE INTO configuracion (clave, valor, descripcion)
      VALUES ('version_activa', ?, 'Versión de la Biblia que se muestra; 0 es la Reina-Valera 1909')`).run(String(id))
    activa = leerActiva()
  }

  const listar = () => ({
    activa,
    versiones: [{ id: 0, nombre: PROPIA, credito: 'Dominio público' }, ...db.prepare('SELECT * FROM versiones ORDER BY id').all()]
  })

  function importar(archivo) {
    const ids = new Map()
    const orden = new Map(db.prepare('SELECT id FROM libros ORDER BY orden').all().map((l, i) => [l.id, i]))
    const propios = db.prepare('SELECT v.id, c.libro_id AS libro, c.numero AS capitulo, v.numero FROM versiculos v JOIN capitulos c ON c.id = v.capitulo_id').all()
    for (const v of propios) ids.set(`${orden.get(v.libro)}:${v.capitulo}:${v.numero}`, v.id)

    const textos = new Map()
    let ultimo = null
    for (const f of leer(fs.readFileSync(archivo, 'utf8'))) {
      const texto = limpiar(f.texto)
      if (!texto) continue
      const id = ids.get(`${f.libro}:${f.capitulo}:${f.numero}`)
      if (id) { textos.set(id, texto); ultimo = { id, capitulo: `${f.libro}:${f.capitulo}` } }
      // Un versículo de más al final del capítulo se une al anterior: así no se pierde texto
      else if (ultimo?.capitulo === `${f.libro}:${f.capitulo}`) textos.set(ultimo.id, `${textos.get(ultimo.id)} ${texto}`)
    }
    if (textos.size < propios.length * 0.95) {
      throw new Error(`Solo se reconocieron ${textos.size} de ${propios.length} versículos. Usa un archivo .json con los 66 libros o un .txt en formato VPL.`)
    }
    return db.transaction(() => {
      const nombre = path.basename(archivo, path.extname(archivo)).replace(/_/g, ' ').trim()
      const id = Number(db.prepare('INSERT INTO versiones (nombre) VALUES (?)').run(nombre).lastInsertRowid)
      const poner = db.prepare('INSERT INTO textos_version VALUES (?, ?, ?)')
      for (const [v, t] of textos) poner.run(id, v, t)
      return id
    })()
  }

  const quitar = (id) => {
    db.transaction(() => {
      db.prepare('DELETE FROM textos_version WHERE version_id = ?').run(id)
      db.prepare('DELETE FROM versiones WHERE id = ?').run(id)
    })()
    activa = leerActiva()
  }
  const renombrar = (id, nombre) => {
    if (nombre.trim()) db.prepare('UPDATE versiones SET nombre = ? WHERE id = ?').run(nombre.trim(), id)
  }

  const deCapitulo = db.prepare('SELECT id, numero, texto FROM versiculos WHERE capitulo_id = ? ORDER BY numero')
  const deCapituloEn = db.prepare(`
    SELECT v.id, v.numero, COALESCE(t.texto, '${OMITIDO}') AS texto
    FROM versiculos v LEFT JOIN textos_version t ON t.versiculo_id = v.id AND t.version_id = ?
    WHERE v.capitulo_id = ? ORDER BY v.numero`)
  const versiculos = (capituloId) => (activa ? deCapituloEn.all(activa, capituloId) : deCapitulo.all(capituloId))
  const todos = () => (activa
    ? db.prepare('SELECT versiculo_id AS id, texto FROM textos_version WHERE version_id = ? ORDER BY versiculo_id').all(activa)
    : db.prepare('SELECT id, texto FROM versiculos ORDER BY id').all())

  return { usar, listar, importar, quitar, renombrar, versiculos, todos }
}

module.exports = { crear }
