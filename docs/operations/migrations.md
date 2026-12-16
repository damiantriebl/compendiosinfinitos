---
title: Migraciones, seed y vectores (procedimiento)
sidebar_label: Migraciones
sidebar_position: 3
description: Paso a paso para cambiar el esquema de la base con Alembic sobre Neon, las trampas de autogenerate, expand/contract con ejemplos del repo, y cuándo correr db:seed y db:embed.
---

El esquema de la base lo definen los modelos SQLModel de `apps/api` y lo cambian las migraciones de Alembic en
`apps/api/migrations/versions/`. Esta página es el **procedimiento**: qué comandos correr, en qué orden y qué revisar.
El lado código (engine, sesiones, modelos y la lista de migraciones) está en
[base y migraciones](../api/database-and-migrations.md).

## Cómo se usa

Desde la raíz del repo:

```powershell
pnpm --filter @repo/api db:revision "character share token"   # alembic revision --autogenerate -m
pnpm --filter @repo/api db:rehearse                            # ensayo en un branch efímero de Neon
pnpm --filter @repo/api db:migrate                             # alembic upgrade head en dev
pnpm --filter @repo/api test                                   # lleva `test` a head y corre pytest
pnpm --filter @repo/api db:seed                                # catálogo SRD en dev (upsert por id)
pnpm --filter @repo/api db:embed                               # vectores que faltan o quedaron viejos
```

Alembic se conecta con `settings.migration_url`: `DATABASE_URL_UNPOOLED` (la URL directa, sin PgBouncer) o, si falta,
`DATABASE_URL`. En local las dos apuntan a Neon `dev`.

## El flujo paso a paso

```mermaid
flowchart TD
  A["1. Cambiar el modelo SQLModel"] --> B["2. ¿Módulo nuevo? Importarlo en migrations/env.py"]
  B --> C["3. db:revision (autogenerate contra dev)"]
  C --> D["4. Revisar y editar el archivo a mano"]
  D --> E["5. db:rehearse (branch efímero copiado de dev)"]
  E -->|falla| D
  E --> F["6. db:migrate en dev"]
  F --> G["7. pnpm --filter @repo/api test (test → head)"]
  G --> H["8. PR: neon-preview.yml migra y testea preview/pr-N (copia de main)"]
  H --> I["9. Merge: migrate-production.yml → alembic upgrade head + seed en main"]
  I --> J["10. migrate-production.yml → db:embed en main (si está OPENAI_API_KEY)"]
```

1. **Cambiar el modelo** (`characters/models.py`, `catalog/models.py`, `accounts/models.py` o `portraits/models.py`).
   Pensalo ya como expand/contract (abajo): columna nueva nullable o con `server_default`, tabla nueva, nada de
   renombrar ni borrar en el mismo PR que deja de usarla.
2. **Registrar el módulo** si es nuevo: `migrations/env.py` importa `accounts.models`, `catalog.models`,
   `characters.models` y `portraits.models` para que sus tablas estén en `SQLModel.metadata`. Una tabla de un módulo
   que no se importa ahí es invisible para autogenerate, y si ya existe en la base, la propone borrar.
3. **Generar**: `db:revision "mensaje"` compara `SQLModel.metadata` con la base de `dev` (`compare_type=True`, así que
   también detecta cambios de tipo) y escribe `migrations/versions/<rev>_<mensaje>.py` con la plantilla
   `script.py.mako`.
