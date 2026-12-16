---
title: API de Compendios Infinitos (apps/api)
sidebar_label: Visión general
sidebar_position: 1
description: Qué hace el servicio FastAPI de apps/api, cómo arranca, cómo se organizan sus módulos y qué convenciones sigue.
---

`apps/api` es el servicio en Python del monorepo: un FastAPI con SQLModel sobre Postgres (Neon) que guarda los
personajes de cada usuario, **genera personajes con un LLM** (`POST /personajes/generar`), dibuja sus retratos, sirve
el catálogo de la SRD 5.2.1 (conjuros, dotes, Herbolario y Forja) junto con las tarjetas que escribe cada usuario,
arma la biblioteca y los links compartidos, busca «personajes parecidos» por vectores, verifica las sesiones de Neon
Auth y lleva los cupos (planillas por día, retratos por mes). Se despliega en Vercel como función serverless
(`vercel.json`, `framework: fastapi`) y lo llama solo el servidor de `apps/web` (Server Components, Server Actions y
route handlers), nunca el navegador.

:::note Qué todavía no existe
Las rutas de la hoja calculada (`/personajes/{id}/hoja`, `POST /personajes/hoja`, `POST /personajes/calcular`) que
describe la spec [characters-web-api](../specs/characters-web-api.md) no existen: la web calcula la hoja con
`@repo/rules`. Tampoco el motor de reglas en Python de [rules-engine-python](../specs/rules-engine-python.md).
:::

## Stack y versiones

Versiones fijadas en `apps/api/uv.lock` (las mínimas están en `pyproject.toml`; detalle en
[configuración](./configuration.md)).

| Pieza | Versión bloqueada | Para qué |
| --- | --- | --- |
| Python | 3.13 (`.python-version`, `requires-python = ">=3.13"`) | Runtime |
| FastAPI / Starlette | 0.165.1 / 1.10.0 | HTTP, inyección de dependencias, OpenAPI, SSE (`StreamingResponse`) |
| SQLModel / SQLAlchemy | 0.0.50 / 2.1.9 | Modelos de tabla y de API, ORM, `INSERT … ON CONFLICT` |
| psycopg (binary) | 3.3.9 | Driver de Postgres |
| pgvector | 0.5.1 | Columnas `vector(1536)` y distancia coseno (personajes parecidos, conjuros) |
| Alembic | 1.20.1 | Migraciones |
| PyJWT (`crypto`) / cryptography | 2.15.1 / 51.0.0 | Verificación de JWT EdDSA y cliente JWKS |
| jsonschema | 4.26.0 | Validación del payload contra `schemas/*.schema.json` |
| pydantic / pydantic-settings | 2.14.4 / 2.16.4 | Modelos y configuración desde el entorno |
| LangChain / langchain-openai | 1.5.2 / 1.8.7 | `create_agent` del generador, `ChatOpenAI` y `OpenAIEmbeddings` |
| LangGraph | 1.2.25 (vía LangChain) | El grafo del retrato (`portraits/graph.py`) |
| LangSmith | 0.16.12 (vía LangChain) | Trazas (`observability.py`) |
| tiktoken | 0.14.0 | Contar los tokens de los embeddings para el costo en LangSmith |
| Pillow | 13.0.0 | Lámina WebP y busto del retrato (`portraits/image.py`) |
| httpx / vercel-blob | 0.29.0 / 0.6.2 | Llamadas a Gemini y MAI; almacenamiento de retratos |
| uv | — | Entornos y lockfile (`uv sync --locked`) |

## Cómo arranca: `app.py`

`app.py` es el punto de entrada que encuentran `uvicorn app:app` (desarrollo) y Vercel (producción). Hace solo esto:

1. Crea `app = FastAPI(title="Compendios Infinitos API")`.
2. Registra once routers, en este orden: `accounts_router` (`/cuenta`), `characters_router` (`/personajes`),
   `generation_router` (`/personajes/generar`), `library_router` (`/biblioteca` y `/compartidos/{token}`),
   `spells_router` (`/conjuros`), `feats_router` (`/dotes`), `herbs_router` (`/herbolario`), `forge_router`
   (`/forja`), `shared_spells_router` (`/compartidos/{token}/conjuros/{id}`), `portraits_router`
   (`/personajes/{id}/retrato…`) y `shared_portraits_router` (`/compartidos/{token}/retrato`).
3. Define `GET /health`, que devuelve `{"status": "ok", "portraits": "<backend>"}` sin tocar la base ni la
   autenticación. `portraits` es `settings.portraits_backend` (`gemini`, `mai` o `mock`): los tests e2e de retratos
   lo miran para saltearse si no es `mock`.

`characters_router` y `generation_router` comparten el prefijo `/personajes`; como `generation_router` solo define
`POST /generar` y `characters_router` no tiene ningún `POST /{id}` de un solo segmento, no chocan.

No hay `lifespan`, middlewares, CORS ni manejadores de excepciones propios: no hace falta CORS porque el navegador
nunca llama a la API directo. La documentación interactiva que FastAPI genera sola queda en `/docs` (Swagger UI),
`/redoc` y `/openapi.json`.

