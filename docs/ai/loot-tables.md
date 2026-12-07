---
title: Nivel de equipo, largo de la historia y tablas de tesoro
sidebar_label: Equipo, historia y tesoro
sidebar_position: 6
description: Cómo el generador arma el equipo según el nivel elegido, cuánto escribe de historia y cómo tira objetos mágicos, pociones y pergaminos en las tablas A–E.
---

El drawer «Generar con IA» tiene dos selects más: **Equipo** (básico, intermedio o full equipado) y **Historia**
(corta, mediana o larga). Viajan en el pedido como `equipment` y `backstory` ([el contrato](generation-endpoint.md#el-contrato-que-no-hay-que-romper)).

| | Lo decide | Dónde |
| --- | --- | --- |
| Equipo común y monedas | El modelo, con las reglas del system prompt | `SYSTEM_PROMPT` en `apps/api/agents/character.py` |
| Largo de `story` y `chronicle` | El modelo, con las reglas del system prompt | Ídem |
| Objetos mágicos, pociones y pergaminos | **El código**, con la semilla | `apps/api/agents/loot.py`, tablas en `packages/rules/src/loot.ts` |

## Equipo común

| `equipment` | Qué escribe el modelo en `gear` y `coins` |
| --- | --- |
| `basic` (por defecto) | El equipo de partida de su clase y su trasfondo, más el de su oficio, y las monedas de partida. Es lo de siempre |
| `intermediate` | La mejor armadura que su clase pueda usar, armas de buena calidad, consumibles (raciones, antorchas, munición, kit de curandero) y el doble de monedas |
| `full` | La mejor armadura y las mejores armas comunes para su clase, equipo de aventura completo y oro según el nivel: decenas de po en nivel 1, cientos en el 5, miles desde el 11 |

Las monedas van solo en `coins`, nunca como ítem de `gear` (sin la regla, el modelo escribía «Bolsa con 500 po»
además de `gp: 500`).

El modelo **nunca** escribe objetos mágicos, pociones ni pergaminos: el esquema que recibe no trae `items`, `potions`
ni `scrolls` (`LLM_OMIT`), y el prompt le dice que los tira el sistema. La historia puede aludir a ellos sin nombrarlos.

## Largo de la historia

| `backstory` | `story` (página 2) | `chronicle` (página 3) |
| --- | --- | --- |
| `short` | 30 a 45 palabras | `null` |
| `medium` (por defecto) | 60 a 80 palabras: llena el recuadro «Historia y personalidad» | `null` |
| `long` | Un resumen de 50 a 70 palabras | La historia completa, 350 a 450 palabras (nunca más de 500), en cuatro partes con títulos `###` |

**Los largos salen de medir la hoja**, no al revés. En el recuadro de la página 2 (7 pt) entran unas 84 palabras; en
el de la página 3 (8 pt, 570 × 568 pt), unas 600 con cuatro títulos. Lo que sobra en pantalla se desplaza, pero al
imprimir se corta. El modelo se pasa seguido del máximo que se le pide (con 400 a 600 escribió hasta 644; con 350 a 450,
entre 406 y 580), así que el pedido queda bastante por debajo de lo que entra. Si igual no entra, `MarkdownArea` marca
la esquina, como `TextArea`.

Las dos van en **Markdown**: párrafos separados por una línea en blanco, `**negrita**` para nombres de personas y
lugares y `*cursiva*` para el énfasis. Sin HTML, tablas, imágenes ni enlaces. La hoja los muestra formateados con
`MarkdownArea` ([componentes de la hoja](../packages/character-sheet-components.md)).

Si el modelo escribe `chronicle` con una historia que no es larga, `apply_request` lo saca: así la página 3 no aparece
sin que nadie la haya pedido.

## Las tablas A–E

Hay tres clases de tesoro (`item`, `potion`, `scroll`) y cinco tablas para cada una, de la A a la E: cuanto más
lejos la letra, más raro.

| Tabla | Objetos mágicos | Pociones | Pergaminos de conjuro |
| --- | --- | --- | --- |
| A | Poco comunes de utilidad (Bolsa de contención, Vara inamovible…) | Comunes (Curación, Trepar) | Trucos y nivel 1 |
| B | Poco comunes de combate (Arma +1, Escudo +1, Capa de protección…) | Poco comunes | Niveles 2 y 3 |
| C | Raros (Arma +2, Anillo de protección…) | Raras | Niveles 4 y 5 |
| D | Muy raros (Arma +3, Bastón de poder…) | Muy raras | Niveles 6 a 8 |
| E | Legendarios (Vengador sagrado, Espada vorpalina…) | Legendarias | Nivel 9 |

**Cada tirada es un d100.** De 1 a 90 sale un ítem de la tabla; de 91 a 100 se tira en la tabla siguiente, más rara,
y puede encadenar (A → B → C). En la E, que es la última, 91–100 vuelve a tirar en la E. Cada tabla reparte los
números de 1 a 90 entre sus ítems, con pesos: lo más útil sale más seguido (la poción de curación cubre más números
que la de trepar).

Los repetidos se juntan en una línea: «Poción de curación ×2».

### La receta

Cuántas tiradas y en qué tabla, por nivel de equipo y nivel del personaje (en multiclase, la suma de las clases). O es
objeto mágico, P es poción y PE es pergamino.

| Nivel | `basic` | `intermediate` | `full` |
| --- | --- | --- | --- |
| 1–4 | — | 1 O-A, 2 P-A, 1 PE-A | 2 O-A, 1 O-B, 3 P-A, 1 P-B, 2 PE-A |
| 5–10 | 1 P-A | 1 O-B, 2 P-B, 1 PE-B | 2 O-B, 1 O-C, 3 P-B, 1 P-C, 2 PE-B |
| 11–16 | 1 P-B | 1 O-C, 2 P-C, 1 PE-C | 2 O-C, 1 O-D, 3 P-C, 1 P-D, 2 PE-C |
| 17–20 | 1 P-C | 1 O-D, 2 P-D, 1 PE-D | 2 O-D, 1 O-E, 3 P-D, 1 P-E, 2 PE-D |

Los civiles usan la misma receta con su nivel.

### Por qué tira el código, y cuándo

Igual que las puntuaciones: las tiradas son de la mesa, no del modelo, y con la semilla son reproducibles. Pero la
receta depende del nivel, y el nivel lo decide el modelo si la hoja no lo trae. Como `LLM_ORDER` hace que escriba
`cls` y `lvl` primero, `apply_request` tira el tesoro **apenas los ve**: la vista previa ya lo muestra y el payload
final es idéntico.

El tesoro usa su propio generador, `random.Random(f"{seed}:loot")`. Las puntuaciones salen iguales con o sin tesoro,
y cambiar la receta no mueve ningún otro dado.

## Dónde va en la hoja

**Extenso** es historia larga **o** full equipado (`is_extended` en Python, `isExtended` en `contract.ts`).

| | El tesoro | La hoja |
| --- | --- | --- |
| Extenso | En sus campos: `items`, `potions` y `scrolls` | Suma la **página 3**: la historia completa arriba y tres recuadros abajo (Objetos mágicos, Pociones, Pergaminos) |
| No extenso | Al final de `gear`, en el recuadro «Equipo» de la página 2 | Las 2 páginas de siempre |

La página 3 no está en el PDF oficial: es propia de la hoja web (`pdf: false` en el mapa) y aparece cuando alguno de
sus campos tiene texto ([la hoja](../packages/character-sheet.md)).

## Una sola fuente para las tablas

Las tablas y la receta se escriben **una vez**, en TypeScript (`packages/rules/src/loot.ts`). Un test de snapshot
(`loot.test.ts`) escribe `apps/api/schemas/loot-tables.json`, que lee Python. Es el mismo patrón que
`schema.ts` → `character.schema.json`. El mock de la web (`GENERATOR=mock`) usa las tablas directo, con `rollLoot`.

Para cambiar una tabla o la receta:

1. Editar `packages/rules/src/loot.ts`.
2. `pnpm --filter @repo/rules schema` (regenera `character.schema.json` y `loot-tables.json`).
3. Commitear el JSON junto con el cambio. `tests/test_loot.py` revisa que cada tabla cubra de 1 a 90 sin huecos.

## Fuentes y licencia

Los ítems son de la **SRD 5.2.1** y, los que no están ahí (pociones de curación, de fuerza de gigante, de aliento de
fuego, de invulnerabilidad, de longevidad y de vitalidad, el elixir de salud y los pergaminos de conjuro), de la
**SRD 5.1**. Las dos son CC-BY-4.0. Las tablas, los pesos y la receta son propios, no los del DMG. Los nombres en
español y en portugués son traducción propia.
