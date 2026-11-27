# Hoja de personaje D&D 2024 (ES): brief de layout

Acompaña a `dnd-2024-sheet.map.json`, que tiene los 410 campos con clave semántica, tipo, bbox en pt y `pdf_id` original.

## Formato
- Página: 603 × 774 pt (≈ 8.375 × 10.75 in), 2 páginas, vertical.
- Paleta: monocromo. Fondo blanco roto con textura de pergamino muy sutil, líneas grises de 1–1.5 pt, cajas con esquinas biseladas y remates ornamentales en los encabezados.
- Tipografía: Montserrat. Títulos de sección en Bold, MAYÚSCULAS, tracking ~0.12em, 7–8 pt. Rótulos de campo en Medium, MAYÚSCULAS, 5.5–6 pt. Ítems de habilidad en Regular, 5.5 pt, minúscula.
- Áreas de texto grandes: cuadrícula de puntos o rejilla fina gris clara.
- Marcadores: los de competencia en habilidades y salvaciones son círculos. Los de muerte, inspiración, espacios de conjuro, C/R/M, sintonización y armaduras son rombos.

## Página 1: grilla de 3 columnas
- **Header (full width, alto ~85 pt):** bloque de identidad (nombre a todo el ancho; trasfondo/clase y especie/subclase en dos columnas; rótulo debajo de la línea) + medallón ovalado con NIVEL y PX + escudo de CLASE DE ARMADURA (con rombo "Escudo") + PUNTOS DE GOLPE (actuales grande; temp y máx.) + DADOS DE GOLPE (gastados/máx.) + T.S. CONTRA MUERTE (3 rombos de éxitos y 3 de fallos).
- **Banda divisoria** con espacio para un logo (dejarla como ornamento genérico).
- **Col. izquierda (~100 pt):** Bonificador por competencia, Fuerza, Destreza, Constitución, Inspiración heroica.
- **Col. media (~100 pt):** Inteligencia, Sabiduría, Carisma.
- **Tarjeta de atributo:** título, círculo grande con el modificador, caja chica a la derecha con la puntuación, fila "Tirada de salvación" y lista de habilidades, cada una con círculo de competencia + valor + nombre.
- **Col. derecha (~370 pt):** fila de 4 cajas (Iniciativa, Velocidad, Tamaño, Percepción pasiva), tabla "Armas y trucos de daño" (6 filas × Nombre / Bonif. atq./CD / Daño y tipo / Notas), "Rasgos de clase" (caja grande con texto en 2 columnas), y abajo "Atributos de especie" y "Dotes" lado a lado.
- **Pie izquierdo (cols. 1–2):** "Entrenamiento y competencias con equipo": armaduras (4 rombos: Ligeras, Medias, Pesadas, Escudos), Armas (área), Herramientas (línea).

## Página 2: 2 columnas (≈ 2/3 + 1/3)
- **Arriba a la izquierda:** Aptitud mágica (línea) + 3 cajas apiladas (Modificador, CD de salvación, Bonificador de ataque) + "Espacios de conjuro" en 3 columnas (niveles 1–3, 4–6, 7–9); cada nivel tiene total + rombos gastados (4,3,3,3,3,2,2,1,1).
- **Columna principal:** tabla "Trucos y conjuros preparados", 30 filas × Nivel / Nombre / Tiempo de lanzamiento / Alcance / C · R · M (rombos) / Notas.
- **Columna derecha:** Aspecto, Historia y personalidad (+ Alineamiento abajo), Idiomas, Equipo (+ 3 líneas de sintonización con rombo), Monedas (PC, PP, PE, PO, PPT en 5 cajas).

## Reglas para la reconstrucción
- Todo con texto real y vectores (HTML/CSS + SVG inline). Nada de imágenes raster.
- Inputs con `name` = `key` del JSON y `data-pdf-id` = `pdf_id`, así después se puede volcar al PDF original.
- No reproducir el logo de D&D ni las ilustraciones de WotC; usar ornamentos propios.
- Pensado para imprimir en carta/A4 y para completar en pantalla.
