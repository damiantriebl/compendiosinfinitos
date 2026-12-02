# Base de datos

Postgres 18 en Neon: proyecto `compendios-infinitos` (`rapid-grass-60597969`), región `aws-sa-east-1`. El
esquema lo define `apps/api` con SQLModel y lo cambia con migraciones de Alembic.

## Branches

| Branch | Id | Para qué |
| --- | --- | --- |
| `main` | `br-quiet-glade-b66e8svo` | Producción (todavía sin deploy). Solo recibe migraciones ya probadas en `dev`. |
| `dev` | `br-spring-sun-b6nj03yy` | Desarrollo local: la usa `pnpm --filter @repo/api dev`. |
| `test` | `br-blue-unit-b6g08ix1` | pytest. Cada test corre en una transacción que se deshace, así que la branch queda vacía. |

`dev` y `test` son hijas de `main` y tienen computes chicos (0,25–1 CU) que se apagan solos cuando no se usan.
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
actividad, así que el engine usa `pool_pre_ping` para descartar las conexiones cortadas. El string de Neon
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
| `name` | `varchar` | `payload.name` |
| `species` | `varchar` | Id en inglés (`dwarf`) o texto homebrew |
| `class_ids` | `varchar[]` | Las clases en orden, la inicial primero (`{wizard,rogue}`) |
| `level` | `integer` | Nivel total: la suma de las clases, acotada a 20 |
| `locale` | `varchar(5)` | Idioma del texto narrativo: `es`, `en` o `pt` |
| `payload` | `jsonb` | El payload compacto completo |
| `created_at`, `updated_at` | `timestamptz` | En UTC; `created_at` tiene índice |

### Catálogo: `spells`, `spell_classes` y `feats`

Conjuros y dotes de la SRD 5.2 (`apps/api/catalog/models.py`). Los ids son **enteros fijos** que salen del archivo
de datos (`apps/api/seeds/*.json`), sin secuencia y sin reusarse: el payload los referencia (`spells: [3, 18]`) y
tienen que apuntar a lo mismo en `dev`, `test` y `main`. Como viven dentro del JSONB de `characters`, no hay clave
foránea desde el personaje. Los textos van por idioma en JSONB (`{ es, en, pt }`), con fallback a `en`.

- `spells`: `id`, `level` (0 = truco), `school`, `names`, `descriptions`, `casting_time`, `range`,
  `concentration`, `ritual`, `material`, `source`.
- `spell_classes`: `(spell_id → spells.id, class_id)`, PK compuesta e índice `(class_id, spell_id)`.
- `feats`: `id`, `category` (`origin`, `general`, `fighting_style`, `epic_boon`), `names`, `descriptions`,
  `prerequisite`, `source`.

`pnpm db:seed` carga los archivos con un upsert por id (idempotente). Se niega a correr si `DATABASE_URL` no es
`dev`; `--force` lo permite, por ejemplo en un branch de ensayo.

Contenido de la SRD 5.2 de Wizards of the Coast, licencia [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).
Las descripciones del seed son resúmenes, no el texto completo.

## API (`/personajes`)

| Método y ruta | Qué hace |
| --- | --- |
| `POST /personajes` | Crea un personaje con `{ payload, locale }` → 201. Si el payload no cumple el esquema → 422 con cada error y su ruta. |
| `GET /personajes` | Lista de más nuevo a más viejo, sin el payload. Filtros: `name` (parte del nombre), `cls` (también encuentra multiclases), `species`, `limit` (≤ 100) y `offset`. |
| `GET /personajes/{id}` | El personaje completo, con el payload → 200 o 404 |
| `PUT /personajes/{id}` | Reemplaza `payload` y `locale`, y recalcula las columnas → 200 o 404 |
| `DELETE /personajes/{id}` | 204 o 404 |
| `GET /conjuros?clase=&nivel_max=&locale=` | `[{ id, level, name, school }]`, ordenado por `(level, id)`: el generador depende de ese orden |
| `GET /conjuros/{id}?locale=` | Conjuro completo en el idioma pedido, con sus clases → 200 o 404 |
| `GET /dotes?categoria=&locale=` | `[{ id, category, name }]`, ordenado por id |
| `GET /dotes/{id}?locale=` | Dote completa → 200 o 404 |

Con el servidor levantado, la documentación interactiva está en `http://localhost:8000/docs`. Las rutas todavía
no tienen autenticación: hay que sumarla, junto con un dueño por personaje, antes de desplegar.

## Migraciones

Desde `apps/api`:

1. Cambiar los modelos (por ejemplo, `characters/models.py`).
2. `pnpm db:revision "describir el cambio"`. Genera `migrations/versions/<rev>_….py` comparando los modelos con
   `dev`.
3. **Revisar el archivo a mano.** Alembic no detecta renombres (los toma como borrar y crear) y no sabe convertir
   datos existentes.
4. `pnpm db:rehearse`: ensaya la migración en un branch efímero copiado de `dev` (ver abajo).
5. `pnpm db:migrate`: aplica en `dev`. Correr `pnpm test`: el fixture lleva `test` a la última migración.
6. Aplicar en `main` solo con la URL directa de `main`, y solo para ese comando:
   `DATABASE_URL_UNPOOLED='<url directa de main>' uv run alembic upgrade head`.
7. Verificar con el MCP de Neon: `compare_database_schema` de `dev` contra `main` tiene que dar un diff vacío.

Si se cambia el esquema de una tabla con datos, conviene hacer un snapshot o una branch de respaldo de `main`
antes del paso 6.

### Ensayo (`pnpm db:rehearse`)

`apps/api/scripts/rehearse_migration.py` crea el branch `rehearsal-<fecha>` desde `dev`, con sus datos, y corre
`alembic upgrade head`, `alembic check` (falla si hay modelos cambiados sin migración), `alembic downgrade -1` y
otra vez `upgrade head`. Al final borra el branch, salga bien o mal, y sale con código 1 si algún paso falló.

- `--parent main`: ensaya contra una copia de producción, antes del paso 6.
- `--keep`: conserva el branch para inspeccionarlo (hay que borrarlo a mano).

Necesita `NEON_API_KEY` en `.env` (consola de Neon → Account settings → API keys).
