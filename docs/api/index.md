---
title: API de Compendios Infinitos (apps/api)
sidebar_label: Visión general
sidebar_position: 1
description: Qué hace el servicio FastAPI de apps/api, cómo arranca, cómo se organizan sus módulos y qué convenciones sigue.
---

`apps/api` es el servicio en Python del monorepo: un FastAPI con SQLModel sobre Postgres (Neon) que guarda los
personajes de cada usuario, sirve el catálogo de conjuros y dotes de la SRD 5.2 junto con las tarjetas que escribe
cada usuario, verifica las sesiones de Neon Auth y lleva el cupo diario de planillas generadas con el LLM. Se
despliega en Vercel como función serverless (`vercel.json`, `framework: fastapi`) y lo llama solo el servidor de
`apps/web` (Server Actions), nunca el navegador.

:::note Qué todavía no existe
El generador con LLM (`POST /personajes/generar`) **no está implementado**. Lo que sí está es todo lo que lo rodea:
la dependencia de cupo `GenerationQuotaDep` (ver [cuentas y cupo](./accounts-and-quota.md)) y el esquema JSON que va
a validar su salida (ver [esquemas y payloads](./schemas-and-payloads.md)). Tampoco existen todavía las rutas de la
hoja calculada (`/personajes/{id}/hoja`, `POST /personajes/hoja`, `POST /personajes/calcular`) que describe la spec
[characters-web-api](../specs/characters-web-api.md), ni el motor de reglas en Python de
[rules-engine-python](../specs/rules-engine-python.md).
:::

## Stack y versiones

Versiones fijadas en `apps/api/uv.lock` (las mínimas están en `pyproject.toml`; detalle en
[configuración](./configuration.md)).

| Pieza | Versión bloqueada | Para qué |
| --- | --- | --- |
| Python | 3.13 (`.python-version`, `requires-python = ">=3.13"`) | Runtime |
| FastAPI / Starlette | 0.165.0 / 1.10.0 | HTTP, inyección de dependencias, OpenAPI |
| SQLModel / SQLAlchemy | 0.0.50 / 2.1.9 | Modelos de tabla y de API, ORM, `INSERT … ON CONFLICT` |
| psycopg (binary) | 3.3.9 | Driver de Postgres |
| Alembic | 1.20.1 | Migraciones |
| PyJWT (`crypto`) / cryptography | 2.15.1 / 51.0.0 | Verificación de JWT EdDSA y cliente JWKS |
| jsonschema | 4.26.0 | Validación del payload contra `schemas/*.schema.json` |
| pydantic / pydantic-settings | 2.14.4 / 2.16.3 | Modelos y configuración desde el entorno |
| uv | — | Entornos y lockfile (`uv sync --locked`) |

## Cómo arranca: `app.py`

`app.py` es el punto de entrada que encuentran `uvicorn app:app` (desarrollo) y Vercel (producción). Hace solo esto:

1. Crea `app = FastAPI(title="Compendios Infinitos API")`.
2. Registra cuatro routers, en este orden: `accounts_router` (`/cuenta`), `characters_router` (`/personajes`),
   `spells_router` (`/conjuros`) y `feats_router` (`/dotes`).
3. Define `GET /health`, que devuelve `{"status": "ok"}` sin tocar la base ni la autenticación.

No hay `lifespan`, middlewares, CORS ni manejadores de excepciones propios: no hace falta CORS porque el navegador
nunca llama a la API directo. La documentación interactiva que FastAPI genera sola queda en `/docs` (Swagger UI),
`/redoc` y `/openapi.json`.

Al importarse `app.py` se importa toda la cadena de módulos, y con ella `settings.py` (a través de `db.py`), que exige
`DATABASE_URL`. El engine se crea al importar, pero SQLAlchemy no abre conexiones hasta el primer pedido.

## Mapa de módulos

| Módulo | Qué contiene | Página |
| --- | --- | --- |
| `app.py` | La app FastAPI y `/health` | Esta página |
| `settings.py` | `Settings` (pydantic-settings), `to_psycopg_url`, `API_DIR` | [Configuración](./configuration.md) |
| `db.py` | `engine`, `get_session`, `SessionDep` | [Base y migraciones](./database-and-migrations.md) |
| `payloads.py` | `load_schema`, `validation_errors` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `auth/` | `TokenVerifier`, `AuthUser`, `CurrentUser` | [Autenticación](./auth.md) |
| `accounts/` | `Account`, `GenerationUsage`, cupo, `GET /cuenta` | [Cuentas y cupo](./accounts-and-quota.md) |
| `characters/` | `Character`, `summarize`, CRUD `/personajes` | [Personajes](./characters.md) |
| `catalog/` | `Spell`, `SpellClass`, `Feat`, `/conjuros`, `/dotes`, seed | [Catálogo](./catalog.md) |
| `character_sheet/` | `FIELDS`: mapa de la hoja al PDF (generado, sin uso todavía) | [Esquemas y payloads](./schemas-and-payloads.md) |
| `schemas/` | `character.schema.json`, `monster.schema.json` (generados) | [Esquemas y payloads](./schemas-and-payloads.md) |
| `migrations/` | Entorno de Alembic y las tres migraciones | [Base y migraciones](./database-and-migrations.md) |
| `scripts/` | `seed.py`, `rehearse_migration.py` | [Catálogo](./catalog.md) y [Base y migraciones](./database-and-migrations.md) |
| `seeds/` | `spells.json`, `feats.json` | [Catálogo](./catalog.md) |
| `tests/` | pytest | [Tests](./testing.md) |

