# Vulcania · Catálogo de juegos de mesa

Catálogo móvil para consultar en la tienda mediante QR. El proyecto es estático y no requiere dependencias, compilación, registro ni una clave de Google.

## Arranque local

Desde esta carpeta, ejecuta `node serve.mjs` y abre `http://localhost:4173`. Usa Node.js 18 o posterior. El servidor escucha solo en el equipo local.

El proyecto incluye seis juegos reales de muestra con portadas y materiales de sus editoriales. Las primeras tres fichas conservan los vídeos de prueba que se usaron para verificar el reproductor. Para que los clientes puedan abrirlo desde un QR, publica los archivos estáticos en un alojamiento HTTPS y enlaza el QR a la URL pública.

## Fuentes del catálogo de muestra

- [Catan](https://www.catan.com/catan) y [Carcassonne](https://www.hans-im-glueck.de/en/game/carcassonne/). Las imágenes de Carcassonne también provienen de [Asmodee](https://store.asmodee.com/collections/family-games/products/carcassonne).
- [Azul](https://www.asmodee.es/product/azul/), [Dixit Classic](https://www.asmodee.es/product/dixit-classic/) y [Dobble](https://www.asmodee.es/product/dobble/).
- [Virus!](https://tranjisgames.com/shop/trg-001virnew-virus-ean-nuevo-2440).

## Conectar Google Sheets

1. Crea una pestaña con las columnas de la tabla. Usa **Archivo → Compartir → Publicar en la web**, elige solo la pestaña del catálogo y selecciona **CSV**.
2. Pega la URL CSV publicada en `sheetCsvUrl`, en `config.js`. Comprueba que esa dirección devuelve el CSV sin iniciar sesión y permite que el navegador lo lea desde el dominio publicado. Si el alojamiento usa un proxy para el CSV, configura en su lugar la ruta de ese proxy.
3. Abre una ficha desde la URL pública y comprueba las fotos y el vídeo como visitante sin cuenta.

| Columna | Contenido |
| --- | --- |
| `id` | Identificador único y estable, por ejemplo `caldera`. La ficha se puede compartir como `/#juego/caldera`. |
| `nombre` | Nombre del juego. |
| `categoria` | Categoría visible. |
| `jugadores_min`, `jugadores_max` | Enteros positivos. Escribe el mismo número para juegos con una cantidad fija de jugadores. |
| `duracion` | Minutos, como entero positivo. |
| `edad` | Edad mínima recomendada, como entero positivo. |
| `dificultad` | Etiqueta de dificultad, por ejemplo Fácil, Media o Alta. |
| `descripcion` | Descripción de la ficha. Opcional. |
| `portada` | Enlace compartido de una imagen en Drive o URL directa de la portada. Opcional. |
| `galeria` | Enlaces a archivos de imagen en Drive o URLs directas, separados por `|` o por un salto de línea dentro de la celda. Opcional. |
| `Video` | Enlace de Google Drive del tipo `https://drive.google.com/file/d/ID/view`. Opcional. También se admite un ID y, en hojas existentes, la columna `video_drive`. |

En Drive, comparte cada foto y vídeo con **cualquier persona con el enlace** como lector. Pega en la hoja la URL completa de cada archivo, incluida la clave de recurso si aparece. El CSV usa el texto de la celda, así que pega la URL visible en lugar de un texto como «Ver foto». Para las portadas y la galería, el catálogo solicita miniaturas de Drive y muestra un marcador si la imagen no está disponible. La vista previa se prepara al acercarse a la sección de vídeo. La reproducción comienza al tocar el botón del reproductor. Si el archivo no se puede ver sin cuenta, no lo publiques en la columna `Video` hasta habilitar el acceso. Comprueba cada enlace en una ventana privada. Drive controla la reproducción y la pantalla completa, y puede limitar la reproducción de visitantes sin sesión.

## Vídeo en Vercel

El alojamiento sirve la aplicación estática. El navegador abre el reproductor de Google Drive directamente mediante un iframe responsive, con más altura en móvil para dejar espacio a los controles. Los MP4 se quedan en Drive y la transferencia del archivo de vídeo va de Google al dispositivo del cliente. Una vez conectada la hoja, sustituir un vídeo consiste en actualizar su URL en la columna `Video`. El cambio se recoge en la siguiente consulta del catálogo y no requiere un despliegue.

La hoja se vuelve a consultar al abrir o recargar la web cuando ha caducado la caché local de 15 minutos. Si falla la consulta, se muestra la última copia disponible. Si es la primera visita, se muestra el catálogo de muestra con un aviso en el pie. Conviene servir las fotos desde el mismo alojamiento o desde un CDN y usar archivos WebP, AVIF o JPEG de tamaño moderado.