# Base de datos

Postgres 18 en Neon: proyecto `compendios-infinitos` (`rapid-grass-60597969`), región `aws-sa-east-1`. El
esquema lo define `apps/api` con SQLModel y lo cambia con migraciones de Alembic. El lado código (engine, sesiones,
la lista de migraciones) está en [base y migraciones](api/database-and-migrations.md) y el procedimiento para cambiar
el esquema, en [migraciones](operations/migrations.md).

## Branches

| Branch | Id | Para qué |
| --- | --- | --- |
| `main` | `br-quiet-glade-b66e8svo` | Producción: la usa `compendios-api` en Vercel. Recibe las migraciones y el seed por `migrate-production.yml`, al mergear a `main`. |
| `dev` | `br-spring-sun-b6nj03yy` | Desarrollo local: la usa `pnpm --filter @repo/api dev`. |
| `test` | `br-blue-unit-b6g08ix1` | pytest. Cada test corre en una transacción que se deshace, así que la branch no acumula datos de prueba. |
| `preview/pr-N` | (efímeras) | CI: `neon-preview.yml` crea una por PR que toca `apps/api/**`, copiada de `main`, y la borra al cerrarlo. |
| `rehearsal-<fecha>` | (efímeras) | `pnpm db:rehearse`: ensayo de una migración, copiada de `dev`. Se borra al terminar. |

`dev` y `test` son hijas de `main`. La API desplegada en preview usa `dev`; la de producción, `main` (ver
[ambientes](operations/environments.md)). Cada branch tiene su propio Neon Auth, con sus propios usuarios.

`dev` y `test` tienen computes chicos (0,25–1 CU) que se apagan solos cuando no se usan.
Si una se ensucia, se resetea desde `main` (Neon: "Reset from parent").

## Variables de entorno (`apps/api/.env`)

Se copian de `apps/api/.env.example`. Los connection strings salen de la consola de Neon o del MCP
(`get_connection_string`). `.env` no se commitea.

| Variable | Conexión | La usa |
| --- | --- | --- |
| `DATABASE_URL` | `dev` **con pooler** (host con `-pooler`) | La app (FastAPI) |
| `DATABASE_URL_UNPOOLED` | `dev` **directa** (host sin `-pooler`) | Alembic |
| `TEST_DATABASE_URL` | `test` directa | pytest. Si falta, los tests con base se saltean. |

Hay dos URLs porque el pooler (PgBouncer en modo transacción) aguanta muchas conexiones cortas, que es lo que
hace la app, pero no garantiza la misma sesión durante una migración. Neon apaga el compute cuando no hay
actividad y corta las conexiones abiertas, así que el engine (`db.py`) usa `pool_pre_ping` para descartar las
conexiones muertas antes de usarlas y `pool_recycle=300` para renovarlas antes de que las corte el pooler. El string de Neon
(`postgresql://…`) se puede pegar tal cual: `settings.py` le agrega el driver (`postgresql+psycopg://`).

## Tablas

### `characters`

Modelo híbrido: el `CharacterPayload` entero va en `payload` (JSONB) y se valida contra
`apps/api/schemas/character.schema.json`. Ese esquema se genera desde `packages/rules/src/schema.ts` y es la
fuente única del formato. Las demás columnas se derivan del payload en el servidor
(`apps/api/characters/summary.py`, con las mismas reglas que `@repo/rules`) y sirven para listar y filtrar.

| Columna | Tipo | Qué guarda |
| --- | --- | --- |
| `id` | `uuid` | Clave primaria |
| `owner_id` | `uuid` null | Dueño (`accounts.user_id`, `ON DELETE CASCADE`, con índice). Null solo en filas de antes de las cuentas, que nadie ve por la API |
| `name` | `varchar` | `payload.name` |
| `species` | `varchar` | Id en inglés (`dwarf`) o texto homebrew |
| `class_ids` | `varchar[]` | Las clases en orden, la inicial primero (`{wizard,rogue}`) |
| `level` | `integer` | Nivel total: la suma de las clases, acotada a 20 |
| `locale` | `varchar(5)` | Idioma del texto narrativo: `es`, `en` o `pt` |
| `payload` | `jsonb` | El payload compacto completo |
| `share_token` | `varchar(32)` null | Token del link para compartir (`/compartidos/{token}`), único. Revocar lo vuelve null y volver a compartir crea otro |
| `published_at` | `timestamptz` null | Desde cuándo aparece en «personajes parecidos» de otros usuarios. Null = privado. Publicar exige link |
| `created_at`, `updated_at` | `timestamptz` | En UTC; `created_at` tiene índice |

### `character_embeddings`

