import { ENTERA } from './encuadre.js'
import { urlFondo } from './util.js'

export const esAnuncio = (tipo) => ['texto', 'imagen', 'cuenta'].includes(tipo)

export const itemTexto = (texto = '') => ({ tipo: 'texto', titulo: texto, texto: '', fondo: 'color:azul', oscuro: 50 })
export const itemImagen = (imagen, n) => ({ tipo: 'imagen', titulo: `Imagen ${n}`, imagen })
// `pista`: con qué suena. null son himnos al azar; si no, { archivo, titulo } o { yt, titulo }
const RELOJ = { por: 'minutos', minutos: 5, hora: '09:00', musica: false, nivel: 0.64, pista: null }
// Dónde puede ir la cuenta regresiva de un texto
export const LUGARES = [
  ['arriba-izquierda', 'Arriba a la izquierda'], ['arriba', 'Arriba al centro'], ['arriba-derecha', 'Arriba a la derecha'],
  ['medio', 'Entre el título y el texto'], ['debajo', 'Debajo de las letras'],
  ['abajo-izquierda', 'Abajo a la izquierda'], ['abajo', 'Abajo al centro'], ['abajo-derecha', 'Abajo a la derecha']
]
export const TAMANOS_CUENTA = [['chica', 'Pequeña'], ['mediana', 'Mediana'], ['grande', 'Grande']]
export const conCuenta = (d) => d.tipo === 'cuenta' || Boolean(d.tipo === 'texto' && d.conCuenta)
// Lo que cambia al poner la cuenta en un texto; si ya la tuvo, vuelve como estaba
export const ponerCuenta = (d, si) => (si ? { lugar: 'debajo', tamano: 'mediana', ...RELOJ, ...Object.fromEntries(Object.entries(d).filter(([k]) => k in RELOJ || k === 'lugar' || k === 'tamano')), conCuenta: true } : { conCuenta: false })

export const itemCuenta = () => ({
  tipo: 'cuenta', titulo: 'Comenzamos en', ...RELOJ, musica: true, fondo: 'color:azul', oscuro: 50
})

// Las cuentas guardadas antes de la 1.7.0 tienen `volumen`, sin la curva
export const nivelDe = (d) => d.nivel ?? Math.sqrt(d.volumen ?? 0.4)

export function finDe({ por, minutos, hora }) {
  if (por === 'minutos') return Date.now() + minutos * 60000
  const [h, m] = hora.split(':').map(Number)
  return new Date().setHours(h, m, 0, 0)
}

export function escenaAnuncio(d, fin = null) {
  if (d.tipo === 'imagen') return { tipo: 'foto', imagen: urlFondo(d.imagen), vista: d.vista ?? ENTERA, resumen: d.titulo }
  const { titulo, texto, fondo, oscuro } = d
  const estilo = { fondo, oscuro, alinear: 'center' }
  if (d.tipo === 'texto') return { tipo: 'texto', titulo, cuerpo: texto, texto, estilo, ...(d.conCuenta && { cuenta: { lugar: d.lugar, tamano: d.tamano }, fin }), resumen: titulo || texto.split('\n')[0] || 'Anuncio' }
  return { tipo: 'cuenta', titulo, fin, estilo, resumen: `Cuenta regresiva: ${titulo}` }
}
