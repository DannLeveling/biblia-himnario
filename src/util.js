export const normalizar = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim()

// El oído no nota parejo los cambios de volumen: así cada tramo de la barra se siente igual
export const curva = (nivel) => nivel * nivel

export const formatoTiempo = (seg, decimas = false) => {
  const s = Math.max(0, seg || 0)
  const resto = decimas ? (Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0') : String(Math.floor(s % 60)).padStart(2, '0')
  return `${Math.floor(s / 60)}:${resto}`
}

// '2026-12-19 10:32:00' → 'hace 5 días'
export function haceCuanto(fecha) {
  const dia = new Date(`${fecha.slice(0, 10)}T00:00`)
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - dia) / 86400000)
  if (dias <= 0) return 'hoy'
  if (dias === 1) return 'ayer'
  if (dias < 14) return `hace ${dias} días`
  if (dias < 60) return `hace ${Math.floor(dias / 7)} semanas`
  return `el ${dia.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

// De dónde salen las imágenes; el celular se las pide a la PC
export const medios = { base: 'media://' }
export const urlFondo = (archivo) => (archivo ? `${medios.base}fondo/${encodeURIComponent(archivo)}` : null)

// Las teclas no deben mover diapositivas mientras se escribe o se usa un control
export const estaEditando = (el) =>
  Boolean(el?.closest?.('input, select, textarea, dialog'))

// Lleva un valor de a poco hasta el último pedido. Por internet el celular manda pocos cambios por segundo:
// así el volumen sube y baja parejo. Tarda lo mismo que hubo entre los dos últimos pedidos
export function crearRampa(poner) {
  let id = null
  let actual = 0
  let ultimo = 0
  return (desde, hasta) => {
    const ahora = Date.now()
    const dura = Math.min(300, ahora - ultimo)
    const inicio = id ? actual : desde
    ultimo = ahora
    clearInterval(id)
    const paso = () => {
      const t = Math.min(1, (Date.now() - ahora) / dura)
      if (t === 1) { clearInterval(id); id = null }
      poner(actual = t === 1 ? hasta : inicio + (hasta - inicio) * t)
    }
    if (dura < 80) { id = null; return poner(actual = hasta) }
    id = setInterval(paso, 40)
  }
}
