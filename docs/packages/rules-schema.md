---
title: "JSON Schema del payload: schema.ts"
sidebar_label: JSON Schema
sidebar_position: 4
description: Cómo schema.ts genera los JSON Schema de personajes y monstruos y las tablas de tesoro para la API, por qué un solo esquema sirve a TypeScript, Python y al modelo, y qué hacer cuando cambia un tipo.
---

`packages/rules/src/schema.ts` genera el JSON Schema del payload compacto de personajes y de monstruos desde las tablas
de `tables.ts`. Los archivos quedan en `apps/api/schemas/` y son la fuente única del formato: con ellos la API valida
lo que guarda y lo que devuelve el modelo, y de ahí sale el esquema de salida estructurada que ve el LLM. Junto con
ellos se escribe `loot-tables.json`, las tablas de tesoro que tira Python.

## Cómo se usa

```bash
pnpm --filter @repo/rules schema
```

El script es `vitest run src/schema.test.ts src/loot.test.ts -u`: corre los dos tests con `-u` y reescribe los tres
archivos.

| Archivo | Lo genera | Lo escribe |
| --- | --- | --- |
| `apps/api/schemas/character.schema.json` | `characterPayloadSchema()` | `schema.test.ts` |
| `apps/api/schemas/monster.schema.json` | `monsterPayloadSchema()` | `schema.test.ts` |
| `apps/api/schemas/loot-tables.json` | `lootTablesJson()` (`loot.ts`) | `loot.test.ts` |

Sin `-u` (en `pnpm test` y en CI), los mismos tests comparan lo generado con lo commiteado y fallan si no coinciden.

## El flujo

```mermaid
flowchart LR
  tables["tables.ts (WEAPONS, CLASSES, SPECIES…)"] --> schema["schema.ts"]
  creature["creature.ts (PAYLOAD_VERSION, OVERRIDE_KEYS)"] --> schema
  scoring["scoring.ts (ABILITY_METHODS)"] --> schema
  monster["monster.ts (SPEEDS, SENSES)"] --> schema
  schema --> test["schema.test.ts (toMatchFileSnapshot)"]
  loot["loot.ts"] --> ltest["loot.test.ts"]
  test --> files["apps/api/schemas/*.schema.json"]
  ltest --> lfile["apps/api/schemas/loot-tables.json"]
  files --> payloads["payloads.py: validation_errors"]
  files --> llm["agents/schemas.py: llm_schema (modo strict)"]
  lfile --> pyloot["agents/loot.py"]
```

1. `schema.ts` arma el esquema con helpers chicos (`str`, `int`, `oneOfEnum`, `list`, `obj`, `numbersBy`). `obj` pone
   siempre `additionalProperties: false`: una clave inventada no pasa.
2. Los `enum` salen de las tablas: `oneOfEnum(keys(WEAPONS))`, `keys(CLASSES)`, `keys(SPECIES)`, `SKILL_LIST`,
   `ABILITIES`, `keys(ALIGNMENTS)`… También `v` (`const: PAYLOAD_VERSION`), las claves de `over` (`OVERRIDE_KEYS`) y
   las monedas (`COINS`).
3. `schema.test.ts` serializa con `JSON.stringify(schema, null, 2)` más un salto de línea y lo compara con el archivo
   con `toMatchFileSnapshot`. Con `-u`, lo escribe.
4. La API carga los archivos con `payloads.load_schema(name)` y valida con `jsonschema` (Draft 2020-12) en
   `payloads.validation_errors(name, payload)`. Lo usan:
   - `characters/models.py`: el validador del cuerpo de `POST` y `PUT /personajes`, antes de guardar.
   - `agents/character.py`: el personaje del paso 1, después de la salida estructurada.
   - `agents/choices.py`: el personaje con conjuros y dotes del paso 2.
