"""El modelo, sus parámetros y la dirección de arte. Si se entrena un LoRA de estilo, se cambia solo este archivo.

`flux-schnell` no recibe imágenes: el estilo viaja como texto. Las láminas de referencia están en
`docs/art/portrait-reference/` y de ellas sale lo que dice `STYLE`.
"""

MODEL = "black-forest-labs/flux-schnell"

# Lo que se manda en `input` junto con el prompt.
MODEL_INPUT: dict[str, str | int] = {
    "aspect_ratio": "2:3",
    "megapixels": "1",
    "num_outputs": 1,
    "num_inference_steps": 4,
    "output_format": "webp",
    "output_quality": 85,
}
CONTENT_TYPE = "image/webp"

# Va después de la descripción del personaje y antes del estilo: si el prompt se pasa del largo que lee el modelo,
# lo que se corta es la cola del estilo y no el encuadre.
COMPOSITION = (
    "Full body, one single figure standing, head to feet inside the frame, slight three-quarter turn, centered, "
    "clean empty margins."
)

# Sin "no text" ni "no watermark": el modelo no tiene prompt negativo y nombrar el texto puede hacerlo aparecer.
STYLE = (
    "Fantasy character concept art for a tabletop RPG sourcebook. Clean confident line art, flat cel shading with "
    "soft painted gradients, semi-realistic anatomy, slightly stylized face, matte colors. Restrained earth-tone "
    "palette with one saturated accent. Worn leather, fur trim, linen and brass. Plain warm ivory studio backdrop, "
    "soft diffuse light, small contact shadow under the feet. Unlettered artwork."
)
