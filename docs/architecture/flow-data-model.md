---
title: "Modelo de datos"
sidebar_label: Modelo de datos
sidebar_position: 6
description: Todas las tablas de Postgres (personajes, cuentas, cupos, catálogo, favoritos, vectores y retratos), cómo se relacionan y por qué están armadas así.
---

La base es un Postgres en Neon, con un branch por ambiente. Las tablas propias las define SQLModel en
`apps/api/*/models.py` y las crea Alembic (`apps/api/migrations/versions/`). Los usuarios no están acá: viven en el
esquema `neon_auth`, que administra Neon Auth y Alembic no toca. Las variables, los branches y los comandos de
migración están en [Base de datos](../database.md).

## Cómo se usa

```bash
pnpm --filter @repo/api db:migrate              # alembic upgrade head
pnpm --filter @repo/api db:revision "mensaje"   # autogenerar (revisar a mano)
pnpm --filter @repo/api db:seed                 # cargar la SRD (spells, feats, herbs, forge_items)
pnpm --filter @repo/api db:embed                # vectores de personajes y conjuros
```

Para ver una tabla, abrí el modelo: `Character` en `characters/models.py`, `Account` en `accounts/models.py`, y así.

## El diagrama

```mermaid
erDiagram
  accounts ||--o{ characters : "owner_id"
  accounts ||--o{ generation_usage : "user_id"
  accounts ||--o{ portrait_usage : "user_id"
  accounts ||--o{ character_portraits : "owner_id"
  characters ||--o| character_portraits : "character_id"
  characters ||--o| character_embeddings : "character_id"
  characters }o..o{ spells : "ids dentro de payload, sin FK"
  accounts |o--o{ spells : "owner_id, NULL en la SRD"
  accounts |o--o{ feats : "owner_id, NULL en la SRD"
  accounts |o--o{ herbs : "owner_id, NULL en la SRD"
  accounts |o--o{ forge_items : "owner_id, NULL en la SRD"
  spells ||--o{ spell_classes : "spell_id"
  spells ||--o| spell_embeddings : "spell_id"
  accounts ||--o{ spell_favorites : "user_id"
  spells ||--o{ spell_favorites : "card_id"
  accounts ||--o{ feat_favorites : "user_id"
  feats ||--o{ feat_favorites : "card_id"
  accounts ||--o{ herb_favorites : "user_id"
  herbs ||--o{ herb_favorites : "card_id"
  accounts ||--o{ forge_favorites : "user_id"
  forge_items ||--o{ forge_favorites : "card_id"

  accounts {
    uuid user_id PK "sub del JWT, sin FK a neon_auth"
    varchar plan "free, pro o root"
    timestamptz plan_expires_at
  }
  characters {
    uuid id PK
    uuid owner_id FK "NULL solo en filas viejas"
    varchar name "derivada"
    varchar species "derivada"
    text_array class_ids "derivada"
    int level "derivada"
    varchar locale "es, en o pt"
    jsonb payload "decisiones del personaje"
    varchar share_token UK "NULL si no se comparte"
    timestamptz published_at "NULL si es privado"
  }
  generation_usage {
    uuid user_id PK
    date day PK "día UTC"
    int count
    smallint refunded
  }
  portrait_usage {
    uuid user_id PK
    date period PK "día 1 del mes UTC"
    int count
    int released
  }
  character_portraits {
    uuid character_id PK
    uuid owner_id FK
    varchar status "pending, processing, ready, failed"
    int attempt
    date period
    bool refunded
    varchar storage_path
  }
  character_embeddings {
    uuid character_id PK
    vector embedding "1536, índice HNSW coseno"
    varchar content_hash "sha256 del texto"
    varchar model
  }
  spells {
    int id PK "SRD menor a 1000000"
    uuid owner_id FK
    smallint level
    jsonb names "por idioma"
    timestamptz published_at
  }
  spell_classes {
    int spell_id PK
    varchar class_id PK
  }
  spell_embeddings {
    int spell_id PK
    vector embedding "1536, sin índice"
    varchar content_hash
    varchar model
  }
  feats {
    int id PK
    uuid owner_id FK
    varchar category
  }
  herbs {
    int id PK
    uuid owner_id FK
    varchar category
  }
  forge_items {
    int id PK
    uuid owner_id FK
    varchar category
    jsonb stats
  }
  spell_favorites {
    uuid user_id PK
    int card_id PK
  }
  feat_favorites {
    uuid user_id PK
    int card_id PK
  }
  herb_favorites {
    uuid user_id PK
    int card_id PK
  }
  forge_favorites {
    uuid user_id PK
    int card_id PK
  }
```

