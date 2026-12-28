// Conexión del celular con la app de la PC
import { useSyncExternalStore } from 'react'
import { medios } from '../util.js'

medios.base = '/'

const CLAVE = 'clave-pc'
const clave = window.location.hash.slice(1) || localStorage.getItem(CLAVE) || ''
if (clave) localStorage.setItem(CLAVE, clave)

// `red`: conectando | lista | perdida | clave (el código ya no sirve)
let estado = { red: 'conectando', desfase: 0, pantalla: {}, himno: null, biblia: null, culto: { listas: [], items: [] }, aspecto: null, versiones: { activa: 0, versiones: [] }, volumen: 1 }
const oyentes = new Set()
const cambiar = (parte) => {
  estado = { ...estado, ...parte }
  oyentes.forEach(fn => fn())
}
const suscribir = (fn) => {
  oyentes.add(fn)
  return () => oyentes.delete(fn)
}
export const usePC = () => useSyncExternalStore(suscribir, () => estado)

const enviar = async (ruta, cuerpo) => {
  const r = await fetch(ruta, { method: 'POST', headers: { 'x-clave': clave }, body: cuerpo })
  if (!r.ok) throw new Error(r.status)
  return r
}

let canal = null
let ultima = 0
let reintento = null

async function conectar() {
  clearTimeout(reintento)
  canal?.close()
  try {
    await enviar('/entrar')
  } catch (e) {
    if (e.message === '403') return cambiar({ red: 'clave' })
    cambiar({ red: 'perdida' })
    reintento = setTimeout(conectar, 1500)
    return
  }
  ultima = Date.now()
  canal = new EventSource('/estado')
  canal.onmessage = ({ data }) => {
    const { ahora, completo, ...partes } = JSON.parse(data)
    ultima = Date.now()
    if (partes.himno) partes.himno.recibido = ultima
    cambiar({ ...partes, red: 'lista', desfase: ahora - ultima, ...(completo && { sesion: ultima }) })
  }
  canal.onerror = () => {
    canal.close()
    cambiar({ red: 'perdida' })
    clearTimeout(reintento)
    reintento = setTimeout(conectar, 1500)
  }
}
conectar()

// La PC avisa cada 8 segundos que sigue ahí
setInterval(() => { if (estado.red === 'lista' && Date.now() - ultima > 20000) conectar() }, 4000)
// Al desbloquear el celular la conexión suele estar cortada
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && estado.red !== 'clave' && Date.now() - ultima > 4000) conectar()
})

export const datos = async (nombre, ...args) => (await enviar('/datos', JSON.stringify({ canal: nombre, args }))).json()

export const pedir = (accion, resto = {}) => {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12)
  return enviar('/orden', JSON.stringify({ accion, ...resto })).then(() => true, () => {
    conectar()
    return false
  })
}

// Achica la foto en el celular antes de mandarla
export async function subirFoto(archivo) {
  const url = URL.createObjectURL(archivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const escala = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(img.naturalWidth * escala)
    lienzo.height = Math.round(img.naturalHeight * escala)
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height)
    const foto = await new Promise(resolve => lienzo.toBlob(resolve, 'image/jpeg', 0.88))
    return await (await enviar('/imagen', foto)).json()
  } finally {
    URL.revokeObjectURL(url)
  }
}
