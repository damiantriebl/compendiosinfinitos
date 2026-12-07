---
title: "@repo/character-sheet: la hoja de personaje D&D 2024"
sidebar_label: Hoja de personaje
sidebar_position: 10
description: Visión general del paquete que reproduce la hoja oficial de D&D 2024 como SVG y HTML con 410 controles editables, más una página propia para la historia completa y el tesoro.
---

`@repo/character-sheet` (carpeta `packages/character-sheet`) dibuja la hoja de personaje oficial de D&D 2024 en el
navegador: dos páginas de 603,12 × 774 pt con la decoración en SVG (marcos, rótulos, ornamentos propios) y, encima,
**410 controles HTML reales** (`<input>`, `<textarea>`, casillas) ubicados exactamente sobre los campos del PDF
original. Cada control lleva `name` = clave semántica del campo y `data-pdf-id` = id del campo en el PDF, así lo que
se escribe en pantalla se puede volcar después al PDF oficial.

Además hay una **página 3 propia**, que no está en el PDF: la historia completa en Markdown arriba y el tesoro abajo
(objetos mágicos, pociones y pergaminos). Es para los personajes extensos ([equipo, historia y tesoro](../ai/loot-tables.md)):
aparece solo cuando alguno de sus 4 campos tiene texto, o con el botón «Agregar hoja de historia y tesoro».

La hoja sale en los tres idiomas del sitio (es · en · pt, ver [Internacionalización](../i18n.md)): labels, nombres
accesibles y textos de la decoración se traducen; las claves y los `data-pdf-id` no cambian.

## Números de la hoja

| Dato | Valor |
|---|---|
| Páginas | 2 del PDF, de 603,12 × 774 pt (≈ 8,375 × 10,75 in), vertical, y la 3 propia, del mismo tamaño, cuando hace falta |
| Campos | 414: los 410 del PDF (260 de texto, 150 casillas) y 4 de texto en la página 3 |
| Casillas por forma | 126 rombos (`diamond`), 24 círculos (`circle`) |
| Campos multilínea (`<textarea>`) | 13: `class_features_col1`, `class_features_col2`, `species_traits`, `feats`, `weapons`, `appearance`, `backstory_personality`, `languages`, `equipment` y, en la página 3, `chronicle`, `magic_items`, `potions`, `scrolls` |
| Campos en Markdown (`MarkdownArea`) | 2: `backstory_personality` y `chronicle` |
| Secciones del mapa | 31 (19 en la página 1, 8 en la página 2, 4 en la página 3) |
| Tablas | 2: `weapons_and_cantrips` (6 filas × 4 celdas) y `cantrips_and_spells` (30 filas × 8 celdas) |
| Campos fuera de tablas | 150 (+ 24 + 240 celdas de tabla = 414) |
| Claves extra (solo app, sin campo en el PDF) | `extra.shield` y `extra.expertise.<clave>` |

## De dónde sale

La **fuente de verdad** es `source/dnd-2024-sheet.map.json`: un mapa a mano de los 410 campos del PDF oficial (más los 4 de la página 3, propia) en
español (`apps/api/assets/hoja-dnd-2024.pdf`), con clave semántica, label, tipo, bbox en pt, forma de la casilla e
id original del PDF. Lo acompaña `source/dnd-2024-sheet.brief.md`, un brief de layout que describe cómo se ve cada
zona de la hoja, y `source/ov-1.png`, una captura de referencia de la página 1 (838 × 1075 px, es decir 838 px ≙
603,12 pt) sobre la que se midieron los marcos de la decoración.

A partir del mapa, `scripts/gen.mjs` genera el código TypeScript que usan los componentes (lista de campos, tipos,
textos por idioma), un JSON Schema y el módulo Python que usa `apps/api` para rellenar el PDF. Todo eso está
detallado en [Generación de código](./character-sheet-generation.md).