### Dependencias entre módulos

Las flechas van de quien importa a lo importado. Las líneas punteadas son imports tardíos (dentro de una función),
que existen a propósito para que `auth` y `migrations/env.py` se puedan usar sin `DATABASE_URL`.

```mermaid
flowchart TD
  app["app.py"] --> accR["accounts/routes.py"]
  app --> chR["characters/routes.py"]
  app --> catR["catalog/routes.py"]

  accR --> auth["auth/ (deps.py, tokens.py)"]
  accR --> quota["accounts/quota.py"]
  accR --> db["db.py"]
  accR --> chM["characters/models.py"]
  accD["accounts/deps.py"] --> auth
  accD --> quota
  accD --> db
  accD --> chM
  quota --> accM["accounts/models.py"]
  quota --> settings["settings.py"]
  accM --> chM

  chR --> auth
  chR --> db
  chR --> quota
  chR --> chM
  chR --> summary["characters/summary.py"]
  chM --> payloads["payloads.py"]
  payloads --> schemas["schemas/*.schema.json"]

  catR --> catM["catalog/models.py"]
  catR --> db
  catR --> chM
  catM --> chM
  catSeed["catalog/seed.py"] --> catM
  catSeed --> seeds["seeds/*.json"]

  db --> settings
  auth -.-> settings

  envpy["migrations/env.py"] --> accM
  envpy --> catM
  envpy --> chM
  envpy -.-> settings
  seedScript["scripts/seed.py"] --> catSeed
  seedScript --> db
  rehearse["scripts/rehearse_migration.py"] -.->|"subprocess: python -m alembic"| envpy
```

Cosas que conviene saber de este grafo:

- `characters/models.py` es el módulo más compartido: de ahí salen `utc_now` (lo usan `accounts`) y `Locale` (lo usa
  `catalog`). No hay ciclos de import: `characters/models.py` no importa nada de `accounts`.
- `characters/routes.py` importa `accounts.quota.ensure_account` porque `characters.owner_id` tiene FK a
  `accounts.user_id`: la cuenta tiene que existir antes de guardar el primer personaje.
- `accounts/deps.py` todavía no lo importa ninguna ruta: es la pieza lista para el generador (solo la usan los tests).
- `character_sheet/` no lo importa nadie.

## Convenciones

