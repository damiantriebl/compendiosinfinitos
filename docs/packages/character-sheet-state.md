---
title: "Hoja de personaje: estado, tipos, catálogo e idiomas"
sidebar_label: "Hoja: estado e idiomas"
sidebar_position: 13
description: La API pública de @repo/character-sheet, el SheetProvider y sus hooks, el contrato con quien monta la hoja (CatalogPicker, recompute, options) y los textos por idioma.
---

Esta página cubre el "cerebro" de `@repo/character-sheet`: los tipos que comparten codegen, páginas, primitivas y
secciones (`src/types.ts`), el estado de la hoja y sus contextos (`src/state.tsx`), el contrato con quien la monta
para buscar en el catálogo y recalcular con las reglas (`src/catalog.ts`) y los textos por idioma
(`src/localization.ts` y `source/i18n/`). La idea que atraviesa todo: **la hoja no conoce las reglas de D&D ni la
red**. Sabe dibujar 414 campos y guardar lo que se escribe; todo lo demás se lo pasa quien la monta.

La visión general está en [la página del paquete](./character-sheet.md); los componentes, en
[Componentes](./character-sheet-components.md).

## Cómo se usa

Lo mínimo es montar `Dnd2024Sheet` con valores iniciales y leer los cambios:

```tsx
import { Dnd2024Sheet, type SheetValues } from "@repo/character-sheet";

<Dnd2024Sheet initial={values} locale="en" onValuesChange={(v) => (latest.current = v)} />;
```

Así la hoja es puro texto: clase, especie y trasfondo se escriben a mano, no hay buscador y nada se recalcula. En
`/personajes` (`apps/web/app/[lang]/characters/characters.tsx`) la web le suma tres cosas que la hoja no sabe hacer:

```tsx
const options = useMemo(() => sheetOptions(locale), [locale]); // listas de la SRD, de @repo/rules
const picker = useMemo<CatalogPicker>(() => ({
  search: (kind, query, filter) => searchCatalog(kind, query, locale, filter), // Server Action
  pick: async (kind, id) => { /* lee la entrada y la suma al catálogo local */ },
  create: (kind, name, filter) => new Promise((resolve) => { /* abre el modal de tarjetas */ }),
  recompute: (values, chosen) =>
    Character.fromSheetValues(values, locale, cat).toSheetValues({ catalog: cat, locale }),
}), [locale]);

<Dnd2024Sheet options={options} catalogPicker={picker} catalogViewer={viewer} /* … */ />;
```

El link compartido (`apps/web/app/[lang]/shared/[token]/shared-sheet.tsx`) monta la misma hoja en `readOnly`, solo
con `catalogViewer` para el botón «Ver» de los conjuros.

## El flujo paso a paso

```mermaid
sequenceDiagram
  participant U as Usuario
  participant C as Control (SpellNameField, ArmorControl…)
  participant S as SheetProvider (state.tsx)
  participant W as Quien monta la hoja (apps/web)
  participant R as "@repo/rules"
  U->>C: escribe o elige
  C->>S: setValue(clave, valor) vía useField / useSheet
  S->>S: setValues (ignorado si readOnly)
  S-->>W: onValuesChange(values) en un efecto
  C->>W: picker.search / pick / create (Server Actions)
  W-->>C: CatalogHit[] / CatalogInfo
  C->>S: llena la fila y anota extra.*_refs
  C->>W: picker.recompute(values, chosen)
  W->>R: Character.fromSheetValues(...).toSheetValues(...)
  R-->>W: hoja recalculada
  W-->>C: SheetValues
  C->>S: setValue solo de lo que cambió la elección (CA, ataque de la fila)
```

1. `CharacterSheet` (`page/CharacterSheet.tsx`) crea un `SheetProvider` (`state.tsx`) con `initial`, `liveValues`,
   `locale`, `readOnly`, `options`, `catalogPicker` y `catalogViewer`.
2. `SheetProvider` guarda `values: SheetValues` con `useState` y expone `setValue`, que no hace nada en solo
   lectura. Cada contexto (idioma, solo lectura, opciones, picker, viewer, valores) es un `Provider` aparte.
3. Cada control lee y escribe su clave con `useField(key)`; los que tocan varias claves a la vez (el buscador de
   conjuros, la armadura) usan `useSheet()`.
4. Un efecto llama a `onValuesChange(values)` cada vez que cambian los valores, también al montar. La web copia los
   valores a un `ref` que lee al generar o guardar.
