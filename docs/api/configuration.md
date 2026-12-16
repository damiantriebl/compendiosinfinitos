---
title: Configuración de la API (settings.py)
sidebar_label: Configuración
sidebar_position: 7
description: Todas las variables de entorno de apps/api, con su default, para qué sirven y por qué; cómo las lee pydantic-settings, la reescritura de URLs de Neon y la validación de LangSmith.
---

`apps/api/settings.py` define `Settings` (pydantic-settings) y crea una única instancia, `settings`, al importarse.
Lee las variables del entorno del proceso y de `apps/api/.env`. Todo el código de la API importa `settings` de ahí;
nadie lee `os.environ` directamente para su configuración.

## Cómo se usa

```powershell
Copy-Item apps/api/.env.example apps/api/.env   # y completar los connection strings de Neon
```

```python
from settings import settings

if settings.openai_api_key is None:
    ...  # POST /personajes/generar responde 503
```

En Vercel las variables se cargan en el proyecto `compendios-api` (ver [ambientes](../operations/environments.md)). Las
que faltan en local se completan con el default de esta página.

## El flujo paso a paso

```mermaid
flowchart LR
  ENV["Entorno del proceso<br/>(Vercel, CI, shell)"] --> S
  DOT["apps/api/.env"] --> S
  S["Settings()"] --> V1["_blank_key_is_missing<br/>'' → None"]
  V1 --> V2["_use_psycopg<br/>postgresql:// → postgresql+psycopg://"]
  V2 --> V3["_agent_needs_both<br/>LANGSMITH_AGENT_ID + ENVIRONMENT"]
  V3 --> OBJ["settings"]
  OBJ --> DB["db.py → engine"]
  OBJ --> MIG["migrations/env.py → migration_url"]
  OBJ --> CL["Clientes: OpenAI, Gemini, MAI,<br/>LangSmith, Vercel Blob (clave explícita)"]
```

1. **Lectura**: `SettingsConfigDict(env_file=API_DIR / ".env", extra="ignore")`. Una variable del entorno le gana al
   `.env`; los nombres no distinguen mayúsculas (`OPENAI_API_KEY` → `openai_api_key`). `extra="ignore"` deja convivir
   en el mismo `.env` variables que no son de `Settings` (`TEST_DATABASE_URL`, `NEON_API_KEY`).
2. **Vacías = ausentes**: `_blank_key_is_missing` convierte `""` en `None` para las claves opcionales. `.env.example`
   trae `OPENAI_API_KEY=` vacía, y eso tiene que comportarse igual que no tenerla (503, no un 401 de OpenAI).
3. **URLs de Neon**: `_use_psycopg` pasa `DATABASE_URL` y `DATABASE_URL_UNPOOLED` por `to_psycopg_url`, que cambia
   `postgresql://` o `postgres://` por `postgresql+psycopg://`. Así el string de la consola de Neon se pega tal cual.
4. **LangSmith**: `_agent_needs_both` exige `LANGSMITH_AGENT_ID` y `LANGSMITH_AGENT_ENVIRONMENT` juntas y valida el
   formato del id con `langsmith.agent_address`.
5. **Uso**: `db.py` crea el `engine` con `database_url`; `migrations/env.py` usa `migration_url`; cada módulo arma su
   cliente pasándole la clave explícita (abajo, «Por qué así»).

Si falta `DATABASE_URL`, `Settings()` lanza un error de validación al importarse y la API no arranca. Es la única
variable obligatoria.

## Variables

### Base de datos y autenticación

| Variable | Default | Para qué |
| --- | --- | --- |
| `DATABASE_URL` | **obligatoria** | Neon **con pooler** (host con `-pooler`). La usa la app (`db.py`). |
| `DATABASE_URL_UNPOOLED` | `None` | Neon **directa**. La usa Alembic (`migration_url`); si falta, cae en `DATABASE_URL`. |
| `NEON_AUTH_BASE_URL` | `None` | Neon Auth del **mismo branch** que la base. `auth/deps.py` baja de ahí el JWKS. Sin ella (o si no es una URL absoluta), las rutas con sesión responden 503 «La autenticación no está configurada.» |