Un vector por personaje para «personajes parecidos» (`characters/embeddings.py`): `character_id` (PK,
→ `characters.id ON DELETE CASCADE`), `embedding` (`vector(1536)`), `content_hash` (sha256 del texto embebido),
`model` y `updated_at`. Índice **HNSW** con `vector_cosine_ops`, el operador de `GET /personajes/{id}/parecidos`. Tabla
aparte para que los listados de `characters` no carguen unos 6 KB por fila. Se calcula al guardar (si cambió el texto)
y con `pnpm db:embed` para lo que falte.

### Cuentas y cupos: `accounts`, `generation_usage` y `portrait_usage`

Los usuarios viven en Neon Auth (esquema `neon_auth`, que administra Neon). `accounts.user_id` es el `sub` del JWT y no
tiene FK a `neon_auth`: ese esquema no es nuestro y Alembic no lo toca.

- `accounts`: `user_id` (PK), `plan` (`varchar(10)`: `free`, `pro` o `root`; texto y no `ENUM` para sumar planes sin
  migrar), `plan_expires_at` (null = sin vencimiento), `created_at`, `updated_at`.
- `generation_usage`: `(user_id → accounts ON DELETE CASCADE, day)` PK, `count`, `refunded` (`smallint`, default 0) y
  `updated_at`. Una fila por usuario y día UTC; `count` sube con un `INSERT … ON CONFLICT` atómico
  (`accounts/quota.py`).
- `portrait_usage`: `(user_id, period)` PK (`period` es el día 1 del mes UTC), `count`, `released` (reservas devueltas)
  y `updated_at`.

Detalle en [cuentas y cupo](api/accounts-and-quota.md).

### `character_portraits`

Una fila por personaje (`character_id` PK → `characters.id ON DELETE CASCADE`): es a la vez el estado de la generación
y el candado que impide generar dos veces. Columnas: `owner_id` (con índice), `status` (`varchar(12)`: `pending`,
`processing`, `ready`, `failed`), `attempt`, `prediction_id`, `model`, `period` (mes al que se cobró), `refunded`,
`storage_path`, `content_type`, `error_code`, `started_at`, `updated_at`, `completed_at`. Detalle en
[retratos](api/portraits.md).

### Catálogo: `spells`, `spell_classes`, `feats`, `herbs`, `forge_items`, `monsters` y favoritos

Conjuros, dotes, el herbolario, la Forja y el Bestiario de la SRD 5.2, y las **tarjetas** que escribe cada usuario, en las mismas
tablas (`apps/api/catalog/models.py`; ver [tarjetas del usuario](specs/user-cards.md), [herbolario](specs/herbarium.md)
y [Forja](specs/forge.md)). El payload los referencia por id
(`spells: [3, 18]`). Como viven dentro del JSONB de `characters`, no hay clave foránea desde el personaje. Los textos
van por idioma en JSONB (`{ es, en, pt }`), con fallback a `en` y después al primero que haya.

- **Dos rangos de ids**, que un `CHECK ((owner_id IS NULL) = (id < 1000000))` no deja mezclar
  (`ck_spells_owner_matches_id_range`, `ck_feats_owner_matches_id_range` y lo mismo en `herbs`, `forge_items` y
  `monsters`):
  - **SRD** (`owner_id` vacío): ids **enteros fijos** que salen del archivo de datos (`apps/api/seeds/*.json`), sin
    reusarse. Tienen que apuntar a lo mismo en `dev`, `test` y `main`.
  - **Tarjetas** (`owner_id` = `accounts.user_id`, `ON DELETE CASCADE`, con índice): el `id` es
    `GENERATED BY DEFAULT AS IDENTITY (START WITH 1000000)`. `BY DEFAULT` deja que el seed siga insertando sus ids
    explícitos; una tarjeta lo deja vacío y lo pone la secuencia.
- Una tarjeta guarda cada texto con **una sola clave**, la de `locale` (el idioma en que se escribió), y se ve igual
  desde los tres idiomas.
- Una tarjeta se puede **publicar** para la comunidad (`published_at`; null = privada). La SRD no se publica: ya la
  ven todos.

Columnas:

- `spells`: `id`, `owner_id`, `level` (0 = truco), `school`, `names`, `descriptions`, `casting_time`, `range`,
  `duration`, `material_text`, `higher_levels` (estos tres JSONB, nullable), `verbal`, `somatic` (booleanos
  nullable), `concentration`, `ritual`, `material`, `locale` (`varchar(5)` null), `source` (`srd-5.2` o
  `homebrew`), `published_at`, `created_at`, `updated_at` (`timestamptz` null).
  - En la SRD, `duration`, `verbal`, `somatic`, `material_text` y `higher_levels` están vacíos: el seed todavía no
    los trae, y `null` quiere decir "no cargado". Las tarjetas siempre los guardan.
