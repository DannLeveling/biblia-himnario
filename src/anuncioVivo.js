// Proyectar y cambiar anuncios. Lo que ya está en pantalla cambia al momento, se edite desde la PC o desde el celular
import { conCuenta, escenaAnuncio, finDe, nivelDe } from './anuncios.js'
import { cambiarItem, listaActual } from './culto.js'
import { abrirProyector, actualizar, leerPantalla, mostrar } from './pantalla.js'
import { ponerMusica, quitarMusica } from './sonido.js'
import { curva } from './util.js'

// Si la cuenta está en pausa, la música también. Con el proyector cerrado, los cambios no hacen sonar nada
function ajustarSonido(d, tiempo) {
  if (leerPantalla().abierto) ponerSonido(d, tiempo)
}

function ponerSonido(d, { fin, queda }) {
  if (d.musica && (queda ?? fin - Date.now()) > 0) ponerMusica(curva(nivelDe(d)), queda == null ? fin : null, d.pista)
  else quitarMusica()
}

export function cambiarAnuncio(d, parte) {
  const nuevo = { ...d, ...parte }
  cambiarItem(d.clave, parte)
  const { escena } = leerPantalla()
  if (escena?.clave !== d.clave) return nuevo
  const cuenta = conCuenta(nuevo)
  const reinicia = ['por', 'minutos', 'hora', 'conCuenta'].some(k => k in parte)
  const tiempo = !cuenta ? {} : reinicia || !escena.fin ? { fin: finDe(nuevo) } : { fin: escena.fin, queda: escena.queda }
  // La música no cambia lo que se ve
  if (Object.keys(parte).some(k => k !== 'nivel' && k !== 'pista')) actualizar({ ...escenaAnuncio(nuevo), ...tiempo, clave: d.clave })
  if (cuenta) ajustarSonido(nuevo, tiempo)
  else if (conCuenta(d)) quitarMusica()
  return nuevo
}

export function proyectarAnuncio(d) {
  const f = conCuenta(d) ? finDe(d) : null
  mostrar({ ...escenaAnuncio(d, f), clave: d.clave })
  if (f) ponerSonido(d, { fin: f })
  if (!leerPantalla().abierto) abrirProyector()
}

// ---- La cuenta que está en pantalla: pausarla, seguir, y darle o quitarle segundos. Vale solo para esta vez ----
function ponerTiempo(tiempo) {
  const { escena } = leerPantalla()
  const { queda, ...resto } = escena // eslint-disable-line no-unused-vars
  actualizar({ ...resto, ...tiempo })
  const d = listaActual()?.items.find(i => i.clave === escena.clave)
  if (d) ajustarSonido(d, tiempo)
}

export function pausarCuenta(si) {
  const { escena } = leerPantalla()
  if (!escena?.fin || si === (escena.queda != null)) return
  const queda = escena.queda ?? escena.fin - Date.now()
  if (queda <= 0) return
  ponerTiempo(si ? { fin: escena.fin, queda } : { fin: Date.now() + queda })
}

export function sumarTiempo(seg) {
  const { escena } = leerPantalla()
  if (!escena?.fin || !Number.isFinite(seg)) return
  const nueva = Math.min(24 * 3600000, Math.max(0, Math.max(0, escena.queda ?? escena.fin - Date.now()) + seg * 1000))
  ponerTiempo({ fin: Date.now() + nueva, ...(escena.queda != null && nueva > 0 && { queda: nueva }) })
}