4. **Revisar a mano**. Autogenerate es un borrador (ver [trampas de autogenerate](#trampas-de-autogenerate)). La
   convención del repo: el docstring explica qué agrega, si es expand puro, y **qué se pierde con el `downgrade`**
   (mirá `8f0c7739b06d_accounts_and_usage.py` o `d62bec814aa5_character_embeddings_and_publishing.py`).
5. **Ensayar**: `db:rehearse` (`scripts/rehearse_migration.py`) crea `rehearsal-<fecha>` desde `dev` con la
   API de Neon y corre ahí `alembic upgrade head`, `alembic check` (falla si quedan modelos sin migrar),
   `alembic downgrade -1` y otra vez `upgrade head`. Borra el branch al final, salga bien o mal, y sale con código 1 si
   un paso falló. `--parent main` ensaya contra una copia de producción; `--keep` conserva el branch para inspeccionarlo.
   Necesita `NEON_API_KEY` en `apps/api/.env`.
6. **Aplicar en `dev`**: `db:migrate`.
7. **Tests**: el fixture `engine` de `tests/conftest.py` lleva el branch `test` a `head` al empezar la sesión de
   pytest, así que la migración también se prueba ahí (ver [tests de la API](../api/testing.md)).
8. **PR**: `neon-preview.yml` crea `preview/pr-N` desde `main`, migra y corre pytest contra esa copia de producción.
   Es la prueba más fiel: tiene los datos reales.
9. **Merge**: `migrate-production.yml` corre `alembic upgrade head` en Neon `main` y después el seed. Vercel despliega
   el código **al mismo tiempo**, sin esperar a la migración (ver [CI/CD](./ci-cd.md)).
10. **Vectores**: el mismo `migrate-production.yml` corre `db:embed` después del seed, solo si el environment
    `production` tiene `OPENAI_API_KEY`. Sin ese secreto el paso se saltea y `spell_embeddings` de `main` queda vacía
    (ver [abajo](#vectores-dbembed)).

Aplicar una migración en `main` a mano ya no es el camino normal. Si hace falta (por ejemplo, para reintentar), está
`workflow_dispatch` en `migrate-production.yml`. Antes de cambiar una tabla con datos en `main`, conviene un snapshot o
un branch de respaldo en Neon.

## Expand/contract

Como la migración y el deploy corren en paralelo, durante un rato conviven código viejo con esquema nuevo y código
nuevo con esquema viejo. Cada migración tiene que dejar andando **las dos** versiones del código:

| Fase | Qué hace | Ejemplo del repo |
| --- | --- | --- |
| Expand | Agrega: tabla nueva, columna nullable o `NOT NULL` con `server_default` | `babd5958f287`: `characters.share_token` nullable; `11acb092d44e`: `generation_usage.refunded` `NOT NULL DEFAULT 0` |
| Migrar | El código nuevo escribe lo nuevo; las filas viejas se completan o quedan con el default | `8f0c7739b06d`: `characters.owner_id` nullable; las filas de antes de las cuentas quedan sin dueño |
| Contract | En **otro PR**, con el código ya desplegado, se borra lo que nadie usa | Todavía no hubo ninguno |

Un ejemplo concreto, `11acb092d44e_generation_refund_cap.py`:

```python
def upgrade() -> None:
    op.add_column('generation_usage', sa.Column('refunded', sa.SmallInteger(), server_default=sa.text('0'), nullable=False))
```

- El código viejo no conoce `refunded`, y sus `INSERT` no la nombran: el `server_default` la completa.
- El código nuevo la lee y la escribe desde el primer pedido.
- Las filas que ya existían quedan en 0 sin reescribir la tabla (lo dice el docstring de la migración).

El modelo lo refleja con `sa_column_kwargs={"server_default": text("0")}` en `accounts/models.py` →
`GenerationUsage.refunded`, para que autogenerate no proponga sacarlo en la próxima revisión.

Para **renombrar** una columna sin cortar el servicio: (1) agregar la nueva, (2) escribir en las dos y copiar los datos,
(3) leer de la nueva, (4) en otro PR, borrar la vieja.

## Trampas de autogenerate

- **Renombres**: autogenerate no los detecta; los escribe como `drop_column` + `add_column` y se pierden los datos.
  Reemplazalo por `op.alter_column(..., new_column_name=...)` o, mejor, por expand/contract.
- **`NOT NULL` sin default** sobre una tabla con filas: falla al aplicar. `231f32cdfade_user_cards.py` lo dice en un
  comentario («Las dotes del seed ya existen: sin `server_default` el `NOT NULL` fallaría») y agrega
  `server_default=sa.false()`.
- **Enums**: el repo no usa `ENUM` de Postgres. `accounts.plan`, `characters.locale` y
  `character_portraits.status` son `String` con un `StrEnum` de Python, porque «sumar un plan no debería pedir una
  migración» (`accounts/models.py`). Autogenerate tampoco detecta valores nuevos de un `ENUM`.
- **Extensiones**: autogenerate no escribe `CREATE EXTENSION`. `d62bec814aa5` agrega a mano
  `op.execute('CREATE EXTENSION IF NOT EXISTS vector')` e `import pgvector.sqlalchemy` (el tipo `VECTOR`), y
  `231f32cdfade` crea `unaccent`. Los dos `downgrade` las borran.
- **SQL que SQLAlchemy no expresa**: la identidad `GENERATED BY DEFAULT AS IDENTITY (START WITH 1000000)` de las
  tarjetas va con `op.execute` en `231f32cdfade`.
- **Índices especiales**: el HNSW de `character_embeddings` lleva `postgresql_using='hnsw'` y
  `postgresql_ops={'embedding': 'vector_cosine_ops'}`, igual que el `Index` de `CharacterEmbedding`. Revisá que la
  migración traiga las dos opciones.
- **El esquema `neon_auth`** es de Neon Auth y Alembic no lo administra. Por eso `accounts.user_id` no tiene FK hacia
  ahí (`accounts/models.py`).

## Seed del catálogo (`db:seed`)

`scripts/seed.py` → `catalog/seed.py` → `seed_catalog` carga `seeds/spells.json`, `feats.json`, `herbs.json`,
`forge.json` y `monsters.json` (a los monstruos les suma las columnas derivadas de `catalog/monsters.py`):

- **Upsert por id** (`INSERT … ON CONFLICT (id) DO UPDATE`), solo con las columnas que trae el archivo: lo que el seed
  no tiene (dueño, fechas, campos de tarjeta) no se pisa. Las clases de cada conjuro se reemplazan enteras.
- **Ids estables**: los de la SRD son enteros fijos que salen del archivo, por debajo de 1.000.000, y tienen que
  apuntar a lo mismo en `dev`, `test` y `main`, porque los payloads de los personajes guardan esos ids
  (`spells: [3, 18]`). Las tarjetas de usuario arrancan en 1.000.000 y un `CHECK` impide mezclar los rangos. El
  pipeline que arma los JSON desde el PDF de la SRD está en `apps/api/scripts/srd/`.
- **Solo en `dev`**: compara el host de `DATABASE_URL` con `DEV_ENDPOINT` y, si no coincide, se niega
  («Usá --force si es a propósito.»). `--force` lo permite en un branch de ensayo o en producción (el workflow lo usa).

## Vectores (`db:embed`)

`scripts/embed.py` recorre por id, en lotes de 100 (`--batch`), los personajes y los conjuros de la SRD (sin las
tarjetas) y llama a `characters/embeddings.py` → `refresh_embeddings` y a `catalog/embeddings.py` →
`refresh_spell_embeddings`. Cada uno compara el sha256 del texto y el modelo con lo guardado y solo pide a OpenAI lo
que cambió, así que se puede correr las veces que haga falta.

Correlo:

- **después de `db:seed`**, para los conjuros nuevos o con texto cambiado;
- después de cambiar `EMBEDDING_MODEL` (las columnas siguen en `vector(1536)`: no pide migración, pero sí reembeber
  todo);
- para personajes que se guardaron sin vector (OpenAI caído, o sin `OPENAI_API_KEY`).

Necesita `OPENAI_API_KEY`. Corre contra la base de `DATABASE_URL`; para otro branch, sobrescribila en el comando.

**Para qué se usan los vectores de conjuros**: el paso 2 del generador (`agents/choices.py` → `related_spells`) embebe
la historia del personaje, ordena con `catalog/embeddings.py` → `rank_spells` los conjuros de cada casillero largo y
le muestra al modelo los más afines primero, con su descripción. `rank_spells` solo devuelve conjuros que tienen
vector.

**En producción lo corre el workflow**, después del seed, siempre que el environment `production` tenga
`OPENAI_API_KEY`. Sin el secreto, el paso se saltea y `spell_embeddings` queda vacía (o desactualizada). Mientras tanto
el paso 2 **sigue andando**, solo que sin afines: `build_choices_message` lista cada casillero entero en una línea,
como antes del RAG. Detalle en [CI/CD](./ci-cd.md#vectores-dbembed-después-del-seed) y en
[embeddings y RAG](../ai/embeddings-and-rag.md).

## Por qué así

### Alembic con la URL directa

- **Por qué**: PgBouncer en modo transacción no garantiza la misma sesión entre sentencias, y una migración necesita
  una conexión estable (comentario de `settings.py`).
- **Qué se descartó**: migrar por el pooler.
- **Consecuencia o costo**: cada ambiente necesita las dos URLs; `migration_url` cae en `DATABASE_URL` si falta la
  directa.

### Ensayo en un branch efímero antes de tocar `dev`

- **Por qué**: un branch de Neon copia `dev` con sus datos en segundos. Ahí se prueba que la migración sube, que no
  quedan modelos sin migrar (`alembic check`) y que el `downgrade` funciona, sin ensuciar `dev`.
- **Qué se descartó**: probar directo en `dev` y arreglar con `downgrade` si falla, que deja `dev` en un estado
  intermedio si el `downgrade` también está mal.
- **Consecuencia o costo**: hace falta una `NEON_API_KEY` personal en `.env`.

### Expand/contract obligatorio

- **Por qué**: Vercel despliega en paralelo con `migrate-production.yml` (ver [CI/CD](./ci-cd.md)).
- **Qué se descartó**: frenar el deploy hasta que termine la migración.
- **Consecuencia o costo**: borrar o renombrar lleva dos PRs. La checklist de `.github/pull_request_template.md` lo
  pide.

## Qué se hizo

- `a58ebd2`: Alembic sobre los modelos SQLModel, `db:revision` y `db:migrate`.
- `b79aae2`: `scripts/rehearse_migration.py` y `db:rehearse`.
- `99de77f`: catálogo con ids enteros y `db:seed`.
- `1f069cb` (PR #2): migraciones a producción por workflow, con seed `--force`.
- `c2c9794` y `4563cc5`: `spell_embeddings` y `db:embed` para conjuros.
- `f8b845e`: el paso 2 del generador usa esos vectores para mostrar los conjuros afines.

## Trampas

- **Olvidar el import en `migrations/env.py`**: autogenerate propone borrar las tablas del módulo.
- **Migrar `main` antes del merge**: el código viejo sigue desplegado; si la migración no es expand/contract, se rompe.
- **`alembic_version` desalineada**: si alguien aplicó una migración a mano en un branch y después la editó, el branch
  queda en una revisión con otro contenido. Reseteá el branch desde su padre en Neon en vez de parchearlo.
- **El seed no corre `db:embed`**: en local, después de sembrar conjuros, los nuevos no tienen vector hasta que lo
  corrés. En producción lo corre el workflow, pero solo con `OPENAI_API_KEY` en el environment: sin el secreto, el
  generador no muestra afines (y no avisa).
- **Qué lo protege**: `alembic check` en `db:rehearse`, la migración a `head` del fixture `engine` en cada corrida de
  pytest con base, y `neon-preview.yml` contra una copia de `main`.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/alembic.ini` | Configuración de Alembic (`script_location`, logging) |
| `apps/api/migrations/env.py` | Importa los modelos, toma `settings.migration_url` o la conexión de los tests |
| `apps/api/migrations/script.py.mako` | Plantilla de cada migración (con los imports de `sqlmodel`) |
| `apps/api/migrations/versions/` | Las migraciones, una cadena lineal |
| `apps/api/scripts/rehearse_migration.py` | `db:rehearse` |
| `apps/api/scripts/seed.py`, `apps/api/catalog/seed.py` | `db:seed` |
| `apps/api/scripts/embed.py` | `db:embed` |
| `apps/api/package.json` | Los scripts `db:*` |
| `.github/workflows/migrate-production.yml` | Migración, seed y vectores (si hay `OPENAI_API_KEY`) en `main` |
