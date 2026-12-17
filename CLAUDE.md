# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`apps/web/CLAUDE.md` agrega el aviso de Next 16: leer `node_modules/next/dist/docs/` antes de escribir código de Next.

## Qué es

Generador de personajes de D&D 2024 con IA. Monorepo Turborepo + pnpm: `apps/api` (FastAPI, Python 3.13 con uv; es
donde está el trabajo principal), `apps/web` (Next.js 16 + React 19 + Tailwind 4), `apps/docs` (Docusaurus que sirve
`docs/`) y paquetes compartidos en `packages/` (`rules`, `character-sheet`, `i18n`, `ui`, `eslint-config`). La
documentación (en español) está en `docs/`: `architecture/` (flujos de punta a punta), `api/` (módulos y
`endpoints.md`, la referencia de la API), `ai/` (pipeline LLM, reglas del modelo, vectores y RAG), `web/`,
`packages/`, `operations/` (CI/CD, entornos, migraciones) y `specs/`. El build de docs (`pnpm --filter docs build`)
falla con un enlace o un ancla rotos.

## Comandos

Requisitos: Node 24+, pnpm 11 (`corepack enable`), Python 3.13 + uv. Dev local en Windows/PowerShell.

| Comando                                                                                | Qué hace                                                                                                 |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `pnpm dev:all`                                                                         | Libera :3000/:8000, crea `apps/web/.env.local` si falta y levanta web + API (`scripts/dev.ps1`)          |
| `pnpm dev` / `pnpm dev --filter web` / `pnpm --filter @repo/api dev`                   | Todo, solo web, solo API (uvicorn :8000, `/docs` = Swagger)                                              |
| `pnpm lint` · `pnpm check-types` · `pnpm test` · `pnpm build`                          | Vía turbo. Lint (JS y TS, typescript-eslint sin tipos) con `--max-warnings 0`. `test` = Vitest + pytest  |
| `pnpm --filter @repo/api test`                                                         | pytest. Los tests con base se saltean sin `TEST_DATABASE_URL`                                            |
| `pnpm --filter web e2e`                                                                | Playwright (levanta `next dev` en :3100 con `GENERATOR=mock`; necesita la API corriendo y Neon Auth)     |
| `pnpm --filter @repo/api db:migrate` · `db:revision "msg"` · `db:rehearse` · `db:seed` | Alembic upgrade, autogenerar (revisar a mano), ensayar en un branch efímero de Neon, cargar catálogo SRD |
| `pnpm --filter @repo/api db:embed`                                                     | Vectores de personajes y conjuros SRD que faltan o quedaron viejos (idempotente; después de `db:seed`)   |
| `pnpm --filter @repo/api studio`                                                       | LangGraph Studio con los grafos `character` y `portrait` (`langgraph.json` → `studio.py`)                |
| `pnpm --filter @repo/rules schema`                                                     | Regenera `apps/api/schemas/*.json` desde TypeScript (ver abajo)                                          |
| `pnpm --filter @repo/character-sheet gen`                                              | Regenera los campos de la hoja (TS, JSON Schema y `apps/api/character_sheet/fields.py`)                  |
| `pnpm --filter docs dev`                                                               | Sitio de docs en :3200                                                                                   |

Un test suelto:

- API: `cd apps/api; uv run pytest tests/test_loot.py -k nombre`
- Paquete: `pnpm --filter @repo/rules exec vitest run src/loot.test.ts`
- E2E: `pnpm --filter web exec playwright test e2e/forge.spec.ts`

`db:seed` se niega a correr fuera del branch `dev` de Neon salvo con `--force`.

## Arquitectura

### Flujo web → API

- **El navegador nunca habla con la API.** Solo el servidor de Next (Server Components, Server Actions y los route
  handlers de `app/api/`) llama a FastAPI con `apiFetch` (`apps/web/lib/api.ts`), que agrega el JWT de Neon Auth como
  `Bearer`. `API_URL` es solo del servidor.