5. Si llegan `liveValues` nuevos (el generador escribiendo en vivo), `SheetProvider` los compara **durante el
   render** con los últimos aplicados y, si son otro objeto, reemplaza el estado entero.
6. Los controles del catálogo (`sections/catalog-fields.tsx`, `sections/forge-fields.tsx`) toman el picker con
   `useCatalogPicker()`. Elegir llama a `pick` (o `create`), escribe la fila y la referencia en una clave `extra.*`
   y, si hay `recompute`, aplica solo lo que esa elección cambia.

## API pública (`src/index.ts`)

`src/index.ts` reexporta, en este orden:

| Módulo | Qué aporta |
|---|---|
| `./types` | `Bbox`, `Shape`, `Field`, `FieldValue`, `SheetValues`, `FieldOption`, `FieldOptions`. |
| `./measurements` | `PAGE_WIDTH`, `PAGE_HEIGHT`, `pt`, `position` (ver [Componentes](./character-sheet-components.md#sistema-de-coordenadas-measurementsts-y-stylescss)). |
| `./state` | `SheetProvider`, `SheetPortraitProvider` y los hooks (`useField`, `useSheet`, `useOptionalSheet`, `useSheetLocale`, `useSheetReadOnly`, `useSheetOptions`, `useFieldOptions`, `useFieldChoices`, `useCatalogPicker`, `useCatalogViewer`, `useSheetPortrait`). |
| `./catalog` | Los tipos del contrato (`CatalogPicker`, `CatalogViewer`, `CatalogKind`, `CatalogHit`, `CatalogInfo` y sus variantes, `CatalogFilter`, `CatalogRef`, `CatalogChoice`), las claves `extra.*` y las funciones puras de referencias y filas. |
| `./localization` | `accessibleName`, `fieldLabel`, `sectionText` y los tipos `Locale` y `Localized` (de `@repo/i18n`). |
| `./generated/fields.gen` | `FIELDS`, `FIELDS_BY_KEY`, `FieldKey`, `ACCESSIBLE_NAME(S)`, `FIELD_LABELS`, `SECTIONS`, `SECTION_TEXTS` (ver [Generación](./character-sheet-generation.md)). |
| `./page/Page`, `./page/ControlLayer`, `./page/CharacterSheet` | El esqueleto de la hoja. |
| `./primitives` | Controles HTML y piezas SVG. |
| `./sections/page1`, `./sections/Dnd2024Sheet` | Las secciones de la página 1 (las usan las páginas de desarrollo) y la hoja completa. |

`page2`, `page3`, `catalog-fields`, `forge-fields`, `field-formats` y `typed-control` **no** son API pública: se usan
solo dentro del paquete.

Además del índice, `package.json` exporta `./fields` (solo `fields.gen.ts`, sin React, para los tests de
`@repo/rules`) y `./styles.css`.

## Tipos (`src/types.ts`)

| Tipo | Forma | Para qué |
|---|---|---|
| `Bbox` | `readonly [x, y, ancho, alto]` en pt, origen arriba a la izquierda | Igual que el mapa: los controles se ubican con esto. |
| `Shape` | `"circle" \| "diamond"` | Forma de una casilla. |
| `Field` | `key`, `label`, `type` (`"text" \| "checkbox"`), `multiline`, `pdfId`, `bbox`, `page` (`1 \| 2 \| 3`), `section`, `shape?`, `role?` | Un campo de la hoja. Lo genera `gen.mjs`. |
| `FieldValue` | `string \| boolean` | Texto o casilla. |
| `SheetValues` | `Record<string, FieldValue>` | Todos los valores, por clave. Es abierto (`string`, no `FieldKey`) a propósito: también guarda las claves `extra.*`, que no son campos del PDF. |
| `FieldOption` | `{ value, label }` | Una opción cuyo valor en la hoja (`M`) difiere de lo que se lee en la lista («Mediano»). |
| `FieldOptions` | `Partial<Record<string, readonly (string \| FieldOption)[]>>` | Opciones por clave de campo. En los combobox son sugerencias; en los selectores cerrados, lo único que se puede elegir. |

## Estado (`src/state.tsx`)

`SheetProvider({ initial, liveValues, locale, onValuesChange, readOnly, options, catalogPicker, catalogViewer, children })`.

| Hook | Devuelve | Fuera de un `SheetProvider` |
|---|---|---|
| `useField(key)` | `[valor, setter]` | `[undefined, () => {}]`: el control funciona sin estado (demos). |
| `useSheet()` | `{ values, setValue }` | Lanza `useSheet necesita un <SheetProvider>`. |
| `useOptionalSheet()` | lo mismo o `null` | `null`. |
| `useSheetLocale()` | `Locale` | `es` (`DEFAULT_LOCALE`). |
| `useSheetReadOnly()` | `boolean` | `false`. |
| `useSheetOptions()` | todas las `FieldOptions` | `{}`. |
| `useFieldOptions(key)` | los valores (`string[]`) | lista vacía. |
| `useFieldChoices(key)` | `{ value, label }[]` | lista vacía. |
| `useCatalogPicker()` / `useCatalogViewer()` | el picker / el viewer | `undefined`. |
| `useSheetPortrait()` | el retrato (`ReactNode`) | `null`. |

`SheetPortraitProvider` lo pone `CharacterSheet` alrededor de la página 3 con la prop `portrait`: el retrato va
arriba a la derecha de la historia completa y hace aparecer esa página aunque no tenga texto.

### Valores en vivo (`liveValues`)

`liveValues` es una **instantánea**, no un parche: cada objeto nuevo reemplaza todo el estado, y el mismo objeto no
se vuelve a aplicar (por eso lo que se escribe después no se pierde). Lo usa `/personajes` mientras el generador
manda los `partial` del stream; al terminar, la web remonta la hoja con `key={version}` y `initial`. Lo cubre
`primitives/live-values.test.tsx`.

## Catálogo (`src/catalog.ts`)

### `CatalogPicker`

| Método | Qué hace quien monta la hoja |
|---|---|
| `search(kind, query, filter?)` | Busca por nombre en la SRD y en las tarjetas del usuario. `filter` (`{ category, sections }`) solo llega desde la Forja: la tabla de armas pide `{ category: "weapon" }` y la armadura `{ category: "armor", sections: ["light", "medium", "heavy"] }`. |
| `pick(kind, id)` | Devuelve el detalle de un resultado y lo suma a su catálogo local, para guardar el id después. |
| `create(kind, name, filter?)` | Abre el editor de tarjetas con el nombre escrito; `null` si se cancela. |
| `recompute?(values, chosen?)` | Opcional. Recalcula la hoja con las reglas y devuelve los valores; `chosen` es lo recién elegido, que todavía no está en el catálogo de quien monta. |

`kind` es `"spell" | "feat" | "herb" | "forge"`. Las formas de `CatalogSpellInfo`, `CatalogFeatInfo`,
`CatalogHerbInfo` y `CatalogForgeInfo` son las de `SpellInfo`, `FeatInfo`, `HerbInfo` y `ForgeInfo` de
`@repo/rules` (`packages/rules/src/refs.ts`), así la web pasa lo que le da la API sin convertir. De un objeto de la
Forja la hoja usa solo el `name`; `category`, `section` y `stats` viajan para `recompute`.

### `CatalogViewer`

`spellId(name, ref)` dice a qué conjuro apunta una fila (o `undefined` si es texto a mano) y `open(kind, id)` abre su
tarjeta. Anda también en solo lectura: la web lo resuelve con `spellRowId` de `@repo/rules`, la misma regla que usa
al guardar.

### Claves ocultas (`extra.*`)

Lo que la hoja necesita recordar y no tiene campo en el PDF va en claves `extra.*` dentro de los mismos
`SheetValues`. Las que define `catalog.ts`:

| Constante | Clave | Contenido |
|---|---|---|
| `SPELL_REFS_KEY` | `extra.spell_refs` | JSON `{ "<fila>": id }`. |
| `FEAT_REFS_KEY` | `extra.feat_refs` | JSON `{ "<nombre>": id }`. |
| `GEAR_REFS_KEY` | `extra.gear_refs` | JSON `{ "<nombre>": { "herb": 3 } }` o `{ "forge": 7 }`, o una lista si el mismo nombre está dos veces. Un número pelado es del herbolario. |
| `WEAPON_REFS_KEY` | `extra.weapon_refs` | JSON `{ "<fila>": { "forge": 1019 } }`. |
| `ARMOR_KEY` | `extra.armor` | Un id de las reglas (`chain_mail`) o `{"forge":2010}` en JSON. |
| `ARMOR_NAME_KEY` | `extra.armor_name` | El nombre de la armadura, solo para mostrarlo. |

Cada una repite una constante de `packages/rules/src/character.ts` (`SHEET_SPELL_REFS_KEY`, `SHEET_ARMOR_KEY`…),
que es quien las lee al guardar. El resto de las claves `extra.*` (escudo, pericias, clases homebrew, género,
retrato, método de puntuación) están en [la página del paquete](./character-sheet.md#números-de-la-hoja).

### Funciones puras

| Función | Qué hace |
|---|---|
| `orderHits(hits)` | Mis tarjetas primero; dentro de cada grupo, el orden de la búsqueda. |
| `withRef(raw, key, ref)` | Devuelve el JSON de referencias con `key` apuntando a `ref`. Un JSON roto cuenta como vacío. |
| `withListRef(raw, key, ref, keep)` | Como `withRef` para el equipo: suma `ref` a una lista y descarta las referencias de más (de una línea borrada a mano). |
| `readRef(raw, key, kind?)` | El id al que apunta `key`; con `kind`, solo una referencia de esa tabla. |
| `spellRowValues(row, info, locale)` | Los ocho valores de una fila de conjuros; lo que la tarjeta no trae se limpia. Un truco lleva la marca de truco del idioma. |
| `appendFeatLine(text, info)` | Agrega `Nombre: descripción` en una línea. |
| `appendGearItem(text, name)` / `countGearItem(text, name)` | Agrega al equipo separado por «, » / cuenta cuántas veces está un nombre. |
| `matchesFilter(hit, filter)` | Si un resultado entra en el filtro de la Forja. Lo que el resultado no dice no se descarta. |
| `asSpellInfo(info)` | La información como conjuro (sin `lvl`, un truco). |

## Idiomas (`localization.ts` y `source/i18n`)

La hoja sale en `es`, `en` y `pt` (los `LOCALES` de `@repo/i18n`). Hay dos fuentes de texto:

1. **Labels, nombres accesibles y títulos de sección**: el español es el propio mapa; inglés y portugués están en
   `source/i18n/en.json` y `pt.json`. `gen.mjs` los convierte en `FIELD_LABELS`, `ACCESSIBLE_NAMES` y
   `SECTION_TEXTS` dentro de `fields.gen.ts` (ver [Generación](./character-sheet-generation.md#sourcei18nenjson-y-sourcei18nptjson)).
2. **Textos de la decoración y de los controles** (rótulos SVG, «Agregar dote», «Sin armadura»…): cada módulo los
   declara como `Localized` junto a su geometría y los resuelve con `translate(texto, locale)` de `@repo/i18n`.

`localization.ts` expone tres funciones puras (sirven en server components):

| Función | Devuelve | Si la clave no está en el mapa |
|---|---|---|
| `accessibleName(campoOClave, locale = "es")` | Nombre accesible único (`"Weapons, row 3, Damage & Type"`). | El `label` del campo o la clave. |
| `fieldLabel(campoOClave, locale = "es")` | Label del campo. | Ídem. |
| `sectionText(sección, locale = "es")` | `{ title, columns? }`. | `{ title: <título español o la clave> }`. |

El idioma llega a los componentes por `useSheetLocale()`. Las funciones `render` de las secciones lo reciben como
argumento porque no son componentes y no pueden leer el contexto. Los términos siguen las hojas oficiales de cada
idioma (`Deslocamento`, `PL (platina)`, `Hit Points: Max`), y `localization.test.ts` fija algunos.

## Por qué así

### La hoja no conoce las reglas ni la red

- **Por qué:** `@repo/rules` depende de la hoja (la tiene en `devDependencies` y sus tests importan
  `@repo/character-sheet/fields` para comprobar que `toSheetValues` escribe claves que existen); si la hoja
  importara las reglas habría un ciclo. Además, en este proyecto el navegador nunca le habla a la API: solo el
  servidor de Next, con Server Actions. Por eso la hoja recibe `options` (listas armadas por `sheetOptions` de
  `@repo/rules`), un `CatalogPicker` (búsquedas que la web resuelve con Server Actions) y, dentro de él, un
  `recompute` que calcula con las reglas.
- **Qué se descartó:** importar `@repo/rules` desde la hoja, o hacer `fetch` desde los controles.
- **Consecuencia o costo:** quien monta la hoja arma tres piezas. A cambio, la misma hoja sirve en `/personajes`,
  en el link compartido (solo `catalogViewer`) y en las páginas de desarrollo (nada), y se prueba en jsdom con
  pickers falsos.

### `recompute` aplica solo lo que la elección cambia

- **Por qué:** `recompute` devuelve la hoja entera recalculada, pero aplicarla toda pisaría lo que el usuario
  escribió a mano (una CA con un objeto mágico, un ataque corregido). Al elegir armadura o tildar el escudo, la hoja
  escribe solo `ac`; al agregar un arma, solo el ataque, el daño y las notas de esa fila (`forge-fields.tsx`).
- **Qué se descartó:** reemplazar todo el estado con el resultado.
- **Consecuencia o costo:** sin `recompute` (o si falla), esos campos no se tocan; se guarda la referencia igual.

### Instantáneas durante el render, callback en un `ref`

- **Por qué:** comparar `liveValues` con un `useEffect` remontaría unos 300 campos por cada pedazo que manda el
  generador. Se compara durante el render con `setState`, el patrón de React para derivar estado de props.
  `onValuesChange` se guarda en un `ref` para que un padre que pasa una función nueva en cada render no dispare el
  efecto otra vez.
- **Qué se descartó:** remontar la hoja con `key` en cada `partial`.
- **Consecuencia o costo:** `liveValues` tiene que ser un objeto nuevo en cada instantánea; mutar el mismo objeto no
  se ve.

### Contextos separados y hooks que funcionan sin provider

- **Por qué:** el idioma, la solo lectura y las opciones tienen que llegar también a la decoración SVG y a las
  primitivas sueltas del muestrario (`/es/hoja/primitivas`), que no siempre están dentro de un `SheetProvider`.
  `useField` devuelve un setter vacío fuera de un provider para que las demos rendericen.
- **Qué se descartó:** un solo contexto con todo.
- **Consecuencia o costo:** son seis contextos anidados en `SheetProvider` (más el del retrato, que pone
  `CharacterSheet`); un hook nuevo tiene que decidir qué devuelve sin provider.

### Referencias con tipo, con el número pelado como herbolario

- **Por qué:** el equipo mezcla entradas del herbolario y de la Forja, y cada tabla tiene sus ids: `{herb:7}` y
  `{forge:7}` no pueden pisarse. El herbolario llegó primero y guardaba números pelados, así que un número sigue
  significando herbolario (commit `c5726a4`).
- **Qué se descartó:** migrar las hojas guardadas.
- **Consecuencia o costo:** `asCatalogRef` y `readRef` tienen que aceptar los dos formatos para siempre.

## Qué se hizo

- `a273599` hoja en español, inglés y portugués: `localization.ts`, `source/i18n/` y el idioma en el estado.
- `c1379f2` campos tipados y panel de clases: opciones por campo (`FieldOptions`, `useFieldOptions`,
  `useFieldChoices`) para los combobox y los selectores.
- `3650798` tarjetas del usuario: nace `catalog.ts` con `CatalogPicker` y las referencias de conjuros y dotes.
- `7e215b3` la hoja se llena en vivo: `liveValues`.
- `33842d0` el equipo guarda entradas del herbolario (`extra.gear_refs`).
- `c5726a4` armas, armaduras y objetos de la Forja: referencias con tipo, `CatalogFilter`, `recompute`.
- `ab95e76` retratos: `SheetPortraitProvider` y `useSheetPortrait`.

## Trampas

- **Las claves `extra.*` están duplicadas** en `catalog.ts` y en `packages/rules/src/character.ts`, y ningún test
  compara las dos listas. Si se renombra una de un solo lado, la hoja escribe y las reglas no leen (o al revés) sin
  que nada falle.
- **Un picker nuevo en cada render** no rompe nada, pero la web lo memoiza por idioma (`useMemo(..., [locale])`); por
  eso `recompute` lee el catálogo de un `ref` y suma `chosen` a mano: el catálogo de React todavía no tiene lo recién
  elegido.
- **`useSheet()` fuera de un provider lanza.** Un control que también se usa suelto tiene que usar `useOptionalSheet()`
  o `useField()`.
- **Una traducción incompleta rompe el codegen** (`checkTranslations`), y un idioma nuevo en `@repo/i18n` sin su JSON
  rompe `localization.test.ts`.

## Archivos

| Archivo | Rol |
|---|---|
| `src/index.ts` | API pública: reexporta tipos, estado, catálogo, idiomas, datos generados, páginas, primitivas y secciones. |
| `src/types.ts` | Tipos compartidos (`Field`, `SheetValues`, `FieldOptions`…). |
| `src/state.tsx` | `SheetProvider`, `SheetPortraitProvider` y los hooks de estado y contexto. |
| `src/catalog.ts` | Contrato con quien monta la hoja (`CatalogPicker`, `CatalogViewer`), claves `extra.*` y funciones de referencias. |
| `src/localization.ts` | `accessibleName`, `fieldLabel`, `sectionText`. |
| `source/i18n/en.json`, `pt.json` | Traducciones del mapa; las lee `gen.mjs`. |
| `src/localization.test.ts`, `src/primitives/live-values.test.tsx` | Ver [Tests](./character-sheet-testing.md). |
