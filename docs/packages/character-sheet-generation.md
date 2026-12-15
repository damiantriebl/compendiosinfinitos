---
title: "Hoja de personaje: mapa del PDF y generación de código"
sidebar_label: "Hoja: generación"
sidebar_position: 11
description: Cómo el mapa del PDF y las traducciones se convierten en fields.gen.ts, sheet.schema.json y fields.py con scripts/gen.mjs.
---

Todo lo que la hoja sabe de sus 414 campos (los 410 del PDF y los 4 de la página 3, propia) sale de un único archivo, `source/dnd-2024-sheet.map.json`. Un script
(`scripts/gen.mjs`) lo lee junto con las traducciones y con el PDF original, y escribe código para TypeScript y para
Python. Esta página cubre las entradas (`source/`), los scripts (`scripts/`) y las salidas (`src/generated/` y
`apps/api/character_sheet/`). La visión general está en [la página del paquete](./character-sheet.md).

## Entradas: `source/`

### `source/dnd-2024-sheet.map.json`

El mapa de la hoja oficial en español, hecho a mano. Es la **fuente de verdad**: si un campo cambia de lugar o de
nombre, se cambia acá y se regenera.

Nivel superior:

| Clave | Contenido |
|---|---|
| `sheet` | `"Hoja de personaje D&D 2024 (ES)"`. |
| `units` | `"pt, origen arriba-izquierda; bbox = [x, y, w, h]"`. |
| `page_size` | `[603.12, 774.0]`. |
| `source_notes` | Notas del relevamiento: el fondo de cada página del PDF es un JPEG de 2513 × 3225 px a 300 dpi; los rótulos son Montserrat; los nombres originales de los campos no tienen semántica (por eso se guarda `pdf_id`); el logo y las ilustraciones son de WotC y no se reproducen. |
| `stats` | `fields_total: 414` (con la página 3), `fields_mapped: 410` (los del PDF), `unmapped: []`. El codegen falla si `fields_total` no coincide con los campos encontrados. |
| `pages` | Lista de tres páginas, cada una con sus `sections`: las dos del PDF (`page: 1` y `page: 2`) y la 3, propia, con `pdf: false`. |

Cada **sección** tiene:

| Clave | Siempre | Contenido |
|---|---|---|
| `key` | sí | Clave semántica (`identity`, `ability_dex`, `cantrips_and_spells`…). Es el `section` de cada campo. |
| `title` | sí | Título en español (`"Destreza"`). |
| `page` | sí | Tiene que coincidir con la página que la contiene (el codegen lo verifica). |
| `fields` | sí | Campos de la sección. En las tablas está vacío (`[]`). |
| `kind` | solo tablas | `"table"`. |
| `columns` | solo tablas | Encabezados en español, en el orden de las celdas. |
| `rows` | solo tablas | Lista de `{ row: N, cells: [...] }`; cada celda tiene la misma forma que un campo. |
| `note` | opcional | Aclaración del relevamiento (p. ej. en `defense`: el escudo tiene un rombo dibujado pero el PDF no tiene campo para él). |
| `layout` | opcional | Descripción de la disposición (`quick_stats`, `class_features`, `spell_slots`). |
| `group` | opcional | `"atributos"` en las seis secciones `ability_*`. |

Cada **campo** (o celda de tabla) tiene:

| Clave | Siempre | Contenido |
|---|---|---|
| `key` | sí | Clave semántica. Fuera de tablas es la clave final (`hp_max`, `dex.stealth_prof`); en tablas es la de la celda (`damage_type`) y la clave final es `<sección>.<fila>.<celda>`. |
| `label` | sí | Rótulo en español (`"Competencia en Sigilo"`). |
| `type` | sí | `"text"` o `"checkbox"`. |
| `pdf_id` | sí | Nombre original del campo en el PDF (`text_1weyj`, `textarea_128twga`, `checkbox_199etan`). |
| `bbox` | sí | `[x, y, ancho, alto]` en pt, origen arriba a la izquierda. |
| `shape` | casillas | `"diamond"` o `"circle"`. |
| `role` | opcional | Rol visual extra: `"círculo grande"` en los `*.mod` y `"caja chica a la derecha del círculo"` en los `*.score`. |

