# Vulcania · Catálogo de juegos de mesa

Catálogo móvil para consultar en la tienda mediante QR. El proyecto es estático y no requiere dependencias, compilación, registro ni una clave de Google.

## Arranque local

Desde esta carpeta, ejecuta `node serve.mjs` y abre `http://localhost:4173`. Usa Node.js 18 o posterior. El servidor escucha solo en el equipo local.

## Editar el catálogo

El catálogo consulta la pestaña Recursos del Excel de Vulcania guardado en Drive. Para cambiar una ficha, edita ese archivo o reemplaza sus bytes manteniendo el mismo enlace. La URL en `config.js` exporta como CSV la pestaña `Recursos` por su identificador (`gid`). El Excel debe estar compartido como lector para cualquier persona con el enlace. Cada ficha usa el identificador estable de su fila.
| Columna | Contenido |
| --- | --- |
| `id` | Identificador único y estable, por ejemplo `patchwork`. La ficha se puede compartir como `/#juego/patchwork`. |
| `nombre` | Nombre del juego. |
| `categoria` | Categoría visible. |
| `jugadores_min`, `jugadores_max` | Enteros positivos. Escribe el mismo número para juegos con una cantidad fija de jugadores. |
| `duracion`, `duracion_max` | Minutos mínimos y máximos. Para una duración fija, deja vacía la segunda columna. |
| `edad` | Edad mínima recomendada, como entero positivo. |
| `dificultad` | Etiqueta de dificultad, por ejemplo Fácil, Media o Alta. |
| `descripcion` | Descripción de la ficha. Opcional. |
| `portada` | Enlace compartido de una imagen en Drive o URL directa de la portada. Opcional. |
| `galeria_1`, `galeria_2`, `galeria_3` | Un enlace de imagen por columna, en el orden en que se verá en la ficha. Las hojas anteriores pueden seguir usando `galeria` con sus enlaces separados por `|` o saltos de línea. |
| `Video` | Enlace de Google Drive del tipo `https://drive.google.com/file/d/ID/view`. Opcional. También se admite un ID y, en hojas existentes, la columna `video_drive`. |

En Drive, comparte cada foto y vídeo con **cualquier persona con el enlace** como lector. Pega en la hoja la URL completa de cada archivo, incluida la clave de recurso si aparece. El CSV usa el texto de la celda, así que pega la URL visible en lugar de un texto como «Ver foto». Para las portadas y la galería, el catálogo solicita miniaturas de Drive y muestra un marcador si la imagen no está disponible. La vista previa se prepara al acercarse a la sección de vídeo. La reproducción comienza al tocar el botón del reproductor. Si el archivo no se puede ver sin cuenta, no lo publiques en la columna `Video` hasta habilitar el acceso. Comprueba cada enlace en una ventana privada. Drive controla la reproducción y la pantalla completa, y puede limitar la reproducción de visitantes sin sesión.

## Vídeo en Vercel

El alojamiento sirve la aplicación estática. El navegador abre el reproductor de Google Drive directamente mediante un iframe responsive, con más altura en móvil para dejar espacio a los controles. Los MP4 se quedan en Drive y la transferencia del archivo de vídeo va de Google al dispositivo del cliente. Para sustituir un vídeo, actualiza su URL en la columna `Video`. El cambio se recoge en la siguiente consulta del catálogo y no requiere un despliegue.

La hoja se vuelve a consultar al abrir o recargar la web cuando ha caducado la caché local de 5 minutos. Si falla la consulta, se muestra la última copia disponible. Si es la primera visita o la caché no está disponible, se usa la copia de respaldo en `catalogo.csv`, exportada desde el mismo Excel. Conviene servir las fotos desde el mismo alojamiento o desde un CDN y usar archivos WebP, AVIF o JPEG de tamaño moderado.