```mermaid
flowchart LR
  PDF["apps/api/assets/hoja-dnd-2024.pdf"] -->|"pypdf: scripts/read_checkboxes.py"| GEN
  MAP["source/dnd-2024-sheet.map.json"] --> GEN["scripts/gen.mjs"]
  I18N["source/i18n/en.json y pt.json"] --> GEN
  GEN --> TS["src/generated/fields.gen.ts"]
  GEN --> SCHEMA["src/generated/sheet.schema.json"]
  GEN --> PY["apps/api/character_sheet/fields.py"]
  TS --> LOC["localization.ts"]
  TS --> CL["page/ControlLayer.tsx"]
  TS --> SEC["sections/* (bbox con FIELDS_BY_KEY)"]
  LOC --> CL
  LOC --> SEC
  SEC --> SHEET["Dnd2024Sheet"]
  CL --> SHEET
  SHEET --> WEB["apps/web: /personajes"]
```

## Cómo se arma en pantalla

```mermaid
flowchart TD
  D["Dnd2024Sheet (sections/Dnd2024Sheet.tsx)"] --> CS["CharacterSheet (page/CharacterSheet.tsx)"]
  CS --> SP["SheetProvider (state.tsx): valores + idioma"]
  SP --> P1["Page number=1"]
  SP --> P2["Page number=2"]
  SP --> P3["ExtraPage: Page number=3, solo con contenido"]
  P1 --> SVG1["svg viewBox en pt: Page1Decoration"]
  P1 --> CL1["ControlLayer page=1"]
  P2 --> SVG2["svg viewBox en pt: Page2Decoration"]
  P2 --> CL2["ControlLayer page=2"]
  CL1 --> R1["renderPage1: header, abilities, right-column, training"]
  CL2 --> R2["renderPage2: spells, right-column"]
  P3 --> SVG3["svg viewBox en pt: Page3Decoration"]
  P3 --> CL3["ControlLayer page=3"]
  CL3 --> R3["renderPage3: historia y tesoro"]
  R1 --> PR["Primitivas: TextField, TextArea, MarkdownArea, Marker"]
  R2 --> PR
  R3 --> PR
```

1. `Dnd2024Sheet` es el componente "todo incluido": le pasa a `CharacterSheet` la decoración de cada página y una
   función `render` que elige el control de cada campo.
2. `CharacterSheet` crea el `SheetProvider` (estado y idioma), las dos `Page` del PDF y `ExtraPage`, que muestra la
   tercera cuando alguno de sus campos tiene texto y, si no, el botón para abrirla a mano (en solo lectura, nada).
3. Cada `Page` tiene dos capas: un `<svg>` a página completa con `viewBox="0 0 603.12 774"` (la decoración usa las
   mismas coordenadas en pt que el mapa) y una capa de controles.
4. `ControlLayer` recorre los campos de su página (`FIELDS`) y, para cada uno, usa el control que devuelve `render`
   o, si devuelve `undefined`, un control genérico.
5. Los controles se posicionan con `position(bbox)`, que convierte pt a `calc(n * var(--sheet-pt))`; `--sheet-pt`
   vale `100cqw / 603.12`, así la hoja escala con el ancho del contenedor.

El detalle está en [Componentes](./character-sheet-components.md) y [Estado, tipos e idiomas](./character-sheet-state.md).

## Cómo lo usa `apps/web`

