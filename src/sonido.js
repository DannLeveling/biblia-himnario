import { alCambiarPantalla } from './pantalla.js'
import { crearRampa } from './util.js'
import { paginaDe } from './video.js'

const bajando = new WeakMap()

// Baja el volumen poco a poco y pausa. Si se pausa o se vuelve a tocar antes, recupera el volumen
export function desvanecer(audio, ms) {
  if (audio.paused || bajando.has(audio)) return
  const inicial = audio.volume
  const t0 = Date.now()
  const terminar = () => {
    clearInterval(id)
    bajando.delete(audio)
    audio.volume = inicial
  }
  const id = setInterval(() => {
    const resta = 1 - (Date.now() - t0) / ms
    if (audio.paused) return terminar()
    if (resta <= 0) { audio.pause(); return terminar() }
    audio.volume = inicial * resta
  }, 40)
  bajando.set(audio, terminar)
}
export const cancelarDesvanecer = (audio) => bajando.get(audio)?.()

// ---- Música de la cuenta regresiva: himnos instrumentales al azar, un audio propio o una de YouTube ----
let musica = null
let clave = null // cuál se pidió
let volumen = 0.4
let corte = null
let estuvoAbierto = false

function deHimnos() {
  const audio = new Audio()
  const siguiente = async () => {
    const pistas = await window.himnario.instrumentales()
    if (musica !== audio) return
    audio.src = `media://audio/${pistas[Math.floor(Math.random() * pistas.length)]}`
    audio.volume = volumen
    audio.play().catch(() => {})
  }
  audio.addEventListener('ended', siguiente)
  return { audio, empezar: siguiente }
}

function deArchivo(archivo, alFallar) {
  const audio = new Audio(`media://musica/${encodeURIComponent(archivo)}`)
  audio.loop = true
  audio.volume = volumen
  audio.addEventListener('error', () => alFallar(audio))
  return { audio, empezar: () => audio.play().catch(() => {}) }
}

// Se maneja igual que un <audio>, pero suena en el reproductor de YouTube
function deYoutube(yt, alFallar) {
  let nivel = volumen
  const marco = document.createElement('iframe')
  marco.className = 'musica-yt'
  marco.allow = 'autoplay; encrypted-media'
  marco.tabIndex = -1
  marco.ariaHidden = 'true'
  const mandar = (hacer, valor) => marco.contentWindow?.postMessage({ hacer, valor }, '*')
  const audio = {
    paused: false,
    get volume() { return nivel },
    set volume(v) { nivel = v; mandar('volumen', v) },
    pause() {
      audio.paused = true
      clearTimeout(limite)
      window.removeEventListener('message', oir)
      marco.remove()
    }
  }
  const fallar = () => { if (!audio.paused) { audio.pause(); alFallar(audio) } }
  const oir = ({ source, data }) => {
    if (source !== marco.contentWindow) return
    if (data.error) return fallar()
    if (data.fase === 'sonando') clearTimeout(limite)
    if (data.fase === 'fin') { mandar('ir', 0); mandar('seguir') }
  }
  let limite = null
  return {
    audio,
    empezar() {
      window.addEventListener('message', oir)
      marco.src = paginaDe(yt, nivel)
      document.body.append(marco)
      limite = setTimeout(fallar, 12000)
    }
  }
}

function tocar(pista) {
  // Sin internet o sin el archivo, la cuenta no se queda en silencio
  const alFallar = (audio) => { if (musica === audio) tocar(null) }
  const { audio, empezar } = pista?.yt ? deYoutube(pista.yt, alFallar) : pista?.archivo ? deArchivo(pista.archivo, alFallar) : deHimnos()
  musica = audio
  empezar()
}

const rampa = crearRampa(v => { if (musica) musica.volume = v })

export function ponerMusica(nivel, fin, pista = null) {
  const pedida = pista?.yt ?? pista?.archivo ?? 'himnos'
  volumen = nivel
  if (musica && pedida !== clave) quitarMusica(800)
  clearTimeout(corte)
  if (fin) corte = setTimeout(() => quitarMusica(5000), Math.max(0, fin - Date.now() - 5000)) // en pausa no hay final
  if (musica) {
    cancelarDesvanecer(musica)
    rampa(musica.volume, volumen)
    return
  }
  clave = pedida
  tocar(pista)
}

export function quitarMusica(ms = 2000) {
  clearTimeout(corte)
  if (!musica) return
  const audio = musica
  musica = null
  desvanecer(audio, ms)
}

// Termina al proyectar otra cosa o al cerrar el proyector
alCambiarPantalla(({ abierto, escena }) => {
  if (!escena?.fin || (estuvoAbierto && !abierto)) quitarMusica()
  estuvoAbierto = abierto
})
