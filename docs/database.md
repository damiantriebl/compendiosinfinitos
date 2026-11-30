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

## API (`/personajes`)

| Método y ruta | Qué hace |
| --- | --- |
| `POST /personajes` | Crea un personaje con `{ payload, locale }` → 201. Si el payload no cumple el esquema → 422 con cada error y su ruta. |
| `GET /personajes` | Lista de más nuevo a más viejo, sin el payload. Filtros: `name` (parte del nombre), `cls` (también encuentra multiclases), `species`, `limit` (≤ 100) y `offset`. |
| `GET /personajes/{id}` | El personaje completo, con el payload → 200 o 404 |
| `PUT /personajes/{id}` | Reemplaza `payload` y `locale`, y recalcula las columnas → 200 o 404 |
| `DELETE /personajes/{id}` | 204 o 404 |

Con el servidor levantado, la documentación interactiva está en `http://localhost:8000/docs`. Las rutas todavía
no tienen autenticación: hay que sumarla, junto con un dueño por personaje, antes de desplegar.

## Migraciones

Desde `apps/api`:

1. Cambiar los modelos (por ejemplo, `characters/models.py`).
2. `pnpm db:revision "describir el cambio"`. Genera `migrations/versions/<rev>_….py` comparando los modelos con
   `dev`.
3. **Revisar el archivo a mano.** Alembic no detecta renombres (los toma como borrar y crear) y no sabe convertir
   datos existentes.
4. `pnpm db:migrate`: aplica en `dev`. Correr `pnpm test`: el fixture lleva `test` a la última migración.
5. Aplicar en `main` solo con la URL directa de `main`, y solo para ese comando:
   `DATABASE_URL_UNPOOLED='<url directa de main>' uv run alembic upgrade head`.
6. Verificar con el MCP de Neon: `compare_database_schema` de `dev` contra `main` tiene que dar un diff vacío.

Si se cambia el esquema de una tabla con datos, conviene hacer un snapshot o una branch de respaldo de `main`
antes del paso 5.
