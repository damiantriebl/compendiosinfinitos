---
title: "@repo/rules: motor de reglas"
sidebar_label: "@repo/rules"
sidebar_position: 1
description: Visión general del motor de reglas de D&D 2024 en TypeScript, el payload compacto y el camino hacia la hoja de personaje.
---

`@repo/rules` (`packages/rules`) es el motor de reglas de D&D 2024 del monorepo. Recibe el JSON compacto que genera
el modelo (o el mock), lo normaliza con tolerancia y calcula todo lo que la hoja muestra: modificadores, proficiency
bonus, saving throws, skills, CA, PG, hit dice, ataques, CD de conjuros, bloques de estadísticas de monstruos. Escribe
el texto en el idioma pedido (es · en · pt) y hace el camino inverso: de la hoja editada vuelve al JSON compacto.

Páginas de esta sección:

| Página | Contenido |
|---|---|
| [Personajes](./rules-character.md) | `character.ts`: `Character`, cálculos, multiclase, `toSheetValues`, `fromSheetValues`, `Catalog`; puntuaciones con `scoring.ts` y `sheet-scores.ts` |
| [Monstruos y criaturas](./rules-monsters.md) | `creature.ts` (base común) y `monster.ts` (bloque de estadísticas) |
| [Tablas y utilidades](./rules-data.md) | `tables.ts`, `dice.ts`, `format.ts`, `normalize.ts`, `refs.ts`, `sheet-options.ts` |
| [JSON Schema](./rules-schema.md) | `schema.ts` y los archivos de `apps/api/schemas/` (`*.schema.json` y `loot-tables.json`) |
| [Equipo, historia y tesoro](../ai/loot-tables.md) | `loot.ts`: tablas de tesoro A–E, receta por nivel de equipo y `rollLoot` |
| [Tests](./rules-testing.md) | Qué cubre cada test y cómo correrlos |
| [`@repo/i18n`](./i18n.md) | Idiomas, textos localizados y rutas traducidas |

## La idea central: payload compacto vs. valores calculados

La regla de diseño del paquete es una sola: **por la API viaja solo lo que no se puede calcular**. Las elecciones
(clase, especie, armas, skills con proficiency…) y la narrativa (nombre, historia, aspecto) van en el payload; todo
número que se deriva de las reglas se calcula cada vez que se arma la hoja.

| Viaja en el payload (`CharacterPayload`) | Se calcula (getters de `Character`) |
|---|---|
| `abilities` (las seis puntuaciones) | Modificadores (`mod`), saving throws (`save`) |
| `cls`, `lvl`, `sub` (o la lista multiclase) | Nivel total, proficiency bonus, hit dice, PG máximos |
| `prof`, `expertise` (skills elegidas) | Valor de cada skill, percepción pasiva |
| `saves` (solo las que **se suman** a las de la clase) | Saving throws con proficiency de la clase inicial |
| `species` | Tamaño, velocidad, visión en la oscuridad, rasgos de especie |
| `armor` (id de tabla o `{ forge: id }`), `shield` | CA (incluida la defensa sin armadura de Bárbaro y Monje) |
| `weapons` (ids de tabla, armas propias o `{ forge: id }`) | Bonificador de ataque y daño de cada arma |
| `spells`, `feats` (ids enteros de la base o homebrew en línea) | Ability de lanzamiento, CD y bonificador de ataque de conjuros |
| `gear` (texto, `{ herb: id }` o `{ forge: id }`) | — (el nombre de cada tarjeta sale del `catalog`) |
| `name`, `bg`, `look`, `story`, `align`, `coins`, `tools`, `langs`, `traits` | — (se muestran tal cual) |
| `gender`, `portrait` (descripción en inglés para el retrato), `scoring` (cómo se generaron las puntuaciones) | — (no se muestran en la hoja impresa; viajan en claves ocultas `extra.*`) |
| `over` (valores fijados a mano: `ac`, `hp`, `init`, `pp`, `speed`) | Ganan sobre el cálculo si vienen |

Ventajas de este diseño:

- **Menos tokens**: el modelo no escribe números derivados y no puede equivocarse al sumarlos.
- **Una sola fuente de verdad**: si cambia una regla (por ejemplo, la tabla de una clase), todas las hojas guardadas
  se recalculan solas.
- **Sin inconsistencias**: un payload no puede decir "CA 18" con una armadura de cuero.
- **Excepciones explícitas**: lo que no sale del cálculo normal (objeto mágico, dote rara) va en `over` y queda
  documentado como excepción.

El formato tiene versión: `PAYLOAD_VERSION = 1` (en `creature.ts`), que viaja como `v`. Una versión distinta se lee
igual como versión 1, con aviso.

Ejemplo de payload (el de los tests):

