---
title: "Tests de @repo/rules"
sidebar_label: Tests
sidebar_position: 6
description: Qué cubre cada archivo de test del motor de reglas, qué protege y cómo correr uno suelto.
---

`@repo/rules` se prueba con Vitest, sin base ni red: todo es cálculo puro. Hay cuatro archivos de test en
`packages/rules/src/`. Dos de ellos además mantienen al día los archivos que lee la API (`apps/api/schemas/`).

## Cómo se corren

| Qué | Comando |
| --- | --- |
| Todos los tests del paquete | `pnpm --filter @repo/rules test` (`vitest run`) |
| Todos los del monorepo | `pnpm test` (turbo; incluye pytest de la API) |
| Un archivo | `pnpm --filter @repo/rules exec vitest run src/loot.test.ts` |
| Un test por nombre | `pnpm --filter @repo/rules exec vitest run src/rules.test.ts -t "withAbilityScores"` |
| Regenerar los esquemas y las tablas de tesoro | `pnpm --filter @repo/rules schema` |

`vitest.config.ts` usa `environment: "node"` e incluye `src/**/*.test.ts`. Los nombres de `describe` e `it` están en
inglés; los comentarios, en español.

```mermaid
flowchart LR
  rules["rules.test.ts"] --> sheet["@repo/character-sheet/fields (FIELDS)"]
  rules --> seed["apps/api/seeds/forge.json"]
  i18n["i18n.test.ts"] --> sheet
  schema["schema.test.ts"] --> files["apps/api/schemas/*.schema.json"]
  loot["loot.test.ts"] --> lfile["apps/api/schemas/loot-tables.json"]
```

El paquete tiene `@repo/character-sheet` como dependencia de desarrollo solo por los tests: importan `FIELDS` para
verificar que cada clave que escribe `toSheetValues` existe en la hoja.

## `rules.test.ts`

El grueso: reglas, normalización, salida, multiclase, referencias y hoja. Usa a «Dagna Picoroca» (civil enana de
nivel 1) como payload base y lo modifica en cada test.

