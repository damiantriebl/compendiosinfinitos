---
title: Personajes (characters/)
sidebar_label: Personajes
sidebar_position: 5
description: El modelo Character con payload JSONB y columnas derivadas, summarize, la validación contra JSON Schema, el CRUD con dueño de /personajes, compartir, publicar y los personajes parecidos por vectores.
---

`apps/api/characters/` guarda los personajes de cada usuario. El modelo es **híbrido**: el payload compacto completo
(el mismo formato que produce `@repo/rules` y que va a producir el generador) va en una columna JSONB, y unas pocas
columnas se derivan de él en el servidor para listar y filtrar sin abrir el JSON. Además maneja el link para
compartir, la publicación para la comunidad y el vector de cada personaje para «personajes parecidos».

Los flujos de punta a punta (web incluida) están en [guardar un personaje](../architecture/flow-save-character.md),
[biblioteca y links compartidos](../architecture/flow-library-and-sharing.md) y
[personajes parecidos](../architecture/flow-similar-characters.md).

## Archivos

| Archivo | Exporta | Lo usan |
| --- | --- | --- |
| `characters/__init__.py` | Nada (docstring del paquete) | — |
| `characters/models.py` | `Locale`, `utc_now`, `Character`, `CharacterEmbedding`, `CharacterCreate`, `CharacterSummary`, `CharacterRead`, `ShareLink` | `routes.py`; casi todos los paquetes (`utc_now`, `Locale`); `migrations/env.py` |
| `characters/summary.py` | `summarize`, `SummaryFields`, `MAX_LEVEL`, `FALLBACK_CLASS` | `routes.py`, `embeddings.py`, `portraits/prompt.py`, `tests/test_summary.py` |
| `characters/embeddings.py` | `embedding_text`, `refresh_embeddings`, `refresh_embedding_task`, `get_session_factory`, `SessionFactoryDep` | `routes.py`, `agents/choices.py` (`embedding_text`), `scripts/embed.py` |
| `characters/similar.py` | `SimilarCharacter`, `similar_characters` | `routes.py` |
| `characters/routes.py` | `router` (`/personajes`), `CharacterDetail`, `get_owned_or_404` | `app.py`, `portraits/routes.py` (`get_owned_or_404`) |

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
| `share_token` | `varchar(32)` null, único, índice | Token del link `/compartidos/{token}`. Null si no está compartido |
| `published_at` | `timestamptz` null | Desde cuándo aparece en los «parecidos» de otros usuarios. Null = privado |
| `created_at` | `timestamptz`, índice | `utc_now()` al crear |
| `updated_at` | `timestamptz` | `utc_now()`; `PUT` lo actualiza a mano |

Las columnas derivadas las calcula **siempre** el servidor (`summarize`). El cliente nunca las manda y no hay forma de
que diverjan del payload: se recalculan en cada `PUT`.

### Modelos de la API

| Modelo | Uso | Campos |
| --- | --- | --- |
| `CharacterCreate` | Cuerpo de `POST` y `PUT` | `payload: dict`, `locale: Locale` |
| `CharacterSummary` | Elemento de `GET /personajes` | `id`, `name`, `species`, `class_ids`, `level`, `locale`, `shared`, `published`, `created_at`, `updated_at` |
| `CharacterRead` | Respuesta de `POST` y `PUT` | `CharacterSummary` + `payload` + `share_token` |
| `CharacterDetail` (`routes.py`) | Respuesta de `GET /personajes/{id}` | `CharacterRead` + `catalog` + `portrait` |
| `ShareLink` | Respuesta de `POST …/compartir` y `POST …/publicar` | `share_token` |
| `SimilarCharacter` (`similar.py`) | Elemento de `GET …/parecidos` | `id` (solo si es mío), `share_token` (solo si es ajeno), `mine`, `name`, `species`, `class_ids`, `level`, `locale`, `similarity`, `portrait` |

`shared` y `published` son propiedades de `Character` (`share_token is not None`, `published_at is not None`). El
token solo viaja en los modelos que ve el dueño; los listados traen `shared`.

`CharacterRead.payload` se expande en la web con `Character.fromPayload` de `@repo/rules`. `CharacterDetail` vive en
`routes.py` porque `catalog` ya importa de `characters.models` y ponerlo en `models.py` armaría un ciclo; por lo mismo
`SimilarCharacter` vive en `similar.py` (usa `PortraitRead`).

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
| `POST /personajes` (201) | `create_character` | `ensure_account` (por la FK) → `Character(**summarize(payload), owner_id, locale, payload)` → commit → refresh → tarea de fondo `refresh_embedding_task` |
| `GET /personajes` | `list_characters` | Filtros y paginación (abajo) |
| `GET /personajes/{id}` | `read_character` | `get_owned_or_404` → `catalog_for(payload, ?locale o el del personaje, owner_id)` → estado del retrato → `CharacterDetail` |
| `PUT /personajes/{id}` | `replace_character` | `get_owned_or_404` → `sqlmodel_update` con `summarize` + `locale` + `payload` → `updated_at = utc_now()` → commit → refresh → tarea de fondo `refresh_embedding_task` |
| `DELETE /personajes/{id}` (204) | `delete_character` | `get_owned_or_404` → `session.delete` → commit → borra el archivo del retrato si había |
| `GET /personajes/{id}/parecidos` | `list_similar` | `get_owned_or_404` → `similar_characters`; sin vector, `[]` y lo pide en segundo plano |
| `POST /personajes/{id}/compartir` | `share_character` | Crea el token si no había (`secrets.token_urlsafe(16)`) y lo devuelve |
| `DELETE /personajes/{id}/compartir` (204) | `unshare_character` | Borra el token **y** `published_at` |
| `POST /personajes/{id}/publicar` | `publish_character` | Asegura el token y pone `published_at` si estaba vacío |
| `DELETE /personajes/{id}/publicar` (204) | `unpublish_character` | Borra `published_at`; el link sigue andando |