```json
{
  "v": 1,
  "name": "Dagna Picoroca",
  "species": "dwarf",
  "bg": "Artesano",
  "cls": "civilian",
  "lvl": 1,
  "abilities": { "STR": 14, "DEX": 10, "CON": 15, "INT": 12, "WIS": 11, "CHA": 8 },
  "prof": ["ATH", "INV"],
  "weapons": ["light_hammer"],
  "tools": ["Herramientas de herrero"],
  "langs": ["Común", "Enano"],
  "gear": ["Mandil de cuero", "Tenazas"],
  "traits": [{ "name": "Ojo de forja", "desc": "Tasa el metal a simple vista." }],
  "look": "Tuerta.",
  "story": "Desconfía de los magos.",
  "align": "LN",
  "coins": { "cp": 12, "sp": 4 }
}
```

De ahí `toSheetValues()` saca, entre otras cosas, `ac: "10"`, `hp_max: "10"`, `hit_dice_max: "1d8"`,
`proficiency_bonus: "+2"`, `speed: "9 m"`, `str.athletics: "+4"` y el ataque del martillo ligero `+4`,
`1d4+2 contundente`.

## Pipeline

```mermaid
flowchart LR
  gen["Modelo LLM o mock.ts"] --> payload["CharacterPayload (JSON compacto)"]
  payload --> norm["normalize.ts + refs.ts (lectura tolerante, warnings)"]
  norm --> character["Character.fromPayload(raw)"]
  character --> sheet["toSheetValues({ catalog, locale })"]
  catalog["Catalog (conjuros, dotes, herbolario y Forja de la base)"] --> sheet
  sheet --> ui["@repo/character-sheet (hoja editable)"]
  ui -->|edición| back["Character.fromSheetValues(values, locale, catalog)"]
  back --> json["toJSON()"]
  json --> api["API: valida con character.schema.json y guarda"]
  api --> payload
```

El camino de ida:

1. `Character.fromPayload(raw)` acepta un objeto o un string JSON. Normaliza ids y nombres en cualquiera de los tres
   idiomas, acota rangos y descarta lo inválido. Nada de eso rompe: cada corrección queda en `warnings` (en español).
   Solo lanza `PayloadError` si el JSON no se puede leer o faltan puntuaciones.
2. Los getters de `Character` calculan las reglas.
3. `toSheetValues({ catalog, locale })` expande todo a las claves de la hoja (`@repo/character-sheet`), con los
   nombres de tabla y las unidades del idioma pedido. El `catalog` resuelve los ids de conjuros y dotes.

El camino de vuelta:

1. La persona edita la hoja; la web junta los valores (`SheetValuesRecord`).
2. `Character.fromSheetValues(values, locale, catalog)` reconstruye un payload desde las claves de la hoja (busca
   clases, especie, armas y alineamiento en el idioma de la hoja; conjuros, dotes, equipo y armas de la Forja, en el
   `catalog` y en las claves ocultas `extra.*`) y lo pasa por `fromPayload`.
3. `toJSON()` devuelve el payload compacto, sin nada calculado. `JSON.stringify(character)` lo usa.

