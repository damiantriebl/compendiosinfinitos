---
title: Base de datos y migraciones (db.py, modelos, Alembic)
sidebar_label: Base y migraciones
sidebar_position: 10
description: El lado código de la base de apps/api — engine y sesiones, modelos SQLModel por módulo, cómo está armado Alembic, las 12 migraciones y pgvector.
---

La API guarda todo en Postgres 18 sobre Neon, con SQLModel (SQLAlchemy 2 + Pydantic) y el driver psycopg 3. Esta
página explica cómo se conecta el código, dónde están los modelos y cómo está armado Alembic. El **procedimiento** para
cambiar el esquema (revisión, ensayo, PR, producción) está en [migraciones](../operations/migrations.md); el mapa de
tablas, en [base de datos](../database.md).

## Cómo se usa

Una ruta pide la sesión con la dependencia `SessionDep`:

```python
# characters/routes.py
@router.post("/{character_id}/compartir", response_model=ShareLink)
def share_character(character_id: uuid.UUID, user: CurrentUser, session: SessionDep) -> ShareLink:
    character = get_owned_or_404(session, character_id, user)
    _ensure_share_token(character)
    session.add(character)
    session.commit()
    session.refresh(character)
    return ShareLink(share_token=character.share_token)
```

Fuera de un pedido (scripts, tareas de fondo, Studio) se abre una sesión a mano con `Session(engine)`.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant R as Ruta FastAPI
  participant D as db.get_session
  participant E as engine (pool)
  participant N as Neon (pooler)
  R->>D: Depends(get_session)
  D->>E: Session(engine)
  E->>N: pool_pre_ping antes de prestar la conexión
  N-->>E: ok (o se descarta y se abre otra)
  R->>N: consultas y session.commit()
  R-->>D: fin del pedido
  D->>E: session.close() devuelve la conexión al pool
  Note over E: conexiones con más de 300 s se reciclan
```

1. **`db.py` → `engine`**: `create_engine(settings.database_url, pool_pre_ping=True, pool_recycle=300)`. La URL es la
   **con pooler** de Neon, ya reescrita a `postgresql+psycopg://` por `settings.py` (ver
   [configuración](./configuration.md)).
2. **`db.py` → `get_session`**: un generador que abre `Session(engine)` y la cierra al terminar el pedido. `SessionDep`
   es el alias `Annotated[Session, Depends(get_session)]` que usan las rutas de `accounts`, `agents`, `catalog`,
   `characters`, `library` y `portraits`.
3. **Commits**: cada ruta decide cuándo hace `session.commit()`. En los tests, la sesión está atada a una transacción
   externa y esos commits son savepoints (ver [tests](./testing.md)).
4. **Tareas de fondo**: `characters/embeddings.py` → `get_session_factory` devuelve `lambda: Session(engine)`, porque
   el vector de un personaje se calcula después de responder, cuando la sesión del pedido ya se cerró. Es una
   dependencia para que los tests la reemplacen por la sesión del test.