Todas las FK hacia `accounts`, `characters` y las tablas del catálogo son `ON DELETE CASCADE`: borrar una cuenta se
lleva sus personajes, cupos, tarjetas y favoritos; borrar un personaje se lleva su retrato y su vector.

## Las tablas, una por una

### Personajes

- **`characters`** (`characters/models.py`, `Character`): una fila por personaje.
  - `payload` (JSONB) guarda el `CharacterPayload` completo: lo único que importa. Ver
    [Guardar un personaje](./flow-save-character.md).
  - `name`, `species`, `class_ids` y `level` se derivan del payload en el servidor (`summarize`) para listar y
    filtrar. `class_ids` es un `ARRAY(String)` en orden (la primera es la clase inicial).
  - `locale` es `String(5)` y no un ENUM de Postgres: sumar un idioma no pide migración.
  - `share_token` (`String(32)`, único) es el token del link `/compartidos/{token}`: `secrets.token_urlsafe(16)`,
    22 caracteres. `published_at` marca si aparece en los «personajes parecidos» de otros usuarios.
  - Índices en `owner_id`, `share_token` y `created_at`.
- **`character_embeddings`** (`CharacterEmbedding`): el vector de un personaje (`vector(1536)`), con índice HNSW de
  distancia coseno (`ix_character_embeddings_embedding_hnsw`) para `GET /personajes/{id}/parecidos`.
- **`character_portraits`** (`portraits/models.py`, `CharacterPortrait`): una fila por personaje. Es a la vez el estado
  de la generación del retrato y el candado que impide generar dos veces (`character_id` es la PK y el
  `INSERT … ON CONFLICT` sobre ella hace que dos pedidos simultáneos compartan la misma). `attempt` sube en cada
  reintento; `prediction_id` identifica cada intento y nombra el archivo; `period` es el mes al que se cobró.

### Cuentas y cupos

- **`accounts`** (`accounts/models.py`, `Account`): `user_id` es el `sub` del JWT de Neon Auth. `plan` es
  `String(10)` (`free`, `pro`, `root`), también texto y no ENUM. La crea `ensure_account` en el primer pedido que la
  necesita.
- **`generation_usage`** (`GenerationUsage`): una fila por usuario y día UTC, con `count` y `refunded`.
- **`portrait_usage`** (`portraits/models.py`, `PortraitUsage`): una fila por usuario y mes (`period` es el día 1), con
  `count` y `released`.

Cómo se usan los contadores: [Cupos](./flow-quota.md).

### Catálogo

- **`spells`**, **`feats`**, **`herbs`** y **`forge_items`** (`catalog/models.py`): la SRD y las tarjetas de los
  usuarios en la misma tabla.
  - Los textos van por idioma en JSONB (`names`, `descriptions`: `{ "es": …, "en": …, "pt": … }`). Una tarjeta tiene
    una sola clave, la del idioma en que se escribió.
  - `owner_id` vacío es la SRD; con dueño, es una tarjeta (hasta 500 por tipo y usuario, `MAX_CARDS_PER_KIND` en
    `catalog/routes.py`). `published_at` publica una tarjeta para la comunidad; la SRD no se publica.
  - `forge_items.stats` es JSONB validado en Python según la categoría (`validate_forge_stats`).
- **`spell_classes`** (`SpellClass`): qué clases tienen cada conjuro en su lista. PK `(spell_id, class_id)` e índice al
  revés (`class_id`, `spell_id`) para filtrar por clase.
