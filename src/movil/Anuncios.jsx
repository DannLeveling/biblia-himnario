import { useState } from 'react'
import Icono from '../Iconos.jsx'
import { pedir, subirFoto } from './conexion.js'

const FORMAS = [['texto', 'Texto', 'letra'], ['cuenta', 'Cuenta regresiva', 'reloj'], ['imagen', 'Foto', 'imagen']]

export default function Anuncios() {
  const [forma, setForma] = useState('texto')
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [minutos, setMinutos] = useState(5)
  const [musica, setMusica] = useState(true)
  const [aviso, setAviso] = useState('')

  const mandar = async (item, proyectar) => {
    const ok = await pedir('culto-agregar', { ...item, proyectar })
    setAviso(ok ? (proyectar ? 'Ya está en la pantalla y en la lista del culto.' : 'Guardado en la lista del culto.') : 'No llegó a la computadora. Intenta otra vez.')
    return ok
  }
  const foto = async (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    setAviso('Enviando la foto')
    try {
      const imagen = await subirFoto(archivo)
      await mandar({ que: 'imagen', imagen }, true)
    } catch {
      setAviso('No se pudo usar esa foto. Prueba con otra.')
    }
  }
  const lleno = titulo.trim() || texto.trim()
  const deTexto = { que: 'texto', titulo: titulo.trim(), texto: texto.trim() }

  return (
    <>
      <div className="fichas" role="group" aria-label="Qué proyectar">
        {FORMAS.map(([id, nombre, icono]) => <button key={id} aria-pressed={forma === id} onClick={() => { setForma(id); setAviso('') }}><Icono n={icono} t={17} />{nombre}</button>)}
      </div>
      <div className="lista ajustes">
        {forma === 'texto' && (
          <>
            <input type="text" placeholder="Título, por ejemplo: Bienvenidos" aria-label="Título" value={titulo} onChange={e => setTitulo(e.target.value)} />
            <textarea rows="4" placeholder="Texto (opcional)" aria-label="Texto" value={texto} onChange={e => setTexto(e.target.value)} />
            <div className="botones">
              <button className="btn principal" disabled={!lleno} onClick={() => mandar(deTexto, true)}><Icono n="pantalla" />Proyectar</button>
              <button className="btn" disabled={!lleno} onClick={() => mandar(deTexto, false)}><Icono n="mas" />Guardar para después</button>
              <button className="btn" disabled={!lleno} onClick={() => { setTitulo(''); setTexto(''); setAviso('') }}>Borrar texto</button>
            </div>
          </>
        )}
        {forma === 'cuenta' && (
          <>
            <h2>¿En cuántos minutos empieza?</h2>
            <div className="cuadros minutos">{[1, 3, 5, 10, 15, 20, 30].map(m => <button key={m} aria-pressed={minutos === m} onClick={() => setMinutos(m)}>{m}</button>)}</div>
            <label className="opcion"><input type="checkbox" checked={musica} onChange={e => setMusica(e.target.checked)} />Con música suave de himnos</label>
            <div className="botones"><button className="btn principal" onClick={() => mandar({ que: 'cuenta', minutos, musica }, true)}><Icono n="pantalla" />Empezar</button></div>
          </>
        )}
        {forma === 'imagen' && (
          <>
            <p>Elige una foto del celular o toma una nueva. Se proyecta apenas llega.</p>
            <label className="btn principal elegir-foto"><Icono n="imagen" />Elegir foto<input type="file" accept="image/*" onChange={foto} /></label>
          </>
        )}
        {aviso && <p className="aviso-envio" role="status">{aviso}</p>}
      </div>
    </>
  )
}