Al importarse `app.py` se importa toda la cadena de módulos, y con ella `settings.py` (a través de `db.py`), que exige
`DATABASE_URL`. El engine se crea al importar, pero SQLAlchemy no abre conexiones hasta el primer pedido.

## Mapa de módulos

| Módulo | Qué contiene | Página |
| --- | --- | --- |
| `app.py` | La app FastAPI, los once routers y `/health` | Esta página |
| `settings.py` | `Settings` (pydantic-settings), `to_psycopg_url`, `API_DIR` | [Configuración](./configuration.md) |
| `db.py` | `engine`, `get_session`, `SessionDep`, `like_pattern` | [Base y migraciones](./database-and-migrations.md) |
| `payloads.py` | `load_schema`, `validation_errors` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `embedder.py` | `Embedder`, `OpenAIEmbedder`, `get_embedder`, `content_hash`, `EMBEDDING_DIMENSIONS` (1536) | [Embeddings y RAG](../ai/embeddings-and-rag.md) |
| `observability.py` | `ai_trace`, `flush_traces`: trazas en LangSmith, apagadas salvo `LANGSMITH_TRACING` + clave | [Observabilidad](../ai/observability.md) |
| `studio.py` + `langgraph.json` | Los grafos `character` y `portrait` para LangGraph Studio (solo desarrollo) | [Observabilidad](../ai/observability.md) |
| `auth/` | `TokenVerifier`, `AuthUser`, `CurrentUser`, `OptionalUser` | [Autenticación](./auth.md) |
| `accounts/` | `Account`, `GenerationUsage`, cupo diario, `GET /cuenta` | [Cuentas y cupo](./accounts-and-quota.md) |
| `agents/` | El generador: `POST /personajes/generar` (JSON o SSE), paso 1 (`character.py`), paso 2 (`choices.py`), tiradas, botín, proyección strict | [Endpoint de generación](../ai/generation-endpoint.md) |
| `characters/` | `Character`, `summarize`, CRUD, compartir, publicar, vectores y parecidos | [Personajes](./characters.md) |
| `catalog/` | Conjuros, dotes, Herbolario y Forja (SRD y tarjetas), favoritos, `catalog_for`, vectores de conjuros, seed | [Catálogo](./catalog.md) |
| `library/` | `GET /biblioteca` y `GET /compartidos/{token}`, con una `Source` por tipo | [Endpoints](./endpoints.md) |
| `portraits/` | Retratos: grafo LangGraph, proveedores Gemini/MAI/mock, cupo mensual, almacenamiento | [Retratos](./portraits.md) |
| `character_sheet/` | `FIELDS`: mapa de la hoja al PDF (generado, sin uso todavía) | [Esquemas y payloads](./schemas-and-payloads.md) |
| `schemas/` | `character.schema.json`, `monster.schema.json`, `loot-tables.json` (generados) | [Esquemas y payloads](./schemas-and-payloads.md) |
| `migrations/` | Entorno de Alembic y las doce migraciones | [Base y migraciones](./database-and-migrations.md) |
| `scripts/` | `seed.py`, `embed.py`, `rehearse_migration.py`, `srd/` | [Catálogo](./catalog.md) y [Base y migraciones](./database-and-migrations.md) |
| `seeds/` | `spells.json`, `feats.json`, `herbs.json`, `forge.json` | [Catálogo](./catalog.md) |
| `tests/` | pytest | [Tests](./testing.md) |

### Dependencias entre módulos

A nivel de paquete. Las flechas van de quien importa a lo importado; las punteadas son imports tardíos (dentro de una
función), que existen a propósito para que `auth` y `migrations/env.py` se puedan usar sin `DATABASE_URL`.

```mermaid
flowchart TD
  app["app.py"] --> accounts & characters & agents & library & catalog & portraits

  agents["agents/"] --> accounts["accounts/"]
  agents --> catalog["catalog/"]
  agents --> characters["characters/"]
  agents --> embedder["embedder.py"]
  agents --> observability["observability.py"]
  agents --> payloads["payloads.py"]

  characters --> accounts
  characters --> catalog
  characters --> portraits["portraits/"]
  characters --> embedder
  characters --> observability
  characters --> payloads

  catalog --> accounts
  catalog --> characters
  catalog --> embedder

  library["library/"] --> catalog
  library --> characters
  library --> portraits

  portraits --> accounts
  portraits --> catalog
  portraits --> characters
  portraits -->|"translation.py usa agents/models.py"| agents
  portraits --> observability

  accounts -->|"routes.py usa portraits/quota.py"| portraits
  accounts --> characters

  payloads --> schemas["schemas/*.json"]
  embedder --> settings["settings.py"]
  observability --> settings
  db["db.py"] --> settings
  auth["auth/"] -.-> settings

  envpy["migrations/env.py"] --> accounts & catalog & characters & portraits
  envpy -.-> settings
```

