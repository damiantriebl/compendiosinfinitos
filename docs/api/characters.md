---
title: Personajes (characters/)
sidebar_label: Personajes
sidebar_position: 5
description: El modelo Character con payload JSONB y columnas derivadas, summarize, la validación contra JSON Schema y el CRUD con dueño de /personajes.
---

`apps/api/characters/` guarda los personajes de cada usuario. El modelo es **híbrido**: el payload compacto completo
(el mismo formato que produce `@repo/rules` y que va a producir el generador) va en una columna JSONB, y unas pocas
columnas se derivan de él en el servidor para listar y filtrar sin abrir el JSON.

## Archivos

| Archivo | Exporta | Lo usan |
| --- | --- | --- |
| `characters/__init__.py` | Nada (docstring del paquete) | — |
| `characters/models.py` | `Locale`, `utc_now`, `Character`, `CharacterCreate`, `CharacterSummary`, `CharacterRead` | `routes.py`; `accounts/*` (`utc_now`); `catalog/*` (`Locale`); `migrations/env.py` |
| `characters/summary.py` | `summarize`, `SummaryFields`, `MAX_LEVEL`, `FALLBACK_CLASS` | `routes.py`, `tests/test_summary.py` |
| `characters/routes.py` | `router` (`/personajes`) | `app.py` |

## Modelos (`characters/models.py`)

### `Locale` y `utc_now`

- `Locale`: `StrEnum` con `es`, `en`, `pt`. Es el idioma del **texto narrativo** del payload (aspecto, historia,
  rasgos); los ids del payload (`dwarf`, `wizard`) van siempre en inglés. También lo usa el catálogo para elegir el
  idioma de los textos.
- `utc_now()`: `datetime.now(UTC)`. Es el reloj de toda la API (también lo importan `accounts`).

### `Character` (tabla `characters`)

| Columna | Tipo | De dónde sale |
| --- | --- | --- |
| `id` | `uuid` PK | `uuid4()` en el servidor |
| `owner_id` | `uuid` null, FK `accounts.user_id` `ON DELETE CASCADE`, índice | `sub` de quien lo creó. Null solo en filas de antes de las cuentas |
| `name` | `varchar` | `payload.name` |
| `species` | `varchar` | `payload.species`: id en inglés (`dwarf`) o texto homebrew |
| `class_ids` | `varchar[]` | Clases en orden; la primera es la inicial |
| `level` | `integer` | Nivel total (suma de las clases, acotado a 20) |
| `locale` | `varchar(5)` | Del cuerpo del pedido. Texto y no `ENUM`: sumar un idioma no pide migración; lo valida la API |
| `payload` | `jsonb` | El payload completo, tal como llegó |
| `created_at` | `timestamptz`, índice | `utc_now()` al crear |
| `updated_at` | `timestamptz` | `utc_now()`; `PUT` lo actualiza a mano |

Las columnas derivadas las calcula **siempre** el servidor (`summarize`). El cliente nunca las manda y no hay forma de
que diverjan del payload: se recalculan en cada `PUT`.

### Modelos de la API

| Modelo | Uso | Campos |
| --- | --- | --- |
| `CharacterCreate` | Cuerpo de `POST` y `PUT` | `payload: dict`, `locale: Locale` |
| `CharacterSummary` | Elemento de `GET /personajes` | `id`, `name`, `species`, `class_ids`, `level`, `locale`, `created_at`, `updated_at` |
| `CharacterRead` | `GET`/`POST`/`PUT` de uno | `CharacterSummary` + `payload` |

`CharacterRead.payload` se expande en la web con `Character.fromPayload` de `@repo/rules`.

### Validación contra el JSON Schema

