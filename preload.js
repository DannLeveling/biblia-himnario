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
  buscar: llamar('biblia:buscar'),
  versiones: llamar('biblia:versiones'),
  usarVersion: llamar('biblia:usarVersion'),
  importarVersion: llamar('biblia:importarVersion'),
  renombrarVersion: llamar('biblia:renombrarVersion'),
  quitarVersion: llamar('biblia:quitarVersion')
})

contextBridge.exposeInMainWorld('himnario', {
  listar: llamar('himnos:listar'),
  abrir: llamar('himnos:abrir'),
  buscarLetra: llamar('himnos:buscarLetra'),
  guardarLaminas: llamar('himnos:guardarLaminas'),
  instrumentales: llamar('himnos:instrumentales')
})

contextBridge.exposeInMainWorld('fondo', {
  leer: llamar('fondo:leer'),
  listar: llamar('fondo:listar'),
  usar: llamar('fondo:usar'),
  agregar: llamar('fondo:agregar'),
  quitar: llamar('fondo:quitar'),
  alCambiar: escuchar('fondo:cambio')
})

contextBridge.exposeInMainWorld('culto', {
  listar: llamar('culto:listar'),
  guardar: llamar('culto:guardar'),
  eliminar: llamar('culto:eliminar')
})

contextBridge.exposeInMainWorld('marcas', {
  himnos: llamar('marcas:himnos'),
  biblia: llamar('marcas:biblia'),
  alternar: llamar('marcas:alternar'),
  borrarHistorial: llamar('marcas:borrarHistorial')
})

contextBridge.exposeInMainWorld('copia', {
  exportar: llamar('copia:exportar'),
  elegir: llamar('copia:elegir'),
  aplicar: llamar('copia:aplicar')
})

contextBridge.exposeInMainWorld('remoto', {
  info: llamar('remoto:info'),
  activar: llamar('remoto:activar'),
  renovar: llamar('remoto:renovar'),
  alCambiar: escuchar('remoto:info'),
  estado: (datos) => ipcRenderer.send('remoto:estado', datos),
  alRecibir: escuchar('remoto:orden'),
  alConectar: escuchar('remoto:conectados')
})

contextBridge.exposeInMainWorld('videos', {
  estado: llamar('videos:estado'),
  revisar: llamar('videos:revisar'),
  consultar: llamar('videos:consultar'),
  explorar: llamar('videos:explorar'),
  guardar: llamar('videos:guardar'),
  quitarGuardado: llamar('videos:quitarGuardado'),
  auto: llamar('videos:auto'),
  agregar: llamar('videos:agregar'),
  caducar: llamar('videos:caducar'),
  quitarArchivo: llamar('videos:quitarArchivo'),
  buscar: llamar('videos:buscar'),
  alElegir: escuchar('videos:elegido'),
  alCambiar: escuchar('videos:estado'),
  mandar: (orden) => ipcRenderer.send('proyector:video', orden),
  alMandar: escuchar('proyector:video'),
  contar: (estado) => ipcRenderer.send('proyector:video-estado', estado),
  alContar: escuchar('proyector:video-estado')
})

contextBridge.exposeInMainWorld('musica', {
  listar: llamar('musica:listar'),
  agregar: llamar('musica:agregar'),
  quitar: llamar('musica:quitar')
})

contextBridge.exposeInMainWorld('app', {
  version: llamar('app:version'),
  actualizar: llamar('app:actualizar'),
  buscar: llamar('app:buscar'),
  alHaberActualizacion: escuchar('app:actualizacion')
})

contextBridge.exposeInMainWorld('proyector', {
  abrir: llamar('proyector:abrir'),
  cerrar: llamar('proyector:cerrar'),
  abierto: llamar('proyector:abierto'),
  escena: llamar('proyector:escena'),
  pantallas: llamar('proyector:pantallas'),
  elegirPantalla: llamar('proyector:elegirPantalla'),
  identificar: llamar('proyector:identificar'),
  enviar: (datos) => ipcRenderer.send('proyector:enviar', datos),
  enviarTecla: (tecla) => ipcRenderer.send('proyector:tecla', tecla),
  alRecibir: escuchar('proyector:datos'),
  alCambiarEstado: escuchar('proyector:estado'),
  alPulsarTecla: escuchar('proyector:tecla')
})
