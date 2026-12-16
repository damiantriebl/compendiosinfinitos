---
title: Esquemas y payloads (payloads.py, schemas/)
sidebar_label: Esquemas y payloads
sidebar_position: 9
description: De dónde salen los JSON Schema de apps/api/schemas, cómo payloads.py valida con ellos lo que se guarda y lo que devuelve el LLM, los modelos CharacterCreate/Read/Detail, summarize y la proyección strict para el modelo.
---

La API no define el formato del personaje: lo **recibe** de `packages/rules` como JSON Schema y valida contra él todo
payload que entra a la base o que sale del modelo. `payloads.py` es el validador; `apps/api/schemas/` tiene los
archivos generados; `agents/schemas.py` arma, desde el mismo esquema, la versión recortada que acepta el modo
estricto de OpenAI.

## Cómo se usa

```python
from payloads import load_schema, validation_errors

errors = validation_errors("character", payload)
# [] si cumple; si no, una lista ordenada por ruta:
# ["(raíz): Additional properties are not allowed ('hp' was unexpected)",
#  "abilities/STR: 40 is greater than the maximum of 30"]
```

Para regenerar los esquemas después de cambiar tipos o tablas en `packages/rules`:

```sh
pnpm --filter @repo/rules schema   # vitest run src/schema.test.ts src/loot.test.ts -u
git add apps/api/schemas/          # los JSON se commitean
```

## El flujo paso a paso

```mermaid
flowchart LR
  ts["packages/rules/src/schema.ts<br/>characterPayloadSchema()"] -->|"schema.test.ts<br/>toMatchFileSnapshot"| json["apps/api/schemas/<br/>character.schema.json"]
  json --> load["payloads.load_schema"]
  load --> val["payloads.validation_errors<br/>(esquema completo)"]
  load --> proj["agents/schemas.llm_schema<br/>(proyección strict)"]
  proj -->|"ProviderStrategy(strict=True)"| llm["gpt-6-luna"]
  llm -->|"drop_nulls"| val
  web["POST/PUT /personajes<br/>CharacterCreate"] --> val
  val --> db[("characters.payload<br/>JSONB")]
```

1. **Generar.** `packages/rules/src/schema.ts` → `characterPayloadSchema()` y `monsterPayloadSchema()` arman el
   esquema desde las tablas de reglas (`CLASSES`, `SPECIES`, `WEAPONS`…): los ids son `enum` y lo homebrew es un
   `anyOf` con texto libre. `src/schema.test.ts` compara la salida con `apps/api/schemas/*.schema.json` con
   `toMatchFileSnapshot`; `pnpm --filter @repo/rules schema` corre ese test con `-u` y reescribe los archivos. Lo mismo
   hace `src/loot.test.ts` con `loot-tables.json`, que lee `agents/loot.py`.
2. **Cargar.** `payloads.py` → `load_schema(name)` lee `schemas/{name}.schema.json` una vez por proceso (`@cache`), y
   `_validator(name)` arma un `Draft202012Validator` también cacheado.