- La API verifica el JWT (EdDSA contra el JWKS de `NEON_AUTH_BASE_URL`, `apps/api/auth/tokens.py`). Web y API tienen
  que usar el **mismo** Neon Auth o todo da 401.
- Las rutas de la API están en español (`/personajes`, `/conjuros`, `/dotes`, `/biblioteca`, `/compartidos/{token}`);
  las claves JSON e ids, en inglés. Routers registrados en `apps/api/app.py`.

### Un esquema, dos lenguajes

- `packages/rules` (motor de reglas D&D 2024 en TS) es la fuente del JSON Schema del personaje y de las tablas de
  botín. Los tests `schema.test.ts`/`loot.test.ts` comparan con snapshots en `apps/api/schemas/`
  (`character.schema.json`, `monster.schema.json`, `loot-tables.json`); `pnpm --filter @repo/rules schema` los
  actualiza. **Si cambiás tipos del payload en `rules`, regenerá y commiteá los JSON**: la API valida contra ellos
  (`apps/api/payloads.py`) lo que guarda y lo que devuelve el LLM.
- La base guarda solo un payload compacto de _decisiones_ (`v`, `name`, `species`, `cls`, `lvl`, `abilities`…). Todo
  lo derivable (CA, PV, CD) lo calcula el motor de reglas al leer; nunca lo genera el modelo.
- `packages/character-sheet` genera sus campos desde `source/dnd-2024-sheet.map.json` (+ `source/i18n/`); un test
  falla si lo commiteado no coincide con lo generado.

### Pipeline de generación (`apps/api/agents/`)

`POST /personajes/generar`, JSON o SSE (`Accept: text/event-stream`, eventos `stage` / `partial` / `done` / `error`):

1. Sesión, body y cupo diario. El cupo se cobra **en el handler, no en una dependencia** (FastAPI resuelve
   dependencias antes de validar el body, y un 422 costaría una planilla). Cupo atómico con
   `INSERT … ON CONFLICT … WHERE count < limit` (`accounts/quota.py`).
2. Paso 1 (`character.py`): `create_agent` sin tools, `ProviderStrategy(strict=True)` con una _proyección_ del schema
   apta para el modo strict de OpenAI (`schemas.py`), y después validación contra el schema completo.
3. El código tira los dados con semilla y reemplaza las abilities del modelo (el modelo solo ordena); el botín sale de
   tablas d100 con su propio stream de RNG (`loot.py`).
4. Paso 2 (`choices.py`): conjuros y dotes **por id entero**, de un `enum` armado desde la base con las tablas de
   clase SRD (`progression.py`). Si no hay nada que elegir, no se llama al modelo; si falla, se devuelve el personaje
   sin conjuros. Antes de preguntar, `related_spells` embebe la historia (una llamada, tope 5 s) y lista primero los
   conjuros más cercanos de cada casillero según `spell_embeddings`, con una línea de descripción; el `enum` no
   cambia y cualquier falla deja el mensaje como sin RAG. Medido en 45 corridas: no hace las elecciones más temáticas
   y alarga el mensaje ~65 %; apagarlo está pendiente de decisión (`docs/ai/embeddings-and-rag.md`).

- `partial.py` emite snapshots completos (no deltas) solo con claves terminadas.
- Política de reintentos: errores temporales una vez (middleware), JSON inválido un intento más, **rechazos nunca**;
  reintentos del SDK apagados. Presupuesto total 80 s (la web corta a 90 s). Fallos se reembolsan con tope diario;
  una desconexión del cliente cancela y no se reembolsa.
- `models.py`: subclase de `ChatOpenAI` que limpia el mensaje extra `commentary` antes de parsear.
- La web consume el stream en `app/[lang]/characters/stream.ts` (contrato en `contract.ts`). Con `GENERATOR=mock`
  usa el generador falso y no gasta tokens ni cupo.

### Otros módulos de la API