| Lugar | Qué usa | Para qué |
|---|---|---|
| `apps/web/app/[lang]/characters/characters.tsx` | `Dnd2024Sheet`, `SheetValues` | La hoja de `/personajes`. Se remonta con `key={version}` cada vez que se carga un personaje (generado o guardado) para que `initial` vuelva a ser el estado inicial; mientras se genera, recibe las vistas previas por `liveValues` (sin remontar) y queda `readOnly`; `onValuesChange` copia los valores a un `ref` que se lee al generar o guardar; `catalogPicker` busca conjuros y dotes y `catalogViewer` abre la tarjeta de un conjuro («Ver»); `style` separa las páginas (`flex` en columna, `gap: 32`). |
| `apps/web/app/[lang]/sheet/layout.tsx` | `@repo/character-sheet/styles.css` | Importa los estilos de la hoja y carga Montserrat con `next/font` en la variable `--sheet-font`. Envuelve todo en `.ci-sheet-on-parchment`. |
| `apps/web/app/[lang]/characters/layout.tsx` | (reexporta el layout de `sheet`) | La página de personajes usa la misma tipografía y estilos de hoja. |
| `apps/web/app/[lang]/shared/[token]/shared-sheet.tsx` | `Dnd2024Sheet`, `CatalogViewer` | La hoja de un link compartido, en solo lectura, con «Ver» en las filas de conjuros (`readSharedSpell`). Su `layout.tsx` también reexporta el de `sheet`: sin él la hoja no tiene `--sheet-pt`. |
| `apps/web/app/[lang]/globals.css` | clases `.sheet` y `.sheet-page` | Bajo `.ci-sheet-on-parchment`, en pantalla, `--sheet-paper` pasa a `var(--parchment)` y el fondo de la página es transparente: la hoja se apoya sobre el pergamino del sitio. |
| `apps/web/app/[lang]/sheet/primitives/page.tsx` | `SheetProvider`, primitivas y tipos `Bbox`, `Field`, `Shape` | Muestrario de las primitivas con campos de ejemplo (ruta pública `/es/hoja/primitivas`). |
| `apps/web/app/[lang]/sheet/dev/header/header-dev.tsx` | `CharacterSheet` + `HeaderDecoration`, `renderHeader`, `SheetDefs` | Página de desarrollo de la cabecera (`/es/hoja/dev/cabecera`). |
| `apps/web/app/[lang]/sheet/dev/abilities/page.tsx` | `CharacterSheet`, `SheetDefs`, `AbilitiesDecoration`, `renderAbilities` | Página de desarrollo de las tarjetas de atributo (`/es/hoja/dev/atributos`), para comparar con `ov-1.png`. |
| `apps/web/app/[lang]/sheet/page.tsx` | — | `/hoja` redirige a `/personajes` en el mismo idioma. |
| `apps/web/e2e/character-sheet.spec.ts` | el mapa JSON directamente | Prueba e2e (Playwright): una hoja vacía tiene los 410 controles del PDF con `name` y `data-pdf-id` únicos que coinciden con el mapa, y cada control queda sobre su bbox (± 1 pt). Al abrir la página 3, suma sus 4 controles, también sobre sus bbox. |
| `apps/web/next.config.js` | `transpilePackages` | El paquete se publica como TypeScript sin compilar (`exports` apunta a `src/*.ts`); Next lo transpila. |
| `packages/rules/src/rules.test.ts`, `i18n.test.ts` | `@repo/character-sheet/fields` (`FIELDS`) | Verifican que todas las claves que escribe `toSheetValues` existen en la hoja. |

:::warning Imports por ruta relativa
Las páginas de desarrollo `sheet/dev/header` y `sheet/dev/abilities` importan módulos internos con rutas relativas a
`packages/character-sheet/src/...`, porque `src/index.ts` no exporta las secciones por separado (solo `sections/page1`
y `Dnd2024Sheet`). Si se mueve un archivo de `sections/`, esas páginas se rompen sin que el paquete lo note.
:::

La hoja que hoy arma `@repo/rules` en el navegador con `toSheetValues` (y que según
[la spec de personajes](../specs/characters-web-api.md) va a calcular el backend) usa exactamente las claves de este
paquete. Ojo con el nombre: la spec llama `CharacterSheet` a la respuesta JSON de la API, que no es el componente
`CharacterSheet` de este paquete.

## `package.json`

