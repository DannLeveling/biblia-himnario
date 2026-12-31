import { LUGARES } from './anuncios.js'

// Una pantalla en pequeño: se toca dónde va la cuenta regresiva
export default function LugarCuenta({ lugar, cambiar }) {
  return (
    <div className="lugar-cuenta" role="group" aria-label="Dónde va la cuenta regresiva">
      {LUGARES.map(([id, nombre]) => (
        <button key={id} type="button" data-lugar={id} aria-pressed={lugar === id} aria-label={nombre} title={nombre} onClick={() => cambiar(id)}>{id === 'medio' || id === 'debajo' ? nombre : '0:00'}</button>
      ))}
    </div>
  )
}
