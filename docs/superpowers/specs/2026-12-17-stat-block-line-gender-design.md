# La línea del bloque en español y portugués: sustantivo primero y con concordancia

Fecha: 2026-12-17 · Estado: aprobado · Rama: `fix/stat-block-line-gender` (encima de `feat/bestiary-listing`, PR #35)

## Por qué

La línea que va debajo del nombre de una criatura («Grande aberración, legal malvado») copia el orden del inglés
(«Large Aberration, Lawful Evil») y deja el tamaño y el alineamiento siempre en masculino. Con el #35 esa línea se ve en
330 páginas, como subtítulo y en la metadata, y en español y portugués suena traducida a máquina: «Gargantuesco
monstruosidad (Titán)», «Médio fada». En los dos idiomas el sustantivo va primero y los adjetivos concuerdan con él:
«Aberración grande, legal malvada».

## Objetivos

- En `es` y `pt`, la línea es `<Tipo> <tamaño> (<subtipo>), <alineamiento>`, con el tamaño y el alineamiento en el
  género del tipo.
- La frase de cada fila del Bestiario para lectores de pantalla (`rowSummary`, del #35) usa la misma concordancia y el
  mismo orden.
- El inglés no cambia: «Large Aberration, Lawful Evil», «Large Swarm of Tiny Beasts, Unaligned».

## Fuera de alcance

- El alineamiento de los personajes en la hoja (`character.ts`): un personaje no tiene tipo; queda en masculino.
- Las etiquetas de los filtros y las columnas de la tabla del Bestiario: son nombres sueltos, en su forma de diccionario.
- Las mayúsculas mezcladas de los subtipos traducidos en el seed («Cromático» y «cromático»): la línea las pasa a
  minúscula; los datos no se tocan.

## Enfoques

1. **Formas explícitas en las tablas (elegido).** `CREATURE_TYPES` suma el género de cada tipo en `es` y `pt`, y `SIZES`
   y `ALIGNMENTS` suman su forma femenina en esos dos idiomas. Un tipo nuevo sin género, o un tamaño sin femenino, no
   compila. Cuesta 30 entradas de datos, todas a la vista en una tabla.
2. **Deducir el femenino por reglas** («-o» → «-a»). Menos datos, pero el portugués tiene irregulares («mau» → «má»,
   «bom» → «boa») y un error queda escondido en una regla en vez de en una tabla.
3. **Evitar el género** («Aberración de tamaño grande, alineamiento legal malvado»). Sin datos nuevos, pero la línea
   suena a formulario y no a bestiario.

## Diseño

- `Gender = "m" | "f"`. `CREATURE_TYPES[t].gender: { es, pt }`; `SIZES[s].feminine` y `ALIGNMENTS[a].feminine`:
  `{ es, pt }` con la forma femenina («Diminuta», «Miúda»; «Legal malvada», «Leal e Má»).
- Género de los tipos. Español: femeninos aberración, bestia, monstruosidad y planta; el resto, masculinos. Portugués:
  femeninos aberração, fera, fada, monstruosidade y planta; el resto, masculinos.
- Una función exportada de `@repo/rules`, `creatureKind`, arma la parte de tipo, tamaño y subtipo en el orden de cada
  idioma y devuelve también el género. `toStatBlock` le agrega el alineamiento concordado; la web la usa en `rowSummary`.
- Detalles de la línea en `es` y `pt`:
  - El tipo empieza con mayúscula (también uno fuera de tabla: «engendro de tinta» → «Engendro de tinta»); tamaño,
    subtipo y alineamiento, en minúscula.
  - Tamaño alternativo: «Humanoide mediano o pequeño (mago), neutral».
  - Enjambres: el sustantivo es «Enjambre»/«Enxame» (masculino) y el tamaño de cada criatura concuerda en plural:
    «Enjambre grande de bestias diminutas», «Enxame grande de mortos-vivos miúdos». El plural de las formas de tamaño
    es la forma más «s» en los dos idiomas.
  - Un tipo fuera de tabla va en masculino: «Engendro de tinta mediano, legal malvado».
- `rowSummary` pasa de `{type} {size}` / `{size} {type}` a un solo `{kind}` en los tres diccionarios.

## Lo que queda para quien construye

- El nombre exacto de los campos y de las funciones auxiliares.
- Qué tests de los que hoy fijan la línea vieja se reescriben y cuáles se suman (uno por tipo femenino en cada idioma,
  como mínimo, y los enjambres).
- Actualizar los ejemplos de la línea en `docs/` (`packages/rules-monsters.md`, `web/pages.md`, el glosario si hace
  falta).

## Orden de merge

Esta rama sale del #35 porque la hoja sola, la metadata y `rowSummary` solo existen ahí. Se mergea después del #35;
al mergear el #35 se rebasa sobre `main`.
