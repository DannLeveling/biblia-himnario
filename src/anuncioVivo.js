// Proyectar y cambiar anuncios. Lo que ya está en pantalla cambia al momento, se edite desde la PC o desde el celular
import { escenaAnuncio, finDe, nivelDe } from './anuncios.js'
import { cambiarItem } from './culto.js'
import { abrirProyector, leerPantalla, mostrar } from './pantalla.js'
import { ponerMusica, quitarMusica } from './sonido.js'
import { curva } from './util.js'

export function cambiarAnuncio(d, parte) {
  const nuevo = { ...d, ...parte }
  cambiarItem(d.clave, parte)
  const { escena } = leerPantalla()
  if (escena?.clave !== d.clave) return nuevo
  const { fin } = escena
  const f = d.tipo === 'cuenta' && ('por' in parte || 'minutos' in parte || 'hora' in parte) ? finDe(nuevo) : fin
  // El volumen no cambia lo que se ve
  if (Object.keys(parte).some(k => k !== 'nivel')) mostrar({ ...escenaAnuncio(nuevo, f), clave: d.clave })
  if (d.tipo === 'cuenta') nuevo.musica && f > Date.now() ? ponerMusica(curva(nivelDe(nuevo)), f) : quitarMusica()
  return nuevo
}

export function proyectarAnuncio(d) {
  const f = d.tipo === 'cuenta' ? finDe(d) : null
  mostrar({ ...escenaAnuncio(d, f), clave: d.clave })
  if (f && d.musica && f > Date.now()) ponerMusica(curva(nivelDe(d)), f)
  if (!leerPantalla().abierto) abrirProyector()
}
