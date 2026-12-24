const { contextBridge, ipcRenderer } = require('electron')

const llamar = (canal) => (...args) => ipcRenderer.invoke(canal, ...args)
// Devuelve la función para dejar de escuchar
const escuchar = (canal) => (fn) => {
  const oyente = (_, dato) => fn(dato)
  ipcRenderer.on(canal, oyente)
  return () => ipcRenderer.removeListener(canal, oyente)
}

contextBridge.exposeInMainWorld('biblia', {
  libros: llamar('biblia:libros'),
  capitulos: llamar('biblia:capitulos'),
  versiculos: llamar('biblia:versiculos'),
  buscar: llamar('biblia:buscar')
})

contextBridge.exposeInMainWorld('himnario', {
  listar: llamar('himnos:listar'),
  abrir: llamar('himnos:abrir'),
  buscarLetra: llamar('himnos:buscarLetra'),
  guardarLaminas: llamar('himnos:guardarLaminas')
})

contextBridge.exposeInMainWorld('fondo', {
  leer: llamar('fondo:leer'),
  listar: llamar('fondo:listar'),
  usar: llamar('fondo:usar'),
  agregar: llamar('fondo:agregar'),
  quitar: llamar('fondo:quitar')
})

contextBridge.exposeInMainWorld('culto', {
  listar: llamar('culto:listar'),
  guardar: llamar('culto:guardar'),
  eliminar: llamar('culto:eliminar')
})

contextBridge.exposeInMainWorld('app', {
  version: llamar('app:version'),
  actualizar: llamar('app:actualizar'),
  alHaberActualizacion: escuchar('app:actualizacion')
})

contextBridge.exposeInMainWorld('proyector', {
  abrir: llamar('proyector:abrir'),
  cerrar: llamar('proyector:cerrar'),
  abierto: llamar('proyector:abierto'),
  escena: llamar('proyector:escena'),
  enviar: (datos) => ipcRenderer.send('proyector:enviar', datos),
  enviarTecla: (tecla) => ipcRenderer.send('proyector:tecla', tecla),
  alRecibir: escuchar('proyector:datos'),
  alCambiarEstado: escuchar('proyector:estado'),
  alPulsarTecla: escuchar('proyector:tecla')
})