Las 31 secciones, en orden:

| Página | Secciones |
|---|---|
| 1 | `identity` (7), `defense` (1), `hit_points` (3), `hit_dice` (2), `death_saves` (6), `proficiency_bonus` (1), `quick_stats` (4), `ability_str` (6), `ability_dex` (10), `ability_con` (4), `ability_int` (14), `ability_wis` (14), `ability_cha` (12), `heroic_inspiration` (1), `weapons_and_cantrips` (tabla 6 × 4), `class_features` (2), `species_traits` (1), `feats` (1), `equipment_training` (6) |
| 2 | `spellcasting` (4), `spell_slots` (31), `cantrips_and_spells` (tabla 30 × 8), `appearance` (1), `backstory_personality` (2), `languages` (1), `equipment` (7), `coins` (5) |
| 3 | `chronicle` (1), `magic_items` (1), `potions` (1), `scrolls` (1) |

:::note Una página que no está en el PDF
La página 3 (historia completa y tesoro, ver [equipo, historia y tesoro](../ai/loot-tables.md)) es propia de la hoja
web. En el mapa lleva `pdf: false`, y sus campos tienen `pdf_id` sintéticos (`textarea_p3_<clave>`): el prefijo
`textarea_` y un alto mayor a 24 pt los hacen multilínea con la misma regla que los del PDF. `gen.mjs` marca cada
campo con `inPdf` y deja afuera de `fields.py` los de páginas con `pdf: false`.
:::

Convenciones de claves que conviene conocer (los términos siguen el [glosario](../glossary.md)):

- Atributos: `<ability>.mod`, `.score`, `.save`, `.save_prof` y, por cada skill, `<ability>.<skill>` y `<ability>.<skill>_prof` (p. ej. `wis.perception_prof`).
- Espacios de conjuro: `slots_<n>.total` y `slots_<n>.expended_<i>` (4, 3, 3, 3, 3, 2, 2, 1 y 1 rombos para los niveles 1 a 9).
- Equipo: `equipment`, `attunement_<n>` y `attunement_<n>_active` (n = 1..3).
- Monedas: `cp`, `sp`, `ep`, `gp`, `pp`.

### `source/dnd-2024-sheet.brief.md`

Brief de layout que acompaña al mapa (en español). Describe formato (603 × 774 pt, monocromo, pergamino muy sutil,
cajas con esquinas biseladas), tipografía (Montserrat: títulos Bold en mayúsculas con tracking ~0,12em, rótulos
Medium 5,5–6 pt), qué marcadores son círculos (competencias) y cuáles rombos (muerte, inspiración, espacios, C/R/M,
sintonización, armaduras), la grilla de cada página y las **reglas para la reconstrucción**:

- Todo con texto real y vectores (HTML/CSS + SVG inline), nada de imágenes raster.
- Inputs con `name` = `key` del JSON y `data-pdf-id` = `pdf_id`.
- No reproducir el logo de D&D ni las ilustraciones de WotC.
- Pensado para imprimir en carta/A4 y para completar en pantalla.

No lo lee ningún script: es documentación de diseño que siguieron las secciones (`src/sections/`).

### `source/i18n/en.json` y `source/i18n/pt.json`

Traducciones del mapa al inglés y al portugués (el español es el propio mapa). Ambos tienen la misma forma, tipada
como `SheetTranslation` en `scripts/gen.d.mts`:

| Clave | Contenido | Ejemplo (`en`) |
|---|---|---|
| `row` | La palabra "fila" para los nombres accesibles de tablas. | `"row"` (`pt`: `"linha"`) |
| `tables` | Nombre corto de cada tabla para el nombre accesible. | `{ "weapons_and_cantrips": "Weapons", "cantrips_and_spells": "Spells" }` |
| `sections` | Título de las 31 secciones. | `"death_saves": "Death Saves"` |
| `columns` | Encabezados de cada tabla, en orden (tantos como en el mapa). | `["Name", "Atk Bonus/DC", "Damage & Type", "Notes"]` |
| `cells` | Label de cada celda, igual en todas las filas. | `"concentration": "C"` |
| `labels` | Label de los 150 campos fuera de tablas. | `"hp_max": "Max"` |