### Cupos

| Variable | Default | Para qué |
| --- | --- | --- |
| `FREE_DAILY_GENERATIONS` | `3` | Planillas generadas por día (UTC) en el plan `free` (`accounts/quota.py`). |
| `PRO_DAILY_GENERATIONS` | `50` | Lo mismo para `pro`. `root` no tiene tope. |
| `DAILY_GENERATION_REFUNDS` | `3` | Generaciones fallidas que se devuelven por usuario y día. Pasado el tope, una falla se cobra. |
| `MONTHLY_PORTRAITS` | `100` | Retratos por cuenta y mes calendario UTC, aparte del cupo de planillas. |
| `MONTHLY_PORTRAIT_REFUNDS` | `10` | Retratos fallidos que se devuelven por cuenta y mes. |

Los cupos viven en la configuración y no en la base: se cambian sin migrar. Por qué los reembolsos tienen tope: un
rechazo del modelo o un aspecto que dispare el filtro de contenido lo puede provocar el usuario a propósito, y sin tope
gastaría tokens sin gastar cupo (comentarios de `settings.py`). Detalle en
[cuentas y cupo](./accounts-and-quota.md).

### Generación con el LLM

| Variable | Default | Para qué |
| --- | --- | --- |
| `OPENAI_API_KEY` | `None` | Generar personajes, elegir conjuros y dotes, traducir el aspecto para el retrato y calcular embeddings. Sin ella, `POST /personajes/generar` responde 503, guardar no calcula el vector y el aspecto va sin traducir. |
| `LLM_MODEL` | `gpt-6-luna` | Modelo de OpenAI (Responses API, `agents/models.py` → `build_chat_model`). |
| `LLM_EFFORT` | `low` | Esfuerzo de razonamiento: `low`, `medium`, `high`, `xhigh` o `max`. No hay `none`: con el razonamiento apagado aparece más seguido el mensaje extra `commentary` que limpia `FinalAnswerChatOpenAI`. |
| `LLM_MAX_TOKENS` | `16000` | Tope de tokens de salida. Los pedidos cortos (traducir el aspecto) pasan uno menor. |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | Vectores de «personajes parecidos» y de conjuros (`embedder.py`). Siempre a 1536 dimensiones (`EMBEDDING_DIMENSIONS`): cambiar de modelo no pide migración, pero sí reembeber todo con `db:embed`. |

El `timeout` (40 s) y `max_retries=0` del cliente de chat no son configurables: están en `build_chat_model`, porque los
reintentos los hace el middleware del agente y dos capas multiplicarían los pedidos. Ver
[reglas del modelo](../ai/model-rules.md).

### Trazas en LangSmith

| Variable | Default | Para qué |
| --- | --- | --- |
| `LANGSMITH_TRACING` | `false` | Prende las trazas. Hace falta junto con la clave (`tracing_enabled`). |
| `LANGSMITH_API_KEY` | `None` | Clave de LangSmith. También la usa LangGraph Studio. |
| `LANGSMITH_ENDPOINT` | `None` (EE. UU.) | URL de la API de la región de la organización (`https://eu.api.smith.langchain.com` en la UE). |
| `LANGSMITH_AGENT_ID` | `None` | Agente destino (`compendiosinfinitos`). Va junto con la siguiente. |
| `LANGSMITH_AGENT_ENVIRONMENT` | `None` | `local`, `development`, `staging` o `production`. |
| `LANGSMITH_PROJECT` | `compendios-dev` | Respaldo sin agente: un proyecto por entorno. Con agente no se usa. |

`observability.py` → `ai_trace` manda las trazas a `settings.langsmith_address` (agente + entorno) si está, y si no a
`langsmith_project`. Detalle en [observabilidad](../ai/observability.md).

### Retratos