Cosas que conviene saber de este grafo:

- A nivel de paquete hay idas y vueltas (`characters` ↔ `catalog`, `characters` ↔ `portraits`, `accounts` ↔
  `portraits`), pero no ciclos entre **módulos**: `characters/models.py` no importa nada de los otros paquetes salvo
  `embedder.py` y `payloads.py`, y de ahí salen `utc_now` y `Locale`, que usan todos. Por eso `CharacterDetail` vive
  en `characters/routes.py` y `SimilarCharacter` en `characters/similar.py`, no en `characters/models.py`.
- `embedder.py` no importa ningún modelo: `characters/models.py` y `catalog/models.py` toman de ahí
  `EMBEDDING_DIMENSIONS`.
- `characters/routes.py` y `catalog/routes.py` importan `accounts.quota.ensure_account` porque `owner_id` tiene FK a
  `accounts.user_id`: la cuenta tiene que existir antes de guardar el primer personaje o la primera tarjeta.
- `agents/routes.py` llama a `accounts.deps.require_generation_quota` como función, no como dependencia (ver
  [cuentas y cupo](./accounts-and-quota.md)).
- `character_sheet/` no lo importa nadie.

## Convenciones

| Convención | Ejemplo | Dónde se ve |
| --- | --- | --- |
| Rutas en español | `/personajes`, `/conjuros`, `/herbolario`, `/forja`, `/biblioteca`, `/compartidos`, `/cuenta` | Prefijos de los `APIRouter` |
| Claves JSON en inglés | `class_ids`, `used_today`, `casting_time` | Modelos `*Read`, `*Summary` |
| Parámetros de query: mixtos | `clase`, `nivel_max`, `categoria`, `origen`, `limite` en el catálogo y `limite` en parecidos; `name`, `cls`, `species`, `limit`, `offset` en personajes; `kind`, `limit`, `offset` en la biblioteca | Ver [Hallazgos](#hallazgos-de-la-revisión) |
| `tags` de OpenAPI en inglés | `accounts`, `characters`, `generation`, `library`, `catalog`, `portraits` | `APIRouter(tags=…)` |
| Endpoints síncronos (`def`, no `async def`) | Todas las rutas salvo `POST /personajes/generar` | FastAPI los corre en su threadpool, así la sesión síncrona de SQLModel no bloquea el event loop. El generador es `async` (espera al modelo y hace streaming) y manda lo que toca la base a `run_in_threadpool` |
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

- **Parámetros de query en dos idiomas**: el catálogo usa `clase`, `nivel_max`, `categoria` y `limite`;
  `/personajes` usa `name`, `cls`, `species` y `limit`, pero `/personajes/{id}/parecidos` usa `limite`.
- **OpenAPI incompleto**: ninguna ruta declara `responses=`, así que `/docs` solo muestra 200/201/204 y 422; los
  401, 403, 404, 409, 429, 502 y 503 no aparecen.
- **`GET /cuenta` escribe**: llama a `ensure_account`, que inserta la cuenta y hace `commit`.
- **Código sin uso en runtime**: `character_sheet/fields.py` y `schemas/monster.schema.json`.
  `GenerationQuotaDep` (la versión como dependencia) tampoco la usa ninguna ruta, aunque la función
  `require_generation_quota` sí.
- Hay más detalle por módulo en la sección "Trampas" de cada página.

## Archivo → página donde se documenta

Por carpeta o archivo de `apps/api` (`git ls-files apps/api`). Listar cada archivo se volvía viejo con cada módulo
nuevo.

| Archivo o carpeta | Página |
| --- | --- |
| `.env.example`, `.python-version`, `package.json`, `pyproject.toml`, `uv.lock`, `vercel.json`, `settings.py` | [Configuración](./configuration.md) (versiones en esta página) |
| `app.py` | Esta página |
| `db.py`, `alembic.ini`, `migrations/`, `scripts/rehearse_migration.py` | [Base y migraciones](./database-and-migrations.md) |
| `payloads.py`, `schemas/`, `character_sheet/`, `assets/hoja-dnd-2024.pdf` | [Esquemas y payloads](./schemas-and-payloads.md) |
| `auth/` | [Autenticación](./auth.md) |
| `accounts/` | [Cuentas y cupo](./accounts-and-quota.md) |
| `characters/` | [Personajes](./characters.md) |
| `catalog/`, `seeds/`, `scripts/seed.py`, `scripts/srd/` | [Catálogo](./catalog.md) |
| `library/` | [Endpoints](./endpoints.md#get-biblioteca) |
| `portraits/` | [Retratos](./portraits.md) |
| `agents/` | [Endpoint de generación](../ai/generation-endpoint.md) y el resto de [`docs/ai/`](../ai/index.md) |
| `embedder.py`, `scripts/embed.py` | [Embeddings y RAG](../ai/embeddings-and-rag.md) |
| `observability.py`, `studio.py`, `langgraph.json` | [Observabilidad](../ai/observability.md) |
| `tests/` | [Tests](./testing.md) |
