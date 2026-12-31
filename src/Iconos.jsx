const TRAZOS = {
  biblia: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  himno: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  buscar: 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  pantalla: 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 21h8M12 17v4',
  negro: 'M2 2l20 20M17 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 .8-1.6M8 3h12a2 2 0 0 1 2 2v10a2 2 0 0 1-.6 1.4M8 21h8M12 17v4',
  imagen: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21',
  cerrar: 'M18 6L6 18M6 6l12 12',
  volver: 'M19 12H5M12 19l-7-7 7-7',
  anterior: 'M15 18l-6-6 6-6',
  siguiente: 'M9 18l6-6-6-6',
  cantado: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  instrumental: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM9 14v6M15 14v6M8 4v9a1 1 0 0 0 1 1 1 1 0 0 0 1-1V4M14 4v9a1 1 0 0 0 1 1 1 1 0 0 0 1-1V4',
  acapella: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3',
  letra: 'M4 6h16M4 12h16M4 18h10',
  culto: 'M9 5h12M9 12h12M9 19h12M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  nota: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  lapiz: 'M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z',
  subir: 'M18 15l-6-6-6 6',
  bajar: 'M6 9l6 6 6-6',
  bajada: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  estrella: 'M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z',
  desvanecer: 'M4 5v14M8 8v8M12 10v4M16 11.3v1.4M20 12h.01',
  opciones: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3M15 4v4M9 10v4M15 16v4',
  abrir: 'M4 20h15l3-9H7zM4 20V5a1 1 0 0 1 1-1h5l2 3h7a1 1 0 0 1 1 1v3',
  enviar: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7',
  celular: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
  completa: 'M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M8 21H4a1 1 0 0 1-1-1v-4M16 21h4a1 1 0 0 0 1-1v-4',
  retroceso: 'M21 5H9l-7 7 7 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1zM18 9l-6 6M12 9l6 6',
  letraA: 'M4 19L10 5h1l6 14M6 14.5h9M18 8h4M20 6v4',
  centrado: 'M4 6h16M7 12h10M5 18h14',
  reloj: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM12 6v6l4 2',
  volumen: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  volumenBajo: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7',
  silencio: 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6',
  enlace: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  copiar: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2',
  borrar: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  marcar: 'M20 6L9 17l-5-5',
  menos: 'M5 12h14',
  mas: 'M5 12h14M12 5v14',
  video: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 9l5 3-5 3z',
  repetir: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  atras10: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M9 10v5M12.5 11.2v2.6a1.4 1.4 0 0 0 2.8 0v-2.6a1.4 1.4 0 0 0-2.8 0z',
  adelante10: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5M9 10v5M12.5 11.2v2.6a1.4 1.4 0 0 0 2.8 0v-2.6a1.4 1.4 0 0 0-2.8 0z',
  rango: 'M8 6h13M8 12h13M8 18h13M3 5v14'
}
const RELLENOS = {
  reproducir: 'M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z',
  estrellaLlena: 'M12 1.8l3.1 6.4 7 1-5.1 4.9 1.2 7L12 17.8l-6.2 3.3 1.2-7L1.9 9.2l7-1z',
  pausa: 'M7 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z'
}

export default function Icono({ n, t = 18 }) {
  const relleno = RELLENOS[n]
  return (
    <svg
      width={t} height={t} viewBox="0 0 24 24" aria-hidden="true"
      fill={relleno ? 'currentColor' : 'none'}
      stroke={relleno ? 'none' : 'currentColor'}
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
    >
      <path d={relleno ?? TRAZOS[n]} />
    </svg>
  )
}
