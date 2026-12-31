// El video que está en la pantalla y las órdenes para manejarlo
import { useSyncExternalStore } from 'react'
import { alOrden, publicar } from './ordenes.js'
import { transmitir } from './captura.js'
import { abrirProyector, alCambiarPantalla, limpiarPantalla, mostrar } from './pantalla.js'
import { curva } from './util.js'

let estado = {
  vivo: null, // { vez, item, fase, pos, dur, error }
  lista: { semana: [], guardados: [], archivos: [] },
  volumen: Number(localStorage.getItem('nivel-video') ?? Math.sqrt(localStorage.getItem('volumen-video') ?? 1)) // de 0 a 1 en la barra
}
const oyentes = new Set()
const cambiar = (parte) => {
  estado = { ...estado, ...parte }
  oyentes.forEach(fn => fn())
}
export const useVideo = () =>
  useSyncExternalStore((fn) => {
    oyentes.add(fn)
    return () => oyentes.delete(fn)
  }, () => estado)

const recibir = (lista) => {
  cambiar({ lista })
  publicar('videos', { sabado: lista.sabado, semana: lista.semana, guardados: lista.guardados, archivos: lista.archivos, auto: lista.auto, revisando: lista.revisando, sinRed: lista.sinRed })
}
window.videos.estado().then(recibir)
window.videos.alCambiar(recibir)

export const itemVideo = (v) => ({
  tipo: 'video', titulo: v.titulo ?? v.nombre, ...((v.yt ?? v.id) && { yt: v.yt ?? v.id }), ...(v.archivo && { archivo: v.archivo }),
  ...(v.serie && { serie: v.serie, fecha: v.fecha })
})
export const mismoVideo = (a, b) => Boolean(a && b) && (a.archivo && b.archivo ? a.archivo === b.archivo : a.serie ? a.serie === b.serie && a.fecha === b.fecha : Boolean(a.yt) && a.yt === b.yt)

// Se prefiere el archivo descargado; si no está, YouTube
export function fuenteDe(item, lista = estado.lista) {
  const a = lista.archivos.find(x => x.archivo === item.archivo) ?? (item.serie && lista.archivos.find(x => x.serie === item.serie && x.fecha === item.fecha))
  if (a) return { archivo: a.archivo }
  const yt = item.yt ?? lista.semana.find(s => s.serie === item.serie && s.fecha === item.fecha)?.yt
  return yt ? { yt } : null
}
export const paginaDe = (yt, volumen) => `http://127.0.0.1:${estado.lista.puerto}/?v=${yt}&volumen=${volumen}`
export const miniatura = (yt) => `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`

// Al celular se le avisa solo de los cambios: entre uno y otro calcula la posición solo
let avisado = null
const contar = () => {
  const { vivo, volumen } = estado
  const ahora = Date.now()
  const pos = avisado?.fase === 'sonando' ? avisado.pos + (ahora - avisado.en) / 1000 : avisado?.pos
  if (vivo && avisado?.vez === vivo.vez && avisado.fase === vivo.fase && avisado.dur === vivo.dur && avisado.volumen === volumen &&
    avisado.repetir === vivo.item.repetir && Math.abs(pos - vivo.pos) < 1.5) return
  if (!vivo && !avisado) return
  avisado = vivo && { vez: vivo.vez, titulo: vivo.item.titulo, fase: vivo.fase, pos: vivo.pos, dur: vivo.dur, error: vivo.error, volumen, repetir: vivo.item.repetir, en: ahora }
  publicar('video', avisado)
}

export function proyectarVideo(item) {
  const f = fuenteDe(item)
  if (!f) return false
  const vez = Date.now()
  cambiar({ vivo: { vez, item, fase: 'cargando', pos: 0, dur: 0 } })
  const volumen = curva(estado.volumen)
  mostrar({
    tipo: 'video', vez, titulo: item.titulo, resumen: item.titulo, volumen, repetir: Boolean(item.repetir),
    ...(f.yt
      ? { youtube: f.yt, imagen: miniatura(f.yt), pagina: paginaDe(f.yt, volumen) }
      : { archivo: `media://video/${encodeURIComponent(f.archivo)}` })
  })
  abrirProyector()
  contar()
  return true
}

const mandar = (hacer, valor) => { if (estado.vivo) window.videos.mandar({ vez: estado.vivo.vez, hacer, valor }) }
export const alternarVideo = () => mandar(['sonando', 'cargando'].includes(estado.vivo?.fase) ? 'pausar' : 'seguir')
export const terminarVideo = () => mandar('terminar')
export function irVideo(t) {
  if (!estado.vivo?.dur) return
  const pos = Math.min(Math.max(0, t), estado.vivo.dur - 0.5)
  mandar('ir', pos)
  cambiar({ vivo: { ...estado.vivo, pos } })
}
export const saltarVideo = (seg) => irVideo((estado.vivo?.pos ?? 0) + seg)
export function volumenVideo(volumen) {
  localStorage.setItem('nivel-video', volumen)
  cambiar({ volumen })
  mandar('volumen', curva(volumen))
  contar()
}
export function repetirVideo(repetir) {
  if (!estado.vivo) return
  cambiar({ vivo: { ...estado.vivo, item: { ...estado.vivo.item, repetir } } })
  mandar('repetir', repetir)
  contar()
}

alOrden('directo', transmitir)

window.videos.alContar(({ vez, ...d }) => {
  if (vez !== estado.vivo?.vez) return
  cambiar({ vivo: { ...estado.vivo, ...d } })
  contar()
})

// Termina al proyectar otra cosa o al cerrar el proyector; al abrirlo de nuevo no empieza solo
let abierto = false
alCambiarPantalla((p) => {
  const cerrado = abierto && !p.abierto
  abierto = p.abierto
  if (!estado.vivo) return
  if (p.escena?.vez === estado.vivo.vez && !cerrado) return
  cambiar({ vivo: null })
  contar()
  if (cerrado && p.escena?.tipo === 'video') limpiarPantalla()
})
