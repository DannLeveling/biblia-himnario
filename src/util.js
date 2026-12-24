export const normalizar = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()

export const formatoTiempo = (seg, decimas = false) => {
  const s = Math.max(0, seg || 0)
  const resto = decimas ? (Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0') : String(Math.floor(s % 60)).padStart(2, '0')
  return `${Math.floor(s / 60)}:${resto}`
}

export const urlFondo = (archivo) => (archivo ? `media://fondo/${encodeURIComponent(archivo)}` : null)

// Las teclas no deben mover diapositivas mientras se escribe o se usa un control
export const estaEditando = (el) =>
  Boolean(el?.closest?.('input, select, textarea, dialog'))