| Campo | Valor | Notas |
|---|---|---|
| `name` | `@repo/character-sheet` | Privado, `type: "module"`. |
| `exports["."]` | `./src/index.ts` | API pública (ver [Estado, tipos e idiomas](./character-sheet-state.md#api-pública-srcindexts)). |
| `exports["./fields"]` | `./src/generated/fields.gen.ts` | Solo los datos generados, sin React. Lo usa `@repo/rules` en sus tests. |
| `exports["./styles.css"]` | `./src/styles.css` | Tokens de la hoja + `primitives.css`. La app tiene que importarlo. |
| `scripts.gen` | `node scripts/gen.mjs` | Regenera el código (ver [Generación](./character-sheet-generation.md)). |
| `scripts.test` | `vitest run` | Ver [Tests](./character-sheet-testing.md). |
| `scripts.check-types` | `tsc --noEmit` | |
| `scripts.lint` | `eslint . --max-warnings 0` | |
| `peerDependencies` | `react` y `react-dom` 19.2.8 | |
| `dependencies` | `@repo/i18n` | `Locale`, `Localized`, `translate`, `DEFAULT_LOCALE`, `LOCALES`. |
| `devDependencies` | Vitest 5, jsdom, Testing Library, `@vitejs/plugin-react`, TypeScript 7, ESLint 10 | |

No hay paso de build: el paquete se consume como código fuente.

## Archivos de configuración

| Archivo | Qué hace |
|---|---|
| `tsconfig.json` | Extiende `@repo/typescript-config/react-library.json` y pisa `module: ESNext`, `moduleResolution: Bundler`, `noEmit: true`. Incluye `src`, `scripts` (para tipar los `.mjs` con sus `.d.mts`) y `vitest.config.ts`. Ver [Tooling](./tooling.md). |
| `vitest.config.ts` | Plugin de React, entorno `jsdom`, tests en `src/**/*.test.{ts,tsx}`. |
| `eslint.config.mjs` | Reexporta `config` de `@repo/eslint-config/react-internal`. |

## Archivo → página

Todos los archivos trackeados de los cuatro paquetes y dónde se documentan.

### `packages/character-sheet`

| Archivo | Página |
|---|---|
| `package.json` | [Esta página](#packagejson) |
| `tsconfig.json` | [Esta página](#archivos-de-configuración), [Tooling](./tooling.md) |
| `vitest.config.ts` | [Esta página](#archivos-de-configuración), [Tests](./character-sheet-testing.md) |
| `eslint.config.mjs` | [Esta página](#archivos-de-configuración), [Tooling](./tooling.md) |
| `scripts/gen.mjs` | [Generación](./character-sheet-generation.md) |
| `scripts/gen.d.mts` | [Generación](./character-sheet-generation.md) |
| `scripts/python.mjs` | [Generación](./character-sheet-generation.md) |
| `scripts/python.d.mts` | [Generación](./character-sheet-generation.md) |
| `scripts/read_checkboxes.py` | [Generación](./character-sheet-generation.md) |
| `source/dnd-2024-sheet.map.json` | [Generación](./character-sheet-generation.md) |
| `source/dnd-2024-sheet.brief.md` | [Generación](./character-sheet-generation.md) |
| `source/i18n/en.json` | [Generación](./character-sheet-generation.md), [Estado e idiomas](./character-sheet-state.md) |
| `source/i18n/pt.json` | [Generación](./character-sheet-generation.md), [Estado e idiomas](./character-sheet-state.md) |
| `source/ov-1.png` (imagen) | [Generación](./character-sheet-generation.md), [Componentes](./character-sheet-components.md) |
| `src/generated/fields.gen.ts` | [Generación](./character-sheet-generation.md) |
| `src/generated/sheet.schema.json` | [Generación](./character-sheet-generation.md) |
| `src/generated/fields.test.ts` | [Tests](./character-sheet-testing.md) |
| `src/index.ts` | [Estado e idiomas](./character-sheet-state.md) |
| `src/types.ts` | [Estado e idiomas](./character-sheet-state.md) |
| `src/state.tsx` | [Estado e idiomas](./character-sheet-state.md) |
| `src/localization.ts` | [Estado e idiomas](./character-sheet-state.md) |
| `src/localization.test.ts` | [Tests](./character-sheet-testing.md) |
| `src/measurements.ts` | [Componentes](./character-sheet-components.md) |
| `src/measurements.test.ts` | [Tests](./character-sheet-testing.md) |
| `src/styles.css` | [Componentes](./character-sheet-components.md) |
| `src/page/CharacterSheet.tsx` | [Componentes](./character-sheet-components.md) |
| `src/page/ControlLayer.tsx` | [Componentes](./character-sheet-components.md) |
| `src/page/Page.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/index.ts` | [Componentes](./character-sheet-components.md) |
| `src/primitives/controls-common.ts` | [Componentes](./character-sheet-components.md) |
| `src/primitives/svg-common.ts` | [Componentes](./character-sheet-components.md) |
| `src/primitives/text-field.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/text-area.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/marker.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/grid.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/decoration.tsx` | [Componentes](./character-sheet-components.md) |
| `src/primitives/primitives.css` | [Componentes](./character-sheet-components.md) |
| `src/primitives/test-utils.tsx` | [Tests](./character-sheet-testing.md) |
| `src/primitives/controls.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/primitives/decoration.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/sections/Dnd2024Sheet.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/locale.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/sections/page1/index.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page1/header.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page1/header.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/sections/page1/abilities.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page1/abilities.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/sections/page1/right-column.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page1/right-column.test.tsx` | [Tests](./character-sheet-testing.md) |
| `src/sections/page1/training.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page2/index.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page2/spells.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page2/right-column.tsx` | [Componentes](./character-sheet-components.md) |
| `src/sections/page2/page2.test.tsx` | [Tests](./character-sheet-testing.md) |

### `packages/ui`

| Archivo | Página |
|---|---|
| `package.json` | [UI](./ui.md) |
| `components.json` | [UI](./ui.md) |
| `tsconfig.json` | [UI](./ui.md), [Tooling](./tooling.md) |
| `eslint.config.mjs` | [UI](./ui.md), [Tooling](./tooling.md) |
| `src/lib/utils.ts` | [UI](./ui.md) |
| `src/styles/globals.css` | [UI](./ui.md) |
| `src/components/button.tsx` | [UI](./ui.md) |
| `src/components/card.tsx` | [UI](./ui.md) |
| `src/components/dropdown-menu.tsx` | [UI](./ui.md) |
| `src/components/input.tsx` | [UI](./ui.md) |
| `src/components/label.tsx` | [UI](./ui.md) |
| `src/components/native-select.tsx` | [UI](./ui.md) |
| `src/components/parchment-filters.tsx` | [UI](./ui.md) |
| `src/components/separator.tsx` | [UI](./ui.md) |
| `src/components/sheet.tsx` | [UI](./ui.md) |
| `src/components/textarea.tsx` | [UI](./ui.md) |
| `src/button.tsx` (heredado, sin uso) | [UI](./ui.md) |
| `src/card.tsx` (heredado, sin uso) | [UI](./ui.md) |
| `src/code.tsx` (heredado, sin uso) | [UI](./ui.md) |

### `packages/eslint-config` y `packages/typescript-config`

| Archivo | Página |
|---|---|
| `packages/eslint-config/package.json` | [Tooling](./tooling.md) |
| `packages/eslint-config/README.md` | [Tooling](./tooling.md) |
| `packages/eslint-config/base.js` | [Tooling](./tooling.md) |
| `packages/eslint-config/next.js` | [Tooling](./tooling.md) |
| `packages/eslint-config/react-internal.js` | [Tooling](./tooling.md) |
| `packages/typescript-config/package.json` | [Tooling](./tooling.md) |
| `packages/typescript-config/base.json` | [Tooling](./tooling.md) |
| `packages/typescript-config/nextjs.json` | [Tooling](./tooling.md) |
| `packages/typescript-config/react-library.json` | [Tooling](./tooling.md) |
