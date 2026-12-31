import { urlFondo } from './util.js'

// id, nombre, alto máximo de la letra (parte de la pantalla), letras por diapositiva, tamaño del botón
export const TAMANOS = [
  ['chica', 'pequeña', 0.07, 450, 13],
  ['normal', 'normal', 0.085, 320, 16],
  ['grande', 'grande', 0.105, 210, 20],
  ['enorme', 'muy grande', 0.125, 145, 24]
]
export const tamanoDe = (id) => {
  const [, , maximo, limite] = TAMANOS.find(t => t[0] === id) ?? TAMANOS[1]
  return { maximo, limite }
}

export const COLORES = [
  ['color:negro', 'Negro', '#000'],
  ['color:azul', 'Azul noche', 'linear-gradient(160deg, #1d3f73, #081226)'],
  ['color:verde', 'Verde bosque', 'linear-gradient(160deg, #1f5a48, #071a14)'],
  ['color:vino', 'Vino', 'linear-gradient(160deg, #6b2238, #1c070e)'],
  ['color:dorado', 'Dorado', 'linear-gradient(160deg, #80591f, #211404)']
]

// Vienen con la app, en public/paisajes, con una versión pequeña para las galerías
export const PAISAJES = [
  ['paisaje:cumbre', 'Cumbre al atardecer'],
  ['paisaje:laguna', 'Laguna al amanecer'],
  ['paisaje:nevado', 'Nevados y nubes'],
  ['paisaje:cielo', 'Cielo y lago'],
  ['paisaje:espejo', 'Lago espejo'],
  ['paisaje:lago', 'Lago y montañas'],
  ['paisaje:valle', 'Valle verde'],
  ['paisaje:flores', 'Prado con flores'],
  ['paisaje:trigo', 'Trigo'],
  ['paisaje:neblina', 'Bosque con neblina'],
  ['paisaje:pinos', 'Pinos'],
  ['paisaje:roca', 'Montaña de roca'],
  ['paisaje:anochecer', 'Anochecer'],
  ['paisaje:estrellas', 'Cielo estrellado'],
  ['paisaje:aurora', 'Aurora']
]

// Los colores ya son oscuros: solo se oscurecen las fotos
export function cssFondo(fondo, oscuro, pequeno = false) {
  if (!fondo) return undefined
  const color = COLORES.find(c => c[0] === fondo)
  if (color) return { background: color[2] }
  const velo = `rgb(0 0 0 / ${oscuro}%)`
  const url = fondo.startsWith('paisaje:') ? `./paisajes/${pequeno ? 'mini/' : ''}${fondo.slice(8)}.webp` : urlFondo(fondo)
  return { backgroundImage: `linear-gradient(${velo}, ${velo}), url("${url}")` }
}

const INICIAL = { tamano: 'normal', alinear: 'center', oscuro: 60, version: true, fondo: null }

export function leerEstilo() {
  try {
    return { ...INICIAL, ...JSON.parse(localStorage.getItem('estilo-biblia')) }
  } catch {
    return INICIAL
  }
}
export const guardarEstilo = (estilo) => localStorage.setItem('estilo-biblia', JSON.stringify(estilo))
