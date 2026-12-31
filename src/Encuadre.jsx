import { useCallback, useEffect, useEffectEvent, useRef } from 'react'
import Foto from './Foto.jsx'
import Icono from './Iconos.jsx'
import { ENTERA, Z_MAX, acercar, encuadrar } from './encuadre.js'

// La imagen se acerca y se mueve como en una app de fotos: rueda, dos dedos o doble toque, y arrastrando
export default function Encuadre({ imagen, vista = ENTERA, cambiar }) {
  const caja = useRef(null)
  const medida = useRef(null)
  const actual = useRef(vista) // entre dos dibujos pueden llegar varios movimientos
  const dedos = useRef(new Map())
  const toque = useRef({ hora: 0, x: 0, y: 0, movido: false })
  useEffect(() => { if (!dedos.current.size) actual.current = vista }, [vista])
  const alMedir = useCallback(m => { medida.current = m }, [])

  const poner = (v) => {
    actual.current = v
    cambiar(v)
  }
  const zoom = (factor, px = 0, py = 0) => {
    const m = medida.current
    if (m) poner(acercar(actual.current, factor, px, py, m.prop, m.W, m.H))
  }
  const alCentro = (x, y) => {
    const r = caja.current.getBoundingClientRect()
    return [x - r.left - r.width / 2, y - r.top - r.height / 2]
  }
  // React no deja frenar la rueda: sin esto también se movería la página
  const alGirar = useEffectEvent((e) => {
    e.preventDefault()
    zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.002)), ...alCentro(e.clientX, e.clientY))
  })
  useEffect(() => {
    const el = caja.current
    const fn = (e) => alGirar(e)
    el.addEventListener('wheel', fn, { passive: false })
    return () => el.removeEventListener('wheel', fn)
  }, [])

  const medio = () => {
    const [a, b = a] = [...dedos.current.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, lejos: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const bajar = (e) => {
    if (e.button || e.target.closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    toque.current.movido = dedos.current.size > 1
    toque.current.inicio = { x: e.clientX, y: e.clientY }
  }
  const mover = (e) => {
    const m = medida.current
    if (!dedos.current.has(e.pointerId) || !m) return
    const antes = medio()
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const ahora = medio()
    const { inicio } = toque.current
    if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 8) toque.current.movido = true
    if (!toque.current.movido) return
    let v = actual.current
    if (antes.lejos && ahora.lejos) v = acercar(v, ahora.lejos / antes.lejos, ...alCentro(ahora.x, ahora.y), m.prop, m.W, m.H)
    const c = encuadrar(v, m.prop, m.W, m.H)
    const { z, x, y } = encuadrar({ z: c.z, x: c.x - (ahora.x - antes.x) / (c.ancho * c.z), y: c.y - (ahora.y - antes.y) / (c.alto * c.z) }, m.prop, m.W, m.H)
    poner({ z, x, y })
  }
  const soltar = (e) => {
    if (!dedos.current.delete(e.pointerId) || dedos.current.size) return
    const t = toque.current
    if (t.movido || e.type === 'pointercancel') { t.hora = 0; return }
    if (Date.now() - t.hora < 320 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 40) {
      t.hora = 0
      if (actual.current.z > 1.01) poner(ENTERA)
      else zoom(2.5, ...alCentro(e.clientX, e.clientY))
    } else Object.assign(t, { hora: Date.now(), x: e.clientX, y: e.clientY })
  }

  return (
    <div className="encuadre" ref={caja} data-cerca={vista.z > 1.01 || undefined} onPointerDown={bajar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
      <Foto imagen={imagen} vista={vista} alMedir={alMedir} />
      <div className="encuadre-botones" role="group" aria-label="Acercar la imagen">
        <button type="button" disabled={vista.z <= 1} onClick={() => zoom(1 / 1.4)} aria-label="Alejar" title="Alejar"><Icono n="menos" /></button>
        <button type="button" disabled={vista.z <= 1} onClick={() => poner(ENTERA)} aria-label="Ver entera" title="Ver entera">{Math.round(vista.z * 100)}%</button>
        <button type="button" disabled={vista.z >= Z_MAX} onClick={() => zoom(1.4)} aria-label="Acercar" title="Acercar"><Icono n="mas" /></button>
      </div>
    </div>
  )
}