| `describe` | Qué protege |
| --- | --- |
| `Creature: shared rules` | Modificador, skills con y sin proficiency y expertise; expertise sin proficiency agrega la proficiency con aviso |
| `Character: computed values` | Proficiency bonus por nivel, saving throws de la clase, CA (sin armadura, ligera, media con tope, pesada, escudo, defensa sin armadura de Bárbaro y Monje), PG y hit dice, ataques (sutil y a distancia con DEX, marciales según la clase), lanzamiento |
| `Character: tolerant normalization` | Skills y abilities por nombre en español o inglés, sin puntuaciones no hay criatura (`PayloadError`), string JSON, clase o especie fuera de tabla como homebrew, armas fuera de tabla y propias |
| `Character: output` | `toJSON` sin nada calculado, `toSheetValues` con los valores esperados, **cada clave existe en `FIELDS`**, hoja 3 (historia completa y tesoro), historia larga sin cortar a 2000, ida y vuelta por la hoja **con armadura y escudo** |
| `Character: multiclass` | Forma de una clase, Guerrero 3 / Mago 2, Mago 1 / Guerrero 1, lista tolerante con recorte a nivel 20, defensa sin armadura sin acumular, ida y vuelta |
| `Character: homebrew classes` | Ida y vuelta, multiclase con homebrew, `classNames`, datos propios (`hd`, `saves`, `cast`) con correcciones y `extra.class_data` |
| `Character: SRD subclasses and backgrounds` | Ids y textos homebrew, las 12 subclases y 4 trasfondos, `sheetOptions` |
| `Monster` | Proficiency y PX por valor de desafío, PG por tamaño, `readSize`, bloque con ataques calculados, saving throws elegidas, `toJSON` estable |
| `Payload v1: refs, overrides and traits` | Conjuros y dotes por id o en línea, ids en string, `catalog` en la hoja, tarjetas con el mismo nombre que la SRD (`extra.spell_refs`, `extra.feat_refs`), renombrar una fila, `spellRowId`, JSON roto, `over`, saves extra, rasgos, versión y claves viejas, salvaciones de monstruo |
| `Dice: the tool` | 4d6 entre 3 y 18, misma semilla misma tirada, heroico entre 6 y 18 descartando el peor de siete, `Dice.assign` |
| `Gear: herbarium references` | Equipo viejo en texto, referencias de ida y vuelta, nombre exacto → referencia, cantidades como texto, nombres repetidos con `gear_refs`, referencia sin catálogo («herbolario #…»), referencia rota |
| `Gear: herbarium and forge references together` | El mismo número en las dos tablas, sin catálogo, la misma «Cuerda» en las dos, nombre escrito a mano (herbolario, después Forja, después texto), **`gear_refs` viejo con número suelto = herbolario**, deduplicado en el payload |
| `Weapons from the forge` | Ataque desde la tarjeta (sección → categoría y distancia), ida y vuelta con referencia, búsqueda sin referencia, renombrar, sin catálogo, tarjeta que no es arma, referencia rota |
| `Armor from the forge` | CA desde `stats.ac` y la sección, sin catálogo (10 + DEX), la hoja lleva CA, referencia y nombre, clave rota |
| `Forge seed vs. the rules tables` | Cada fila de `apps/api/seeds/forge.json` con `rules_id` tiene el mismo dado, daño, categoría, CA y **nombres** que `WEAPONS` o `ARMOR` |
| `Weapons: out-of-table weapons survive the sheet` | Un arma fuera de tabla vuelve entera desde la hoja en los tres idiomas, también con modificador negativo |
| `Character: portrait` | `gender` y `portrait` sobreviven a la hoja; un género desconocido se descarta |
| `Point buy` | El arreglo del generador cuesta 27, fuera de 8–15 o más de 27 no vale, `scoring` sobrevive a la hoja |
| `withAbilityScores` | `sheetAbilityScores`, recalcula lo que depende de las puntuaciones sin tocar lo escrito a mano, mueve los PG actuales si estaban llenos |

## `i18n.test.ts`

Los tres idiomas de punta a punta.

| `describe` | Qué protege |
| --- | --- |
| `i18n: distances` | Metros a pies en múltiplos de 5; coma decimal en metros |
| `i18n: character sheet` | Hoja en inglés (nombres SRD y pies) y en portugués (términos de Brasil y metros), multiclase y lanzamiento en cada idioma, **cada clave existe en `FIELDS` en cada idioma**, ida y vuelta en cada idioma |
| `i18n: monster stat block` | El bloque en español, inglés (redacción SRD y pies) y portugués |
| `i18n: multilingual normalization` | Abilities, skills, clases, armas, alineamientos y tamaños en cualquier idioma; **colisiones: id, después el idioma pedido, después es → en → pt**; un payload en portugués o inglés sin avisos; `fromSheetValues` lee la clase en el idioma de la hoja |
| `creature types` | Id o nombre en cualquier idioma, viaja como id; un tipo homebrew queda como texto con aviso |

## `schema.test.ts`

Dos tests: `character.schema.json is up to date` y `monster.schema.json is up to date`. Comparan
`characterPayloadSchema()` y `monsterPayloadSchema()` con los archivos de `apps/api/schemas/` usando
`toMatchFileSnapshot`. Con `-u` (el script `schema`) los reescriben. Ver [JSON Schema](./rules-schema.md).

## `loot.test.ts`

Las tablas de tesoro: cada tabla cubre 1–90 sin huecos ni solapamientos y con nombre en los tres idiomas, 91–100 pasa
a la tabla siguiente (y encadena), la E vuelve a tirar en la E, la receta depende del nivel de equipo y del nivel
(acotado a 1–20), `rollLoot` escribe en el idioma y junta repetidos, misma semilla mismo tesoro. El último test,
`loot-tables.json is up to date`, es el snapshot que lee Python ([equipo, historia y tesoro](../ai/loot-tables.md)).

Usa un `Rng` falso (`d100s(...)`) que devuelve los d100 pedidos en orden: así cada test elige exactamente qué sale.

## Por qué así

### Los snapshots de la API viven en los tests de TypeScript

- **Por qué:** la fuente es TypeScript. Si el snapshot está en un test, `pnpm test` (y CI) falla cuando alguien cambia
  una tabla sin regenerar, y el diff del JSON queda en el PR.
- **Qué se descartó:** un script de generación aparte que nadie corre.
- **Consecuencia o costo:** el test escribe fuera del paquete (`../../../apps/api/schemas`). Si se mueve la carpeta,
  hay que cambiar la ruta en los dos tests.

### La hoja se verifica contra `FIELDS`

- **Por qué:** una clave que no está en `FIELDS` no corresponde a ningún campo de la hoja. Sin este test, un typo en
  `toSheetValues` dejaría un campo vacío sin que nadie lo note.
- **Qué se descartó:** confiar en los tipos: las claves son strings.
- **Consecuencia o costo:** `@repo/character-sheet` es dependencia de desarrollo de `@repo/rules` (al revés de lo que
  uno esperaría).

### El seed de la Forja se compara con las tablas

- **Por qué:** una misma arma existe dos veces: en `WEAPONS` (para el modelo y el cálculo) y en el seed de la Forja
  (para la base). Si divergen, la hoja muestra un dado distinto según de dónde venga el arma.
- **Qué se descartó:** generar una de la otra.
- **Consecuencia o costo:** el test lee `apps/api/seeds/forge.json` con `readFileSync`: un cambio en el seed puede
  romper un test de TypeScript.

## Trampas

- Un test que falla por snapshot **no se arregla editando el JSON**: se corre `pnpm --filter @repo/rules schema` y se
  revisa el diff.
- Los tests de texto (bloques de monstruo, hojas en inglés y portugués) fijan la redacción exacta. Cambiar una
  traducción en `tables.ts` puede romperlos; es esperable.
- `toLocaleString` depende de ICU: el test del valor de desafío acepta `1800` o `1.800` (`/^5 \(PX 1.?800; BC \+3\)$/`).

## Archivos

| Archivo | Rol |
| --- | --- |
| `packages/rules/src/rules.test.ts` | Reglas, normalización, salida, multiclase, referencias, Forja, puntuaciones |
| `packages/rules/src/i18n.test.ts` | Los tres idiomas |
| `packages/rules/src/schema.test.ts` | Snapshot de `character.schema.json` y `monster.schema.json` |
| `packages/rules/src/loot.test.ts` | Tablas de tesoro y snapshot de `loot-tables.json` |
| `packages/rules/vitest.config.ts` | Entorno `node`, `src/**/*.test.ts` |
