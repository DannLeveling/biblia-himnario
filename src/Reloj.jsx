import { useEffect, useState } from 'react'

// Lo que falta para `fin`. En pausa se queda en `queda`; antes de empezar se ve `muestra` (milisegundos)
export default function Reloj({ fin, queda, muestra = 0 }) {
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => {
    if (!fin) return
    const id = setInterval(() => setAhora(Date.now()), 200)
    return () => clearInterval(id)
  }, [fin])
  const s = Math.max(0, Math.ceil((queda ?? (fin ? fin - ahora : muestra)) / 1000))
  const dos = (n) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return <strong className="reloj" data-pausa={queda != null || undefined}>{h > 0 && `${h}:`}{h > 0 ? dos(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:{dos(s % 60)}</strong>
}
