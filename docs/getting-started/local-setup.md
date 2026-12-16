---
title: Entorno local
sidebar_label: Entorno local
sidebar_position: 2
description: Cómo instalar, configurar y levantar la web y la API en tu máquina, con la primera cuenta y los problemas más comunes.
---

Esta página te lleva de un clon vacío a la web y la API corriendo, con una cuenta creada y un personaje guardado en
tu base. Si algo falla, mirá [Problemas comunes](#problemas-comunes) al final.

## Requisitos

| Herramienta | Versión | Por qué |
| --- | --- | --- |
| Node.js | 24 o más (`engines.node` en `package.json`) | Web y paquetes de TypeScript |
| pnpm | 11 (`packageManager: pnpm@11.25.0`) | Workspaces. Con `corepack enable` se usa la versión fijada |
| Python | 3.13 o más (`apps/api/.python-version`, `requires-python` en `pyproject.toml`) | La API |
| uv | Cualquier versión reciente | Entorno virtual y dependencias de Python (`apps/api/uv.lock`) |
| PowerShell 7 (`pwsh`) | Opcional | Solo para `pnpm dev:all` (`scripts/dev.ps1`). Sin él, usá `pnpm dev` |
| Postgres | Neon (branches `dev` y `test`) o cualquier Postgres 16+ | La base de la API |
| Cuenta de Neon | Opcional | Neon Auth para ingresar, y `NEON_API_KEY` para `pnpm db:rehearse` |

:::tip
Sin Neon Auth configurado podés navegar el sitio y ver la hoja en blanco, pero no podés ingresar, generar ni guardar:
esas tres cosas piden sesión.
:::

## 1. Clonar e instalar

```sh
git clone https://github.com/damiantriebl/compendiosinfinitos.git
cd compendiosinfinitos
corepack enable        # usa el pnpm fijado en package.json
pnpm install           # todos los workspaces de Node
cd apps/api && uv sync && cd ../..   # crea apps/api/.venv con las dependencias (incluye el grupo dev)
```

`uv sync` instala también el grupo `dev` de `pyproject.toml` (`pytest`, `httpx`, `uvicorn`, `pypdf` y
`langgraph-cli`), que hace falta para levantar la API en local, correr los tests y abrir LangGraph Studio. En Vercel se instala sin él (`uv sync --locked --no-dev`, en
`apps/api/vercel.json`).

## 2. Variables de entorno

Ningún archivo de variables se commitea (`.gitignore` ignora `.env` y `.env*.local`; `apps/web/.gitignore`, todo
`.env*` salvo `.env.example`). Los dos `.env.example` (`apps/api` y `apps/web`) sí se commitean: tienen los nombres, sin valores reales.

### API: `apps/api/.env`

Copiá `apps/api/.env.example` a `apps/api/.env` y completalo. `settings.py` (clase `Settings`, con
`pydantic-settings`) lo lee al importarse. `pydantic-settings` no exporta el `.env` a `os.environ`: por eso hasta las
variables con nombre de LangSmith se leen en `Settings` y se le pasan al SDK a mano.

Esta tabla tiene lo mínimo para levantar todo en local. La lista completa, con cada valor por defecto y quién la
usa, está en [Configuración de la API](../api/configuration.md).

| Variable | Obligatoria | Valor en local | La usa |
| --- | --- | --- | --- |
| `DATABASE_URL` | Sí | Branch `dev` **con pooler** (host con `-pooler`) | `db.py` (`engine`), la app y `scripts/seed.py` |
| `DATABASE_URL_UNPOOLED` | Recomendada | Branch `dev` **directa** (host sin `-pooler`) | Alembic (`settings.migration_url`, en `migrations/env.py`) |
| `TEST_DATABASE_URL` | No | Branch `test` directa | pytest (`tests/conftest.py`). Sin ella, los tests con base se saltean |
| `NEON_AUTH_BASE_URL` | Para todo lo que pide sesión | URL de Neon Auth del branch `dev` (`https://ep-….neonauth…/neondb/auth`) | `auth/deps.py`: baja el JWKS y fija `iss`/`aud`. Sin ella, las rutas con sesión responden 503 |
| `FREE_DAILY_GENERATIONS` | No (3) | — | `accounts/quota.py` (`daily_limit`) |
| `PRO_DAILY_GENERATIONS` | No (50) | — | `accounts/quota.py` (`daily_limit`) |
| `DAILY_GENERATION_REFUNDS` | No (3) | — | `accounts/deps.py` (`GenerationQuota.refund`): generaciones fallidas que se devuelven por día |
| `OPENAI_API_KEY` | Para generar personajes | platform.openai.com → API keys | `agents/models.py`. Sin ella, `POST /personajes/generar` responde 503 (sin gastar cupo) |
| `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS` | No (`gpt-6-luna`, `low`, `16000`) | — | `agents/models.py` |
| `EMBEDDING_MODEL` | No (`text-embedding-3-small`) | — | `embedder.py`, con la misma `OPENAI_API_KEY`. Sin clave, guardar no calcula el vector y no hay «personajes parecidos». Si lo cambiás, corré `db:embed` |
| `PORTRAITS_BACKEND` | No (`gemini`) | `mock` para probar sin gastar | `portraits/deps.py` (`get_provider`): `gemini`, `mai` o `mock` (una lámina fija, sin llamar a nadie) |
| `GEMINI_API_KEY` | Para retratos con `gemini` | aistudio.google.com, con facturación activa | `portraits/deps.py`. Sin ella, `POST /personajes/{id}/retrato` responde 503 antes de reservar cupo |
| `PORTRAIT_STORAGE_DIR` | En local, sí | `.portraits` (relativa a `apps/api`) | `portraits/deps.py` (`get_storage`). Sin ella, las imágenes van a Vercel Blob (y fuera de Vercel hace falta `BLOB_READ_WRITE_TOKEN`) |
| `LANGSMITH_TRACING`, `LANGSMITH_API_KEY` | No | `true` y tu clave de smith.langchain.com | `observability.py`: las trazas se activan solo con las dos |
| `NEON_API_KEY` | No | Consola de Neon → Account settings → API keys | `scripts/rehearse_migration.py` |
| `NEON_PROJECT_ID` | No | `rapid-grass-60597969` por defecto | `scripts/rehearse_migration.py` |

Las demás son opcionales: el resto de LangSmith (`LANGSMITH_ENDPOINT`, `LANGSMITH_AGENT_ID` y
`LANGSMITH_AGENT_ENVIRONMENT`, que van juntas, y `LANGSMITH_PROJECT`), las de Gemini (`GEMINI_IMAGE_MODEL`,
`GEMINI_REFERENCES`), las de MAI (`MAI_ENDPOINT`, `MAI_API_KEY`, `MAI_DEPLOYMENT`, con `PORTRAITS_BACKEND=mai`),
`PORTRAIT_REFERENCES`, `BLOB_READ_WRITE_TOKEN` y el cupo mensual de retratos (`MONTHLY_PORTRAITS`, 100, y
`MONTHLY_PORTRAIT_REFUNDS`, 10). Están explicadas en [Configuración de la API](../api/configuration.md).

Los connection strings de Neon (`postgresql://…`) se pegan tal cual: `to_psycopg_url` en `settings.py` les cambia el
esquema a `postgresql+psycopg://`. Por qué hay dos URLs (con y sin pooler) está explicado en
[Base de datos](../database.md).

:::warning
`DATABASE_URL` es obligatoria: sin ella, importar `settings` falla con un error de validación de Pydantic y uvicorn no
arranca. Los tests la rellenan solos (`tests/conftest.py` pone una URL de mentira si falta).
:::

### Web: `apps/web/.env.local`

| Variable | Valor en local | La usa |
| --- | --- | --- |
| `API_URL` | `http://127.0.0.1:8000` | `lib/api.ts` (`apiFetch`). Solo el servidor de Next la lee |
| `NEON_AUTH_BASE_URL` | La **misma** URL de Neon Auth que pusiste en `apps/api/.env` | `lib/auth/server.ts` (`getAuth`, `getApiToken`, `getSessionUser`) |
| `NEON_AUTH_COOKIE_SECRET` | Un secreto de 32 caracteres o más: `openssl rand -base64 32` | `lib/auth/server.ts`: firma la cookie de caché de sesión |

```sh
# apps/web/.env.local
API_URL=http://127.0.0.1:8000
NEON_AUTH_BASE_URL=https://ep-XXXX.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth
NEON_AUTH_COOKIE_SECRET=<salida de openssl rand -base64 32>
```

:::danger La web y la API tienen que usar el mismo Neon Auth
La API acepta un JWT solo si su `iss` y su `aud` coinciden con el origin de **su** `NEON_AUTH_BASE_URL`
(`auth/tokens.py`, `TokenVerifier`). Si la web pide el token a un Auth y la API valida contra otro, todo responde 401.
:::

Copiá `apps/web/.env.example` a `apps/web/.env.local` y completá las dos variables de Neon Auth. `pnpm dev:all` hace
la copia si `.env.local` no existe, pero las de Neon Auth quedan vacías: las tenés que completar vos.

`GENERATOR=mock` (opcional) usa el generador falso de `characters/mock.ts` en lugar de la API: no gasta tokens ni
cupo. Los tests de Playwright lo activan solos (`playwright.config.ts`).

## 3. Preparar la base

```sh
pnpm --filter @repo/api db:migrate   # alembic upgrade head contra DATABASE_URL_UNPOOLED
pnpm --filter @repo/api db:seed      # catálogo: conjuros, dotes, Herbolario y Forja (upsert idempotente)
pnpm --filter @repo/api db:embed     # opcional: vectores de personajes y conjuros (necesita OPENAI_API_KEY)
```

`db:seed` carga `seeds/spells.json`, `feats.json`, `herbs.json` y `forge.json` (`catalog/seed.py`). Es un upsert por
id: correrlo dos veces deja las mismas filas.

`db:embed` es opcional: calcula con OpenAI los vectores de los personajes (para «personajes parecidos») y de los
conjuros de la SRD recién sembrados. Solo pide los que faltan o quedaron viejos, así que se puede correr cuantas veces
haga falta. Sin él, la app funciona igual, pero no sugiere personajes parecidos para lo que se guardó sin vector y
el paso de conjuros del generador no puede poner primero los conjuros afines a la historia.

`scripts/seed.py` compara el host de `DATABASE_URL` con el endpoint del branch `dev` (`DEV_ENDPOINT`) y se niega a
correr si no coincide. Con una base propia, agregá `--force`: `pnpm --filter @repo/api db:seed --force`.

## 4. Levantar todo

### Con `pnpm dev:all` (recomendado en Windows)

`pnpm dev:all` corre `pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/dev.ps1`. El script:

1. **Libera los puertos 3000 y 8000.** Busca procesos escuchando ahí (`Get-NetTCPConnection`). Si la línea de comando
   del proceso contiene la ruta del repo, es un proceso viejo del proyecto y lo mata. Si es otro programa, avisa y sale
   con código 1.
2. **Crea `apps/web/.env.local`** copiando `apps/web/.env.example` si no existe.
3. **Instala dependencias si faltan:** `pnpm install` si no hay `node_modules` en la raíz, y `uv sync` si no existe
   `apps/api/.venv`.
4. **Levanta todo con turbo:** `pnpm exec turbo run dev --ui=stream`. Usa `--ui=stream` porque la TUI de turbo se
   cae (código `0xC0000409`) cuando se anida pnpm → pwsh → pnpm.

### Con `pnpm dev` o cada app por separado

| Comando | Qué levanta |
| --- | --- |
| `pnpm dev` | `turbo run dev` en todos los workspaces que tengan `dev`: web, API y el sitio de docs (`:3200`) |
| `pnpm dev --filter web` | Solo la web (`next dev --port 3000`) |
| `pnpm --filter @repo/api dev` | Solo la API (`uv run uvicorn app:app --reload --port 8000`) |

### Puertos

| URL | Qué es |
| --- | --- |
| `http://localhost:3000` | La web. Redirige al idioma del navegador (`/es`, `/en` o `/pt`) |
| `http://127.0.0.1:8000` | La API |
| `http://127.0.0.1:8000/docs` | Documentación interactiva de FastAPI (Swagger) |
| `http://127.0.0.1:8000/health` | `{"status": "ok", "portraits": "<backend>"}`: la API está viva (no toca la base) y con qué backend dibuja retratos |
| `http://localhost:3100` | El `next dev` que levanta Playwright para los e2e (`playwright.config.ts`) |

## 5. Tu primer usuario

1. Abrí `http://localhost:3000/es/ingresar` (o `/en/sign-in`, `/pt/entrar`).
2. Escribí un email y una contraseña de 8 caracteres o más. El nombre es opcional: si lo dejás vacío se usa lo que
   está antes de la `@`.
3. Tocá **Crear cuenta**. La Server Action `authenticate` (`sign-in/actions.ts`) llama a `signUpWithEmail`, Neon Auth
   crea el usuario en el esquema `neon_auth` del branch y deja las cookies de sesión. La página se recarga entera y
   el header pasa a decir **Mi cuenta**.
4. Andá a `/es/personajes`, escribí algo en la hoja (por ejemplo, el nombre) y tocá **Guardar**. Es el primer pedido
   autenticado a la API: `ensure_account` crea tu fila en `accounts` con plan `free` y el personaje queda guardado
   con tu `owner_id`.

El flujo completo, paso por paso, está en [Autenticación](../architecture/flow-auth.md) y
[Guardar un personaje](../architecture/flow-save-character.md).

Para probar el plan Pro en `dev`, cambiá la fila a mano (los cobros todavía no existen):

```sql
UPDATE accounts SET plan = 'pro', plan_expires_at = NULL WHERE user_id = '<tu sub de Neon Auth>';
```

## 6. Correr los tests

```sh
pnpm test                       # Vitest en los paquetes y pytest en la API (vía turbo)
pnpm --filter @repo/api test    # solo pytest
pnpm --filter web e2e           # Playwright (ver la advertencia de abajo)
```

Los e2e (`apps/web/e2e/`) levantan su propio `next dev` en el puerto 3100 y necesitan la API corriendo en el 8000 y
Neon Auth configurado en la web: el proyecto `setup` (`e2e/auth.setup.ts`) crea una cuenta nueva y guarda la sesión
en `e2e/.auth/user.json` para el resto de los tests. El detalle de cada comando está en [Comandos](./commands.md).

## Problemas comunes

### "Another next dev server is already running in this directory"

Next 16 no permite dos `next dev` en la misma carpeta. Pasa sobre todo con Playwright: su `webServer` corre
`pnpm exec next dev --port 3100` dentro de `apps/web`, y si ya tenés `pnpm dev` levantado en el 3000, el segundo
server se niega a arrancar. `reuseExistingServer: true` solo reutiliza un server que ya esté en el **3100**.

Dos salidas:

- Pará la web del 3000 antes de correr los e2e (la API puede seguir levantada).
- O levantá vos la web en el 3100 (`pnpm --filter web exec next dev --port 3100`) y Playwright la reutiliza.

### El disco se llenó y `.next` quedó corrupto

Si el disco se llena mientras Next escribe su caché, `apps/web/.next` puede quedar a medio escribir. Los síntomas son
errores raros al compilar o al servir páginas que antes andaban (manifiestos que no se pueden leer, módulos que
"no existen"). Pará el server, liberá espacio, borrá `apps/web/.next` entero y volvé a levantar. No se pierde nada:
es caché.

### La API corre con código viejo

`uvicorn --reload` recarga cuando cambia un archivo, pero un proceso huérfano de una sesión anterior puede seguir
ocupando el puerto 8000 con el código de antes (por ejemplo, si cerraste la terminal sin cortar el server). Señales:
una ruta nueva no aparece en `/docs`, o un cambio no tiene efecto. También puede pasar que `pnpm dev` ni arranque la
API y falle con `[WinError 10013] Intento de acceso a un socket no permitido por sus permisos de acceso`: en Windows,
uvicorn toma el puerto en modo exclusivo y el segundo intento recibe 10013 en vez del "address in use" esperable. No
es un problema de permisos ni de firewall: es el mismo huérfano.

- `pnpm dev:all` lo resuelve solo: mata los procesos del proyecto que ocupan el 3000 y el 8000.
- A mano, en PowerShell: `Get-NetTCPConnection -LocalPort 8000 -State Listen` te da el `OwningProcess`, y
  `Stop-Process -Id <pid>` lo corta.

### "Puerto 3000 ocupado por otro programa"

`scripts/dev.ps1` no mata procesos ajenos al repo. Cerrá ese programa (el mensaje dice el PID y el nombre) y volvé a
correr `pnpm dev:all`.

### La TUI de turbo se cae con `0xC0000409`

Pasa en Windows al anidar pnpm → pwsh → pnpm. Usá `pnpm dev:all` (ya pasa `--ui=stream`) o agregá `--ui=stream` vos.

### No puedo ingresar: "No pudimos iniciar la sesión"

`authenticate` muestra ese mensaje cuando el SDK tira una excepción. La causa más común en local es que falte
`NEON_AUTH_BASE_URL` o `NEON_AUTH_COOKIE_SECRET` en `apps/web/.env.local`: `requireEnv` tira
`Falta NEON_AUTH_BASE_URL: ver docs/deployment.md.` y lo vas a ver en la consola del server de Next. Usá
`http://localhost:3000`: `localhost` es el origen que Neon Auth permite por defecto. Desde otro dominio, Neon Auth
responde `Invalid origin` hasta que lo agregues en sus dominios confiables.

### "Iniciá sesión para guardar y generar personajes" con la sesión iniciada

La web no consiguió un JWT o la API lo rechazó (401):

- **Web y API con distinto Neon Auth.** Revisá que `NEON_AUTH_BASE_URL` sea la misma en `apps/web/.env.local` y en
  `apps/api/.env`.
- **La sesión venció.** `getApiToken` devuelve `null` si `GET <NEON_AUTH_BASE_URL>/token` no responde 2xx. Volvé a
  ingresar.

### La API responde 503 "La autenticación no está configurada."

Falta `NEON_AUTH_BASE_URL` en `apps/api/.env`. `get_token_verifier` (`auth/deps.py`) corta todas las rutas con sesión
con ese 503, incluso antes de mirar el token.

### "El compendio no responde. Probá de nuevo en un rato."

`apiFetch` tiró `ApiUnreachable`: falta `API_URL`, la API no está levantada o tardó más de 15 segundos (90 al
generar; el branch de Neon puede tardar en despertar la primera vez). Al generar, también es un 503 de la API: falta
`OPENAI_API_KEY` en `apps/api/.env`. También aparece si Neon Auth no responde al pedir el JWT
(`AuthUnreachable`).

### El seed se niega a correr

`La URL apunta a …, no a dev (ep-orange-cell-b6iqinht). Usá --force si es a propósito.` Es a propósito: sin `--force`, el
seed corre únicamente contra `dev`. Con otra base, `pnpm --filter @repo/api db:seed --force`.

### pytest saltea casi todo

Falta `TEST_DATABASE_URL`. Sin ella, el fixture `engine` de `tests/conftest.py` hace `pytest.skip` y solo corren los
tests que no tocan la base: archivos enteros como `test_auth.py`, `test_character.py`, `test_choices.py`,
`test_loot.py`, `test_partial.py`, `test_payloads.py` o `test_summary.py`, y las funciones puras de los demás (por
ejemplo, las de `test_quota.py` y `test_portraits.py`).

### `pwsh` no se reconoce como comando

`pnpm dev:all` necesita PowerShell 7. Instalalo o usá `pnpm dev`, que hace lo mismo salvo liberar puertos y crear el
`.env.local`.