| Convención | Ejemplo | Dónde se ve |
| --- | --- | --- |
| Rutas en español | `/personajes`, `/conjuros`, `/dotes`, `/cuenta` | Prefijos de los `APIRouter` |
| Claves JSON en inglés | `class_ids`, `used_today`, `casting_time` | Modelos `*Read`, `*Summary` |
| Parámetros de query: mixtos | `clase`, `nivel_max`, `categoria` en el catálogo; `name`, `cls`, `species` en personajes | Ver [Hallazgos](#hallazgos-de-la-revisión) |
| `tags` de OpenAPI en inglés | `accounts`, `characters`, `catalog` | `APIRouter(tags=…)` |
| Endpoints síncronos (`def`, no `async def`) | Todas las rutas | FastAPI los corre en su threadpool, así la sesión síncrona de SQLModel no bloquea el event loop |
| Errores con `HTTPException` y `detail` en español | `"Personaje no encontrado."` | Excepción: el 429 trae un objeto con `code` estable para que la web traduzca |
| Ajeno = 404, no 403 | `GET /personajes/{id}` de otro usuario | No se revela qué ids existen |
| Ids de dominio en inglés | `wizard`, `dwarf`, `evocation` | Payload, columnas, catálogo |
| Textos por idioma en JSONB | `{"es": …, "en": …, "pt": …}` | Catálogo, con fallback a `en` |
| Tiempos en UTC | `utc_now()`, `timestamptz` | Modelos; el cupo se corta a las 00:00 UTC |
| Cada función que escribe hace su `commit` | `ensure_account`, `consume_generation` | Las rutas no envuelven todo en una transacción |
| Comentarios y docstrings en español | — | Todo el código |

El listado completo de errores por endpoint está en la [referencia de endpoints](./endpoints.md).

## Hallazgos de la revisión

Inconsistencias encontradas al documentar (no se corrigieron: esta documentación describe el código como está).

- **`docs/database.md` está desactualizado**: dice que "las rutas todavía no tienen autenticación" y la tabla de
  `characters` no lista `owner_id`, `accounts` ni `generation_usage`. La fuente vigente es
  [cuentas y cupo](./accounts-and-quota.md) y [base y migraciones](./database-and-migrations.md).
- **Parámetros de query en dos idiomas**: el catálogo usa `clase`, `nivel_max` y `categoria`; `/personajes` usa
  `name`, `cls` y `species`.
- **OpenAPI incompleto**: ninguna ruta declara `responses=`, así que `/docs` solo muestra 200/201/204 y 422; los
  401, 403, 404, 429 y 503 no aparecen.
- **`GET /cuenta` escribe**: llama a `ensure_account`, que inserta la cuenta y hace `commit`.
- **Código sin uso en runtime**: `character_sheet/fields.py`, `schemas/monster.schema.json` y `accounts/deps.py`.
- Hay más detalle por módulo en la sección "Trampas" de cada página.

## Archivo → página donde se documenta

Todos los archivos trackeados de `apps/api` (`git ls-files apps/api`).

| Archivo | Página |
| --- | --- |
| `apps/api/.env.example` | [Configuración](./configuration.md) |
| `apps/api/.python-version` | [Configuración](./configuration.md) |
| `apps/api/accounts/__init__.py` | [Cuentas y cupo](./accounts-and-quota.md) |
| `apps/api/accounts/deps.py` | [Cuentas y cupo](./accounts-and-quota.md) |
| `apps/api/accounts/models.py` | [Cuentas y cupo](./accounts-and-quota.md) |
| `apps/api/accounts/quota.py` | [Cuentas y cupo](./accounts-and-quota.md) |
| `apps/api/accounts/routes.py` | [Cuentas y cupo](./accounts-and-quota.md) y [Endpoints](./endpoints.md) |
| `apps/api/alembic.ini` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/app.py` | Esta página |
| `apps/api/assets/hoja-dnd-2024.pdf` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/auth/__init__.py` | [Autenticación](./auth.md) |
| `apps/api/auth/deps.py` | [Autenticación](./auth.md) |
| `apps/api/auth/tokens.py` | [Autenticación](./auth.md) |
| `apps/api/catalog/__init__.py` | [Catálogo](./catalog.md) |
| `apps/api/catalog/models.py` | [Catálogo](./catalog.md) |
| `apps/api/catalog/routes.py` | [Catálogo](./catalog.md) y [Endpoints](./endpoints.md) |
| `apps/api/catalog/seed.py` | [Catálogo](./catalog.md) |
| `apps/api/character_sheet/__init__.py` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/character_sheet/fields.py` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/characters/__init__.py` | [Personajes](./characters.md) |
| `apps/api/characters/models.py` | [Personajes](./characters.md) |
| `apps/api/characters/routes.py` | [Personajes](./characters.md) y [Endpoints](./endpoints.md) |
| `apps/api/characters/summary.py` | [Personajes](./characters.md) |
| `apps/api/db.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/migrations/env.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/migrations/script.py.mako` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/migrations/versions/1bb82d9b330c_spells_and_feats.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/migrations/versions/8f0c7739b06d_accounts_and_usage.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/migrations/versions/d3d554a67878_create_characters.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/package.json` | [Configuración](./configuration.md) |
| `apps/api/payloads.py` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/pyproject.toml` | [Configuración](./configuration.md) |
| `apps/api/schemas/character.schema.json` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/schemas/monster.schema.json` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `apps/api/scripts/rehearse_migration.py` | [Base y migraciones](./database-and-migrations.md) |
| `apps/api/scripts/seed.py` | [Catálogo](./catalog.md) |
| `apps/api/seeds/feats.json` | [Catálogo](./catalog.md) |
| `apps/api/seeds/spells.json` | [Catálogo](./catalog.md) |
| `apps/api/settings.py` | [Configuración](./configuration.md) |
| `apps/api/tests/conftest.py` | [Tests](./testing.md) |
| `apps/api/tests/test_auth.py` | [Tests](./testing.md) y [Autenticación](./auth.md) |
| `apps/api/tests/test_catalog_api.py` | [Tests](./testing.md) |
| `apps/api/tests/test_characters_api.py` | [Tests](./testing.md) |
| `apps/api/tests/test_payloads.py` | [Tests](./testing.md) |
| `apps/api/tests/test_quota.py` | [Tests](./testing.md) |
| `apps/api/tests/test_summary.py` | [Tests](./testing.md) |
| `apps/api/uv.lock` | [Configuración](./configuration.md) (versiones en esta página) |
| `apps/api/vercel.json` | [Configuración](./configuration.md) |
