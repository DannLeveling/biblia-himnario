// Listas del culto: himnos, pasajes y notas en orden. Se guardan solas con cada cambio
import { useSyncExternalStore } from 'react'
import { esAnuncio } from './anuncios.js'

let estado = {
  listas: [], // [{ id, nombre, items }]
  id: Number(localStorage.getItem('culto')) || null,
  orden: null // { n, item, proyectar }: lo último que se pidió abrir
}
const oyentes = new Set()
const cambiar = (parte) => {
  estado = { ...estado, ...parte }
  oyentes.forEach(fn => fn())
}

export const useCulto = () =>
  useSyncExternalStore((fn) => {
    oyentes.add(fn)
    return () => oyentes.delete(fn)
  }, () => estado)

export const listaActual = (e = estado) => e.listas.find(l => l.id === e.id) ?? null

export function elegirLista(id) {
  localStorage.setItem('culto', id ?? '')
  cambiar({ id, orden: null })
}

// Los cambios van en fila: así dos clics seguidos no crean dos listas ni se pisan
let cola = window.culto.listar().then(listas => {
  cambiar({ listas, id: listas.some(l => l.id === estado.id) ? estado.id : listas[0]?.id ?? null })
})
const enFila = (fn) => (cola = cola.then(fn).catch(console.error))

const nombreNuevo = () => {
  const dia = new Date()
  dia.setDate(dia.getDate() + (6 - dia.getDay())) // el sábado que viene, o hoy si es sábado
  return `Culto del ${dia.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}`
}

const crear = async () => {
  const lista = { nombre: nombreNuevo(), items: [] }
  lista.id = await window.culto.guardar(lista)
  cambiar({ listas: [lista, ...estado.listas] })
  elegirLista(lista.id)
}

const editar = (fn, creando = false) => enFila(async () => {
  if (!listaActual() && creando) await crear()
  if (!listaActual()) return
  const lista = { ...listaActual(), ...fn(listaActual()) }
  await window.culto.guardar(lista)
  cambiar({ listas: estado.listas.map(l => (l.id === lista.id ? lista : l)) })
})

export const nuevaLista = () => enFila(crear)
export const renombrar = (nombre) => editar(l => ({ nombre: nombre.trim() || l.nombre }))
export const eliminarLista = (id) => enFila(async () => {
  await window.culto.eliminar(id)
  const listas = estado.listas.filter(l => l.id !== id)
  cambiar({ listas })
  elegirLista(listas[0]?.id ?? null)
})

// Los anuncios se abren al agregarlos, para completarlos
export async function agregar(...items) {
  const nuevos = items.map(i => ({ ...i, clave: crypto.randomUUID() }))
  await editar(l => ({ items: [...l.items, ...nuevos] }), true)
  if (esAnuncio(nuevos.at(-1)?.tipo)) abrirItem(nuevos.at(-1))
  return nuevos.at(-1)
}
export const quitar = (clave) => editar(l => ({ items: l.items.filter(i => i.clave !== clave) }))
export const cambiarItem = (clave, parte) =>
  editar(l => ({ items: l.items.map(i => (i.clave === clave ? { ...i, ...parte } : i)) }))
export const mover = (clave, destino) => editar(l => {
  const items = l.items.filter(i => i.clave !== clave)
  items.splice(destino, 0, l.items.find(i => i.clave === clave))
  return { items }
})

export function abrirItem(item, proyectar = false) {
  if (item.tipo !== 'nota') cambiar({ orden: { n: (estado.orden?.n ?? 0) + 1, item, proyectar } })
}

// Cada orden de proyectar se cumple una vez: al volver a la sección no se proyecta de nuevo
const cumplidas = new WeakSet()
export function tomarOrden(orden) {
  if (!orden.proyectar || cumplidas.has(orden)) return false
  cumplidas.add(orden)
  return true
}

// El primer himno o pasaje después del que está abierto; las notas se saltan
export function siguienteItem(e = estado) {
  const items = listaActual(e)?.items ?? []
  const i = items.findIndex(x => x.clave === e.orden?.item.clave)
  return items.slice(i + 1).find(x => x.tipo !== 'nota') ?? null
}

export const nombreDe = (i) => (i.tipo === 'himno' ? `${i.numero}. ${i.titulo}` : i.titulo || i.texto?.split('\n')[0] || 'Anuncio sin título')

export const itemHimno = (h, modo) => ({ tipo: 'himno', himnoId: h.id, numero: h.numero, titulo: h.titulo, modo })
export const itemPasaje = (libro, capitulo, desde, hasta) => ({
  tipo: 'pasaje', libroId: libro.id, capitulo, desde, hasta,
  titulo: `${libro.nombre} ${capitulo}${desde ? `:${desde}${hasta > desde ? `-${hasta}` : ''}` : ''}`
})
