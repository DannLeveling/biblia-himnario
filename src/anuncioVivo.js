// Proyectar y cambiar anuncios. Lo que ya está en pantalla cambia al momento, se edite desde la PC o desde el celular
import { conCuenta, escenaAnuncio, finDe, nivelDe } from './anuncios.js'
import { cambiarItem } from './culto.js'
import { abrirProyector, leerPantalla, mostrar } from './pantalla.js'
import { ponerMusica, quitarMusica } from './sonido.js'
import { curva } from './util.js'

export function cambiarAnuncio(d, parte) {
  const nuevo = { ...d, ...parte }
  cambiarItem(d.clave, parte)
  const { escena } = leerPantalla()
  if (escena?.clave !== d.clave) return nuevo
  const cuenta = conCuenta(nuevo)
  const reinicia = ['por', 'minutos', 'hora', 'conCuenta'].some(k => k in parte)
  const f = !cuenta ? null : reinicia || !escena.fin ? finDe(nuevo) : escena.fin
  // La música no cambia lo que se ve
  if (Object.keys(parte).some(k => k !== 'nivel' && k !== 'pista')) mostrar({ ...escenaAnuncio(nuevo, f), clave: d.clave })
  if (cuenta || conCuenta(d)) cuenta && nuevo.musica && f > Date.now() ? ponerMusica(curva(nivelDe(nuevo)), f, nuevo.pista) : quitarMusica()
  return nuevo
}

export function proyectarAnuncio(d) {
  const f = conCuenta(d) ? finDe(d) : null
  mostrar({ ...escenaAnuncio(d, f), clave: d.clave })
  if (f && d.musica && f > Date.now()) ponerMusica(curva(nivelDe(d)), f, d.pista)
  if (!leerPantalla().abierto) abrirProyector()
}
