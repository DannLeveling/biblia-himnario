# Biblia e Himnario

App de escritorio (Electron + React) para proyectar la Biblia y los 613 himnos, con listas para preparar el orden del culto, anuncios, cuenta regresiva y una app para manejar todo desde el celular.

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
El icono del celular, arriba a la derecha, muestra un código QR. Al escanearlo, el celular abre `movil.html` (código en `src/movil/`), que entrega la propia PC (puerto 8642); no hay que instalar nada. Funciona desde cualquier red con un túnel gratuito de Cloudflare (`internet.js`), cuya dirección cambia cada vez que se abre la app, o por el mismo wifi si no hay internet. Antes de generar el instalador, `puente/` debe tener [cloudflared.exe](https://github.com/cloudflare/cloudflared/releases) (la versión windows-amd64) y su licencia. Desde ahí se manejan himnos, Biblia, culto, anuncios y proyector.

`remoto.js` solo da datos a quien tenga la clave del código. Las órdenes llegan a la ventana de la app por `src/ordenes.js` (`useOrden` las atiende y `publicar` cuenta el estado).

## Versiones de la Biblia
La app trae la Reina-Valera 1909 (dominio público). En Opciones se pueden agregar otras desde un JSON (`[{ "chapters": [["versículo", …]] }]`, 66 libros en orden) o un TXT en formato VPL. Usa solo textos con permiso.

## Carpetas
- `audio/himnos/{cantado,instrumental,acapella}/NNN.mp3`: audios por número de himno
- `laminas/NNN_MM.webp`: diapositivas de cada himno, sacadas del PowerPoint
- `database/iglesia.db`: Biblia, letras (para buscar) y tiempos de cada lámina (tabla `laminas`)
- `fondos/`: imágenes de fondo de la Biblia

Los tiempos se guardan sobre la versión cantada; `audio_pistas.desfase` corrige las otras dos.
