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
| [Personajes](./rules-character.md) | `character.ts`: `Character`, cálculos, multiclase, `toSheetValues`, `fromSheetValues`, `Catalog` |
| [Monstruos y criaturas](./rules-monsters.md) | `creature.ts` (base común) y `monster.ts` (bloque de estadísticas) |
| [Tablas y utilidades](./rules-data.md) | `tables.ts`, `dice.ts`, `format.ts`, `normalize.ts`, `refs.ts` |
| [JSON Schema](./rules-schema.md) | `schema.ts` y los archivos `apps/api/schemas/*.schema.json` |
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
| `armor`, `shield` | CA (incluida la defensa sin armadura de Bárbaro y Monje) |
| `weapons` (ids de tabla o armas propias) | Bonificador de ataque y daño de cada arma |
| `spells`, `feats` (ids enteros de la base o homebrew en línea) | Ability de lanzamiento, CD y bonificador de ataque de conjuros |
| `name`, `bg`, `look`, `story`, `align`, `coins`, `tools`, `langs`, `gear`, `traits` | — (se muestran tal cual) |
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
  catalog["Catalog (conjuros y dotes de la base)"] --> sheet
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
   clases, especie, armas y alineamiento en el idioma de la hoja; conjuros y dotes, en el `catalog`) y lo pasa por
   `fromPayload`.
3. `toJSON()` devuelve el payload compacto, sin nada calculado. `JSON.stringify(character)` lo usa.

:::warning Lo que se pierde en el camino de vuelta
La hoja no guarda armadura ni escudo por nombre, ni los valores fijados (`over`). Los conjuros y dotes vuelven como
id solo si están en el `catalog` que se le pasa; si no, vuelven como datos en línea. Ver
[Personajes](./rules-character.md#fromsheetvalues).
:::

## Quién usa el paquete

| Consumidor | Qué usa | Para qué |
|---|---|---|
| `apps/web/app/[lang]/characters/characters.tsx` | `Character.fromPayload`, `toSheetValues({ locale })`, `summary(locale)`, `warnings` | Expande el payload que devuelve la API a la hoja; en desarrollo loguea los avisos |
| `apps/web/app/[lang]/characters/actions.ts` | `Character.fromSheetValues(sheet, lang, catalog).toJSON()` | Server Action `saveCharacter`: convierte la hoja editada en el payload que se guarda |
| `apps/web/app/[lang]/characters/contract.ts` | tipo `CharacterPayload` | Contrato entre la web y el generador |
| `apps/web/app/[lang]/characters/mock.ts` | `Dice`, `mulberry32`, `CLASSES`, `findId`, `traitFromLine` y tipos (`Ability`, `Alignment`, `ArmorId`, `CharacterPayload`, `ClassId`, `Skill`, `WeaponId`) | Generador de mentira: tira atributos, los reparte por la prioridad de la clase y arma un payload |
| `apps/web/next.config.js` | — | `transpilePackages` incluye `@repo/rules`: el paquete se publica como código fuente TypeScript |
| `apps/api/schemas/*.schema.json` | `characterPayloadSchema()`, `monsterPayloadSchema()` | Esquemas generados que la API valida con `jsonschema` (ver [JSON Schema](./rules-schema.md)) |
| `apps/api/characters/summary.py` | — (réplica en Python) | Replica `Character.readClasses` para derivar `class_ids` y `level` sin abrir el payload |

`Monster`, `characterPayloadSchema`/`monsterPayloadSchema` (fuera del test que genera los archivos), `formatDistance`,
`CHALLENGE_RATINGS` y la mayoría de las utilidades de `normalize.ts` todavía no se usan fuera del paquete.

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
```

`index.ts` reexporta con `export *` los nueve módulos, en este orden: `tables`, `normalize`, `dice`, `refs`,
`creature`, `character`, `monster`, `schema`, `format`. Todo lo exportado por cada archivo es público.

:::note Avisos y errores
- **`warnings`** (en cada `Creature`): lista de strings en español con lo que se corrigió o descartó al normalizar.
  No interrumpen; sirven para loguear y para reintentar el prompt del modelo.
- **`PayloadError`**: solo cuando no hay con qué armar la criatura (JSON inválido, no es un objeto, faltan
  puntuaciones o el array de puntuaciones no tiene 6 valores).
:::

## Paquete y configuración

| Archivo | Contenido |
|---|---|
| `package.json` | `name: @repo/rules`, privado, `type: module`. `exports: { ".": "./src/index.ts" }` (sin build). Dependencia: `@repo/i18n`. Dev: `@repo/character-sheet` (solo para los tests, que importan `FIELDS` de `@repo/character-sheet/fields`), `@repo/eslint-config`, `@repo/typescript-config`, `@types/node` 26.4.1, `eslint` 10.9.1, `typescript` 7.0.2, `vitest` 5.1.2 |
| `tsconfig.json` | Extiende `@repo/typescript-config/base.json`; `module: ESNext`, `moduleResolution: Bundler`, `noEmit`, `strictNullChecks`, `noUncheckedIndexedAccess`; incluye `src` y `vitest.config.ts` |
| `vitest.config.ts` | `environment: "node"`, `include: ["src/**/*.test.ts"]` |
| `eslint.config.mjs` | Reexporta `config` de `@repo/eslint-config/base` |

Scripts:

| Script | Comando | Uso |
|---|---|---|
| `test` | `vitest run` | Todos los tests (ver [Tests](./rules-testing.md)) |
| `check-types` | `tsc --noEmit` | Tipos |
| `lint` | `eslint . --max-warnings 0` | Lint sin tolerancia a warnings |
| `schema` | `vitest run src/schema.test.ts -u` | Regenera `apps/api/schemas/*.schema.json` (ver [JSON Schema](./rules-schema.md)) |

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
| `packages/rules/src/schema.ts` | [JSON Schema](./rules-schema.md) |
| `packages/rules/src/loot.ts` | [Equipo, historia y tesoro](../ai/loot-tables.md) |
| `packages/rules/src/loot.test.ts` | [Equipo, historia y tesoro](../ai/loot-tables.md#una-sola-fuente-para-las-tablas) (escribe `apps/api/schemas/loot-tables.json`) |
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
