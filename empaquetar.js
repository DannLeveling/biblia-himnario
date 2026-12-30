// Deja en instalador/contenido lo que la app necesita además del programa (himnos, Biblia y fondos).
// Usa enlaces duros: en este disco no ocupa espacio doble; al copiarlo a una USB se copia completo
const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')

const DESTINO = path.join(__dirname, 'instalador', 'contenido')
let n = 0
function enlazar(rel) {
  const desde = path.join(__dirname, rel)
  const hasta = path.join(DESTINO, rel)
  if (fs.statSync(desde).isDirectory()) {
    fs.mkdirSync(hasta, { recursive: true })
    for (const f of fs.readdirSync(desde)) enlazar(path.join(rel, f))
    return
  }
  n++
  if (fs.existsSync(hasta)) {
    if (fs.statSync(hasta).ino === fs.statSync(desde).ino) return
    fs.rmSync(hasta)
  }
  fs.linkSync(desde, hasta)
}
for (const d of ['audio', 'laminas', 'fondos']) enlazar(d)

// La base se copia entera en un solo archivo, con los tiempos corregidos hasta hoy
const copia = path.join(DESTINO, 'database', 'iglesia.db')
fs.mkdirSync(path.dirname(copia), { recursive: true })
fs.rmSync(`${copia}.nueva`, { force: true })
const db = new DatabaseSync(path.join(__dirname, 'database', 'iglesia.db'))
db.prepare('VACUUM INTO ?').run(`${copia}.nueva`)
db.close()
// Lo propio de esta computadora no viaja: la clave del celular, la pantalla elegida, los videos y el historial
const c = new DatabaseSync(`${copia}.nueva`)
c.exec("DELETE FROM historial; DELETE FROM configuracion WHERE clave IN ('control_clave', 'sala_secreto', 'control_activo', 'pantalla_proyector', 'videos')")
c.close()
fs.renameSync(`${copia}.nueva`, copia)
console.log(`contenido listo: ${n} archivos y la base`)