- `catalog/`: SRD (338 conjuros, 17 dotes, 332 criaturas (330 de la SRD y 2 de «Compendios») en `/bestiario`), Forja
  y Herbolario desde `seeds/*.json`, cartas de usuario (tope 500 por tipo), comunidad y favoritos. Ids estables entre
  rebuilds del seed. El pipeline PDF SRD → seed está en `scripts/srd/` (ver su README). `catalog/embeddings.py`:
  vectores de los conjuros de la SRD (`spell_embeddings`, sin índice HNSW; las cartas de usuario no se embeben).
- `characters/`: CRUD, links para compartir y «personajes parecidos» con embeddings (`character_embeddings`, HNSW).
- `embedder.py`: embedder común (`text-embedding-3-small`, siempre 1536 dims, misma `OPENAI_API_KEY`). Cada vector
  guarda hash del texto y modelo: cambiar `EMBEDDING_MODEL` pide correr `db:embed`, no una migración.
- `portraits/`: retratos con un grafo LangGraph (`graph.py`); backend `gemini` | `mai` | `mock` (`PORTRAITS_BACKEND`),
  cupo mensual aparte, imágenes en disco (`PORTRAIT_STORAGE_DIR`, solo dev) o Vercel Blob.
- `observability.py`: trazas en LangSmith, apagadas salvo `LANGSMITH_TRACING` + clave.
- `settings.py` lee `apps/api/.env` (pydantic-settings, no exporta a `os.environ`) y reescribe las URLs de Neon al
  driver psycopg 3. Alembic usa `DATABASE_URL_UNPOOLED`.

### Web (`apps/web`)

- i18n sin librerías (contrato en `docs/i18n.md`): `es` (default), `en`, `pt`. Las carpetas de `app/[lang]/` usan el
  segmento canónico en inglés; la URL pública es la traducida (`/es/personajes`). `proxy.ts` (el middleware de
  Next 16) redirige/reescribe con las funciones de `@repo/i18n`. Textos de UI en `app/[lang]/dictionaries/*.json`.
  **No poner segmentos dinámicos en el primer nivel de `[lang]`**: rompen la precarga de las URLs traducidas.
- Los tomos (personajes, arcana, dotes, forja, herbolario, bestiario) comparten piezas de `app/[lang]/_compendium/`.

## Tests

- pytest: con `TEST_DATABASE_URL` (branch `test` de Neon) la sesión migra a `head` y **cada test corre en una
  transacción que se deshace**; los `commit` de las rutas son savepoints. El fixture `client` reemplaza auth, sesión
  y embedder (`tests/conftest.py`). Ningún test llama a un modelo ni manda trazas.
- Playwright: el proyecto `setup` crea una cuenta en Neon Auth y guarda la sesión en `e2e/.auth/user.json`. La spec de
  retratos necesita la API con `PORTRAITS_BACKEND=mock` (`/health` lo informa). E2E no corre en CI todavía.
- Antes de dar un cambio por terminado: skill `verify-change` (de usuario, en `~/.claude/skills/`; la tabla de este
  repo está en `references/projects/compendios-infinitos.md`). Elige y corre los chequeos según los archivos tocados.

## CI y deploy

- `ci.yml`: turbo `lint check-types test build` sin la API + `uv run pytest` (sin base). `neon-preview.yml`: en PRs
  que tocan `apps/api/**`, branch `preview/pr-N`, migra y corre pytest contra él. `migrate-production.yml`: al
  mergear migraciones, seeds o el código de embeddings, `alembic upgrade head` + seed + `scripts/embed.py` en Neon
  `main` (el último paso se saltea si el environment `production` no tiene `OPENAI_API_KEY`).
- Deploy por la integración de Git de Vercel (`compendios-web`, `compendios-api`), en paralelo con la migración:
  **toda migración tiene que ser expand/contract**. Las previews de la web llaman a la API de producción.
- `main` protegida: solo PR con squash y checks verdes.