- `spell_classes`: `(spell_id → spells.id ON DELETE CASCADE, class_id)`, PK compuesta e índice
  `(class_id, spell_id)`. Vale para la SRD y para las tarjetas.
- `feats`: `id`, `owner_id`, `category` (`origin`, `general`, `fighting_style`, `epic_boon`), `names`,
  `descriptions`, `prerequisite`, `repeatable` (`boolean`, default `false`), `locale`, `source`, `published_at`,
  `created_at`, `updated_at`.
- `herbs`: venenos, pociones, ungüentos, hierbas, raíces y plasmas. `id`, `owner_id`, `category`, `names`,
  `descriptions`, `cost_gp`, `rarity`, `poison_type`, `locale`, `source`, `published_at`, `created_at`, `updated_at`.
  El payload los referencia como `{"herb": id}` en el equipo.
- `forge_items`: armas, armaduras, objetos mágicos, baratijas y objetos no mágicos. `id`, `owner_id`, `category`,
  `section`, `names`, `descriptions` (null en armas y armaduras de la SRD), `base_item`, `attunement_by`, `cost_cp`,
  `weight_lb`, `rarity`, `attunement`, `stats` (JSONB validado por categoría, default `{}`), `locale`, `source`,
  `published_at`, `created_at`, `updated_at`. El payload los referencia como `{"forge": id}` en equipo, armas y
  armadura.
- `monsters`: las criaturas del Bestiario. `id`, `owner_id`, `names`, `payload` (el `MonsterPayload` de
  `packages/rules`, validado contra `schemas/monster.schema.json`: decisiones, no números derivados), `texts` (`JSONB
  NOT NULL DEFAULT '{}'`: la prosa traducida por idioma, `{ es: { source, source_hash, …campos } }`, que
  `applyMonsterTexts` pone encima del payload; lo que falta queda en inglés), `cr`
  (`varchar(5)`, «1/4»), `cr_value` (`float`, 0.25, con índice), `size` (id de `SIZES`), `type` (id de
  `CREATURE_TYPES` o texto homebrew, `varchar(40)`), `alignment` (id de `ALIGNMENTS`), `ac` (`smallint`), `hp` (PG
  promedio), `locale`, `source`, `published_at`, `created_at`, `updated_at`. Las columnas de `cr` a `hp` son copias
  del payload para filtrar y ordenar en SQL; las calcula `catalog/monsters.py` → `monster_columns` al cargar el seed.
  Lo que no tiene columna (velocidades, sentidos, inmunidades) se filtra con operadores de JSONB
  (`payload->'speed' ? 'fly'`). La SRD trae 330, con ids del 1 al 330 (`scripts/srd/monster_names.tsv`, `source =
  "srd-5.2"`). Las criaturas propias del sitio salen de otro seed, escrito a mano: `seeds/monsters-compendios.json`,
  con `source = "compendios"` y sus textos en español y portugués (hoy la Farolera, id 331, y el Cenizo, id 332). Sus
  ids están reservados: `build_monster_seed.py` corta si `monster_names.tsv` usa alguno. Todavía no hay favoritos ni
  criaturas de usuario.
- `spell_favorites`, `feat_favorites`, `herb_favorites`, `forge_favorites`: las estrellas de cada usuario.
  `(user_id → accounts, card_id → la tabla)` PK, ambos `ON DELETE CASCADE`, `created_at` e índice por `card_id` para
  contar las estrellas de una tarjeta.

