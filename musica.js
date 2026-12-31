// Música propia para la cuenta regresiva. Cada archivo se guarda con su nombre en la carpeta de datos
const path = require('path')
const fs = require('fs')

const EXTENSIONES = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'opus', 'flac']
const esAudio = (nombre) => EXTENSIONES.includes(path.extname(String(nombre)).slice(1).toLowerCase())
const sinExtension = (nombre) => path.basename(nombre, path.extname(nombre))

function crear({ dir, tirar }) {
  const listar = async () =>
    (await fs.promises.readdir(dir).catch(() => [])).filter(esAudio).sort((a, b) => a.localeCompare(b, 'es'))
      .map(archivo => ({ archivo, titulo: sinExtension(archivo) }))

  // `poner` deja el archivo en la ruta que se le da
  async function guardar(nombre, poner) {
    await fs.promises.mkdir(dir, { recursive: true })
    const base = sinExtension(nombre).replace(/[<>:"/\\|?*]/g, ' ').split('').filter(c => c >= ' ').join('').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '') || 'Música'
    const ext = path.extname(nombre).toLowerCase()
    let archivo = base + ext
    for (let n = 2; fs.existsSync(path.join(dir, archivo)); n++) archivo = `${base} (${n})${ext}`
    await poner(path.join(dir, archivo))
    return { archivo, titulo: sinExtension(archivo) }
  }

  return {
    listar, guardar,
    async agregar(origen) {
      if (!esAudio(origen)) return { error: 'Ese archivo no es de audio.' }
      try {
        return await guardar(path.basename(origen), destino => fs.promises.copyFile(origen, destino))
      } catch (e) {
        return { error: e.code === 'ENOSPC' ? 'No hay espacio en el disco.' : 'No se pudo copiar ese audio.' }
      }
    },
    async quitar(archivo) {
      if (!(await listar()).some(m => m.archivo === archivo)) return true
      return tirar(path.join(dir, archivo)).then(() => true, () => false)
    }
  }
}

module.exports = { crear, esAudio, EXTENSIONES }