3. **Validar lo que se guarda.** `characters/models.py` → `CharacterCreate._matches_schema` (un `field_validator` de
   `payload`) llama a `validation_errors("character", payload)`. Si hay errores, levanta `ValueError` con todos juntos
   separados por `; ` y FastAPI responde **422** (ejemplo en la [referencia](./endpoints.md#422-validación)).
4. **Derivar columnas.** `characters/routes.py` guarda `Character(**summarize(payload), …)`: `summarize`
   (`characters/summary.py`) saca `name`, `species`, `class_ids` y `level` del payload ya validado.
5. **Validar lo que devuelve el modelo.** `agents/character.py` → `build_payload` agrega `v`, saca los `null` con
   `drop_nulls` y valida contra el esquema **completo** antes de aplicar las tiradas; un error es
   `CharacterGenerationError`. `agents/choices.py` vuelve a validar el payload después de sumar conjuros y dotes.

### Los modelos de personaje

| Modelo | Dónde | Uso | Campos |
| --- | --- | --- | --- |
| `CharacterCreate` | `characters/models.py` | Cuerpo de `POST` y `PUT /personajes` | `payload` (validado contra el esquema), `locale` |
| `CharacterSummary` | `characters/models.py` | Lista de `GET /personajes` | `id`, `name`, `species`, `class_ids`, `level`, `locale`, `shared`, `published`, `created_at`, `updated_at` |
| `CharacterRead` | `characters/models.py` | Respuesta de `POST` y `PUT` | `CharacterSummary` + `payload` + `share_token` |
| `CharacterDetail` | `characters/routes.py` | Respuesta de `GET /personajes/{id}` | `CharacterRead` + `catalog` (`CatalogOut`) + `portrait` (`PortraitRead` o `null`) |

`CharacterDetail` vive en `routes.py` y no en `models.py` porque `catalog` ya importa de `characters.models`: ponerlo
ahí armaría un ciclo. `share_token` solo viaja en los modelos que ve el dueño; los listados traen `shared`.

### `summarize`

Replica `Character.readClasses` de `packages/rules/src/character.ts` para que `level` coincida con la hoja:

| `payload.cls` | `class_ids` | `level` |
| --- | --- | --- |
| Texto (`"fighter"`) | `["fighter"]` | `lvl` acotado a 1–20 (1 si falta) |
| Lista de `{id, lvl}` | Ids en orden de primera aparición | Suma de niveles, tope 20; una clase repetida suma |
| Lista vacía | `["civilian"]` | `lvl` de la raíz (o 1) |

### La proyección strict (`agents/schemas.py`)

`llm_schema(name, omit=…, require=…, order=…)` copia el esquema y lo adapta al modo estricto de OpenAI:

- todas las propiedades van en `required` y las opcionales admiten `null` (`_to_strict`);
- se quitan `minimum`, `maximum`, `pattern` y `maxItems` (`UNSUPPORTED_KEYS`);
- en `cls` queda solo el `enum` de la tabla, sin los campos de clase homebrew (`hd`, `saves`, `cast`);
- en `gear`, `weapons` y `armor` se sacan las referencias a tarjetas (`{"herb": n}`, `{"forge": n}`): el modelo no
  conoce esos ids;
- `order` pone primero `name`, `species`, `cls`… para que el streaming muestre eso antes;
- si `require` u `order` nombran un campo que el esquema ya no tiene, tira `KeyError` al armarse, no en producción.

`agents/character.py` → `character_llm_schema` la usa con `LLM_OMIT` (`v`, `scoring`, `over`, `feats`, `spells`,
`items`, `potions`, `scrolls`). El detalle y la historia de esta proyección están en
[el esquema que recibe el modelo](../ai/llm-schema.md).

## Por qué así

### Un esquema para dos lenguajes

- **Por qué:** el motor de reglas en TypeScript (`@repo/rules`) es quien sabe qué ids existen y cómo se lee un
  payload. Generar el JSON Schema desde esas mismas tablas deja una sola fuente: si se suma una clase o una especie, la
  web, la validación de la API y el `enum` que ve el modelo cambian juntos.
- **Qué se descartó:** escribir modelos Pydantic a mano en la API (dos definiciones que se desincronizan) o validar
  solo en la web (la API recibe también lo que escribe el modelo).
- **Consecuencia o costo:** quien cambia tipos del payload en `packages/rules` tiene que regenerar y commitear
  `apps/api/schemas/*.json`. Si se olvida, falla `schema.test.ts` en CI; y si se commitea el TS sin los JSON, la API
  sigue validando con el esquema viejo.

### La base guarda decisiones, no valores derivados

- **Por qué:** el payload compacto lleva solo lo que se eligió (`v`, `name`, `species`, `cls`, `lvl`, `abilities`…).
  CA, PV o CD los calcula `@repo/rules` al leer; el modelo nunca los genera y nadie los puede guardar
  (`additionalProperties: false`).
- **Qué se descartó:** guardar la hoja calculada, que quedaría vieja cuando cambie una regla.
- **Consecuencia o costo:** las únicas columnas fuera del JSONB son las de `summarize`, para listar y filtrar; se
  recalculan en cada `PUT` y el cliente nunca las manda.

### Validar contra el esquema completo, aunque el modelo use otro

- **Por qué:** el modo estricto de OpenAI no acepta rangos ni patrones, así que el modelo puede devolver un `STR: 40`.
  El servidor es quien hace cumplir `minimum`, `maximum`, `pattern` y `additionalProperties`.
- **Qué se descartó:** confiar en la salida estructurada.
- **Consecuencia o costo:** un JSON que cumple la proyección pero no el completo es un `CharacterGenerationError`
  (la planilla se devuelve, con tope). La proyección se deriva del completo y nunca se edita a mano.

### El payload se guarda tal cual llegó

- **Por qué:** no hay normalización en la API; el campo `v` (`PAYLOAD_VERSION`, hoy 1) existe para migrar formatos.
- **Consecuencia o costo:** un cambio incompatible del esquema deja payloads viejos que ya no validan; habría que
  migrarlos antes de que un `PUT` los rechace.

## Qué se hizo

| Commit | Qué |
| --- | --- |
| `af32160` | `@repo/rules`: payload v1 y su JSON Schema |
| `a58ebd2` | `payloads.py` y el CRUD de personajes que valida con él |
| `99de77f` | `spells` y `feats` pasan de uid de texto a id entero en el esquema |
| `e16bf3c` (#15) | `agents/schemas.py`: la proyección strict para el generador real |
| `9819186`, `ca3dd6a` | Referencias `{"forge": n}` y `{"herb": n}` en el esquema, ocultas al modelo |

## Trampas

- **`monster.schema.json` no lo usa ninguna ruta.** Se genera y se compara en `schema.test.ts`; en la API solo valida
  el seed de monstruos (`scripts/srd/build_monster_seed.py` y `tests/test_monsters.py`, con
  `validation_errors("monster", payload)`).
- **`character_sheet/fields.py` no lo importa nadie.** Lo genera `pnpm --filter @repo/character-sheet gen` (mapa de
  los campos al PDF `assets/hoja-dnd-2024.pdf`) y queda para volcar la hoja al PDF original.
- **`load_schema` está cacheado por proceso.** Regenerar los JSON con la API levantada necesita reiniciarla.
- **Todos los errores van en un solo `msg`** del 422, ordenados por ruta. La web los muestra como texto, no por campo.
- **Un booleano no es `integer`** para `jsonschema`: `spells: [true]` no valida. El código de `catalog/` igual lo
  excluye a mano (ver [catálogo](./catalog.md#un-booleano-no-cuenta-como-id)).
- Tests que lo protegen: `tests/test_payloads.py` (clave desconocida, rango, falta `name`, clase homebrew, subclase y
  trasfondo) y, del lado TS, `packages/rules/src/schema.test.ts`.

## Archivos

| Archivo | Rol |
| --- | --- |
| `payloads.py` | `load_schema`, `validation_errors` |
| `schemas/character.schema.json` | Esquema del personaje (generado; no editar) |
| `schemas/monster.schema.json` | Esquema del monstruo (generado; valida `seeds/monsters.json`) |
| `schemas/loot-tables.json` | Tablas d100 del botín (generado; lo lee `agents/loot.py`) |
| `characters/models.py` | `CharacterCreate` (valida), `CharacterSummary`, `CharacterRead` |
| `characters/routes.py` | `CharacterDetail` |
| `characters/summary.py` | `summarize` |
| `agents/schemas.py` | `llm_schema`, `drop_nulls` |
| `character_sheet/fields.py` | Campos de la hoja para el PDF (generado; sin uso) |
| `packages/rules/src/schema.ts` | La fuente de los esquemas |
| `packages/rules/src/schema.test.ts` | El snapshot que los escribe y vigila |
