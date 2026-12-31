import { alCambiarPantalla } from './pantalla.js'
import { crearRampa } from './util.js'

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

// ---- Música de la cuenta regresiva: himnos instrumentales al azar ----
let musica = null
let volumen = 0.4
let corte = null
let estuvoAbierto = false

const siguiente = async () => {
  const pistas = await window.himnario.instrumentales()
  if (!musica) return
  musica.src = `media://audio/${pistas[Math.floor(Math.random() * pistas.length)]}`
  musica.volume = volumen
  musica.play().catch(() => {})
}

const rampa = crearRampa(v => { if (musica) musica.volume = v })

export function ponerMusica(nivel, fin) {
  volumen = nivel
  clearTimeout(corte)
  corte = setTimeout(() => quitarMusica(5000), Math.max(0, fin - Date.now() - 5000))
  if (musica) {
    cancelarDesvanecer(musica)
    rampa(musica.volume, volumen)
    return
  }
  musica = new Audio()
  musica.addEventListener('ended', siguiente)
  siguiente()
}

export function quitarMusica(ms = 2000) {
  clearTimeout(corte)
  if (!musica) return
  desvanecer(musica, ms)
  musica.removeEventListener('ended', siguiente)
  musica = null
}

// Termina al proyectar otra cosa o al cerrar el proyector
alCambiarPantalla(({ abierto, escena }) => {
  if (escena?.tipo !== 'cuenta' || (estuvoAbierto && !abierto)) quitarMusica()
  estuvoAbierto = abierto
})
