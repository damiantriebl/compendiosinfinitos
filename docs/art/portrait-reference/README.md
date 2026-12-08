# Láminas de referencia de los retratos

Cuatro retratos de cuerpo entero generados con IA por el autor del proyecto. Son la referencia visual de la que salen
las frases de encuadre y estilo de `apps/api/portraits/style.py`.

- **No se envían al modelo.** `flux-schnell` no acepta imágenes de entrada: el estilo viaja solo como texto.
- **No van en `apps/web/public`:** esa carpeta se publica tal cual, y la web no las usa.
- **No alcanzan para entrenar un LoRA:** son 4 y miden 260×495. Un LoRA de estilo pide 15-20 imágenes de unos
  1024 px. Si aparecen los originales en mayor resolución, van acá.
