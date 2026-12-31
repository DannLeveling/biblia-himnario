// Conexión del celular con la app de la PC
import { useSyncExternalStore } from 'react'
import { medios } from '../util.js'

// Direcciones relativas: por internet la app vive en /s/<sala>/ y por wifi en /
medios.base = './'

const CLAVE = 'clave-pc'
const clave = window.location.hash.slice(1) || localStorage.getItem(CLAVE) || ''
if (clave) localStorage.setItem(CLAVE, clave)

// `red`: conectando | lista | perdida | clave (el código ya no sirve)
let estado = { red: 'conectando', desfase: 0, pantalla: {}, himno: null, biblia: null, culto: { listas: [], items: [] }, aspecto: null, versiones: { activa: 0, versiones: [] }, volumen: 1, version: {}, video: null, videos: { semana: [], guardados: [], archivos: [] } }
const oyentes = new Set()
const cambiar = (parte) => {
  estado = { ...estado, ...parte }
  oyentes.forEach(fn => fn())
}
const suscribir = (fn) => {
  oyentes.add(fn)
  return () => oyentes.delete(fn)
}
// Avisa cuando la PC manda una parte
const esperando = new Map()
export const alLlegar = (parte, fn) => {
  if (!esperando.has(parte)) esperando.set(parte, new Set())
  esperando.get(parte).add(fn)
  return () => esperando.get(parte).delete(fn)
}
export const usePC = () => useSyncExternalStore(suscribir, () => estado)

const enviar = async (ruta, cuerpo) => {
  const r = await fetch(ruta, { method: 'POST', headers: { 'x-clave': clave }, body: cuerpo })
  if (!r.ok) throw new Error(r.status)
  return r
}

// El mismo número siempre, para que al recargar no cuente como otro celular
const id = localStorage.getItem('celular') || Math.random().toString(36).slice(2)
localStorage.setItem('celular', id)
let turno = null // corta la pregunta en curso al volver a conectar
let ultima = 0
let reintento = null

// Pregunta a la PC qué cambió; ella contesta apenas hay algo nuevo, o a los 10 segundos
async function conectar() {
  clearTimeout(reintento)
  turno?.abort()
  const mio = turno = new AbortController()
  let v = ''
  try {
    await enviar('./entrar')
    while (turno === mio) {
      const limite = setTimeout(() => mio.abort(), 18000)
      const r = await fetch(`./estado?id=${id}&v=${v}`, { signal: mio.signal, cache: 'no-store' }).finally(() => clearTimeout(limite))
      if (!r.ok) throw new Error(r.status)
      const { ahora, completo, partes, v: nueva } = await r.json()
      if (turno !== mio) return
      v = nueva
      ultima = Date.now()
      if (partes.himno) partes.himno.recibido = ultima
      for (const [parte, valor] of Object.entries(partes)) esperando.get(parte)?.forEach(fn => fn(valor))
      cambiar({ ...partes, red: 'lista', desfase: ahora - ultima, ...(completo && { sesion: ultima }) })
    }
  } catch (e) {
    if (turno !== mio) return
    if (e.message === '403') return cambiar({ red: 'clave' })
    cambiar({ red: 'perdida' })
    reintento = setTimeout(conectar, 1500)
  }
}
conectar()

// Al desbloquear el celular la conexión suele estar cortada
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && estado.red !== 'clave' && Date.now() - ultima > 4000) conectar()
})

export const datos = async (nombre, ...args) => (await enviar('./datos', JSON.stringify({ canal: nombre, args }))).json()

export const pedir = (accion, resto = {}, vibrar = true) => {
  if (vibrar && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12)
  return enviar('./orden', JSON.stringify({ accion, ...resto })).then(() => true, () => {
    conectar()
    return false
  })
}

// Manda un video del celular por partes. Si la conexión se corta, repite desde donde quedó
export async function subirVideo(archivo, { caduca, serie, seguir, alAvanzar }) {
  const TROZO = 2 * 1024 * 1024
  const id = Math.random().toString(36).slice(2, 12).padEnd(8, '0')
  let desde = 0
  let fallos = 0
  while (seguir()) {
    const q = new URLSearchParams({ id, desde, total: archivo.size, nombre: archivo.name, caduca: caduca ? 'si' : 'no', serie: serie ?? '' })
    let r
    try {
      r = await (await enviar(`./video?${q}`, archivo.slice(desde, desde + TROZO))).json()
      fallos = 0
    } catch {
      if (++fallos > 20) return { error: 'Se cortó la conexión con la computadora. Intenta otra vez.' }
      await new Promise(resolve => setTimeout(resolve, 1500))
      continue
    }
    if (r.error || r.listo) return r
    desde = r.recibido
    alAvanzar(desde / archivo.size)
  }
  return { cancelado: true }
}

// Achica la foto en el celular antes de mandarla
export async function subirFoto(archivo, esFondo = false) {
  const url = URL.createObjectURL(archivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const escala = Math.min(1, (esFondo ? 1920 : 2560) / Math.max(img.naturalWidth, img.naturalHeight))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.naturalWidth * escala)
    lienzo.height = Math.round(img.naturalHeight * escala)
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height)
    const foto = await new Promise(resolve => lienzo.toBlob(resolve, 'image/jpeg', 0.88))
    return await (await enviar(`./imagen${esFondo ? '?para=fondo' : ''}`, foto)).json()
  } finally {
    URL.revokeObjectURL(url)
  }
}