:::warning Lo que se pierde en el camino de vuelta
Los valores fijados (`over`) no se leen de la hoja: se pierden al guardar desde ella. Los conjuros y dotes vuelven como
id solo si están en el `catalog` que se le pasa; si no, vuelven como datos en línea. La armadura y el escudo **sí**
vuelven: `toSheetValues` los guarda en las claves ocultas `extra.armor` (`SHEET_ARMOR_KEY`) y `extra.shield`
(`SHEET_SHIELD_KEY`), y lo prueba el test `round trip through the sheet keeps the character, armor and shield
included`. Las referencias a tarjetas de la Forja y del herbolario también vuelven aunque no estén en el `catalog`
(por `extra.weapon_refs` y `extra.gear_refs`). Ver [Personajes](./rules-character.md#fromsheetvalues).
:::

## Quién usa el paquete

| Consumidor | Qué usa | Para qué |
|---|---|---|
| `apps/web/app/[lang]/characters/characters.tsx` | `Character.fromPayload`, `toSheetValues({ locale })`, `summary(locale)`, `warnings`, `sheetOptions`, `sheetAbilityScores`, `withAbilityScores` | Expande el payload que devuelve la API a la hoja; en desarrollo loguea los avisos. Le pasa a la hoja las listas de los desplegables y aplica la compra de puntos |
| `apps/web/app/[lang]/characters/point-buy-dialog.tsx`, `ability-methods-dialog.tsx` | `POINT_BUY_*`, `pointBuyCost`, `isPointBuy`, `ABILITY_METHODS` | Editor de compra de puntos y explicación de los métodos de puntuación |
| `apps/web/app/[lang]/shared/[token]/shared-sheet.tsx` | `sheetAbilityScores`, `SHEET_SCORING_KEY`, `idByName`, `spellRowId` | Hoja compartida de solo lectura |
| `apps/web/app/[lang]/characters/actions.ts` | `Character.fromSheetValues(sheet, lang, catalog).toJSON()` | Server Action `saveCharacter`: convierte la hoja editada en el payload que se guarda |
| `apps/web/app/[lang]/characters/contract.ts` | tipo `CharacterPayload` | Contrato entre la web y el generador |
| `apps/web/app/[lang]/characters/mock.ts` | `Dice`, `mulberry32`, `CLASSES`, `findId`, `traitFromLine`, `POINT_BUY_ARRAY`, `lootRecipe`, `rollLoot` y tipos | Generador de mentira: tira atributos, los reparte por la prioridad de la clase, tira el tesoro y arma un payload |
| `apps/web/next.config.js` | — | `transpilePackages` incluye `@repo/rules`: el paquete se publica como código fuente TypeScript |
| `apps/api/schemas/*.schema.json` | `characterPayloadSchema()`, `monsterPayloadSchema()` | Esquemas generados que la API valida con `jsonschema` (ver [JSON Schema](./rules-schema.md)) |
| `apps/api/schemas/loot-tables.json` | `lootTablesJson()` | Las tablas de tesoro que tira `apps/api/agents/loot.py` |
| `apps/api/agents/abilities.py` | — (réplica en Python) | Espejo de `dice.ts` y `scoring.ts`: tira las puntuaciones del generador real |
| `apps/api/characters/summary.py` | — (réplica en Python) | Replica `Character.readClasses` para derivar `class_ids` y `level` sin abrir el payload |

`Monster`, `characterPayloadSchema`/`monsterPayloadSchema` (fuera del test que genera los archivos), `formatDistance`,
`CHALLENGE_RATINGS` y las utilidades de `normalize.ts` salvo `findId` todavía no se usan fuera del paquete.

Hay una propuesta para portar el motor de personajes a Python y que el backend calcule la hoja:
[motor de reglas en Python](../specs/rules-engine-python.md). La migración de conjuros y dotes a ids enteros está en
[conjuros y dotes](../specs/spells-and-feats.md), y el flujo web ↔ API en
[personajes: web y API](../specs/characters-web-api.md).

## Estructura interna

```mermaid
flowchart TD
  i18n["@repo/i18n"] --> tables["tables.ts"]
  i18n --> format["format.ts"]
  tables --> normalize["normalize.ts"]
  format --> normalize
  normalize --> refs["refs.ts"]
  tables --> dice["dice.ts"]
  normalize --> creature["creature.ts"]
  tables --> creature
  creature --> monster["monster.ts"]
  refs --> monster
  format --> monster
  creature --> character["character.ts"]
  refs --> character
  monster -->|SENSES| character
  character -->|COINS| schema["schema.ts"]
  monster -->|SPEEDS, SENSES| schema
  creature -->|OVERRIDE_KEYS, PAYLOAD_VERSION| schema
  tables --> schema
  tables --> scoring["scoring.ts"]
  scoring -->|AbilityMethod| character
  scoring -->|ABILITY_METHODS| schema
  dice -->|Rng| loot["loot.ts"]
  tables --> options["sheet-options.ts"]
  character --> scores["sheet-scores.ts"]
  refs --> scores
```

`index.ts` reexporta con `export *` los trece módulos, en este orden: `tables`, `normalize`, `dice`, `scoring`, `refs`,
`creature`, `character`, `monster`, `schema`, `loot`, `format`, `sheet-options` y `sheet-scores`. Todo lo exportado
por cada archivo es público.

:::note Avisos y errores
- **`warnings`** (en cada `Creature`): lista de strings en español con lo que se corrigió o descartó al normalizar.
  No interrumpen; sirven para loguear y para reintentar el prompt del modelo.
- **`PayloadError`**: solo cuando no hay con qué armar la criatura (JSON inválido, no es un objeto, faltan
  puntuaciones o el array de puntuaciones no tiene 6 valores).
:::

## Paquete y configuración

| Archivo | Contenido |
|---|---|
| `package.json` | `name: @repo/rules`, privado, `type: module`. `exports: { ".": "./src/index.ts" }` (sin build). Dependencia: `@repo/i18n`. Dev: `@repo/character-sheet` (solo para los tests, que importan `FIELDS` de `@repo/character-sheet/fields`), `@repo/eslint-config`, `@repo/typescript-config`, `@types/node` 26.6.11, `eslint` 10.16.0, `typescript` 7.0.2, `vitest` 5.1.2 |
| `tsconfig.json` | Extiende `@repo/typescript-config/base.json`; `module: ESNext`, `moduleResolution: Bundler`, `noEmit`, `strictNullChecks`, `noUncheckedIndexedAccess`; incluye `src` y `vitest.config.ts` |
| `vitest.config.ts` | `environment: "node"`, `include: ["src/**/*.test.ts"]` |
| `eslint.config.mjs` | Reexporta `config` de `@repo/eslint-config/base` |

Scripts:

| Script | Comando | Uso |
|---|---|---|
| `test` | `vitest run` | Todos los tests (ver [Tests](./rules-testing.md)) |
| `check-types` | `tsc --noEmit` | Tipos |
| `lint` | `eslint . --max-warnings 0` | Lint sin tolerancia a warnings |
| `schema` | `vitest run src/schema.test.ts src/loot.test.ts -u` | Regenera `apps/api/schemas/character.schema.json`, `monster.schema.json` y `loot-tables.json` (ver [JSON Schema](./rules-schema.md)) |

`noUncheckedIndexedAccess` explica los `!` que aparecen en el código (`this.classes[0]!`, `CHALLENGE_RATINGS[this.cr]!`):
son accesos que la normalización garantiza.

## Archivo → página

| Archivo | Página |
|---|---|
| `packages/rules/package.json` | [@repo/rules](./rules.md#paquete-y-configuración) |
| `packages/rules/tsconfig.json` | [@repo/rules](./rules.md#paquete-y-configuración) |
| `packages/rules/vitest.config.ts` | [@repo/rules](./rules.md#paquete-y-configuración) |
| `packages/rules/eslint.config.mjs` | [@repo/rules](./rules.md#paquete-y-configuración) |
| `packages/rules/src/index.ts` | [@repo/rules](./rules.md#estructura-interna) |
| `packages/rules/src/character.ts` | [Personajes](./rules-character.md) |
| `packages/rules/src/creature.ts` | [Monstruos y criaturas](./rules-monsters.md) |
| `packages/rules/src/monster.ts` | [Monstruos y criaturas](./rules-monsters.md) |
| `packages/rules/src/tables.ts` | [Tablas y utilidades](./rules-data.md#tablests) |
| `packages/rules/src/dice.ts` | [Tablas y utilidades](./rules-data.md#dicets) |
| `packages/rules/src/format.ts` | [Tablas y utilidades](./rules-data.md#formatts) |
| `packages/rules/src/normalize.ts` | [Tablas y utilidades](./rules-data.md#normalizets) |
| `packages/rules/src/refs.ts` | [Tablas y utilidades](./rules-data.md#refsts) |
| `packages/rules/src/sheet-options.ts` | [Tablas y utilidades](./rules-data.md#sheet-optionsts) |
| `packages/rules/src/scoring.ts` | [Personajes](./rules-character.md#puntuaciones-de-característica) |
| `packages/rules/src/sheet-scores.ts` | [Personajes](./rules-character.md#puntuaciones-de-característica) |
| `packages/rules/src/schema.ts` | [JSON Schema](./rules-schema.md) |
| `packages/rules/src/loot.ts` | [Equipo, historia y tesoro](../ai/loot-tables.md) y [Tablas y utilidades](./rules-data.md#lootts) |
| `packages/rules/src/loot.test.ts` | [Tests](./rules-testing.md#loottestts) y [Equipo, historia y tesoro](../ai/loot-tables.md#una-sola-fuente-para-las-tablas) (escribe `apps/api/schemas/loot-tables.json`) |
| `packages/rules/src/rules.test.ts` | [Tests](./rules-testing.md#rulestestts) |
| `packages/rules/src/i18n.test.ts` | [Tests](./rules-testing.md#i18ntestts) |
| `packages/rules/src/schema.test.ts` | [Tests](./rules-testing.md#schematestts) y [JSON Schema](./rules-schema.md) |
| `packages/i18n/package.json` | [@repo/i18n](./i18n.md#paquete-y-configuración) |
| `packages/i18n/tsconfig.json` | [@repo/i18n](./i18n.md#paquete-y-configuración) |
| `packages/i18n/vitest.config.ts` | [@repo/i18n](./i18n.md#paquete-y-configuración) |
| `packages/i18n/eslint.config.mjs` | [@repo/i18n](./i18n.md#paquete-y-configuración) |
| `packages/i18n/src/index.ts` | [@repo/i18n](./i18n.md#indexts) |
| `packages/i18n/src/locales.ts` | [@repo/i18n](./i18n.md#localests) |
| `packages/i18n/src/routes.ts` | [@repo/i18n](./i18n.md#routests) |
| `packages/i18n/src/negotiate.ts` | [@repo/i18n](./i18n.md#negotiatets) |
| `packages/i18n/src/i18n.test.ts` | [@repo/i18n](./i18n.md#tests) |
