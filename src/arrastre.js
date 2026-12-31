import { useRef, useState } from 'react'

const PAUSA = 60

// Manda los cambios de una barra mientras se mueve: de a uno, en orden y saltando los que ya quedaron viejos.
// Si son partes de algo ({ titulo }, { fondo }), se juntan las que esperan.
// Devuelve el valor que marca el dedo hasta que la PC confirma, y la función para moverlo
export function useArrastre(mandar) {
  const [local, setLocal] = useState(null)
  const envio = useRef({ pendiente: null, enCurso: false, fin: null })
  const mover = async (valor) => {
    const e = envio.current
    setLocal(valor)
    clearTimeout(e.fin)
    e.pendiente = { valor: typeof valor === 'object' ? { ...e.pendiente?.valor, ...valor } : valor }
    if (e.enCurso) return
    e.enCurso = true
    while (e.pendiente) {
      const v = e.pendiente.valor
      e.pendiente = null
      await mandar(v)
      await new Promise(resolve => setTimeout(resolve, PAUSA))
    }
    e.enCurso = false
    e.fin = setTimeout(() => setLocal(null), 700)
  }
  return [local, mover]
}
