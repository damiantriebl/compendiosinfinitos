---
title: "Hoja de personaje: páginas, secciones y primitivas"
sidebar_label: "Hoja: componentes"
sidebar_position: 12
description: Componentes de @repo/character-sheet, desde la página y la capa de controles hasta cada sección y cada primitiva SVG o HTML.
---

Los componentes de `@repo/character-sheet` se organizan en tres capas:

| Carpeta | Qué hay | Depende de |
|---|---|---|
| `src/page/` | El esqueleto: la hoja completa, cada página y la capa que ubica los controles (410 del PDF y 4 de la página 3). | estado, campos generados |
| `src/sections/` | El diseño propio de cada zona de la hoja: decoración SVG y control de cada campo. | primitivas, campos generados |
| `src/primitives/` | Piezas reutilizables: decoración SVG (cajas, títulos, escudos…) y controles HTML (`TextField`, `NumberField`, `SelectField`, `ComboField`, `TextArea`, `MarkdownArea`, `Marker`). | estado, medidas |

La visión general está en [la página del paquete](./character-sheet.md); el estado y los idiomas, en
[Estado, tipos e idiomas](./character-sheet-state.md).

## Sistema de coordenadas: `measurements.ts` y `styles.css`

Toda la hoja usa **puntos del PDF** (pt), con origen arriba a la izquierda, igual que el mapa. Hay dos formas de
llevarlos a pantalla:

- **Decoración SVG**: cada página tiene un `<svg viewBox="0 0 603.12 774">` a página completa, así que dentro del SVG un número es directamente un pt.
- **Controles HTML**: se ubican con `position: absolute` usando la unidad CSS `--sheet-pt`.

`src/measurements.ts` exporta:

| Export | Qué es |
|---|---|
| `PAGE_WIDTH` | `603.12` (ancho de la página en pt). |
| `PAGE_HEIGHT` | `774`. |
| `pt(n)` | `"calc(n * var(--sheet-pt))"`: una longitud CSS que escala con el ancho de la página. |
| `position(bbox)` | Estilo `{ position: "absolute", left, top, width, height }` para un bbox `[x, y, w, h]` en pt. |

`src/styles.css` (exportado como `@repo/character-sheet/styles.css`):

- Importa `primitives/primitives.css`.
- `.sheet` define los tokens de color: `--sheet-paper` (`#fbfaf7`), `--sheet-ink` (`#1a1a1a`), `--sheet-line` (`#8c8c8c`), `--sheet-line-soft` (`#c9c9c9`), `--sheet-grid` (`#d9d9d9`) y `--sheet-focus` (`#fff1b8`), y la fuente: `var(--sheet-font, "Montserrat"), Arial, sans-serif`. La fuente **la carga la app** (en `apps/web`, `next/font` en la variable `--sheet-font`).
- `.sheet-page` es `position: relative`, ancho 100 %, `aspect-ratio: 603.12 / 774`, `container-type: inline-size` y define `--sheet-pt: calc(100cqw / 603.12)`: 1 pt es una fracción del ancho real del contenedor, así la hoja escala sin JavaScript.
- `@media print`: fondo blanco y salto de página después de cada `.sheet-page`.

:::note Constante repetida
`603.12` aparece en `measurements.ts` y dos veces en `styles.css` (el CSS no puede importar la constante). Si
cambiara el tamaño de página, hay que tocar los tres lugares.
:::

## `src/page/`: el esqueleto

### `Page.tsx`

`Page({ number, locale?, decoration?, children? })` dibuja una página (no es `"use client"`: sirve en server
components).

- Un `<section class="sheet-page" data-page={number}>` con `aria-label` "Hoja de personaje, página N" (o "Character sheet, page N" / "Ficha de personagem, página N" según `locale`; por defecto `es`). Al tener nombre accesible, cada página es una región (`role="region"`).
- Capa 1: `<svg class="sheet-decoration">` absoluto a página completa, `aria-hidden`, `focusable="false"` y `pointer-events: none`, con `viewBox` en pt. Adentro va `decoration`.
- Capa 2: `<div class="sheet-control-layer">` absoluto encima, con `children` (normalmente un `ControlLayer`).

### `ControlLayer.tsx`

`ControlLayer({ page, render? })` recorre `FIELDS` filtrados por página y, por cada campo, llama a
`render(field, locale)`:

- si devuelve algo distinto de `undefined`, usa eso (envuelto en un `Fragment` con `key` = clave del campo);
- si devuelve `undefined`, usa `GenericControl`.

Como compara con `undefined`, un `render` que devuelve `null` **oculta** el campo. `render` recibe el idioma como
argumento porque no es un componente y no puede leer el contexto. Exporta el tipo
`RenderField = (field: Field, locale: Locale) => ReactNode | undefined`.

`GenericControl({ field })` es el control de respaldo, conectado al estado con `useField` y con `name`,
`data-pdf-id` y `aria-label` (nombre accesible en el idioma de la hoja):

| Campo | Control | Tamaño de letra |
|---|---|---|
| `checkbox` | `<input type="checkbox" class="sheet-control sheet-checkbox" data-shape>` | — |
| texto `multiline` | `<textarea class="sheet-control sheet-text sheet-text--area">` | 7 pt, interlineado 10 pt |
| texto | `<input type="text" class="sheet-control sheet-text">` | 70 % del alto del bbox, entre 6 y 14 pt |

