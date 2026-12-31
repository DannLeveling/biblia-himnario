import Icono from './Iconos.jsx'
import { itemCuenta, itemImagen, itemTexto } from './anuncios.js'
import { agregar, listaActual } from './culto.js'

export default function AgregarAnuncio() {
  const agregarImagenes = async () => {
    const nuevas = await window.fondo.agregar(true)
    const ya = listaActual()?.items.filter(i => i.tipo === 'imagen').length ?? 0
    if (nuevas.length) agregar(...nuevas.map((n, i) => itemImagen(n, ya + i + 1)))
  }
  return (
    <div className="agregar-anuncio">
      <button className="btn" onClick={() => agregar(itemTexto())} title="Texto para proyectar: bienvenida, avisos, tema del sermón"><Icono n="letra" t={15} />Texto</button>
      <button className="btn" onClick={agregarImagenes} title="Imágenes para proyectar"><Icono n="imagen" t={15} />Imagen</button>
      <button className="btn" onClick={() => agregar(itemCuenta())} title="Cuenta regresiva antes de empezar"><Icono n="reloj" t={15} />Cuenta</button>
    </div>
  )
}
