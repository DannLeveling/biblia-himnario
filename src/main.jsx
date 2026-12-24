import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'

// Cada ventana carga solo su propio código y estilos
// eslint-disable-next-line react-refresh/only-export-components
const Ventana = window.location.hash === '#proyector'
  ? lazy(() => import('./Proyector.jsx'))
  : lazy(() => import('./App.jsx'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense><Ventana /></Suspense>
  </StrictMode>
)
