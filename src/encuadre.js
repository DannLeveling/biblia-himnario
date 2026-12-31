// Acercar y mover una imagen. `vista`: { z, x, y }; z es cuánto se acerca (1: se ve entera)
// y x, y el punto de la imagen, de 0 a 1, que queda al centro de la pantalla
export const ENTERA = { z: 1, x: 0.5, y: 0.5 }
export const Z_MAX = 8

// `prop` es ancho entre alto de la imagen; el marco mide W x H. Los bordes de la imagen no entran al marco
export function encuadrar(vista, prop, W, H) {
  const z = Math.min(Z_MAX, Math.max(1, vista.z))
  const ancho = Math.min(W, H * prop)
  const alto = ancho / prop
  const eje = (centro, lado, marco) => {
    const margen = marco / (2 * lado * z)
    return margen >= 0.5 ? 0.5 : Math.min(1 - margen, Math.max(margen, centro))
  }
  return { z, ancho, alto, x: eje(vista.x, ancho, W), y: eje(vista.y, alto, H) }
}

// Acerca dejando quieto lo que está bajo el dedo o el mouse. px, py: distancia al centro del marco
export function acercar(vista, factor, px, py, prop, W, H) {
  const a = encuadrar(vista, prop, W, H)
  const z = Math.min(Z_MAX, Math.max(1, a.z * factor))
  const quieto = (centro, p, lado) => centro + p / (lado * a.z) - p / (lado * z)
  const b = encuadrar({ z, x: quieto(a.x, px, a.ancho), y: quieto(a.y, py, a.alto) }, prop, W, H)
  return { z: b.z, x: b.x, y: b.y }
}
