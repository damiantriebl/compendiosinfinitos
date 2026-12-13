# Láminas de referencia de los retratos

Retratos de cuerpo entero que fijan el estilo de «Ilustrar personaje»: concept art de cómic pintado, épico, con
proporciones exageradas y caras caricaturizadas. El texto que acompaña (`apps/api/portraits/style.py`) le pide al
modelo copiar el estilo y no al personaje.

- **La principal es `humano-tabernero`** (`LEAD_REFERENCE` en `style.py`): es la única que recibe Gemini
  (`GEMINI_REFERENCES=1`, cada lámina se cobra como tokens de entrada en cada retrato). MAI recibe hasta cinco, la
  principal primero y el resto por nombre.
- **Las otras cuatro** (`goblin-mujer-druida`, `humana-picara-asesina`, `humano-barbaro`, `paladin-goliat`) son de la
  estética anterior, más blanda, y fueron generadas con IA por el autor del proyecto. Solo las usa MAI.
- **Una lámina buena para referencia** tiene fondo liso y claro, cuerpo entero y nada escrito: ni texto, ni muestras
  de color, ni marcas de agua, porque el modelo las copia en la salida.
- **La API manda copias en JPEG** (`apps/api/portraits/assets/references/`, calidad 90, 832 × 1248), porque el
  endpoint de MAI no acepta WebP. Si se cambia una lámina acá, hay que regenerar su copia.
- **No van en `apps/web/public`:** esa carpeta se publica tal cual, y la web no las usa.
- **Si aparecen los originales en mayor resolución**, van acá: dan referencias más nítidas, y alcanzarían para pensar
  en un LoRA si hiciera falta (15-20 imágenes de unos 1024 px).
