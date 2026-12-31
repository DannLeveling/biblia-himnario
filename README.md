# Biblia e Himnario

App de escritorio (Electron + React) para proyectar la Biblia y los 613 himnos, con listas para preparar el orden del culto, videos, anuncios, cuenta regresiva y una app para manejar todo desde el celular.

| Comando | Para qué |
|---|---|
| `npm start` | Compila y abre la app |
| `npm run abrir` | La abre sin volver a compilar |
| `npm run dev` | Modo desarrollo, con recarga al guardar |
| `npm run lint` | Revisa el código |
| `npm run instalador` | Crea en `instalador/` el instalador y la carpeta `contenido` |
| `npm run version:nueva` | Sube el número de versión y crea el instalador |

## Instalar en otra computadora
Copia a una memoria USB `Instalar-Biblia-e-Himnario-X.Y.Z.exe` y la carpeta `contenido`, juntos, y ejecuta el instalador desde ahí. La primera vez la app copia los himnos y la Biblia a `%LOCALAPPDATA%\BibliaHimnario`.

## Publicar una actualización
1. Guarda los cambios: `git add -A` y `git commit -m "Qué cambió"`.
2. `npm run version:nueva`: sube el número de versión, lo envía a GitHub y crea el instalador.
3. En GitHub, crea un *release* con esa etiqueta y sube desde `instalador/` el `.exe`, el `.exe.blockmap` y `latest.yml`.

Las apps instaladas se actualizan solas. Los audios, las láminas, la base y los fondos no se publican ni se tocan al actualizar.

`recursos/publicar.yml` automatiza el paso 3 si se coloca en `.github/workflows/`; el token de git necesita el permiso `workflow`.

## Teclas
Flechas o control de presentaciones: diapositiva anterior/siguiente. Espacio: reproducir/pausar. B: pantalla en negro. N: lo que sigue en la lista del culto. Esc: cerrar el proyector.

## Pasar datos a otra computadora
En Opciones, «Guardar copia» crea un archivo `.himnario` con los tiempos corregidos, las listas y los favoritos; «Abrir copia» lo importa en la otra. El botón «Enviar» de una lista guarda solo esa lista.

## App del celular
El icono del celular, arriba a la derecha, muestra un código QR. Al escanearlo, el celular abre `movil.html` (código en `src/movil/`), que entrega la propia PC (puerto 8642); no hay que instalar nada. Funciona desde cualquier red por un puente propio en Cloudflare (la app se conecta con `internet.js`; `nube/` se publica con `npx wrangler deploy` y su dirección pública, `nube/pagina/`, con `npx wrangler pages deploy --branch main`), con una dirección fija por computadora, o por el mismo wifi si no hay internet. Desde ahí se maneja lo mismo que en la PC, salvo ajustar tiempos, guardar copias y agregar versiones de la Biblia.

Al agregar una función en la PC, agrégala también en el celular: las órdenes van con `pedir` y `useOrden`, y las consultas con `datos` y `compartir` (en `main.js`).

`remoto.js` solo da datos a quien tenga la clave del código. Las órdenes llegan a la ventana de la app por `src/ordenes.js` (`useOrden` las atiende y `publicar` cuenta el estado).

## Videos
La sección Videos (`videos.js`, `src/Videos.jsx`, `src/VideoProyectado.jsx`) proyecta YouTube y archivos propios; los controles solo están en la ventana principal y en el celular.
- **Probad y Ved** se descarga solo de la página oficial de adventistas.org, donde cada archivo trae su fecha, y se borra al pasar el sábado.
- **Adoración Infantil** se encuentra por el canal de YouTube y se ve por internet; se puede usar un archivo propio, que también se borra al pasar el sábado.
- Buscar y abrir listas (`explorar` en `videos.js`) lee las páginas públicas de YouTube; si YouTube las cambia, hay que ajustar `leerResultados` y `abrirLista`.
- La vista en vivo copia la ventana del proyector: `src/EnVivo.jsx` en la PC (30 cuadros por segundo) y `src/movil/Directo.jsx` en el celular. Por el mismo wifi es video directo (WebRTC, `src/captura.js`), con fotos seguidas de `/vista` como respaldo; por internet, una sola foto para no gastar el límite del puente.
- El celular sube videos por partes a `/video`; lo que quede a medias se borra al día siguiente.
- `public/paisajes/`: fondos que vienen con la app, de uso libre (ver `CREDITOS.txt`).
- YouTube no se descarga: se usa su reproductor oficial; `LIMPIEZA` (en `videos.js`) le quita botones y anuncios en el proyector.

## Versiones de la Biblia
La app trae la Reina-Valera 1909 (dominio público). En Opciones se pueden agregar otras desde un JSON (`[{ "chapters": [["versículo", …]] }]`, 66 libros en orden) o un TXT en formato VPL. Usa solo textos con permiso.

## Carpetas
- `audio/himnos/{cantado,instrumental,acapella}/NNN.mp3`: audios por número de himno
- `laminas/NNN_MM.webp`: diapositivas de cada himno, sacadas del PowerPoint
- `database/iglesia.db`: Biblia, letras (para buscar) y tiempos de cada lámina (tabla `laminas`)
- `musica/`: audios propios para la cuenta regresiva
- `fondos/`: imágenes de fondo de la Biblia
- `videos/`: videos descargados o agregados

Los tiempos se guardan sobre la versión cantada; `audio_pistas.desfase` corrige las otras dos.