5. `agents/schemas.py` → `llm_schema("character", omit=…, require=…, order=…)` hace la **proyección strict** para
   OpenAI: saca rangos y patrones, marca todo como `required` (lo opcional admite `null`), deja solo los ids de tabla en
   `cls` y quita las referencias a tarjetas (`{ herb }`, `{ forge }`). Detalle en
   [el esquema que ve el modelo](../ai/llm-schema.md).
6. `agents/loot.py` lee `loot-tables.json` para tirar el tesoro con la misma tabla que el mock de la web.

## Qué dice el esquema de personajes

Lo obligatorio es `name`, `species`, `cls` y `abilities`. Lo más importante:

| Clave | Forma en el esquema |
| --- | --- |
| `species`, `bg` | `anyOf [enum de la tabla, texto homebrew]` |
| `cls` | `anyOf [id o texto, lista de { id, lvl, sub?, hd?, saves?, cast? }]`; `hd`, `saves` y `cast` solo valen para homebrew |
| `weapons` | Lista de `anyOf [enum de WEAPONS, arma propia { name, dice, dmg, props? }, { forge }]`. **No acepta texto suelto** |
| `armor` | `anyOf [enum de ARMOR, { forge }]` |
| `gear` | Lista de `anyOf [{ herb }, { forge }, texto]` |
| `feats`, `spells` | Lista de `anyOf [entero ≥ 1, objeto homebrew]` |
| `gender` | `male`, `female` o `nonbinary` |
| `scoring` | `ABILITY_METHODS`: lo pone el sistema |
| `portrait` | Texto en inglés con `{gender}`, `{species}` y `{class}` literales |
| `over` | Enteros de 0 a 9999 para `ac`, `hp`, `init`, `pp` y `speed` |

Las descripciones de cada campo (`"Puntuaciones. No calcular modificadores."`, `"Solo si un valor NO sale del cálculo
normal…"`) son parte del prompt: el modelo las lee en la salida estructurada.

El esquema de monstruos (`monster.schema.json`) pide `name`, `size`, `type`, `cr`, `ac`, `hd` y `abilities`, y las
acciones con `kind` (`melee`, `ranged` o `both`), `ability`, `hit`, `save`, `dice`, `dmg` y `plus`
([Monstruos y criaturas](./rules-monsters.md)). Las distancias (`speed`, `senses`, `reach` y `range`) son metros de a
medio metro (`multipleOf: 0.5`); `reach` acepta también un texto (un área) y `range`, un número solo o el par.

## Por qué así

### Un esquema para dos lenguajes y para el modelo

- **Por qué:** el formato vive en TypeScript (los tipos de `Character` y las tablas). Si Python tuviera su propia
  copia, un arma nueva en `WEAPONS` pasaría en la web y daría 422 en la API. Generar el esquema desde las tablas deja
  una sola fuente para la web, la API y la salida estructurada del LLM.
- **Qué se descartó:** escribir modelos Pydantic a mano en la API, o un esquema JSON editado a mano.
- **Consecuencia o costo:** el esquema es un archivo generado y commiteado. Hay que acordarse de regenerarlo, y por
  eso hay un test que falla si quedó viejo.

### Los `enum` salen de las tablas

- **Por qué:** con `enum` en la salida estructurada, el modelo no puede inventar ids (`"longsword_of_doom"`). Y la
  validación de la API rechaza lo que no esté en la tabla.
- **Qué se descartó:** aceptar texto y normalizarlo después. `normalize.ts` sigue siendo tolerante, pero el esquema
  es lo que se guarda.
- **Consecuencia o costo:** clases, especies, subclases y trasfondos admiten además texto homebrew (`anyOf`). La
  proyección del modelo saca esa rama en `cls` para que el generador no invente clases.

### Un archivo commiteado comparado con un snapshot

- **Por qué:** `toMatchFileSnapshot` da un diff legible en el PR y hace que `pnpm test` falle en CI si alguien cambió
  una tabla sin regenerar.
- **Qué se descartó:** generar el esquema en el momento (en el build o al arrancar la API), que obligaría a la API de
  Python a depender de Node.