`POST /personajes/generar` comparte el prefijo pero vive en `agents/routes.py` (ver
[endpoint de generación](../ai/generation-endpoint.md)), y las rutas `…/retrato` en `portraits/routes.py`.

Contrato detallado con ejemplos en la [referencia de endpoints](./endpoints.md).

### Dueño y 404

`get_owned_or_404(session, character_id, user)` hace `session.get(Character, id)` y responde 404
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
| `name` | `name ILIKE '%…%' ESCAPE '\'` | `like_pattern` (`db.py`) escapa `\`, `%` y `_` del usuario, así `name=%` busca un `%` literal (y devuelve `[]` si nadie lo tiene en el nombre) |
| `cls` | `class_ids @> ARRAY['wizard']` | Operador "contiene" de arrays de Postgres (`col(...).contains([cls])`). Encuentra multiclases |
| `species` | `species = :species` | Igualdad exacta, distingue mayúsculas |
| Orden | `ORDER BY created_at DESC, id` | De más nuevo a más viejo, desempate por `id` |
| Página | `OFFSET :offset LIMIT :limit` | `limit` 1–100 (20 por defecto) |

Índices que ayudan: `ix_characters_owner_id` y `ix_characters_created_at`. No hay índice GIN sobre `class_ids` ni
trigram sobre `name`: con el volumen actual (personajes de un usuario) no hace falta.

## Compartir y publicar

Dos estados independientes, con una regla entre ellos: **publicar exige link**.

```mermaid
stateDiagram-v2
  [*] --> privado
  privado --> compartido : POST compartir
  privado --> publicado : POST publicar (crea el link)
  compartido --> publicado : POST publicar
  publicado --> compartido : DELETE publicar
  compartido --> privado : DELETE compartir
  publicado --> privado : DELETE compartir (también despublica)
```

### Por qué así

- **Por qué:** un personaje publicado aparece en los «parecidos» de otros usuarios, que lo abren por su link
  compartido (`SimilarCharacter` ajeno no trae `id`, solo `share_token`). Sin link, la sugerencia no tendría a dónde
  llevar; por eso `publish_character` crea el token si falta y `unshare_character` despublica.
- **Qué se descartó:** que publicar expusiera el `id`, o que cortar el link dejara la publicación colgada.
- **Consecuencia o costo:** revocar el link borra el token; volver a compartir crea otro, así un link viejo no revive.
  `similar_characters` vuelve a exigir `published_at` **y** `share_token` en el `WHERE`, por si una fila quedara
  inconsistente. Ninguna de las dos operaciones toca `updated_at`.

## Personajes parecidos (`embeddings.py`, `similar.py`)

1. Al guardar (`POST`/`PUT`), FastAPI corre `refresh_embedding_task` **después de responder**, con su propia sesión
   (`get_session_factory`: la del pedido ya se cerró).
2. `embedding_text` arma el texto: especie, clases y subclases, trasfondo, alineamiento, nombres de rasgos, aspecto
   (`look`) e historia (hasta 6.000 caracteres). **No** entran el nombre, los números ni el equipo.
3. `refresh_embeddings` compara el sha256 del texto (`content_hash`) y el modelo con lo guardado en
   `character_embeddings`; si no cambió, no llama a OpenAI. Si cambió, pide el vector (`text-embedding-3-small`, 1536
   dimensiones, vía `embedder.py`) y hace upsert.
4. `GET /personajes/{id}/parecidos` → `similar_characters`: `SET LOCAL hnsw.iterative_scan = relaxed_order`, ordena
   por distancia coseno (`<=>`, índice HNSW `ix_character_embeddings_embedding_hnsw`) entre los míos y los publicados
   ajenos, sin el propio, y reordena en Python. `similarity = 1 − distancia`, redondeado a 4 decimales; `portrait`
   solo si está listo.

### Por qué así

- **Tabla aparte (`character_embeddings`).** Para que los listados de `characters` no carguen 6 KB por fila.
- **Fuera el nombre y el equipo.** Dos «Brunilda» no se parecen por llamarse igual, y así los cambios de equipo
  (incluidos los que hace `catalog/routes.py` al borrar una tarjeta) no cambian el vector ni gastan un pedido.
- **Tarea de fondo y sin reintento.** Guardar no espera a OpenAI. Si falla (o no hay `OPENAI_API_KEY`), el personaje
  queda sin vector: `parecidos` responde `[]` y lo vuelve a pedir; `pnpm --filter @repo/api db:embed` rellena lo que
  falte.
- **Escaneo iterativo.** Con un `WHERE`, HNSW primero trae los más cercanos y después filtra: la lista podía quedar
  corta. `iterative_scan` (pgvector 0.8) sigue buscando hasta completar; `relaxed_order` puede desordenar apenas,
  por eso se reordena.

Lo protege `tests/test_similar_characters.py`.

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
