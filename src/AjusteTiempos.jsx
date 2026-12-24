import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Icono from './Iconos.jsx'
import { urlLamina } from './laminas.js'
import { estaEditando, formatoTiempo } from './util.js'

const redondear = (t) => Math.max(0, Math.round(t * 100) / 100)

export default function AjusteTiempos({ laminas, sonando, reloj, buscar, reproducir, alGuardar, alCancelar }) {
  const [filas, setFilas] = useState(laminas)
  const [actual, setActual] = useState(0) // la que está sonando ahora
  const [siguiente, setSiguiente] = useState(null) // la próxima a marcar en vivo
  const clave = useRef(laminas.length)

  const mover = (i, inicio) => setFilas(fs => fs.map((f, j) => (j === i ? { ...f, inicio: redondear(inicio) } : f)))
  const mal = (i) => i > 0 && filas[i].inicio <= filas[i - 1].inicio

  const seguir = useEffectEvent(() => {
    const t = reloj() + 0.05
    setActual(filas.findLastIndex(f => f.inicio <= t))
  })
  useEffect(() => {
    if (!sonando) return
    const id = setInterval(seguir, 150)
    return () => clearInterval(id)
  }, [sonando])

  const marcar = () => {
    if (siguiente === null) return
    mover(siguiente, reloj())
    setSiguiente(siguiente + 1 < filas.length ? siguiente + 1 : null)
  }

  const alPulsar = useEffectEvent((e) => {
    if (e.key.toLowerCase() === 'm' && !e.repeat && !estaEditando(e.target)) marcar()
  })
  useEffect(() => {
    const fn = (e) => alPulsar(e)
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])

  const hayError = filas.some((_, i) => mal(i))

  return (
    <section className="ajuste">
      <div className="ajuste-cabeza">
        <p className="crece">
          {siguiente === null
            ? 'Corrige una fila con los botones, o vuelve a marcar todo mientras suena.'
            : <>Pulsa <kbd>M</kbd> justo antes de que empiece: <strong>{filas[siguiente].etiqueta}</strong></>}
        </p>
        {siguiente === null
          ? (
            <button className="btn" onClick={() => {
              setSiguiente(1)
              buscar(0)
              reproducir()
            }}><Icono n="reproducir" />Marcar en vivo</button>
            )
          : <button className="btn principal" onClick={marcar}><Icono n="marcar" />Marcar (M)</button>}
        <button className="btn" onClick={alCancelar}>Cancelar</button>
        <button
          className="btn principal" disabled={hayError}
          onClick={() => alGuardar(filas.map(({ tipo, etiqueta, texto, imagen, inicio }) => ({ tipo, etiqueta, texto, imagen, inicio })))}
        >Guardar tiempos</button>
      </div>
      {hayError && <p className="nota error">Las filas en rojo empiezan antes que la anterior. Corrígelas para poder guardar.</p>}

      <ol>
        {filas.map((f, i) => (
          <li key={f.clave} className={mal(i) ? 'mal' : ''} aria-current={i === actual || undefined} data-siguiente={i === siguiente || undefined}>
            <img src={urlLamina(f.imagen)} alt="" loading="lazy" />
            <strong>{f.etiqueta}</strong>
            <span className="crece recorte">{f.texto}</span>
            {i > 0 && (
              <>
                <button className="btn icono" onClick={() => mover(i, f.inicio - 0.5)} aria-label="Medio segundo antes" title="Medio segundo antes"><Icono n="menos" t={16} /></button>
                <span className="tiempo">{formatoTiempo(f.inicio, true)}</span>
                <button className="btn icono" onClick={() => mover(i, f.inicio + 0.5)} aria-label="Medio segundo después" title="Medio segundo después"><Icono n="mas" t={16} /></button>
                <button className="btn" onClick={() => mover(i, reloj())} title="Usar el punto en que va el audio">Fijar aquí</button>
              </>
            )}
            <button className="btn icono" onClick={() => { buscar(f.inicio); reproducir() }} aria-label="Escuchar desde aquí" title="Escuchar desde aquí"><Icono n="reproducir" t={16} /></button>
            {f.tipo === 'estrofa' || f.tipo === 'coro'
              ? (
                <>
                  <button
                    className="btn icono" aria-label="Repetir esta diapositiva" title="Repetir esta diapositiva después"
                    onClick={() => setFilas(fs => fs.toSpliced(i + 1, 0, { ...f, clave: clave.current++, inicio: redondear(f.inicio + 1) }))}
                  ><Icono n="copiar" t={16} /></button>
                  <button
                    className="btn icono" aria-label="Quitar esta diapositiva" title="Quitar esta diapositiva"
                    onClick={() => { setFilas(fs => fs.toSpliced(i, 1)); setSiguiente(null) }}
                  ><Icono n="borrar" t={16} /></button>
                </>
                )
              : <span className="hueco" />}
          </li>
        ))}
      </ol>
    </section>
  )
}