`CharacterCreate` tiene un `field_validator("payload")` que llama a `validation_errors("character", payload)`
(`payloads.py`). Si hay errores, levanta `ValueError("el payload no cumple character.schema.json: " + "; ".join(errors))`
y FastAPI responde **422** con ese texto en `msg` (ejemplo en la [referencia](./endpoints.md#422-validación)).

Se valida contra el esquema **completo**: `minimum`, `maximum`, `pattern`, `enum` y `additionalProperties: false`.
Eso importa porque la salida estructurada de los LLM no soporta todas esas restricciones; el servidor es quien las
hace cumplir. Más en [esquemas y payloads](./schemas-and-payloads.md).

## Columnas derivadas (`characters/summary.py`)

`summarize(payload) -> SummaryFields` replica `Character.readClasses` de `packages/rules/src/character.ts`, para que
`level` coincida con lo que muestra la hoja. Asume que el payload ya pasó la validación.

| Caso de `payload.cls` | `class_ids` | `level` |
| --- | --- | --- |
| Texto (`"fighter"`) | `["fighter"]` | `payload.lvl` acotado a `1..20`; si falta `lvl`, 1 |
| Lista (`[{"id": "wizard", "lvl": 5}, {"id": "rogue", "lvl": 2}]`) | Ids en orden de primera aparición, sin repetir | Suma de los niveles, máximo 20. El `lvl` de la raíz se ignora |
| Lista con una clase repetida (`cleric 2, monk 1, cleric 3`) | `["cleric", "monk"]` | 6: los niveles repetidos se suman |
| Lista vacía (`[]`, válida según el esquema) | `["civilian"]` (`FALLBACK_CLASS`) | `payload.lvl` (o 1) |

`name` y `species` se copian tal cual; una especie homebrew (`"Hombre polilla"`) queda como texto.

## Rutas (`characters/routes.py`)

`router = APIRouter(prefix="/personajes", tags=["characters"])`. Todas las rutas:

- Piden sesión (`CurrentUser`).
- Son síncronas: FastAPI las corre en el threadpool y la sesión síncrona de SQLModel no bloquea el event loop.
- Solo ven y tocan personajes con `owner_id == user.id`.

| Ruta | Función | Qué hace |
| --- | --- | --- |
| `POST /personajes` (201) | `create_character` | `ensure_account` (por la FK) → `Character(**summarize(payload), owner_id, locale, payload)` → commit → refresh |
| `GET /personajes` | `list_characters` | Filtros y paginación (abajo) |
| `GET /personajes/{id}` | `read_character` | `_get_or_404` |
| `PUT /personajes/{id}` | `replace_character` | `_get_or_404` → `sqlmodel_update` con `summarize` + `locale` + `payload` → `updated_at = utc_now()` → commit → refresh |
| `DELETE /personajes/{id}` (204) | `delete_character` | `_get_or_404` → `session.delete` → commit |

Contrato detallado con ejemplos en la [referencia de endpoints](./endpoints.md).

### Dueño y 404

`_get_or_404(session, character_id, user)` hace `session.get(Character, id)` y responde 404
`"Personaje no encontrado."` si no existe **o si `owner_id != user.id`**. Responder 404 y no 403 a un personaje ajeno
evita que alguien averigüe qué ids existen. Los personajes sin dueño (`owner_id` null, de antes de la migración de
cuentas) también dan 404 para todos.

```mermaid
flowchart LR
  req["GET, PUT o DELETE /personajes/{id}"] --> auth{"¿JWT válido?"}
  auth -- no --> e401["401"]
  auth -- sí --> get["session.get(Character, id)"]
  get --> exists{"¿existe?"}
  exists -- no --> e404["404 Personaje no encontrado."]
  exists -- sí --> owner{"¿owner_id es el sub?"}
  owner -- no --> e404
  owner -- sí --> ok["200 o 204"]
```

### Listado y filtros

```python
query = select(Character).where(Character.owner_id == user.id)
```

| Filtro | SQL resultante | Detalle |
| --- | --- | --- |
| `name` | `name ILIKE '%…%' ESCAPE '\'` | `_like_pattern` escapa `\`, `%` y `_` del usuario, así `name=%` busca un `%` literal (y devuelve `[]` si nadie lo tiene en el nombre) |
| `cls` | `class_ids @> ARRAY['wizard']` | Operador "contiene" de arrays de Postgres (`col(...).contains([cls])`). Encuentra multiclases |
| `species` | `species = :species` | Igualdad exacta, distingue mayúsculas |
| Orden | `ORDER BY created_at DESC, id` | De más nuevo a más viejo, desempate por `id` |
| Página | `OFFSET :offset LIMIT :limit` | `limit` 1–100 (20 por defecto) |

Índices que ayudan: `ix_characters_owner_id` y `ix_characters_created_at`. No hay índice GIN sobre `class_ids` ni
trigram sobre `name`: con el volumen actual (personajes de un usuario) no hace falta.

## Trampas

- **El payload se guarda tal cual llegó.** No se normaliza ni se completa; si el esquema cambia de forma incompatible,
  los payloads viejos siguen en la base con el formato anterior (el campo `v` del payload existe para eso).
- **`species` filtra por igualdad exacta**, `name` por substring sin mayúsculas: son comportamientos distintos a
  propósito (la especie es un id).
- **Los parámetros de query de esta ruta están en inglés** (`name`, `cls`, `species`), a diferencia del catálogo
  (`clase`, `nivel_max`, `categoria`).
- **`POST` crea la cuenta** si falta, con su propio commit, antes de insertar el personaje.
- **Borrar la cuenta borra los personajes** (`ON DELETE CASCADE`).
- **El retrato vive aparte.** `GET /personajes/{id}` trae `portrait` (`{status, version, error_code}` o `null`), pero
  la tabla, el cupo y las rutas son de [`portraits/`](./portraits.md). Guardar una ficha nunca genera una imagen, y
  borrar el personaje borra también el archivo del retrato.
- **Hoja calculada pendiente.** Las rutas `…/hoja` y `POST /personajes/calcular` de la spec
  [characters-web-api](../specs/characters-web-api.md) no existen; hoy la web calcula la hoja en el navegador.