- **`spell_embeddings`** (`SpellEmbedding`): el vector de cada conjuro de la SRD, para elegir los más cercanos a la
  historia de un personaje. Sin índice HNSW: se ordenan pocas filas, ya filtradas por clase y nivel. Se llena con
  `db:embed` (en `main` lo corre `migrate-production.yml` si el environment tiene `OPENAI_API_KEY`). La usa el paso 2 de la generación:
  `related_spells` (`agents/choices.py`) llama a `rank_spells` (`catalog/embeddings.py`) para ordenar los conjuros de
  cada casillero por cercanía a la historia; un conjuro sin vector no aparece entre los afines. Ver
  [Embeddings y RAG](../ai/embeddings-and-rag.md).
- **`spell_favorites`**, **`feat_favorites`**, **`herb_favorites`** y **`forge_favorites`**: las estrellas. PK
  `(user_id, card_id)` y un índice propio en `card_id` para contar los favoritos de una tarjeta.

### Lo que no es nuestro

- **`neon_auth.*`**: usuarios, contraseñas y sesiones de Neon Auth. Ninguna tabla nuestra tiene FK hacia ahí.
- **`alembic_version`**: la revisión aplicada. La maneja Alembic.

## Por qué así

### Ids enteros estables en el catálogo

- **Por qué:** un payload guardado (`spells: [3, 18]`) tiene que apuntar al mismo conjuro en `dev`, `test` y `main`.
  Los ids de la SRD vienen de `seeds/*.json` y el seed hace upsert por id (`on_conflict_do_update`), así que
  reconstruir el catálogo no los cambia. Además, para el modelo elegir de un `enum` de enteros cuesta menos tokens
  que escribir nombres.
- **Qué se descartó:** una secuencia para todo, que daría ids distintos en cada base.
- **Consecuencia o costo:** la columna empezó sin secuencia (`autoincrement=False`, migración `1bb82d9b330c`). Con
  las tarjetas de usuario (`231f32cdfade`) pasó a `Identity(always=False, start=1_000_000)`: la SRD inserta su id
  fijo y una tarjeta deja que lo ponga la secuencia. El `CHECK` `ck_<tabla>_owner_matches_id_range`
  (`(owner_id IS NULL) = (id < 1000000)`) impide que los dos rangos se mezclen.

### Ids dentro del JSONB, sin FK

- **Por qué:** el payload es un documento (lo genera el modelo, lo valida un JSON Schema y lo lee el motor de reglas),
  y los ids viven adentro: en `spells`, `feats`, y como `{ "herb": id }` o `{ "forge": id }` en `gear`, `weapons` y
  `armor`. Sacarlos a tablas puente partiría el payload en varias tablas.
- **Qué se descartó:** tablas `character_spells`, `character_feats`, etc., con FK.
- **Consecuencia o costo:** la base no impide un id que no existe. Lo cubre el código: al leer, `catalog_for` resuelve
  solo la SRD y las tarjetas del dueño (un id de una tarjeta ajena no se resuelve), y al borrar una tarjeta,
  `_inline_copy_in_characters` (`catalog/routes.py`) reemplaza su referencia en los personajes del dueño por una
  copia en línea (homebrew). El orden de `GET /conjuros` (`level`, `id`) es parte del contrato.

### Vectores en una tabla aparte

- **Por qué:** un vector de 1536 dimensiones pesa unos 6 KB. En `characters`, cada listado lo cargaría por fila sin
  usarlo. `content_hash` (sha256 del texto embebido) y `model` permiten saber si el vector guardado sigue valiendo:
  si el texto no cambió (se tocó el equipo, no la historia) y el modelo es el mismo, no se vuelve a pedir.
- **Qué se descartó:** una columna `embedding` en `characters` o en `spells`.
- **Consecuencia o costo:** buscar parecidos es un join. Cambiar de modelo no pide migración (siempre son 1536
  dimensiones), pero sí reembeber todo con `db:embed`.

### Token nuevo al volver a compartir

- **Por qué:** dejar de compartir (`DELETE /personajes/{id}/compartir`) pone `share_token` en null y también
  despublica. Volver a compartir crea otro token, así un link viejo no revive. Compartir algo ya compartido devuelve
  el mismo token: el link que se mandó sigue andando.
