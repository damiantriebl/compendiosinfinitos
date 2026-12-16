"""El modelo, el tamaño de la lámina y la dirección de arte. Cambiar de modelo o de estilo toca solo este archivo.

El estilo va por texto (`COMPOSITION` y `STYLE`) y, si `PORTRAIT_REFERENCES` está prendido, también por imagen: las
láminas de `assets/references/` (copias de `docs/art/portrait-reference/`, en JPEG porque MAI no acepta WebP). Gemini
recibe solo la primera (`LEAD_REFERENCE`, ver `GEMINI_REFERENCES` en `settings.py`): cada lámina se paga como tokens de
entrada en cada retrato. MAI recibe hasta cinco. `REFERENCE_GUIDE` le dice al modelo qué tomar de ellas.
"""

from functools import cache
from pathlib import Path

MAI_MODEL = "MAI-Image-2.7-Flash"

# 2:3, cuerpo entero. 832×1248 es lo que da Nano Banana 3 en 2:3 a 1K, y también sirve para MAI (pide al menos 768 por
# lado). Si un modelo devuelve otro tamaño, `image.to_portrait` lo encaja sin recortar.
WIDTH = 832
HEIGHT = 1248
# Lo mismo, como lo pide Gemini. 1K es el tope: más resolución cuesta más y la biblioteca no la necesita.
ASPECT_RATIO = "2:3"
IMAGE_SIZE = "1K"

# MAI devuelve PNG (1-2 MB a este tamaño) y Gemini JPEG o PNG. Se guarda en WebP: la biblioteca carga una miniatura
# por tarjeta.
CONTENT_TYPE = "image/webp"
WEBP_QUALITY = 85
# El busto (la cabeza recortada de la lámina) que la biblioteca muestra en cada tarjeta. 256 cubre una miniatura de
# hasta 128 px en pantallas de doble densidad.
BUST_SIZE = 256

REFERENCE_DIR = Path(__file__).resolve().parent / "assets" / "references"
# La lámina que mejor muestra el estilo: va primera, y es la única si el proveedor recibe una sola. Fondo blanco liso,
# sin texto ni marcas de agua (el modelo las copia), cuerpo entero y una cara exagerada.
LEAD_REFERENCE = "humano-tabernero.jpg"
# El endpoint de edición de MAI acepta hasta cinco.
MAX_REFERENCES = 5

# Va después de la descripción del personaje: lo propio del personaje primero, el encuadre y el estilo después. El
# contrapicado leve lo agranda; «arma o accesorio» porque no todos llevan arma (si no lleva, el modelo le inventa uno
# que lo cuente, como la jarra del tabernero).
COMPOSITION = (
    "Full body, one single figure, head to feet inside the frame, centered, clean empty margins. Seen from a slightly "
    "low angle so the character looms large and imposing. A confident stance with a bold, readable silhouette: feet "
    "planted wide, weight on one leg, a slight three-quarter turn, holding their signature weapon or prop in a firm "
    "grip."
)

# La dirección de arte: concept art de cómic pintado, épico y exagerado. Tres ideas, en este orden de peso:
# 1. Proporciones desmesuradas (músculos enormes salvo que la descripción pida otro cuerpo, y entonces se lleva al
#    extremo ese).
# 2. La cara como foco: caricaturizada, con una expresión concreta. Es lo que hace que el dueño lo reconozca.
# 3. Equipo que cuenta quién es, en capas y con objetos colgando.
# El fondo sigue liso y claro: lo necesita el recorte del busto de `image.py`. Va en frases y no en lista de
# palabras clave, que es como mejor lo sigue Gemini.
STYLE = (
    "Epic fantasy character concept art for a tabletop RPG sourcebook, like a painted graphic-novel character sheet: "
    "confident inked contour lines filled with rich, painterly rendered color, semi-realistic but boldly stylized. "
    "Larger-than-life, exaggerated proportions: a massive, heavy frame, huge hands and boots, and thick, bulging, "
    "clearly defined muscles in the arms, shoulders and chest, unless the description gives a different build, which "
    "is then pushed to the extreme instead (a big belly becomes enormous, a lean body becomes gaunt and sinewy). "
    "The face is the focal point and is caricatured with personality: strong, exaggerated features such as an "
    "oversized nose, a heavy brow, a broad jaw, jowls or sharp cheekbones, deep wrinkles, scars, tusks or tattoos "
    "where they fit, and a vivid, specific expression like a scowl, a smirk, a sneer or a toothy grin; never a bland, "
    "pretty or neutral face. Every trait in the description is pushed further so the character reads at a glance and "
    "looks one of a kind, with at least one memorable signature detail. Storytelling gear in layers: worn leather "
    "straps and buckles, chains, pouches, bottles, charms, beads, bones and coins hanging from the belt, riveted and "
    "tooled metal, patched and stitched cloth, scuffed boots. Weapons and props are oversized, heavy and handcrafted, "
    "never plain or generic. Even studio light from the upper left with clear form shading, a light rim on the shadow "
    "side and crisp detail on every material. Earthy, saturated palette of deep greens, rust reds, ochre, brown "
    "leather and tarnished brass, with one bold color block that defines the character. Isolated on a plain flat "
    "off-white backdrop with no scenery, only a soft shadow on the ground at the feet. Unlettered artwork with no "
    "text, color swatches, watermark, signature or frame. Not anime, not chibi, not a 3D render, not a photograph."
)

# Solo con referencias. Sin esto, el modelo tiende a redibujar al personaje de la lámina.
REFERENCE_GUIDE = (
    "Each attached image is a style reference only: match its inked contours, painterly color, level of detail, "
    "exaggerated proportions and plain backdrop. Draw a new, different character as described above; do not copy "
    "the face, body, outfit, pose or props of the reference character."
)


@cache
def reference_images() -> tuple[tuple[str, bytes], ...]:
    """Las láminas de referencia, `(nombre, bytes)`, con `LEAD_REFERENCE` primero y el resto por nombre. Se leen una
    vez por proceso."""
    paths = sorted(REFERENCE_DIR.glob("*.jpg"), key=lambda path: (path.name != LEAD_REFERENCE, path.name))
    return tuple((path.name, path.read_bytes()) for path in paths[:MAX_REFERENCES])