- `spell_embeddings`: `(spell_id → spells.id ON DELETE CASCADE)` PK, `embedding` (`vector(1536)`), `content_hash`,
  `model` y `updated_at`. Un vector por conjuro de la SRD (nombre, escuela, nivel y descripción en inglés). El paso de
  conjuros y dotes del generador (`agents/choices.py` → `related_spells`) embebe la historia del personaje y ordena
  con estos vectores (`catalog/embeddings.py` → `rank_spells`) los conjuros de cada casillero, para mostrarle al modelo
  primero los afines a la historia. **Sin índice HNSW**: se ordenan pocas filas ya filtradas por clase y nivel, y un
  escaneo exacto alcanza. Las tarjetas de usuario no tienen vector.
  - Se llena **solo** con `pnpm db:embed`, que hay que correr después de `pnpm db:seed`. Los conjuros nuevos o con
    texto cambiado quedan sin vector hasta entonces y el generador los ofrece igual, solo que no como afines.
  - En `main` la llena `migrate-production.yml` después del seed, solo si el environment `production` tiene
    `OPENAI_API_KEY`. Sin el secreto la tabla queda vacía y el generador elige conjuros sin la lista de afines (ver
    [CI/CD](operations/ci-cd.md#vectores-dbembed-después-del-seed)).

La búsqueda por nombre (`GET /conjuros?q=`) usa la extensión **`unaccent`**, que crea la migración `231f32cdfade`.

`pnpm db:seed` carga los archivos con un upsert por id (idempotente): solo toca ids de la SRD, nunca las tarjetas, y
no mueve la secuencia de las tarjetas. Se niega a correr si `DATABASE_URL` no es `dev`; `--force` lo permite, por
ejemplo en un branch de ensayo o en producción (lo usa `migrate-production.yml`).

Contenido de la SRD 5.2 de Wizards of the Coast, licencia [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).
Las descripciones del seed son resúmenes, no el texto completo.

## API (`/personajes`, `/conjuros`, `/dotes`)

Resumen; la referencia completa está en [endpoints](api/endpoints.md).

| Método y ruta | Qué hace |
| --- | --- |
| `POST /personajes` | Crea un personaje con `{ payload, locale }` → 201. Si el payload no cumple el esquema → 422 con cada error y su ruta. |
| `GET /personajes` | Los personajes del usuario, de más nuevo a más viejo, sin el payload. Filtros: `name` (parte del nombre), `cls` (también encuentra multiclases), `species`, `limit` (≤ 100, default 20) y `offset`. |
| `GET /personajes/{id}` | El personaje completo, con el payload → 200 o 404 |
| `PUT /personajes/{id}` | Reemplaza `payload` y `locale`, y recalcula las columnas → 200 o 404 |
| `DELETE /personajes/{id}` | 204 o 404 |
| `GET /conjuros?q=&clase=&nivel_max=&origen=&limite=&locale=` | `[{ id, level, name, school, mine, published, favorites, favorite }]`, ordenado por `(level, id)`. `origen`: sin él, SRD y propias; `todos`, `srd`, `comunidad`, `favoritos` o `mios` |
| `GET /conjuros/{id}?locale=` | Conjuro completo en el idioma pedido, con sus clases → 200 o 404 |
| `GET /dotes?q=&categoria=&origen=&limite=&locale=` | `[{ id, category, name, mine, published, favorites, favorite }]`, ordenado por id |
| `GET /dotes/{id}?locale=` | Dote completa → 200 o 404 |

Con el servidor levantado, la documentación interactiva está en `http://localhost:8000/docs`. Las rutas de
`/personajes` piden sesión (JWT de Neon Auth) y solo ven los personajes del usuario: uno ajeno responde 404. `/conjuros`
y `/dotes` aceptan pedidos sin sesión: ven la SRD, y lo publicado con `origen=comunidad` o `todos`. Con sesión suman
las tarjetas propias, `favoritos` y `mios`. Ver [autenticación](api/auth.md).

## Migraciones

Desde `apps/api`. El procedimiento completo, con las trampas de autogenerate y expand/contract, está en
[migraciones](operations/migrations.md).

1. Cambiar los modelos (por ejemplo, `characters/models.py`).
2. `pnpm db:revision "describir el cambio"`. Genera `migrations/versions/<rev>_….py` comparando los modelos con
   `dev`.
3. **Revisar el archivo a mano.** Alembic no detecta renombres (los toma como borrar y crear) y no sabe convertir
   datos existentes.
4. `pnpm db:rehearse`: ensaya la migración en un branch efímero copiado de `dev` (ver abajo).
5. `pnpm db:migrate`: aplica en `dev`. Correr `pnpm test`: el fixture lleva `test` a la última migración.
6. Abrir el PR: `neon-preview.yml` migra y corre pytest en `preview/pr-N`, una copia de `main`. Al mergear,
   `migrate-production.yml` aplica la migración en `main` (y el seed), **en paralelo** con el deploy de Vercel: por
   eso toda migración tiene que ser expand/contract.
7. Verificar con el MCP de Neon: `compare_database_schema` de `dev` contra `main` tiene que dar un diff vacío.

Si se cambia el esquema de una tabla con datos, conviene hacer un snapshot o una branch de respaldo de `main`
antes de mergear. Aplicar a mano en `main` (`DATABASE_URL_UNPOOLED='<url directa de main>' uv run alembic upgrade
head`) queda para emergencias; lo normal es el workflow, que también se puede disparar a mano desde Actions.

### Ensayo (`pnpm db:rehearse`)

`apps/api/scripts/rehearse_migration.py` crea el branch `rehearsal-<fecha>` desde `dev`, con sus datos, y corre
`alembic upgrade head`, `alembic check` (falla si hay modelos cambiados sin migración), `alembic downgrade -1` y
otra vez `upgrade head`. Al final borra el branch, salga bien o mal, y sale con código 1 si algún paso falló.

- `--parent main`: ensaya contra una copia de producción, antes del paso 6.
- `--keep`: conserva el branch para inspeccionarlo (hay que borrarlo a mano).

Necesita `NEON_API_KEY` en `.env` (consola de Neon → Account settings → API keys).