- **Consecuencia o costo:** dos pasos al cambiar un tipo (cambiar y regenerar). El script `schema` los junta en uno.

### `loot-tables.json` va en el mismo script

- **Por qué:** las tablas de tesoro siguen la misma idea: se escriben una vez en TypeScript (`loot.ts`) y Python las
  lee ([equipo, historia y tesoro](../ai/loot-tables.md#una-sola-fuente-para-las-tablas)).
- **Qué se descartó:** un script aparte para el tesoro.
- **Consecuencia o costo:** `schema` corre dos archivos de test; si se agrega otro snapshot para la API, hay que
  sumarlo al script.

## Qué hacer al cambiar un tipo

1. Cambiá la tabla o el campo en `schema.ts` (y el tipo en `character.ts` o `monster.ts`, y su lectura en
   `fromPayload`).
2. Corré `pnpm --filter @repo/rules schema`.
3. Revisá el diff de `apps/api/schemas/*.json` y **commitealo** junto con el cambio.
4. Si renombraste o sacaste un campo que el generador usa, revisá `LLM_OMIT`, `LLM_REQUIRE` y `LLM_ORDER` en
   `apps/api/agents/character.py`: `llm_schema` lanza `KeyError` si un campo de `LLM_REQUIRE` o `LLM_ORDER` ya no
   existe (uno de `LLM_OMIT` que falte se ignora en silencio).
5. Si el cambio no es compatible con los payloads guardados, la API los va a rechazar al volver a guardarlos. Pensalo
   como expand/contract: primero aceptar lo nuevo y lo viejo.

## Qué se hizo

- `af32160`: primer `schema.ts` y los archivos en `apps/api/schemas`.
- `99de77f`: conjuros y dotes como entero `minimum: 1`.
- `ea438eb` (#19): `items`, `potions`, `scrolls`, `chronicle` y `loot-tables.json`.
- `c1379f2` (#13): clases homebrew con `hd`, `saves` y `cast`.
- `ca3dd6a` y `c5726a4`: `{ herb }` en `gear` y `{ forge }` en `gear`, `weapons` y `armor`.
- `3a73b4e` y `ab95e76`: `gender`, `portrait` y `scoring`.

## Trampas

- **Cambiar `tables.ts` sin correr `schema`**: `schema.test.ts` falla en `pnpm test` (y en CI).
- **Editar `apps/api/schemas/*.json` a mano**: la próxima regeneración lo pisa, y mientras tanto el test falla.
- **Agregar una referencia a tarjeta con otra clave** que no sea `herb` o `forge`: `agents/schemas.py` solo reconoce
  esas dos (`CARD_REF_KEYS`) para sacarlas del esquema del modelo.
- **Volver a aceptar texto suelto en `weapons`** sin pensar en la hoja: `fromSheetValues` rearma las armas fuera de
  tabla justamente porque el esquema no acepta texto suelto (`651521b`).
- **`monster.schema.json` no lo usa ninguna ruta de la API todavía**: valida el seed de monstruos
  (`build_monster_seed.py` y `tests/test_monsters.py`), así que un cambio que rechace un payload de la SRD hace fallar
  esos tests. Un error que la SRD no ejercita no se nota hasta que haya un generador de monstruos.

## Archivos

| Archivo | Rol |
| --- | --- |
| `packages/rules/src/schema.ts` | `characterPayloadSchema()` y `monsterPayloadSchema()` |
| `packages/rules/src/schema.test.ts` | Snapshot de los dos esquemas |
| `packages/rules/src/loot.test.ts` | Tests del tesoro y snapshot de `loot-tables.json` |
| `apps/api/schemas/character.schema.json` | Esquema generado del personaje |
| `apps/api/schemas/monster.schema.json` | Esquema generado del monstruo |
| `apps/api/schemas/loot-tables.json` | Tablas de tesoro generadas |
| `apps/api/payloads.py` | `load_schema` y `validation_errors` |
| `apps/api/agents/schemas.py` | `llm_schema`: proyección strict para el modelo, y `drop_nulls` |
