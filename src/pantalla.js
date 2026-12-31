// Estado de lo que se ve en el proyector, compartido por Biblia e Himnario
import { useSyncExternalStore } from 'react'

let estado = { abierto: false, negro: false, escena: null }
const oyentes = new Set()

const cambiar = (parte) => {
  estado = { ...estado, ...parte }
  oyentes.forEach(fn => fn())
}

window.proyector.abierto().then(abierto => cambiar({ abierto }))
window.proyector.alCambiarEstado(abierto => cambiar({ abierto }))

export const usePantalla = () =>
  useSyncExternalStore((fn) => {
    oyentes.add(fn)
    return () => oyentes.delete(fn)
  }, () => estado)

export const leerPantalla = () => estado
export const alCambiarPantalla = (fn) => { oyentes.add(() => fn(estado)) }

export function mostrar(escena) {
  cambiar({ escena, negro: false })
  window.proyector.enviar(escena)
}

// Cambia lo que ya está puesto. Si la pantalla está en negro, sigue en negro
export function actualizar(escena) {
  cambiar({ escena })
  if (!estado.negro) window.proyector.enviar(escena)
}

export function limpiarPantalla() {
  cambiar({ escena: null, negro: false })
  window.proyector.enviar({ tipo: 'negro' })
}

export function alternarNegro() {
  const negro = !estado.negro
  cambiar({ negro })
  window.proyector.enviar(negro || !estado.escena ? { tipo: 'negro' } : estado.escena)
}

export const abrirProyector = () => window.proyector.abrir()
export const cerrarProyector = () => window.proyector.cerrar()
