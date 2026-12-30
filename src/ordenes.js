// Lo que pide el celular y lo que se le cuenta. Cada pantalla de la app atiende sus propias órdenes
import { useEffect, useEffectEvent } from 'react'

const oyentes = new Map()
window.remoto.alRecibir(({ accion, ...datos }) => oyentes.get(accion)?.(datos))

export function useOrden(accion, fn) {
  const atender = useEffectEvent(fn)
  useEffect(() => {
    const oyente = (datos) => atender(datos)
    oyentes.set(accion, oyente)
    return () => { if (oyentes.get(accion) === oyente) oyentes.delete(accion) }
  }, [accion])
}

export const alOrden = (accion, fn) => { oyentes.set(accion, fn) }

export const publicar = (clave, valor) => window.remoto.estado({ clave, valor })
