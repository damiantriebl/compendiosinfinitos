"""De la salida del modelo a la lámina que se guarda: 832×1248 en WebP.

MAI devuelve PNG y Gemini JPEG o PNG; un PNG a este tamaño pesa 1-2 MB, y en WebP calidad 85 queda en 100-200 KB.
Si la imagen llega con otra proporción (el endpoint de edición no documenta el tamaño de salida), se encaja en 2:3
**sin recortar**: un recorte podría cortar la cabeza o los pies de una figura de cuerpo entero. El relleno toma el
color del fondo de la propia imagen, que la dirección de arte pide liso.

De la lámina sale también el busto: el recorte cuadrado de la cabeza que la biblioteca usa de miniatura. No hay modelo
de caras: la figura es de cuerpo entero sobre un fondo liso, así que la cabeza es lo más alto de la figura sobre el eje
del torso. Los detectores de caras clásicos (las cascadas Haar de OpenCV) se probaron con las láminas de referencia y
fallan con ilustraciones: no ven a la goblin y marcan caras en el pecho o en las rodillas.
"""

import io

from PIL import Image, ImageChops, ImageFilter, ImageOps, UnidentifiedImageError

from .style import BUST_SIZE, HEIGHT, WEBP_QUALITY, WIDTH

# El busto se busca en una copia chica: alcanza para ubicar la cabeza y cuesta milisegundos.
_SCAN_WIDTH = 208
# Cuánto tiene que apartarse un píxel del color del fondo para contar como figura (0-255).
_INK_THRESHOLD = 26
# Lado del recorte, como fracción de la altura de la figura. Entra la cabeza de un enano (1/5 del cuerpo) y, en una
# figura esbelta (1/7,5), la cabeza con los hombros.
_BUST_SIDE = 0.24
# Franja del torso (fracciones de la altura de la figura): su centro de masa es el eje del cuerpo. Un arma en alto o
# un bastón no lo corren, porque el torso pesa mucho más.
_TORSO = (0.28, 0.55)
# Medio ancho de la franja donde se busca el tope de la cabeza, alrededor del eje.
_AXIS_REACH = 0.07


class ImageError(Exception):
    """Lo que devolvió el modelo (o lo que hay guardado) no se puede leer como imagen."""


def _open(body: bytes) -> Image.Image:
    try:
        with Image.open(io.BytesIO(body)) as source:
            source.load()
            return source.convert("RGB")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise ImageError(str(error)) from error


def _webp(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, "WEBP", quality=WEBP_QUALITY, method=6)
    return out.getvalue()


def to_portrait(body: bytes) -> bytes:
    image = _open(body)

    if image.size != (WIDTH, HEIGHT):
        # La esquina superior izquierda es fondo en una figura centrada con márgenes.
        backdrop = image.getpixel((0, 0))
        image = ImageOps.pad(image, (WIDTH, HEIGHT), method=Image.Resampling.LANCZOS, color=backdrop)
    return _webp(image)


def bust_box(image: Image.Image) -> tuple[int, int, int, int]:
    """El cuadrado `(izquierda, arriba, derecha, abajo)` de la cabeza, en píxeles de `image` y siempre dentro de ella.

    Sin figura que encontrar (una imagen lisa), el cuadrado de arriba al centro.
    """
    scale = image.width / _SCAN_WIDTH
    small = image.resize((_SCAN_WIDTH, max(1, round(image.height / scale))), Image.Resampling.BILINEAR)
    # La esquina es fondo (ver `to_portrait`). El desenfoque saca el grano del papel y los trazos sueltos.
    backdrop = Image.new("RGB", small.size, small.getpixel((2, 2)))
    distance = ImageChops.difference(small, backdrop).convert("L").filter(ImageFilter.GaussianBlur(1.2))
    ink = distance.point(lambda value: 255 if value > _INK_THRESHOLD else 0)

    figure = ink.getbbox()
    limit = min(image.width, image.height)
    if figure is None:
        left = (image.width - limit) // 2
        return (left, 0, left + limit, limit)
    left, top, right, bottom = figure
    height = bottom - top

    torso = ink.crop((left, top + round(height * _TORSO[0]), right, top + max(round(height * _TORSO[1]), 1)))
    columns = torso.resize((torso.width, 1), Image.Resampling.BOX).tobytes()
    weight = sum(columns)
    axis = left + (sum(index * value for index, value in enumerate(columns)) / weight if weight else (right - left) / 2)

    reach = max(3, round(height * _AXIS_REACH))
    strip = ink.crop((max(0, round(axis) - reach), top, min(small.width, round(axis) + reach), bottom)).getbbox()
    head_top = top + (strip[1] if strip else 0)

    side = min(round(height * _BUST_SIDE * scale), limit)
    # La cabeza queda un poco arriba del centro: debajo entran el mentón y el cuello.
    x = round(axis * scale - side / 2)
    y = round(head_top * scale - side * 0.08)
    x = min(max(x, 0), image.width - side)
    y = min(max(y, 0), image.height - side)
    return (x, y, x + side, y + side)


def to_bust(body: bytes) -> bytes:
    """El busto de una lámina guardada: un cuadrado de `BUST_SIZE` en WebP."""
    image = _open(body)
    bust = image.crop(bust_box(image)).resize((BUST_SIZE, BUST_SIZE), Image.Resampling.LANCZOS)
    return _webp(bust)