5. **Scripts**: `scripts/seed.py`, `scripts/embed.py` y `studio.py` importan `engine` y abren su propia sesión.
6. **`db.py` → `like_pattern`**: arma el patrón de un `ILIKE` por substring escapando `%`, `_` y `\`, para que lo que
   escribe el usuario se busque literal. Se usa con `escape="\\"` en `catalog/routes.py` y `characters/routes.py`.

## Modelos por módulo

Cada módulo define sus tablas en su `models.py`. Además de las tablas (`table=True`), ahí viven los modelos de entrada
y salida de la API (`CharacterRead`, `SpellSummary`…).

| Módulo | Tablas | Nota |
| --- | --- | --- |
| `characters/models.py` | `characters`, `character_embeddings` | `payload` JSONB validado contra `character.schema.json`; columnas derivadas para listar |
| `accounts/models.py` | `accounts`, `generation_usage` | `user_id` = `sub` del JWT de Neon Auth, sin FK a `neon_auth` |
| `catalog/models.py` | `spells`, `spell_classes`, `spell_embeddings`, `feats`, `herbs`, `forge_items`, `monsters`, `spell_favorites`, `feat_favorites`, `herb_favorites`, `forge_favorites` | SRD con ids fijos y tarjetas de usuario desde 1.000.000 en las mismas tablas |
| `portraits/models.py` | `character_portraits`, `portrait_usage` | Una fila por personaje: estado y candado de la generación |
| `library/models.py` | — | Solo modelos de respuesta (`LibraryItem`, `SharedItem`) |
| `agents/models.py` | — | No es de base: el cliente de chat (`FinalAnswerChatOpenAI`) |

Columnas, índices y restricciones de cada tabla: [base de datos](../database.md#tablas).

## Alembic

- **`alembic.ini`**: `script_location = %(here)s/migrations` y `prepend_sys_path = .`, así las migraciones importan los
  módulos de la API.
- **`migrations/env.py`**:
  - Importa `accounts.models`, `catalog.models`, `characters.models` y `portraits.models` para registrar sus tablas en
    `SQLModel.metadata`, que es el `target_metadata` de autogenerate.
  - Se conecta con `settings.migration_url` (`DATABASE_URL_UNPOOLED`, la directa) y `NullPool`.
  - Si quien llama pasa una conexión en `config.attributes["connection"]`, usa esa: es la receta «sharing a
    connection» de Alembic, que usa `tests/conftest.py`. El import de `settings` es tardío para que los tests no
    necesiten `DATABASE_URL`.
  - `compare_type=True`: autogenerate también detecta cambios de tipo de columna.
  - Modo offline (`alembic upgrade head --sql`): escribe el SQL sin conectarse.
- **`migrations/script.py.mako`**: la plantilla de cada revisión. Agrega `import sqlmodel` y
  `import sqlmodel.sql.sqltypes` porque las migraciones autogeneradas usan `AutoString` y `UTCDateTime`.

### Las 12 migraciones

Una cadena lineal, de la más vieja a la más nueva (`down_revision` de cada una es la anterior):

| Revisión | Archivo | Qué hace |
| --- | --- | --- |
| `d3d554a67878` | `create_characters` | Tabla `characters` con el payload JSONB y las columnas derivadas |
| `1bb82d9b330c` | `spells_and_feats` | Catálogo: `spells`, `spell_classes` y `feats` con ids enteros |
| `8f0c7739b06d` | `accounts_and_usage` | `accounts`, `generation_usage` y `characters.owner_id` nullable |
| `babd5958f287` | `character_share_token` | `characters.share_token` único y nullable (expand puro) |
| `231f32cdfade` | `user_cards` | Tarjetas de usuario en `spells` y `feats`: `owner_id`, identidad desde 1.000.000, `CHECK` de rangos, campos nuevos y `unaccent` |
| `11acb092d44e` | `generation_refund_cap` | `generation_usage.refunded` `NOT NULL DEFAULT 0` |
| `1c95ad0226cb` | `card_publishing_and_favorites` | `published_at` en `spells` y `feats`; `spell_favorites` y `feat_favorites` |
| `2b4c389683dc` | `herbarium` | `herbs` y `herb_favorites` |
| `aee28022b195` | `forge` | `forge_items` y `forge_favorites` |
| `8813677abfff` | `character_portraits` | `character_portraits` y `portrait_usage` |
| `d62bec814aa5` | `character_embeddings_and_publishing` | Extensión `vector`, `character_embeddings` con índice HNSW coseno y `characters.published_at` |
| `92598f385d14` | `spell_embeddings` | `spell_embeddings`, sin índice HNSW |
| `4a9c4e3d5135` | `monsters` | `monsters`, con índices en `cr_value` y `owner_id` y el `CHECK` de rangos de ids |
| `72776566c71d` | `monster_texts` | `monsters.texts` `JSONB NOT NULL DEFAULT '{}'` con las traducciones (expand puro) |

Las más nuevas explican en el docstring qué agregan y qué se pierde con el `downgrade`.

## pgvector

- **Extensión**: la crea `d62bec814aa5` con `CREATE EXTENSION IF NOT EXISTS vector` (pgvector 0.8 en Neon, según su
  docstring). `92598f385d14` asume que ya existe.
- **Tipo**: `pgvector.sqlalchemy.Vector(EMBEDDING_DIMENSIONS)`, con `EMBEDDING_DIMENSIONS = 1536` en `embedder.py`.
  `embedder.py` no importa ningún modelo, porque `characters.models` importa la constante de ahí y habría un ciclo.
- **Tablas aparte**: los vectores van en `character_embeddings` y `spell_embeddings`, no como columna de `characters`
  o `spells`, para que los listados no carguen unos 6 KB por fila (docstring de `CharacterEmbedding`).
- **Índices**: `character_embeddings` tiene HNSW con `vector_cosine_ops`, el operador que usa
  `GET /personajes/{id}/parecidos` (`<=>`). `spell_embeddings` no tiene: `rank_spells` ordena pocas filas ya filtradas
  por clase y nivel, y un escaneo exacto alcanza.
- **Hash y modelo**: cada fila guarda `content_hash` (sha256 del texto embebido) y `model`, para no volver a pedir un
  vector si el texto no cambió y para reembeber todo si cambia `EMBEDDING_MODEL`. Detalle en
  [embeddings y RAG](../ai/embeddings-and-rag.md).

## Por qué así

### `pool_pre_ping` y `pool_recycle=300`

- **Por qué**: Neon suspende el compute cuando no hay actividad y corta las conexiones abiertas. `pool_pre_ping`
  prueba cada conexión antes de prestarla y descarta las muertas; `pool_recycle=300` renueva las que tienen más de
  cinco minutos antes de que las corte el pooler (comentario de `db.py`). Sin esto, el primer pedido después de un
  rato sin tráfico fallaría con una conexión cerrada.
- **Qué se descartó**: la app no usa `NullPool` (una conexión nueva por operación), que sí usan Alembic y los tests;
  reusar conexiones del pool ahorra el handshake TLS en cada pedido.
- **Consecuencia o costo**: un ping extra por cada conexión que se presta.

### URL con pooler para la app, directa para Alembic

- **Por qué**: el pooler de Neon (PgBouncer en modo transacción) aguanta muchas conexiones cortas, que es lo que hace
  una API serverless; una migración necesita una sesión estable (comentarios de `settings.py`).
- **Consecuencia o costo**: dos variables por ambiente; `migration_url` cae en `DATABASE_URL` si falta la directa.

### Payload JSONB y columnas derivadas

- **Por qué**: el formato del personaje lo define `packages/rules` y cambia seguido. Guardarlo entero en JSONB, validado
  contra el JSON Schema, evita una migración por cada campo nuevo. Las columnas que se usan para listar y filtrar
  (`name`, `species`, `class_ids`, `level`) se derivan en el servidor (`characters/summary.py`).
- **Qué se descartó**: el personaje no se normaliza en tablas; lo derivable (CA, PV, CD) ni siquiera se guarda, lo
  calcula el motor de reglas al leer.
- **Consecuencia o costo**: no hay FK desde el payload a `spells`, `feats`, `herbs` o `forge_items`; un id borrado
  queda suelto y la hoja lo muestra como número.

### Texto y no `ENUM` de Postgres

- **Por qué**: `accounts.plan`, `characters.locale` y `character_portraits.status` son `String` validados por un
  `StrEnum` de Python: «sumar un plan no debería pedir una migración» (`accounts/models.py`).
- **Consecuencia o costo**: la base no rechaza un valor inválido; lo hace la API.

## Qué se hizo

- `a58ebd2`: Neon, SQLModel, Alembic y la tabla `characters`.
- `99de77f`: catálogo con ids enteros.
- `26aaf53` (PR #11): cuentas, cupo y links compartidos.
- `3650798` (PR #14): tarjetas de usuario.
- `3a73b4e`: retratos.
- `ab95e76`: «personajes parecidos» con pgvector.
- `c2c9794`: vectores de conjuros.

## Trampas

- **Módulo nuevo sin import en `migrations/env.py`**: autogenerate no ve sus tablas y propone borrarlas.
- **Cambiar `EMBEDDING_DIMENSIONS`**: las columnas son `vector(1536)`; cambiarlo pide una migración y reembeber todo.
- **Abrir una sesión en una tarea de fondo con `Session(engine)` directo**: en los tests escribiría fuera de la
  transacción que se deshace. Usá `get_session_factory`.
- **Qué lo protege**: el fixture `engine` de `tests/conftest.py` migra el branch `test` a `head` en cada corrida;
  `alembic check` en `db:rehearse` detecta modelos sin migración.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/db.py` | `engine`, `get_session`, `SessionDep`, `like_pattern` |
| `apps/api/settings.py` | `database_url`, `migration_url`, `to_psycopg_url` |
| `apps/api/*/models.py` | Tablas SQLModel y modelos de la API |
| `apps/api/characters/embeddings.py` | `get_session_factory` para tareas de fondo |
| `apps/api/embedder.py` | `EMBEDDING_DIMENSIONS` |
| `apps/api/alembic.ini` | Configuración de Alembic |
| `apps/api/migrations/env.py` | Metadata, URL y conexión compartida |
| `apps/api/migrations/script.py.mako` | Plantilla de las revisiones |
| `apps/api/migrations/versions/` | Las 12 migraciones |
| `apps/api/scripts/rehearse_migration.py` | Ensayo en un branch efímero |
