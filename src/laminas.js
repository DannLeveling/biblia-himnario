export const MODOS = [
  ['cantado', 'Cantado', 'Voces y música'],
  ['instrumental', 'Instrumental', 'Solo música'],
  ['acapella', 'A capela', 'Solo voces'],
  ['letra', 'Solo letra', 'Sin audio']
]

export const urlLamina = (imagen) => `media://lamina/${imagen}`

export const crearLaminas = (himno) => himno.laminas.map((l, clave) => ({ ...l, clave }))

export const escenaDe = (himno, lamina) => ({
  tipo: 'lamina',
  imagen: urlLamina(lamina.imagen),
  resumen: `${himno.numero}. ${himno.titulo} · ${lamina.etiqueta}`
})