| Variable | Default | Para qué |
| --- | --- | --- |
| `PORTRAITS_BACKEND` | `gemini` | `gemini`, `mai` o `mock` (imagen fija, sin gastar saldo; para desarrollo y Playwright). `GET /health` lo informa. |
| `GEMINI_API_KEY` | `None` | Clave de Google AI Studio **con facturación** (la API de imágenes no tiene capa gratuita). |
| `GEMINI_IMAGE_MODEL` | `gemini-3.1-flash-lite-image` | Solo hace 1K y razona menos (más barato). |
| `GEMINI_REFERENCES` | `1` (0 a 5) | Cuántas láminas de `portraits/assets/references/` recibe Gemini. Cada una se cobra como tokens de entrada; 0 = solo texto. |
| `MAI_ENDPOINT` | `None` | MAI-Image-2.7-Flash en Microsoft Foundry: `https://<recurso>.services.ai.azure.com`. |
| `MAI_API_KEY` | `None` | Clave del recurso de Foundry. |
| `MAI_DEPLOYMENT` | `None` | Nombre del deployment (no el id del modelo). |
| `PORTRAIT_REFERENCES` | `true` | Mandar láminas de estilo además del texto (MAI: hasta cinco; Gemini: `GEMINI_REFERENCES`). |
| `PORTRAIT_STORAGE_DIR` | `None` | Carpeta (relativa a `apps/api`) para guardar las imágenes en disco. Solo desarrollo y tests: en Vercel el disco no persiste. Sin ella, Vercel Blob. |
| `BLOB_READ_WRITE_TOKEN` | `None` | Vercel Blob **fuera** de Vercel. En Vercel no hace falta: el SDK usa OIDC con `BLOB_STORE_ID`, que deja el store al conectarse al proyecto. |

`portraits/deps.py` → `get_provider` devuelve `None` si faltan las claves del backend elegido, y las rutas responden
503 antes de reservar cupo. Detalle en [retratos](./portraits.md).

### Fuera de `Settings`

Estas variables están en `.env.example` pero no las lee `settings.py`:

| Variable | La lee | Para qué |
| --- | --- | --- |
| `TEST_DATABASE_URL` | `tests/conftest.py` (entorno o `.env`) | Branch `test` de Neon, directa. Sin ella, los tests con base se saltean. |
| `NEON_API_KEY` | `scripts/rehearse_migration.py` | Crear y borrar branches de ensayo. |
| `NEON_PROJECT_ID` | `scripts/rehearse_migration.py` | Proyecto de Neon; por defecto `rapid-grass-60597969`. |
| `BLOB_STORE_ID` | SDK de Vercel Blob | Lo pone Vercel al conectar el store. |

## Por qué así

### pydantic-settings no exporta a `os.environ`: las claves se pasan explícitas

- **Por qué**: pydantic-settings lee el `.env` para llenar `Settings`, pero no lo copia al entorno del proceso. Los
  SDK (OpenAI, LangSmith, Vercel Blob) buscan sus claves en `os.environ`, así que en local, con todo en `.env`, no
  verían nada. Por eso cada cliente recibe la clave como argumento: `agents/models.py` → `build_chat_model`
  (`api_key=`), `embedder.py` → `OpenAIEmbedder`, `observability.py` → `langsmith_client` (`api_key=`, `api_url=`),
  `portraits/deps.py` (Gemini y MAI). La excepción es `portraits/storage.py` → `BlobStorage`: el SDK de Blob solo lee
  el entorno, así que copia `BLOB_READ_WRITE_TOKEN` con `os.environ.setdefault`.
- **Qué se descartó**: la API no llama a `load_dotenv()`. Así toda la configuración pasa por `Settings`, con sus
  validadores y defaults, en vez de que cada SDK la tome del entorno por su cuenta.
- **Consecuencia o costo**: un cliente nuevo tiene que recibir la clave de `settings`; si confía en el entorno, anda en
  Vercel y falla en local. Y `tests/conftest.py` → `no_tracing` apaga también las variables `LANGSMITH_*` del entorno,
  porque Studio sí carga el `.env` en `os.environ`.

### Reescritura de las URLs de Neon a psycopg 3