Los estilos del control genérico (`GENERIC_CSS`) se inyectan con `<style href="sheet-generic-controls"
precedence="default">`: React 19 lo sube al `<head>` y lo deduplica por `href`, así se inserta una sola vez aunque
haya dos `ControlLayer`. La base va dentro de `:where(.sheet-control)` (especificidad 0) porque ese `<style>` se
inyecta después de `primitives.css` y, con `.sheet-control` a secas, pisaba los estilos de las primitivas.

Con `Dnd2024Sheet` ningún campo cae en el control genérico (lo verifican los tests de secciones); el genérico queda
para usos parciales como las páginas de desarrollo.

### `CharacterSheet.tsx`

`CharacterSheet({ initial?, liveValues?, locale?, decoration?, render?, style?, onValuesChange?, readOnly?, options?, catalogPicker?, catalogViewer? })` (`"use client"`) es la hoja
completa sin diseño propio:

```text
div.sheet (style)
└─ SheetProvider (initial, liveValues, locale, onValuesChange, readOnly, options, catalogPicker, catalogViewer)
   ├─ Page 1 (decoration[1]) → ControlLayer page=1 (render)
   ├─ Page 2 (decoration[2]) → ControlLayer page=2 (render)
   └─ ExtraPage → Page 3 (decoration[3]) → ControlLayer page=3 (render), o el botón para abrirla
```

`decoration` es `{ 1?: ReactNode; 2?: ReactNode; 3?: ReactNode }`.

`ExtraPage` decide la página 3 (propia, no está en el PDF): se muestra si alguno de sus campos (`chronicle`,
`magic_items`, `potions`, `scrolls`) tiene texto, y una vez visible no se esconde aunque se borre todo (se vuelve a
decidir al remontar la hoja). Sin texto, en una hoja editable, deja el botón «Agregar hoja de historia y tesoro»
(`.sheet-add-page`, oculto al imprimir) para abrirla a mano; en solo lectura no muestra nada. Las páginas de desarrollo de `apps/web` la usan con la
decoración y el `render` de una sola sección.

`liveValues` son valores que llegan desde afuera con la hoja montada (en `/personajes`, lo que el generador lleva
escrito). Cada objeto nuevo reemplaza el estado entero: es una instantánea, no un parche, y el mismo objeto no se
vuelve a aplicar. `SheetProvider` lo compara durante el render, sin efecto y sin remontar los campos.

## `src/sections/`: el diseño de cada zona

Cada módulo de sección exporta, por convención:

- `XxxDecoration`: un fragmento SVG en pt para el `<svg>` de la página (sin `SheetDefs`, que pone el índice de la página). Lee el idioma con `useSheetLocale()`.
- `renderXxx(field, locale)`: el control propio de cada campo de sus secciones, o `undefined` si el campo es de otra sección.
- `XXX_SECTIONS`: la lista de secciones del mapa que resuelve.

Todos son `"use client"`: las decoraciones leen el idioma del contexto y las funciones `render` tienen que poder
pasarse como referencia de cliente. La geometría sale de dos fuentes: **marcos medidos** sobre `ov-1.png` (página
1) o sobre los bbox (página 2), y **piezas derivadas** de los bbox del mapa (`FIELDS_BY_KEY`), así la decoración
envuelve a los campos sin moverlos. Los textos de la decoración se declaran como `Localized` junto a la geometría y
se resuelven con `translate()` de `@repo/i18n`.

### `Dnd2024Sheet.tsx`

`Dnd2024Sheet({ initial?, liveValues?, locale?, style?, onValuesChange?, readOnly?, options?, catalogPicker?, catalogViewer? })`: la hoja con el diseño completo. Llama a
`CharacterSheet` con `decoration={{ 1: <Page1Decoration />, 2: <Page2Decoration />, 3: <Page3Decoration /> }}` y un
`render` que delega en `renderPage1`, `renderPage2` o `renderPage3` según `field.page`. Es lo que usa `/personajes`.

`options` (`FieldOptions`: por clave de campo, textos u opciones `{ value, label }`) llega a los controles con
`useFieldOptions(key)` (valores), `useFieldChoices(key)` (valor y texto) o `useSheetOptions()` (todo).
La hoja no importa `@repo/rules` (sería un ciclo: `rules` usa la hoja en sus tests), así que la web pasa
`sheetOptions(locale)`: `class`, `subclass`, `subclass@<clase>`, `species`, `background` (listas con texto libre) y
`size`, `alignment`, `spellcasting_ability` (cerradas).

