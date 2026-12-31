import { alCambiarPantalla } from './pantalla.js'
import { crearRampa } from './util.js'
import { paginaDe } from './video.js'

const bajando = new WeakMap()

// Baja el volumen poco a poco y pausa. Si se pausa o se vuelve a tocar antes, recupera el volumen
export function desvanecer(audio, ms, alFinal) {
  if (audio.paused) return alFinal?.()
  if (bajando.has(audio)) return
  const inicial = audio.volume
  const t0 = Date.now()
  const terminar = () => {
    clearInterval(id)
    bajando.delete(audio)
    audio.volume = inicial
  }
  const id = setInterval(() => {
    const resta = 1 - (Date.now() - t0) / ms
    if (resta <= 0) audio.pause()
    if (audio.paused) { terminar(); return alFinal?.() }
    audio.volume = inicial * resta
  }, 40)
  bajando.set(audio, terminar)
}
export const cancelarDesvanecer = (audio) => bajando.get(audio)?.()

// ---- Música de la cuenta regresiva: himnos instrumentales al azar, un audio propio o una de YouTube ----
let musica = null // { audio, seguir, soltar }
let clave = null // cuál se pidió
let volumen = 0.4
let enPausa = false // la cuenta está en pausa: la música espera
let corte = null
let estuvoAbierto = false

function deHimnos() {
  const audio = new Audio()
  const siguiente = async () => {
    const pistas = await window.himnario.instrumentales()
    if (musica?.audio !== audio) return
    audio.src = `media://audio/${pistas[Math.floor(Math.random() * pistas.length)]}`
    audio.volume = volumen
    if (!enPausa) audio.play().catch(() => {})
  }
  audio.addEventListener('ended', siguiente)
  return { audio, seguir: () => (audio.src ? audio.play().catch(() => {}) : siguiente()) }
}

function deArchivo(archivo, alFallar) {
  const audio = new Audio(`media://musica/${encodeURIComponent(archivo)}`)
  audio.loop = true
  audio.volume = volumen
  audio.addEventListener('error', () => alFallar(audio))
  return { audio, seguir: () => audio.play().catch(() => {}) }
}

// Se maneja igual que un <audio>, pero suena en el reproductor de YouTube
function deYoutube(yt, alFallar) {
  let nivel = volumen
  let sono = false
  let limite = null
  const marco = document.createElement('iframe')
  marco.className = 'musica-yt'
  marco.allow = 'autoplay; encrypted-media'
  marco.tabIndex = -1
  marco.ariaHidden = 'true'
  const mandar = (hacer, valor) => marco.contentWindow?.postMessage({ hacer, valor }, '*')
  const audio = {
    paused: true,
    get volume() { return nivel },
    set volume(v) { nivel = v; mandar('volumen', v) },
    pause() {
      audio.paused = true
      clearTimeout(limite)
      mandar('pausar')
    }
  }
  const soltar = () => {
    clearTimeout(limite)
    window.removeEventListener('message', oir)
    marco.remove()
  }
  const fallar = () => { soltar(); alFallar(audio) }
  const oir = ({ source, data }) => {
    if (source !== marco.contentWindow) return
    if (data.error) return fallar()
    if (data.fase === 'sonando') {
      sono = true
      clearTimeout(limite)
      if (audio.paused) mandar('pausar') // se pausó mientras cargaba
    }
    if (data.fase === 'fin') { mandar('ir', 0); mandar('seguir') }
  }
  return {
    audio, soltar,
    seguir() {
      audio.paused = false
      if (!sono) limite = setTimeout(fallar, 12000)
      if (marco.isConnected) return mandar('seguir')
      window.addEventListener('message', oir)
      marco.src = paginaDe(yt, nivel)
      document.body.append(marco)
    }
  }
}

function tocar(pista) {
  // Sin internet o sin el archivo, la cuenta no se queda en silencio
  const alFallar = (audio) => { if (musica?.audio === audio) tocar(null) }
  musica = pista?.yt ? deYoutube(pista.yt, alFallar) : pista?.archivo ? deArchivo(pista.archivo, alFallar) : deHimnos()
  if (!enPausa) musica.seguir()
}

const rampa = crearRampa(v => { if (musica) musica.audio.volume = v })

// Sin `fin`, la cuenta está en pausa: la música se detiene y después sigue donde quedó
export function ponerMusica(nivel, fin, pista = null) {
  const pedida = pista?.yt ?? pista?.archivo ?? 'himnos'
  volumen = nivel
  if (musica && pedida !== clave) quitarMusica(800)
  const yaEnPausa = enPausa
  enPausa = !fin
  clearTimeout(corte)
  if (fin) corte = setTimeout(() => quitarMusica(5000), Math.max(0, fin - Date.now() - 5000))
  if (!musica) {
    clave = pedida
    return tocar(pista)
  }
  const { audio } = musica
  if (enPausa) {
    if (yaEnPausa) audio.volume = volumen
    else desvanecer(audio, 400)
    return
  }
  cancelarDesvanecer(audio)
  if (!audio.paused) return rampa(audio.volume, volumen)
  audio.volume = volumen
  musica.seguir()
}

export function quitarMusica(ms = 2000) {
  clearTimeout(corte)
  if (!musica) return
  const { audio, soltar } = musica
  musica = null
  cancelarDesvanecer(audio)
  desvanecer(audio, ms, soltar)
}

// Termina al proyectar otra cosa o al cerrar el proyector
alCambiarPantalla(({ abierto, escena }) => {
  if (!escena?.fin || (estuvoAbierto && !abierto)) quitarMusica()
  estuvoAbierto = abierto
})