- **Por qué**: Neon entrega `postgresql://…`, y SQLAlchemy con ese esquema busca `psycopg2`. La API usa psycopg 3
  (`psycopg[binary]` en `pyproject.toml`), que se pide con `postgresql+psycopg://`.
- **Qué se descartó**: no hace falta escribir el driver a mano en cada variable ni instalar `psycopg2`.
- **Consecuencia o costo**: `to_psycopg_url` solo reconoce `postgresql://` y `postgres://`; cualquier otro esquema
  pasa sin tocar. `tests/conftest.py` hace su propia reescritura de `TEST_DATABASE_URL`, que no pasa por `Settings`.

### `LANGSMITH_AGENT_ID` y `LANGSMITH_AGENT_ENVIRONMENT`: las dos o ninguna

- **Por qué**: con medio par, el SDK de LangSmith no tira error: deja las corridas sin trazar y solo lo avisa en el log
  (comentario de `_agent_needs_both`). Fallar al arrancar es más visible que descubrir días después que no hay trazas.
- **Qué se descartó**: no hay default para ninguna de las dos; el validador no completa la que falta.
- **Consecuencia o costo**: una configuración incompleta impide arrancar la API, aunque las trazas estén apagadas.
  `.env.example` advierte, además, no combinar el agente con `LANGSMITH_PROJECT`: Studio carga el archivo en el
  entorno y, con los dos, el SDK no traza nada.

### Sin clave, 503 y no un error al arrancar

- **Por qué**: las claves de proveedores son opcionales para que la API arranque con lo mínimo (base y Auth) y cada
  función se apague sola: generar, ilustrar o sugerir parecidos responden 503 o se omiten sin gastar cupo.
- **Consecuencia o costo**: una clave mal cargada en producción no se nota hasta el primer pedido. `GET /health` solo
  informa el backend de retratos.

## Qué se hizo

- `a58ebd2`: `settings.py` con `DATABASE_URL`, `DATABASE_URL_UNPOOLED` y `to_psycopg_url`.
- `26aaf53` (PR #11): `NEON_AUTH_BASE_URL` y cupos diarios.
- `e16bf3c` (PR #15) y `1f44b9d` (PR #17): OpenAI, modelo y effort; tope de reembolsos.
- `3a73b4e`: retratos, con `PORTRAITS_BACKEND` y el cupo mensual.
- `ab95e76`: Gemini y MAI, láminas de referencia, embeddings y LangSmith.

## Trampas

- **Copiar el `.env` local a Vercel**: `PORTRAIT_STORAGE_DIR=.portraits` en Vercel guardaría las imágenes en un disco
  que no persiste. En producción no tiene que estar.
- **`LANGSMITH_AGENT_ENVIRONMENT=local` en producción**: las trazas se mezclan con las de desarrollo.
- **Cambiar `EMBEDDING_MODEL` sin `db:embed`**: los vectores viejos quedan con otro modelo y las distancias dejan de
  ser comparables hasta reembeber.
- **Qué lo protege**: `tests/test_observability.py` cubre las trazas con un cliente falso; los demás tests corren con
  `DATABASE_URL` de relleno (`tests/conftest.py`), así que un default que rompa la importación los rompe a todos.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/settings.py` | `Settings`, `to_psycopg_url`, `API_DIR`, validadores y propiedades (`migration_url`, `tracing_enabled`, `langsmith_address`) |
| `apps/api/.env.example` | Plantilla comentada de todas las variables |
| `apps/api/.python-version` | Python 3.13 |
| `apps/api/pyproject.toml` | Dependencias y configuración de pytest |
| `apps/api/package.json` | Scripts de pnpm (`dev`, `test`, `db:*`, `studio`) |
| `apps/api/auth/deps.py` | Usa `NEON_AUTH_BASE_URL` |
| `apps/api/agents/models.py` | Usa `OPENAI_API_KEY`, `LLM_*` |
| `apps/api/embedder.py` | Usa `EMBEDDING_MODEL` |
| `apps/api/observability.py` | Usa `LANGSMITH_*` |
| `apps/api/portraits/deps.py`, `apps/api/portraits/storage.py` | Usan las variables de retratos y Blob |