`catalogPicker` (`CatalogPicker` de `src/catalog.ts`) es el buscador de conjuros y dotes: `search`, `pick` y
`create`. La hoja no conoce la red; la web lo arma con Server Actions. Los controles lo leen con `useCatalogPicker()`.
Sin picker, el nombre del conjuro y las dotes son texto, como antes. Ver
[Buscador de conjuros y dotes](#buscador-de-conjuros-y-dotes-sectionscatalog-fieldstsx).

`catalogViewer` (`CatalogViewer` de `src/catalog.ts`) abre la tarjeta completa de un conjuro: `spellId(name, ref)`
dice a qué id apunta una fila (o `undefined` si es texto a mano) y `open(kind, id)` la muestra. Quien monta la hoja
conoce el catálogo: la web resuelve con `spellRowId` de `@repo/rules`, la misma regla que al guardar. Anda también en
solo lectura (el link compartido). Los controles lo leen con `useCatalogViewer()`.

**Qué acepta cada campo:** `src/sections/field-formats.ts` (`fieldFormat(key)`) es la única tabla de formatos; las
secciones la usan con `typedControl(field, aria, locale, opciones)`. Números (`NumberField`): nivel 1–20, PX, CA,
PG, puntuaciones 1–30, monedas, espacios de conjuro (tope = casillas de su fila), CD; con signo («+3»):
modificadores, salvaciones, pericias, iniciativa, ataque de conjuro, bonificador de competencia; distancia: velocidad;
nivel de conjuro 0–9 (0 = marca de truco). Listas cerradas (`SelectField`): tamaño, alineamiento, atributo de
lanzamiento. Con texto libre (`ComboField`): especie, trasfondo, subclase. Dados de golpe: solo cifras, «d» y «+».

### `page1/index.tsx` y `page2/index.tsx`

- `Page1Decoration`: `SheetDefs` + `HeaderDecoration` + `AbilitiesDecoration` + `RightColumnDecoration` + `TrainingDecoration`.
- `renderPage1(field, locale)`: `renderHeader ?? renderAbilities ?? renderRightColumn ?? renderTraining`.
- `Page2Decoration`: `SheetDefs` + `SpellsDecoration` + `RightColumn2Decoration`.
- `renderPage2(field, locale)`: `renderSpells ?? renderRightColumn2`.

Solo `page1/index.tsx` se reexporta desde `src/index.ts`; `page2`, `page3` y los módulos de cada sección no son API
pública.

### `page3/index.tsx`

La página propia de los personajes extensos ([equipo, historia y tesoro](../ai/loot-tables.md)). Exports:
`PAGE_3_KEYS`, `Page3Decoration` y `renderPage3(field, locale)`.

Arriba, la historia completa (`chronicle`, a todo el ancho); abajo, tres columnas iguales: Objetos mágicos
(`magic_items`), Pociones (`potions`) y Pergaminos (`scrolls`). Mismo lenguaje que la columna derecha de la página 2:
cada caja es un `Frame` con `Box` doble biselado, `Heading` arriba y la grilla de puntos detrás del texto, y envuelve
el bbox del mapa con un margen fijo (`PAD_X`, `PAD_TOP`, `PAD_BOTTOM`). Controles: `chronicle` → `MarkdownArea`
8 pt (entran unas 600 palabras con cuatro títulos); el tesoro → `TextArea` 7,5 pt, un ítem por línea (lugar para unas
11; con full equipado son 4 como mucho).

### Qué dibuja cada sección

| Módulo | Secciones del mapa | Zona de la hoja | Campos |
|---|---|---|---|
| `page1/header.tsx` | `identity`, `defense`, `hit_points`, `hit_dice`, `death_saves` | Cabecera a todo el ancho (y ≈ 10–85 pt) y banda divisoria | 19 |
| `page1/abilities.tsx` | `proficiency_bonus`, `ability_str` … `ability_cha`, `heroic_inspiration` | Columnas izquierda y media | 62 |
| `page1/right-column.tsx` | `quick_stats`, `weapons_and_cantrips`, `class_features`, `species_traits`, `feats` | Columna derecha (x ≈ 221,5–591,5 pt) | 32 |
| `page1/training.tsx` | `equipment_training` | Pie de las columnas izquierda y media | 6 |
| `page2/spells.tsx` | `spellcasting`, `spell_slots`, `cantrips_and_spells` | Columna principal (≈ 2/3) | 275 |
| `page2/right-column.tsx` | `appearance`, `backstory_personality`, `languages`, `equipment`, `coins` | Columna derecha (x = 405,5, ancho 186) | 16 |
| `page3/index.tsx` | `chronicle`, `magic_items`, `potions`, `scrolls` | Página 3 propia: historia arriba, tesoro abajo en tres columnas | 4 |

#### `page1/header.tsx`

Exports: `HEADER_SECTIONS`, `SHIELD_KEY` (`"extra.shield"`), `HeaderDecoration`, `renderHeader`.

Decoración (constantes de geometría `TOP = 10`, `BOTTOM = 85`, `IDENTITY`, `MEDALLION`, `SHIELD`, `VITALS`):

- **Identidad**: `Box` doble con remate de esquina propio (`CornerFinial`, arco cóncavo con rombo) y cinco líneas de escritura (nombre a todo el ancho; trasfondo/clase y especie/subclase en dos columnas), con el rótulo **debajo** de cada línea (`Caption` a 6,3 pt de la línea, con `maxWidth` para achicar traducciones largas).
- **Nivel / PX**: `Medallion` ovalado con divisor a 0,605 del alto, caja para el nivel y línea para los PX.
- **Clase de armadura**: `ArmorClassShield`, rótulo en dos renglones ("Clase de / Armadura"), caja del valor y el rombo "Escudo" dibujado.
- **Puntos de golpe · Dados de golpe · T.S. contra muerte**: una `Box` doble con dos divisiones verticales (x = 487 y 537), un `Heading` por bloque, líneas y rótulos (Actuales, Temp, Máx., Gastados, Éxitos, Fallos) y una cadena que une los rombos de éxitos y fallos.
- **Banda divisoria**: `Band` a todo el ancho con cartela central de 150 pt (ocupa el lugar del logo del original sin reproducirlo).

Controles (`renderHeader`):

| Campo | Control |
|---|---|
| casillas (muerte) | `Marker` rombo |
| `class` | `ClassField` 8,5 pt (`class-editor.tsx`): no se escribe; abre el panel de clases |
| `level` | `LevelField` (`NumberField` 1–20; solo lectura en multiclase) |
| `subclass` | `SubclassField`: sin clase, solo lectura («Elegí una clase primero»); con clase, `ComboField` con las subclases de esa clase (una homebrew no tiene lista: texto libre); solo lectura en multiclase |
| `species`, `background` | `ComboField` 8,5 pt con la lista de la SRD |
| `name` | `TextField` 9,5 pt |
| resto (`level`, `xp`, `ac`, puntos y dados de golpe) | `TextField number` (9 pt por defecto; `level` 12, `xp` 7,5, `ac` 17, `hp_current` 18) |
| `ac` | además, `ShieldMarker` |

`ShieldMarker` es una casilla real **sin** `data-pdf-id` (el PDF no tiene campo para el escudo, ver la `note` de
`defense` en el mapa), guardada en `extra.shield`. Usa las clases de `Marker` pero es un `<span>`, no un `<label>`, así
que no tiene el área de clic ampliada de `Marker`.

#### `page1/abilities.tsx`

Exports: `ABILITY_SECTIONS`, `AbilitiesDecoration`, `renderAbilities`.

`CARDS` define las seis tarjetas: atributo, título `Localized`, marco medido sobre `ov-1.png` y lista de skills con su
nombre en minúscula por idioma (con `\n` para partir en dos líneas, y `size` más chico donde no entra, como "Trato
con animales"). Fuerza, Destreza y Constitución van en la columna izquierda (x = 11,5), Inteligencia, Sabiduría y
Carisma en la media (x = 118).

Decoración:

- `ProficiencyBonusCard`: caja con título en dos renglones, husos a los lados y doble marco biselado alrededor del valor.
- `AbilityCard`: `Box` doble con `Heading` sin filete, `AbilityCircle` centrado en el bbox de `<ability>.mod` con la caja de `<ability>.score` (bbox + 1,5 pt de margen), rótulo "Puntuación", divisores y un `RowCaption` por fila (salvación y cada skill). `RowCaption` ubica el rótulo a la derecha del valor, en la vertical media entre el círculo de competencia y el valor (en el mapa no siempre comparten centro), y lo achica hasta el borde de la tarjeta.
- `InspirationCard`: caja con engaste en rombo alrededor de la casilla y husos hacia los lados.

Controles (`renderAbilities`):

| Campo | Control |
|---|---|
| `heroic_inspiration` | `Marker` rombo |
| `*.save_prof` | `Marker` círculo (dos estados) |
| `<ability>.<skill>_prof` | `Marker` círculo **triestado** (sin competencia → proficiency → expertise) |
| `proficiency_bonus`, `*.mod` | `TextField number` |
| `*.score` | `TextField number` 9 pt |
| salvación y skills | `TextField line`, centrado, 7 pt |

#### `page1/right-column.tsx`

Exports: `RIGHT_COLUMN_SECTIONS`, `RightColumnDecoration`, `renderRightColumn`.

Decoración:

- Cuatro `StatBox` (Iniciativa, Velocidad, Tamaño, Percepción pasiva), cajas de 84 × 44,5 pt centradas en su campo; el título se achica con `fittingSize` para entrar.
- `WeaponsTable`: caja con título y los cuatro encabezados de columna ubicados sobre el bbox de la celda de la fila 1 (con `maxWidth` hasta la columna siguiente), más un filete con rombos. En portugués el encabezado "Bônus de Ataque/CD" se abrevia a "Bônus Atq./CD" porque no entra.
- `AreaBox` para Rasgos de clase (dos áreas, una por columna), Atributos de especie y Dotes, cada área con retícula fina (`Grid pattern="lines"`) y contorno.

Controles (`renderRightColumn`): `quick_stats` → `TextField number` 12 pt; celdas de armas → `TextField line` 7 pt
(centrado en `attack_bonus_dc`); rasgos y especie → `TextArea` 7 pt; dotes → `FeatsField` (el `TextArea` de 7 pt más
el botón «+» del buscador, si hay picker).

#### `page1/training.tsx`

Exports: `TRAINING_SECTIONS`, `TrainingDecoration`, `renderTraining`.

Caja `FRAME = [11.5, 617.5, 198, 146]` con título "Entrenamiento y competencias con equipo", rótulo "Armaduras" y el
nombre de cada armadura junto a su rombo (Ligeras, Medias, Pesadas, Escudos), "Armas" con área de puntos y
"Herramientas" con contorno. `inside()` recorta las áreas al interior del marco porque algunos bbox del mapa pisan el
borde. Controles: casillas → `Marker` rombo; `weapons` (multilínea) → `TextArea` 7 pt; `tools` → `TextField` 7,5 pt.

#### `page2/spells.tsx`

Exports: `SPELL_SECTIONS`, `SpellsDecoration`, `renderSpells`.

- `MagicBlock` (`MAGIC_FRAME = [11.5, 10, 388, 121]`, divisor vertical en x = 160): a la izquierda, la aptitud mágica (línea + rótulo) y las tres cajas (modificador, CD de salvación, bonificador de ataque) con rótulos en dos renglones (`MultilineCaption`); a la derecha, "Espacios de conjuro" con encabezados Niv./Total/Gastados para cada columna de niveles (1, 4 y 7), el número de cada nivel y la línea bajo cada total.
- `SpellsTable` (`TABLE_FRAME = [11.5, 139, 388, 626]`): título y los ocho encabezados de columna (abreviados donde la columna mide ~30 pt, como "Tiempo / de lanz."; C, R y M centrados).

Controles (`renderSpells`): casillas → `Marker` rombo; `spellcasting_ability` → `TextField` 8,5 pt; las otras tres
cajas → `TextField number` 12 pt; `spell_slots` → `TextField number` 7,5 pt; nivel del conjuro → `TextField line
number` 7 pt; nombre del conjuro → `SpellNameField` (un buscador si hay picker; si no, `TextField line` 6,5 pt); el
resto de las celdas → `TextField line` 6,5 pt (las notas de conjuros son de una línea, ver la regla de multilínea en
[Generación](./character-sheet-generation.md)).

#### `page2/right-column.tsx`

Exports: `RIGHT_COLUMN_2_SECTIONS`, `RightColumn2Decoration`, `renderRightColumn2`.

Cinco cajas apiladas (`FRAMES`: aspecto, historia y personalidad, idiomas, equipo, monedas) con `Frame` (`Box` doble
+ `Heading`) y áreas de puntos (`DotsArea`). Historia lleva el rótulo "Alineamiento" bajo su línea; Equipo, un
divisor y el rótulo "Sintonización"; Monedas, una caja por moneda con la abreviatura arriba (PC, PP, PE, PO, PPT en
español; CP, SP, EP, GP, PP en inglés; PC, PP, PE, PO, PL en portugués) y el nombre del metal abajo. Controles:
casillas de sintonización → `Marker` rombo; historia y personalidad → `MarkdownArea` 7 pt; las otras áreas
multilínea → `TextArea` 7 pt; monedas → `TextField number` 8 pt;
el resto (alineamiento, sintonización) → `TextField line` 7,5 pt.

## `src/primitives/`: piezas reutilizables

`primitives/index.ts` reexporta todo `decoration`, `grid`, `text-field`, `text-area` y `marker`, más `beveledPath`,
`diamondPath` y `spindlePath` de `svg-common` y el tipo `Align` de `controls-common`.

### Controles HTML

Los tres controles comparten estas reglas:

- **Posición**: por defecto aplican `position(field.bbox)`: `left`, `top`, `width` y `height` en `calc(n * var(--sheet-pt))`. Con `positioned={false}` no se posicionan (los ubica un contenedor).
- **Atributos**: `name = field.key`, `data-pdf-id = field.pdfId`, `aria-label = ariaLabel ?? field.label`. Las secciones siempre pasan `ariaLabel` con el nombre accesible traducido.
- **Estado**: leen y escriben con `useField(field.key)`.
- **Letra**: `fontSize(n)` = `max(11px, calc(n * var(--sheet-pt)))`, nunca por debajo de 11 px para que se lea en pantalla.

#### `TextField` (`text-field.tsx`)

`<input type="text">` transparente sobre el bbox.

| Prop | Tipo | Por defecto | Efecto |
|---|---|---|---|
| `field` | `Field` | — | Campo a mostrar. |
| `ariaLabel` | `string` | `field.label` | Nombre accesible. |
| `line` | `boolean` | `false` | Borde inferior (línea de escritura, clase `sheet-field--line`). |
| `number` | `boolean` | `false` | Variante numérica: centrada, cifras tabulares, peso 600 (`sheet-field--number`), sin corrector ortográfico. |
| `align` | `"left"`, `"center"` o `"right"` | izquierda (centro con `number`) | Alineación. |
| `size` | `number` (pt) | 8; con `number`, 62 % del alto del bbox entre 8 y 18 | Cuerpo de letra. |
| `placeholder`, `readOnly`, `className`, `style` | | | Pasan al input (`style` se aplica al final). |
| `positioned` | `boolean` | `true` | Ver arriba. |

Lleva `autoComplete="off"` y `spellCheck={!number}`.

#### `TextArea` (`text-area.tsx`)

Un `<div class="sheet-area">` posicionado con un `<textarea>` adentro (sin redimensionar).

| Prop | Por defecto | Efecto |
|---|---|---|
| `field`, `ariaLabel`, `placeholder`, `readOnly`, `positioned`, `className`, `style` | como `TextField` | `className` y `style` van al contenedor. |
| `line` | `false` | Renglones: una línea fina cada interlineado (`sheet-area__text--ruled`). |
| `align` | `"left"` | |
| `size` | 7 pt | |

**Marca de desborde**: un efecto mide `scrollHeight > clientHeight + 1` al cambiar el texto y, con un
`ResizeObserver`, cuando cambia el tamaño de la caja (la página escala). Si desborda, muestra un triángulo en la
esquina inferior derecha (`sheet-area__overflow`) con `title` y un texto oculto, y conecta el aviso al textarea con
`aria-describedby`. Los textos del aviso están en `OVERFLOW_TEXTS` (exportado, `Localized`); `OVERFLOW_TEXT` es la
versión en español.

#### `MarkdownArea` (`markdown-area.tsx`)

Un `TextArea` que muestra el texto formateado cuando no se está editando. Lo usan `backstory_personality` (página 2)
y `chronicle` (página 3), que el generador escribe en Markdown.

| Prop | Por defecto | Efecto |
|---|---|---|
| `field`, `ariaLabel`, `readOnly`, `className`, `style` | como `TextArea` | |
| `size` | 7 pt | |

- **El `<textarea>` no se va nunca del DOM**, con su `name` y su `data-pdf-id`: guardar, el e2e y el volcado al PDF
  lo siguen leyendo. Mientras se ve el formato queda transparente (`sheet-markdown__source--hidden`) debajo de la
  vista.
- **La vista** (`sheet-markdown__view`, `data-testid="<clave>-markdown"`, `aria-hidden`) se muestra si hay texto y la
  hoja es de solo lectura o el campo no tiene foco. Un clic en la vista le da el foco al textarea, y se edita el texto
  crudo; al salir, vuelve el formato.
- **Marca de desborde**: la misma de `TextArea` (`OVERFLOW_TEXTS`, `sheet-area__overflow`, `aria-describedby`),
  midiendo lo que se ve: la vista formateada o, mientras se edita, el textarea.
- **Markdown acotado**: `react-markdown` con `allowedElements` (párrafos, negrita, cursiva, títulos 1 a 4, listas,
  citas, separador y salto de línea), `unwrapDisallowed` y `skipHtml`. El HTML crudo no se dibuja ni como texto.

#### `NumberField` (`number-field.tsx`) y `number-format.ts`

`<input type="text" role="spinbutton">` con un `format`: `int` (min/max), `signed` (siempre con signo), `distance`
(«9 m» de a 1,5; «30 ft» de a 5) o `cantrip` (0–9, el 0 con la marca de truco). Al escribir, un cambio que no encaja
se ignora (no entran letras). ↑/↓ un paso, Shift o RePág/AvPág diez, Ctrl+Inicio/Fin mínimo/máximo. Al salir se
acota y se normaliza («3» → «+3», «99» → «20»). `aria-valuemin/max/now`. No es `type="number"`: no admitiría «+3» y
sus flechas nativas se saldrían del recuadro. Las funciones puras (`isPartial`, `parse`, `format`, `normalize`,
`stepped`) están en `number-format.ts`.

#### `SelectField` (`select-field.tsx`)

`<select>` nativo invisible sobre un texto con el valor: en la hoja se ve «M», en la lista «Mediano (M)». Opción
vacía para borrar; un valor que no está en la lista (hoja vieja) se conserva como opción. Deshabilitado en solo
lectura.

#### Panel de clases (`sections/page1/class-editor.tsx`)

Clic, Enter, Espacio o ↓ en Clase abren un `role="dialog"` con una fila por clase: clase (`ComboField`), nivel
(`NumberField`) y subclase (filtrada por la clase). «Agregar clase» suma una fila (multiclase); si un nombre no está
en la lista es una **clase propia** y aparecen dado de golpe, salvaciones (hasta 2) y atributo de lanzamiento. No
deja aplicar con una fila vacía, un nivel fuera de 1–20, más de 20 en total o más de 2 salvaciones. «Listo» escribe
`class` («Guerrero» o «Guerrero 3 / Mago 2»), `level` (la suma), `subclass` («Campeón» o «— / Evocador») y
`extra.class_data`; Esc, «Cancelar» o un clic afuera cierran sin cambios. El panel tiene su propio `SheetProvider`
(claves `rows.<id>.*`) y sus controles no llevan `data-pdf-id`. `readClassRows` y `classRowsToValues` convierten
entre la hoja y las filas.

#### Buscador de conjuros y dotes (`sections/catalog-fields.tsx`)

El buscador va solo con `catalogPicker` y fuera de solo lectura; si no, los campos son los de siempre. El botón «Ver»
va con `catalogViewer`, también en solo lectura. Spec:
[tarjetas del usuario](../specs/user-cards.md).

- **`SpellNameField`** (`cantrips_and_spells.N.name`): combobox de ARIA. Escribir busca (`picker.search`, con 200 ms
  de espera); la lista muestra primero mis tarjetas («Mi tarjeta») y después la SRD («Nivel 3 · SRD»), y al final
  «+ Crear conjuro «x»». Elegir llama a `pick` y llena la fila (nombre, nivel, tiempo, alcance, C/R/M y notas con la
  duración); lo que el conjuro no tiene se limpia. Crear llama a `create`, que abre el modal de la web. En los dos
  casos se guarda el id en `extra.spell_refs` (`{ "<fila>": id }`). Escribir a mano sin elegir sigue siendo homebrew.
- **`FeatsField`** (`feats`): el `TextArea` de siempre más un botón «+» («Agregar dote») en la esquina de arriba a la
  derecha de la caja. Abre un panel (`role="dialog"`) con su propio buscador; elegir o crear agrega la línea
  `Nombre: descripción` y la entrada en `extra.feat_refs` (`{ "<nombre>": id }`), y cierra el panel.
- **Teclado:** ↓/↑ mueven (y abren la lista si está cerrada), Enter elige, Escape cierra la lista; en el panel de
  dotes, un segundo Escape o un clic afuera cierran el panel.
- **Hacia arriba:** `.sheet-page` corta lo que se sale (`overflow: hidden`). Las filas de conjuro de la parte de abajo
  abren la lista hacia arriba (`data-up`, según `LIST_HEIGHT`), y el panel de dotes se ancla con `right`/`bottom`
  porque la caja está en la esquina de abajo a la derecha de la página 1.
- Una búsqueda que falla igual ofrece «+ Crear»; las respuestas que llegan tarde se descartan con un contador.
- **«Ver»** (con `catalogViewer`, también en solo lectura): si `viewer.spellId(nombre, readRef(extra.spell_refs, fila))`
  da un id, la fila suma un botón con un libro abierto al final del nombre (`SpellViewButton`, 8 pt, clases
  `sheet-combo__button sheet-catalog__view`), y el nombre deja lugar con `padding-right`. Abre la tarjeta con
  `viewer.open("spell", id)`. Escribir otro nombre encima lo saca. No sale al imprimir.
- Los textos son `Localized` del módulo (`TEXT`); los estilos, el bloque «Catálogo» de `primitives.css`.

#### `ComboField` (`combo-field.tsx`)

Campo de texto con desplegable (patrón combobox de ARIA): se elige de la lista o se escribe cualquier otra cosa.
Las opciones son la prop `options` o, si no está, las del `SheetProvider` para `field.key`. **Sin opciones o en
solo lectura** es un `<input>` común, sin botones ni lista.

| Prop | Por defecto | Efecto |
|---|---|---|
| `field`, `ariaLabel`, `line`, `positioned`, `className`, `style` | como `TextField` | `className` y `style` van al contenedor `.sheet-combo`. |
| `size` | 8 | Cuerpo de letra en pt. |
| `multi` | `false` | Valor en tramos «Guerrero 3 / Mago 1»: la lista filtra y reemplaza solo el último tramo y aparece el botón «+». |
| `levelKey` | — | Campo con el nivel que recibe el primer tramo al agregar otro. |
| `toggleLabel`, `addLabel` | «Ver opciones», «Agregar» | Nombres accesibles del chevron y del «+». |

- **Lista**: se abre con el chevron o con ↓/↑ (todas las opciones) o al escribir (filtra sin mayúsculas ni tildes). Enter elige la activa, Escape cierra, al perder el foco se cierra. Los clics en la lista y en los botones no le sacan el foco al input.
- **«+»**: `appendSegment(valor, nivel)` le pone nivel a los tramos que no lo tienen (el primero, el de `levelKey`; los demás, 1) y agrega « / ». Elegir después deja el tramo nuevo en nivel 1 (`replaceLastSegment`).
- Exporta también `lastSegment`, `lastSegmentName`, `replaceLastSegment` y `appendSegment`.
- En impresión se ocultan los botones y la lista.

#### `Marker` (`marker.tsx`)

Casilla real (`<input type="checkbox">`) dibujada como círculo o rombo del tamaño del bbox, dentro de un
`<label class="sheet-marker">` (así un clic en el área ampliada también alterna la casilla).

| Prop | Por defecto | Efecto |
|---|---|---|
| `field`, `ariaLabel`, `positioned`, `className`, `style` | como `TextField` | `className` y `style` van al `<label>`. |
| `shape` | `field.shape`, o `"circle"` | Forma del dibujo (`data-shape`). |
| `triState` | `false` | Ciclo de tres estados para skills. |

- **Dos estados**: el clic alterna `field.key` entre `true` y `false`.
- **Tres estados** (`triState`): cicla 0 → 1 → 2 → 0 (sin competencia, proficiency, expertise). La casilla del PDF (`field.key`) queda en `true` para 1 y 2; el 2 se guarda además en `skillKey(field.key)` = `extra.expertise.<clave>` (dato de la app, no del PDF) y se dibuja con un anillo extra. El estado se anuncia con un texto oculto (`TRI_STATE_LABELS`, por idioma) conectado por `aria-describedby`, y se refleja en `data-state`.
- **Teclado**: la barra espaciadora se maneja a mano (se cancela el comportamiento por defecto en `keydown` y `keyup`, y se ignoran las repeticiones) para que funcione igual en todos los entornos y no dispare un segundo cambio.
- Exporta también `skillKey(key)`.

#### `controls-common.ts`

Utilidades internas de los tres controles: tipo `Align`, `alignCss`, `fontSize(n)`, `positionStyle(field,
positioned)`, `asText(value)` (string o `""`) y `joinClasses(...)`. Desde el índice solo se exporta el tipo `Align`.

### Decoración SVG

Todas las piezas se dibujan dentro del `<svg>` de la página, con coordenadas en pt; son `aria-hidden` y no tienen
estado (no son `"use client"`, sirven en server components). Los colores van en `style` (no en atributos) porque los
atributos de presentación de SVG no aceptan `var()`. Los ornamentos son propios: rombos, husos y filetes.

#### `svg-common.ts`

| Export | Qué hace |
|---|---|
| `r2(n)` | Redondea a 2 decimales para que los `d` queden legibles e iguales en servidor y cliente. |
| `lineStroke(width = 1.2)` | Trazo principal (`--sheet-line`). |
| `softStroke(width = 0.6)` | Trazo secundario (`--sheet-line-soft`). |
| `paperFill`, `lineFill`, `inkFill` | Rellenos con `--sheet-paper`, `--sheet-line` y `--sheet-ink`. |
| `beveledPath(x, y, w, h, b)` | Rectángulo con las cuatro esquinas biseladas; el chaflán nunca supera la mitad del lado menor. |
| `diamondPath(cx, cy, w, h = w)` | Rombo centrado. |
| `spindlePath(x1, x2, cy, thickness)` | Huso: rombo muy alargado que se afina hacia las puntas. |
| `decorative` | `{ "aria-hidden": true }`. |

`beveledPath`, `diamondPath` y `spindlePath` se reexportan desde el índice; el resto es interno (lo importan las
secciones por ruta).

#### `decoration.tsx`

| Componente | Props (por defecto) | Dibuja |
|---|---|---|
| `Box` | `x, y, w, h`, `bevel` (5), `double` (false), `inset` (2,5), `strokeWidth` (1,2), `opaque` (false) | Caja biselada; con `double`, un segundo marco fino hacia adentro; con `opaque`, relleno de papel. |
| `Heading` | `x, y, w, text`, `size` (7,5), `baseline` (1,55 × size), `rule` (true), `finial` (true) | Rótulo de sección centrado arriba de una caja, en mayúsculas con tracking 0,12em; `\n` parte en líneas. Remate en rombo sobre el borde, rombitos a los lados del texto (si entran) y filete en huso debajo. Si el texto no entra se achica el cuerpo sin mover línea base ni filete. |
| `AbilityCircle` | `cx, cy`, `r` (16), `box` (a la derecha; `null` la omite) | Círculo doble del modificador y caja chica de la puntuación unida por una platina. |
| `ArmorClassShield` | `x, y, w, h`, `double` (true) | Escudo con hombros biselados, borde superior curvo y punta abajo. |
| `Medallion` | `x, y, w, h`, `divider` (opcional, 0–1) | Óvalo con doble anillo y cuerda divisoria rematada por un rombo. |
| `Band` | `x, y, w`, `h` (14), `cartouche` (110; 0 la omite) | Banda divisoria con doble filete, remates en rombo y cartela central propia. |
| `Caption` | `x, y, text`, `size` (5,5), `weight` (500), `anchor` ("start"), `uppercase` (true), `maxWidth` | Rótulo de campo. En mayúsculas con tracking 0,08em o, con `uppercase={false}`, en minúscula sin tracking. Con `maxWidth` se achica para entrar. |

Funciones de medida (exportadas):

- `captionWidth(text, size)`: ancho aproximado en pt de un rótulo en mayúsculas con tracking (Montserrat Bold), con coeficientes por letra.
- `textWidth(text, size, uppercase = true)`: ancho aproximado tal como lo dibujan `Caption` y `Heading` (mayúsculas o minúsculas).
- `fitSize(text, size, maxWidth, uppercase = true)`: el cuerpo que hace entrar el texto (cada línea) en `maxWidth` sin pasar de `size`.

`Heading` y `Caption` escriben el ancho disponible en `data-max-width`; el test de idiomas lo usa para comprobar que
ninguna traducción se sale de su lugar. Como las medidas son estimaciones (no se mide el texto real), conviene
revisar a ojo cualquier texto nuevo.

#### `grid.tsx`

- `SheetDefs({ step = 6 })`: los `<pattern>` de puntos (`DOTS_ID = "sheet-grid-dots"`) y de rejilla fina (`GRID_ID = "sheet-grid-lines"`). Va una vez dentro de cada `<svg>` de página; si dos páginas repiten los ids, los patterns son idénticos y no hay conflicto visual.
- `Grid({ x, y, w, h, pattern = "dots" })`: rellena un área con la retícula. Usa un `translate` para que el pattern arranque en la esquina del área.
- `GRID_STEP = 6` (pt).

### `primitives.css`

Estilos de los controles HTML (las piezas SVG no dependen de este archivo). Usa los tokens de `styles.css`.

| Selector | Para qué |
|---|---|
| `.sheet-visually-hidden` | Texto solo para lectores de pantalla (estado triestado, aviso de desborde). |
| `.sheet-control` | Base común: sin margen ni borde, fondo transparente, color de tinta. |
| `.sheet-field`, `--line`, `--number` | `TextField`: línea de escritura de `max(1px, 0.8pt)`, variante numérica con cifras tabulares. |
| `:hover` / `:focus` de campos | Tinte tenue de `--sheet-focus`; en campos de una línea, un degradado que se desvanece en las puntas; en áreas, tinte plano. Sin contorno. |
| `.sheet-area`, `__text`, `__text--ruled`, `__overflow` | `TextArea`: textarea al 100 %, renglones con `linear-gradient` cada 1,35em, triángulo de desborde. |
| `.sheet-markdown__source--hidden`, `.sheet-markdown__view`, `__view--locked` | `MarkdownArea`: el textarea transparente debajo y la vista formateada encima, con márgenes chicos entre párrafos y títulos en versalitas; `--locked` (solo lectura) sin cursor de texto. |
| `.sheet-marker`, `__input`, `__drawing` | `Marker`: el input ocupa exactamente el bbox (lo mide el e2e) y es invisible; `::before` amplía el área de clic a 16 px como mínimo sin mover el dibujo; el rombo es un cuadrado girado 45° con `inset: 14.645%` (lado = 1/√2 del bbox); tildado rellena con tinta; `data-state="2"` agrega un anillo exterior. |
| `.sheet-catalog__detail`, `__create`, `__add`, `.sheet-catalog-popover`, `.sheet-catalog-dialog` | Buscador de conjuros y dotes: el detalle de cada resultado («Nivel 3 · SRD»), la opción «+ Crear» con un separador, el botón «+» de dotes y su panel (z-index 30; adentro la lista no flota). `.sheet-catalog[data-up]` abre la lista hacia arriba. |
| `@media print` | Sin tintes ni sombras, placeholders transparentes, sin marca de desborde, sin el «+» de dotes ni su panel. |