- **Qué se descartó:** conservar el token al dejar de compartir, que haría revivir el link viejo.
- **Consecuencia o costo:** quien tenía el link viejo lo pierde para siempre. Publicar exige link: lo crea si falta.
  Ver [Biblioteca y links compartidos](./flow-library-and-sharing.md).

### Texto y no ENUM de Postgres

- **Por qué:** `accounts.plan`, `characters.locale` y `character_portraits.status` son `String(n)`. Sumar un plan, un
  idioma o un estado no debería pedir una migración.
- **Qué se descartó:** tipos ENUM de Postgres.
- **Consecuencia o costo:** la base acepta cualquier texto; lo valida la API (`Plan`, `Locale` y `PortraitStatus` son
  `StrEnum`).

### `accounts` sin FK a `neon_auth`

- **Por qué:** ese esquema no es nuestro y Alembic no lo administra. Cambiar de proveedor de auth no debería pedir una
  migración.
- **Qué se descartó:** una FK a `neon_auth.user`.
- **Consecuencia o costo:** borrar un usuario en Neon Auth no borra sus datos. Ver [Autenticación](./flow-auth.md).

## Qué se hizo

Las migraciones, en orden:

| Revisión | Qué agrega | Commit |
| --- | --- | --- |
| `d3d554a67878` | `characters` | `a58ebd2` |
| `1bb82d9b330c` | `spells`, `spell_classes`, `feats` con ids fijos | `99de77f` |
| `8f0c7739b06d` | `accounts`, `generation_usage`, `characters.owner_id` | `26aaf53` (#11) |
| `babd5958f287` | `characters.share_token` | `26aaf53` (#11) |
| `231f32cdfade` | Tarjetas de usuario: `owner_id`, identidad del `id` y `CHECK` de rangos | `3650798` (#14) |
| `11acb092d44e` | `generation_usage.refunded` | `1f44b9d` (#17) |
| `1c95ad0226cb` | `published_at` en `spells` y `feats`; `spell_favorites` y `feat_favorites` | `b0c4ac8` (#21) |
| `2b4c389683dc` | `herbs` y `herb_favorites` | `ca3dd6a` |
| `aee28022b195` | `forge_items` y `forge_favorites` | `9819186` |
| `8813677abfff` | `character_portraits` y `portrait_usage` | `3a73b4e` |
| `d62bec814aa5` | Extensión `vector`, `character_embeddings` y `characters.published_at` | `ab95e76` |
| `92598f385d14` | `spell_embeddings` | `c2c9794` |

Toda migración tiene que ser expand/contract: el deploy de Vercel y la migración de producción corren en paralelo.

## Trampas

- **No cambies un id de la SRD en `seeds/*.json`.** Los payloads guardados apuntarían a otro conjuro, sin error.
- **No muevas el vector a `characters`.** Cada listado cargaría 6 KB por fila.
- **El `CHECK` de rangos es la defensa contra tarjetas que pasan por SRD.** Una tarjeta sin `owner_id` la vería todo
  el mundo. El downgrade de `231f32cdfade` borra las tarjetas antes de quitar el `CHECK` por eso mismo.
- **La extensión `vector` va con `op.execute`.** `d62bec814aa5` hace `CREATE EXTENSION IF NOT EXISTS vector` en el
  upgrade y `DROP EXTENSION` en el downgrade. Si rehacés una migración con `--autogenerate`, revisá que siga ahí.
- **Borrar una tarjeta toca payloads.** `_inline_copy_in_characters` crea un dict nuevo para `payload`: SQLAlchemy no
  detecta cambios adentro de un JSONB.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/characters/models.py` | `characters`, `character_embeddings` |
| `apps/api/accounts/models.py` | `accounts`, `generation_usage` |
| `apps/api/portraits/models.py` | `character_portraits`, `portrait_usage` |
| `apps/api/catalog/models.py` | `spells`, `spell_classes`, `spell_embeddings`, `feats`, `herbs`, `forge_items` y los cuatro `*_favorites` |
| `apps/api/embedder.py` | `EMBEDDING_DIMENSIONS = 1536`, `content_hash` |
| `apps/api/catalog/seed.py` | Upsert de la SRD por id |
| `apps/api/migrations/versions/` | Las migraciones de Alembic |
