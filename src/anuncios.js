import { urlFondo } from './util.js'

export const esAnuncio = (tipo) => ['texto', 'imagen', 'cuenta'].includes(tipo)

export const itemTexto = (texto = '') => ({ tipo: 'texto', titulo: texto, texto: '', fondo: 'color:azul', oscuro: 50 })
export const itemImagen = (imagen, n) => ({ tipo: 'imagen', titulo: `Imagen ${n}`, imagen })
export const itemCuenta = () => ({
  tipo: 'cuenta', titulo: 'Comenzamos en', por: 'minutos', minutos: 5, hora: '09:00',
  musica: true, nivel: 0.64, fondo: 'color:azul', oscuro: 50
})

// Las cuentas guardadas antes de la 1.7.0 tienen `volumen`, sin la curva
export const nivelDe = (d) => d.nivel ?? Math.sqrt(d.volumen ?? 0.4)

export function finDe({ por, minutos, hora }) {
  if (por === 'minutos') return Date.now() + minutos * 60000
  const [h, m] = hora.split(':').map(Number)
  return new Date().setHours(h, m, 0, 0)
}

export function escenaAnuncio(d, fin = null) {
  if (d.tipo === 'imagen') return { tipo: 'lamina', imagen: urlFondo(d.imagen), resumen: d.titulo }
  const { titulo, texto, fondo, oscuro } = d
  const estilo = { fondo, oscuro, alinear: 'center' }
  if (d.tipo === 'texto') return { tipo: 'texto', titulo, cuerpo: texto, texto, estilo, resumen: titulo || texto.split('\n')[0] || 'Anuncio' }
  return { tipo: 'cuenta', titulo, fin, estilo, resumen: `Cuenta regresiva: ${titulo}` }
}
