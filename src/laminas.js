import { medios } from './util.js'

export const MODOS = [
  ['cantado', 'Cantado', 'Voces y música'],
  ['instrumental', 'Instrumental', 'Solo música'],
  ['acapella', 'A capela', 'Solo voces'],
  ['letra', 'Solo letra', 'Sin audio']
]

export const urlLamina = (imagen) => `${medios.base}lamina/${imagen}`

export const crearLaminas = (himno) => himno.laminas.map((l, clave) => ({ ...l, clave }))

export const escenaDe = (himno, lamina, i) => ({
  tipo: 'lamina',
  registro: i > 0 ? { tipo: 'himno', id: himno.id } : null, // ver solo el título no cuenta como cantado
  texto: lamina.texto,
  imagen: urlLamina(lamina.imagen),
  resumen: `${himno.numero}. ${himno.titulo} · ${lamina.etiqueta}`
})