Los términos siguen las hojas oficiales de cada idioma (por ejemplo `Deslocamento` para *speed* y `PL (platina)`
para *platinum* en portugués). Cómo se usan en tiempo de ejecución está en
[Estado, tipos e idiomas](./character-sheet-state.md#idiomas-localizationts-y-sourcei18n).

### `source/ov-1.png`

Imagen PNG de 838 × 1075 px de la página 1 de la hoja oficial, usada como **overlay de referencia** para medir los
marcos de la decoración de la página 1 (`header.tsx`, `abilities.tsx`, `right-column.tsx`, `training.tsx` lo citan en
sus comentarios; 838 px ≙ 603,12 pt). No la importa ningún código. La página 2 no tiene overlay: sus marcos se
apoyan solo en los bbox del mapa y en el brief.

## Scripts: `scripts/`

### `scripts/gen.mjs`

El codegen. Se corre con `pnpm --filter @repo/character-sheet gen` (script `gen` del paquete). Es un módulo ES que
sirve como CLI (cuando se ejecuta directamente) y como librería (los tests lo importan). La función principal,
`generate()`, es **pura**: recibe los datos y devuelve el texto de cada archivo; el CLI (`main`) solo lee las
entradas y escribe.

Exports:

| Export | Tipo | Qué hace |
|---|---|---|
| `MAP_PATH` | `string` | Ruta absoluta de `source/dnd-2024-sheet.map.json`. |
| `PDF_PATH` | `string` | Ruta absoluta de `apps/api/assets/hoja-dnd-2024.pdf`. |
| `TRANSLATIONS_DIR` | `string` | Ruta de `source/i18n`. |
| `TRANSLATED_LOCALES` | `["en", "pt"]` | Idiomas traducidos; tiene que coincidir con `LOCALES` de `@repo/i18n` menos `es` (lo verifica un test). |
| `OUTPUTS` | `{ ts, schema, py, pyInit }` | Rutas de salida relativas a la raíz del monorepo. |
| `isMultiline(pdfId, bbox)` | función | Regla de multilínea (ver abajo). |
| `checkTranslations(map, translation)` | función | Lista de problemas de una traducción frente al mapa (lista vacía = completa). |
| `readTranslations(dir?)` | función | Lee `<idioma>.json` de cada idioma traducido. |
| `flatten(map)` | función | Aplana el mapa a la lista de campos con forma de `Field` + `accessibleName`, más las secciones y las entradas intermedias. |
| `generate(map, checkboxes, translations?)` | función pura | Devuelve `{ [ruta]: texto }`. Con `checkboxes = null` omite los `.py`. |
| `readMap(path?)` | función | Lee y parsea el mapa. |
| `readCheckboxes(pdfPath?)` | función | Corre `read_checkboxes.py` sobre el PDF y devuelve `{ pdf_id: { ft, on } }`. |

Reglas que aplica (documentadas en la cabecera del script):

- **Claves**: las del mapa; en tablas, `<sección>.<fila>.<celda>`.
- **Orden**: el del mapa (página → sección → fila → celda). `FIELDS` sale en ese orden y `ControlLayer` lo respeta, así el orden de tabulación sigue al de la hoja.
- **Validaciones**: `type` tiene que ser `text` o `checkbox`; `shape`, `diamond` o `circle`; la `page` de cada sección tiene que coincidir; `key`, `pdfId` y `accessibleName` tienen que ser únicos; el total tiene que coincidir con `stats.fields_total`.
- **Multilínea**: un campo es multilínea si su `pdf_id` empieza con `textarea_` **y** el alto del bbox es mayor a 24 pt (más de ~2 líneas de 12 pt). Así quedan de una línea las notas de armas (11 pt), las notas de conjuros (16 pt) y "Herramientas" (21 pt), aunque en el PDF sean `textarea_`. Un campo `text_` nunca es multilínea. Resultado: 13 campos multilínea, 9 del PDF y los 4 de la página 3.
- **Nombre accesible** (`accessibleName`, único en toda la hoja y en cada idioma): en tablas `"<tabla corta>, <fila> N, <columna>"` (`"Armas, fila 3, Daño y tipo"`); fuera de tablas el label, o `"<título de sección>: <label>"` si ese label se repite en la hoja (`"Fuerza: Competencia en salvación"`, `"Hit Points: Max"`). Los nombres cortos de tabla en español están fijos en el script (`Armas`, `Conjuros`) y la palabra `fila` también.
- **Traducciones**: `checkTranslations` exige que cada traducción tenga exactamente las claves del mapa (`labels`, `sections`, `tables`, `cells` por tabla, `columns` con la misma cantidad), sin textos vacíos ni claves sobrantes. Si falta o sobra algo, `generate` lanza `traducción <idioma> incompleta: …`. Si un nombre accesible se repite en un idioma, lanza `accessibleName repetido en <idioma>: …`.
- **Casillas del PDF** (`pyText`): cada campo tiene que existir en el PDF, con el tipo esperado (`/Btn` para casillas, `/Tx` para texto); cada casilla tiene que tener estado "on"; y no puede quedar ningún campo del PDF sin mapear.

Salidas (`OUTPUTS`):

| Clave | Archivo | Se escribe |
|---|---|---|
| `ts` | `packages/character-sheet/src/generated/fields.gen.ts` | siempre |
| `schema` | `packages/character-sheet/src/generated/sheet.schema.json` | siempre |
| `py` | `apps/api/character_sheet/fields.py` | solo si se leyeron las casillas del PDF |
| `pyInit` | `apps/api/character_sheet/__init__.py` | ídem |

Todas llevan la cabecera `GENERADO por scripts/gen.mjs — no editar`. Si algo falla, el CLI imprime `gen: <mensaje>` y
sale con código 1.

### `scripts/gen.d.mts`

Tipos de `gen.mjs` para importarlo desde los tests en TypeScript: `PdfField` (`{ ft, on }`), `SheetTranslation` (la
forma de `source/i18n/<idioma>.json`) y las firmas de los exports. No declara `flatten`, que sí se exporta.

### `scripts/python.mjs` y `scripts/python.d.mts`

Cómo ejecutar Python con `pypdf` desde Node:

- `runPython(args, options?)`: ejecuta `python -I <args>` y devuelve la salida estándar. Si `uv` está instalado usa `uv run --quiet --project apps/api python` (el entorno de `apps/api`, donde `pypdf` es dependencia y `uv` lo crea o sincroniza si hace falta); si no, usa el `python3` del sistema, que tiene que tener `pypdf` instalado a mano. `-I` aísla del entorno del usuario. Buffer de 16 MB.
- `hasPypdf()`: si hay un Python con `pypdf` disponible. La usa `fields.test.ts` para saltear la comparación de `fields.py`.

La detección de `uv` (`uv --version`) se hace una vez, al importar el módulo. `python.d.mts` tipa ambas funciones.

### `scripts/read_checkboxes.py`

Lee los campos de formulario del PDF con `pypdf` y los vuelca como JSON por stdout:
`{ pdf_id: { "ft": "/Tx" | "/Btn", "on": str | None } }`, ordenado por clave.

- Recorre las anotaciones `/Widget` de cada página; `/T` (nombre) y `/FT` (tipo) se buscan en la anotación o subiendo por `/Parent` (`inherited`).
- En las casillas (`/Btn`), `on` es el nombre del estado "activado": la única clave de `/AP /N` distinta de `/Off`, sin la barra. Ese valor es el que hay que escribir para tildar la casilla en el PDF.
- Falla (código 1 y mensaje en stderr) si falta el argumento, si no hay `pypdf`, si no puede abrir el PDF, si un widget no tiene `/T` o `/FT`, si una casilla no tiene `/AP /N` o tiene más de un estado activo, si un nombre se repite con estados distintos o si el PDF no tiene campos.

## Salidas

### `src/generated/fields.gen.ts`

Código generado (3056 líneas). No se edita a mano. Exports:

| Export | Tipo | Contenido |
|---|---|---|
| `FieldKey` | tipo | Unión de las 414 claves (`"name" \| "background" \| …`). |
| `FIELDS` | `readonly (Field & { key: FieldKey })[]` | Los 414 campos en orden: `key`, `label` (español), `type`, `multiline`, `pdfId`, `bbox`, `page`, `section` y, si corresponde, `shape` y `role`. |
| `FIELDS_BY_KEY` | `Record<FieldKey, Field>` | Índice por clave. Las secciones lo usan para sacar los bbox. |
| `ACCESSIBLE_NAME` | `Record<FieldKey, string>` | Nombre accesible en español. |
| `SectionInfo` | interfaz | `{ title, page, table?, columns?, rows? }`. |
| `SECTIONS` | `Record<string, SectionInfo>` | Las 31 secciones en orden, con su título en español. |
| `SectionText` | interfaz | `{ title, columns? }`: textos de una sección en un idioma. |
| `FIELD_LABELS` | `Localized<Record<FieldKey, string>>` | Label de cada campo por idioma (`es` se calcula desde `FIELDS`). |
| `ACCESSIBLE_NAMES` | `Localized<Record<FieldKey, string>>` | Nombre accesible por idioma (`es` es `ACCESSIBLE_NAME`). |
| `SECTION_TEXTS` | `Localized<Record<string, SectionText>>` | Título (y columnas) de cada sección por idioma. |

`Localized` viene de `@repo/i18n`: un objeto con una entrada por idioma (`es`, `en`, `pt`).

### `src/generated/sheet.schema.json`

JSON Schema (draft 2020-12) de un personaje guardado como valores de la hoja:
`{ version: 1, values: { <clave>: string | boolean } }`, con `additionalProperties: false` en ambos niveles. Cada
propiedad de `values` es `boolean` (casillas) o `string` (texto) y lleva como `title` el nombre accesible en
español. `$id` es `https://repo.local/character-sheet/sheet.schema.json` (un dominio ficticio).

:::note
Hoy nadie lo importa: el `package.json` no lo exporta y ningún archivo del monorepo lo lee (fuera de `docs/`, `git grep
sheet.schema.json` solo encuentra el propio archivo y `gen.mjs`). Además, como
`values` no admite propiedades adicionales, un documento con las claves extra de la app (`extra.shield`,
`extra.expertise.*`) no validaría contra este esquema.
:::

### `apps/api/character_sheet/fields.py` y `__init__.py`

`FIELDS: dict[str, Field]` con, por clave, `pdf_id`, `type` (`"text"` o `"checkbox"`) y `on` (estado activado de la
casilla, `None` en texto), pensado para volcar valores al PDF original con `pypdf` (`NameObject("/" + on)`). Solo
trae los 410 campos del PDF: la página 3 queda afuera.
`__init__.py` reexporta `FIELDS`. Hoy ningún módulo de `apps/api` los importa: `git grep character_sheet -- apps/api`
fuera de la carpeta no encuentra nada, y ningún código de la API usa `pypdf` ni el PDF (`pypdf` está en el
grupo `dev` de `pyproject.toml` y solo lo usa este codegen). El volcado al PDF todavía no existe.

## Por qué así

### El mapa a mano es la fuente de verdad

- **Por qué:** los nombres de los campos del PDF oficial no tienen semántica (`text_1weyj`, `checkbox_199etan`), así
  que alguien tuvo que mirar la hoja y decir qué es cada uno. Ese trabajo vive en un solo JSON con clave, label, bbox
  e id del PDF, y todo lo demás (TypeScript, JSON Schema, Python) se deriva de ahí. `generate()` es pura para que el
  test regenere en memoria y compare con lo commiteado.
- **Qué se descartó:** leer los campos del PDF en tiempo de ejecución o escribir `fields.gen.ts` a mano.
- **Consecuencia o costo:** cambiar un campo es editar el mapa y correr `gen`; olvidarse rompe
  `src/generated/fields.test.ts`. El PDF se sigue leyendo, pero solo en el codegen, para validar que cada campo
  existe con su tipo y sacar el estado «on» de cada casilla.

### La regla de multilínea: `textarea_` y alto mayor a 24 pt

- **Por qué:** el PDF marca como `textarea_` campos que en la hoja son una sola línea (las notas de armas miden
  11 pt, las de conjuros 16 pt, «Herramientas» 21 pt, que el brief describe como línea). Usar solo el prefijo daría
  `<textarea>` donde no entran dos renglones; usar solo el alto, convertiría en área un campo `text_` alto. Con las
  dos condiciones (`isMultiline`), 24 pt es «más de unas dos líneas de 12 pt».
- **Qué se descartó:** una lista a mano de campos multilínea en el mapa.
- **Consecuencia o costo:** un campo nuevo que tenga que ser área necesita un `pdf_id` que empiece con `textarea_` y
  más de 24 pt de alto; por eso los de la página 3 llevan ids sintéticos `textarea_p3_<clave>`.

### La página 3 con `pdf: false` e ids sintéticos

- **Por qué:** la historia completa y el tesoro no están en el PDF, pero tenían que pasar por el mismo circuito que
  el resto: `FIELDS`, nombres accesibles por idioma, `ControlLayer`, e2e de bbox. Una página con `pdf: false` en el
  mapa entra en todo eso y `gen.mjs` la deja afuera de `fields.py` (marca cada campo con `inPdf`, que no se escribe en
  `fields.gen.ts`). El test `page 3 is our own` lo verifica.
- **Qué se descartó:** campos `extra.*` con controles propios fuera del mapa, que no tendrían bbox, label ni
  traducción generados.
- **Consecuencia o costo:** `stats.fields_total` (414) deja de coincidir con `fields_mapped` (410); el codegen valida
  contra el total.

### Traducciones validadas en estricto

- **Por qué:** una clave que falta en `en.json` haría que un control quede con el label en español en una hoja en
  inglés, y nadie lo notaría. `checkTranslations` exige exactamente las claves del mapa, sin textos vacíos ni claves de
  más, y `generate` lanza `traducción <idioma> incompleta: …`. Además los nombres accesibles tienen que ser únicos en
  cada idioma, porque son lo que leen los lectores de pantalla y lo que buscan los tests.
- **Qué se descartó:** caer al español cuando falta una traducción (eso hace `localization.ts` solo para claves que no
  están en el mapa).
- **Consecuencia o costo:** agregar un campo al mapa obliga a traducirlo en todos los idiomas en el mismo cambio.

## Cómo y cuándo regenerar

Hay que regenerar cuando cambia el mapa (`source/dnd-2024-sheet.map.json`), alguna traducción
(`source/i18n/*.json`), el PDF de `apps/api/assets/` o el propio `gen.mjs`.

```bash
pnpm --filter @repo/character-sheet gen
```

Requisitos: Node 24 y un Python con `pypdf` (lo más simple es tener `uv` instalado; ver `scripts/python.mjs`). Sin
Python con `pypdf`, `readCheckboxes` falla y el CLI no escribe nada: no hay modo "solo TypeScript" desde la línea de
comandos (solo `generate(map, null)` desde código).

Después de regenerar, commitear los cuatro archivos juntos. El test `src/generated/fields.test.ts` regenera en
memoria y compara con lo commiteado (ver [Tests](./character-sheet-testing.md)), así que olvidarse de regenerar
rompe la CI.

:::tip Agregar un idioma
`TRANSLATED_LOCALES` tiene que coincidir con `LOCALES` de `@repo/i18n`. Para sumar un idioma: agregarlo en
`@repo/i18n`, crear `source/i18n/<idioma>.json` con todas las claves (los mensajes de `checkTranslations` dicen qué
falta), agregarlo a `TRANSLATED_LOCALES` y a `gen.d.mts`, regenerar y completar los textos `Localized` de las
secciones y primitivas.
:::
