---
title: "El endpoint POST /personajes/generar"
sidebar_label: Endpoint de generación
sidebar_position: 2
description: Diseño paso a paso del endpoint que genera un personaje con LangChain y Claude, con el código propuesto, el cupo, los errores, el streaming por SSE y el diagrama de secuencia completo.
---

:::info Implementado (2026-12-04) con gpt-6-luna
El endpoint existe: `apps/api/agents/` (`models.py`, `schemas.py`, `character.py`, `partial.py`, `routes.py`) y la web
lo llama desde el Route Handler `apps/web/app/api/characters/generate/route.ts`, con [streaming](#streaming-con-sse).
Este diseño se escribió para Claude; el código real cambia en esto:

- **Modelo:** `gpt-6-luna` de OpenAI con la Responses API (`ChatOpenAI`, `langchain-openai`), `reasoning.effort`
  `low` por defecto. Variables: `OPENAI_API_KEY`, `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS` (no las de Anthropic de
  la tabla de abajo). Sin fallbacks del servidor.
- **Esquema:** `ProviderStrategy(..., strict=True)`. El modo estricto pide todas las propiedades en `required`: las
  opcionales admiten `null` y el código las borra antes de validar (`agents/schemas.py`). No hay tope de 24 opcionales.
- **Cupo:** `require_generation_quota` se llama dentro del endpoint, después de validar el body (resuelve la
  advertencia del paso 9). Sin clave: 503 sin cobrar.
- **Reintento:** si el JSON no parsea o no valida, un intento más; un rechazo no se reintenta. Corte total de 80 s.
- **Mensaje extra:** los bloques con `phase: "commentary"` se descartan antes de parsear (`FinalAnswerChatOpenAI`),
  con y sin streaming (`_astream` y `_agenerate`).
- **Tiradas:** siempre, con o sin semilla (decidida la cuestión abierta del paso 5). Se valida lo que mandó el modelo
  antes de reemplazar las puntuaciones.
- **Streaming:** con `Accept: text/event-stream` la ruta responde eventos SSE y la hoja se llena mientras el modelo
  escribe; sin ese header, el mismo JSON de siempre. `generate_character` usa `astream`, no `ainvoke`
  ([streaming con SSE](#streaming-con-sse)).
- **Web:** un Route Handler, no una Server Action (una acción devuelve un solo valor al final). Llama a `apiFetch` con
  `{ timeoutMs: 90_000 }` y la señal del pedido, y muestra `GENERATION_FAILED` cuando el modelo falla.
  `GENERATOR=mock` usa `mock-stream.ts` (Playwright).
:::

El código del paso a paso es la propuesta original, basada en las plantillas de la skill `langchain-agents`. El
streaming y el flujo completo describen lo que hay hoy.

## El contrato que no hay que romper

La web ya está escrita contra este contrato (`apps/web/app/[lang]/characters/contract.ts`). El servicio real tiene
que cumplir exactamente lo mismo que hoy cumple el mock.

| | Qué es |
| --- | --- |
| Entrada | `CharacterRequest`: todo opcional menos `locale`. `description` (500 caracteres como mucho), `species`, `profession`, `age`, `setting`, `disposition`, `tones` (3 como mucho), `equipment` (`basic`, `intermediate` o `full`; sin él, `basic`), `backstory` (`short`, `medium` o `long`; sin él, `medium`), `scoring` (`standard`, `heroic` o `points`; sin él, `standard`: cómo se tiran las puntuaciones, ver [§ 5](#5-las-tiradas-en-código)), `sheet` (campos ya cargados en la hoja, clave → texto o casilla), `locale` (`es`, `en` o `pt`) y `seed` |
| Salida (200) | `{ "payload": CharacterPayload, "catalog": Catalog }`, que es `GeneratedCharacter`. `catalog` trae los nombres de los conjuros y dotes por id ([etapa 2](stages.md#etapa-2-conjuros-y-dotes-por-id)). Con SSE, el mismo objeto llega en el evento `done`; la ruta de la web lo reenvía sin tocarlo y `stream.ts` lo entrega como `{ type: "done", character }` |
| `CharacterPayload` | Solo lo que no se puede calcular: puntuaciones, pericias, clase y nivel, armas por id, narrativa. Nada de modificadores, CA ni PG. El tesoro (`items`, `potions`, `scrolls`, o al final de `gear`) lo tira el código ([tablas de tesoro](loot-tables.md)); `chronicle`, la historia completa de la hoja 3, solo viene con `backstory: "long"` |
| Ids | En inglés (`dwarf`, `civilian`, `light_hammer`, `LN`); los garantizan los `enum` del esquema |

| Status | Cuándo | Qué muestra la web (`api-errors.ts`) |
| --- | --- | --- |
| 200 | Personaje generado y válido | La hoja |
| 401 | Sin sesión o JWT inválido (`get_current_user`) | "Iniciá sesión para guardar y generar personajes." |
| 422 | El pedido no cumple `CharacterRequest` (FastAPI) | `GENERATION_FAILED`: "No se pudo generar el personaje. Probá de nuevo." |
| 429 | Sin cupo (`detail.code = "daily_limit_reached"`) | "Ya generaste las N planillas de hoy…" |
| 502 | Rechazo del modelo, JSON inválido o fuera de rango. **El cupo se devuelve**, hasta 3 veces por día (`DAILY_GENERATION_REFUNDS`). Con SSE no es un status: llega como evento `error` | `GENERATION_FAILED` |
| 503 | Falta `NEON_AUTH_BASE_URL`, no se pudo bajar el JWKS o falta `OPENAI_API_KEY` (sin cobrar) | "El compendio no responde" |

## Streaming con SSE

La hoja se llena mientras el modelo escribe. La ruta es la misma; lo que cambia es el header `Accept`:

| `Accept` | Respuesta |
| --- | --- |
| `text/event-stream` | `StreamingResponse` con eventos SSE mientras trabaja. Es lo que usa la web |
| Cualquier otro, o ninguno | El JSON `{ payload, catalog }` al final, como antes |

### Los eventos

Cada evento es `event: <tipo>` y `data: <JSON en una línea>`. En TypeScript son `GenerationWireEvent` (`contract.ts`).
El stream termina siempre con `done` o `error`.

| Evento | `data` | Cuándo |
| --- | --- | --- |
| `stage` | `{ "stage": ... }`, con `thinking`, `writing` o `choosing` | `thinking` al arrancar; `writing` con el primer texto del modelo; `choosing` cuando el personaje ya validó y empieza el segundo paso (solo aventureros: `civilian` no tiene conjuros ni dotes) |
| `partial` | `{ "payload": ... }` | Lo escrito hasta ahí: una **instantánea entera**, no un delta, y **sin validar**. Con `choosing` llega una más, la del personaje ya validado |
| `done` | `{ "payload": ..., "catalog": ... }` | El final: lo mismo que responde el modo JSON |
| `error` | `{ "code": "generation_failed", "message": ... }` | Falló algo después de abrir el stream. `message` es para el log (y está en español); la web muestra `GENERATION_FAILED` en el idioma del usuario |

### Status HTTP o evento `error`

- **Antes de abrir el stream**, todo es status HTTP en los dos modos: 401 sin sesión, 422 si el body no cumple
  `CharacterRequest`, 503 sin `OPENAI_API_KEY` (sin cobrar) y 429 sin cupo. El cupo se cobra justo antes de responder.
- **Después** (ya respondió 200), una falla del modelo es un evento `error`, no un 502. La planilla se devuelve igual
  que en el modo JSON, con el mismo tope diario (`DAILY_GENERATION_REFUNDS`). Una falla que no es del modelo también
  llega como `error`, con un mensaje genérico; el detalle va al log.
- **Si el cliente corta** (cierra la pestaña o se va de la página), Starlette cierra el generador de la respuesta,
  `generation_events` cancela la tarea y se corta la llamada al modelo. La planilla **no** se devuelve: el modelo ya
  gastó, y si se devolviera, cortar y volver a pedir daría tokens gratis. (`CancelledError` no entra en el
  `except Exception` de `run_generation`.)

### Cómo está armado

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| `run_generation` | `agents/routes.py` | Los dos pasos con el cupo ya cobrado. La usan los dos modos; recibe un `emit` (en modo JSON, `ignore_events`) |
| `generation_events` | `agents/routes.py` | Envuelve `run_generation` en SSE: la corre en una tarea que deja los eventos en un `asyncio.Queue`, y la respuesta los va sacando. Headers `Cache-Control: no-cache, no-transform` y `X-Accel-Buffering: no`, para que ningún proxy junte los pedazos |
| `generate_character(request, *, agent=None, on_event=None)` | `agents/character.py` | `agent.astream(..., stream_mode=["messages", "values"])`: `messages` trae los tokens del nodo `model` y `values` el estado final, con `structured_response`. Un id de mensaje nuevo es un reintento de `ModelRetryMiddleware`, y la vista previa empieza de cero |
| `PartialJson` | `agents/partial.py` | Instantáneas del JSON a medio escribir, con `parse_partial_json` de `langchain_core` |
| `preview_payload` | `agents/character.py` | Le da a la instantánea la forma del payload (`v`, sin `null`) y le aplica las tiradas y, apenas hay nivel, el tesoro (`apply_request`) |
| `roll_loot`, `place_loot` | `agents/loot.py` | El tesoro: tablas A–E leídas de `schemas/loot-tables.json`, con la semilla ([tablas de tesoro](loot-tables.md)) |
| `FinalAnswerChatOpenAI._astream` | `agents/models.py` | Saca los bloques `phase: "commentary"` también con streaming |

**El orden del esquema decide qué aparece primero.** En salida estructurada estricta, el modelo escribe las claves en
el orden del esquema. `LLM_ORDER = ("name", "species", "cls", "sub", "lvl", "bg", "abilities")` las pone primero en la
proyección (`llm_schema(..., order=LLM_ORDER)`, ver [el esquema para el LLM](llm-schema.md)) y el resto sigue en su
orden. Así la hoja se llena de arriba a abajo: quién es y su clase antes que la narrativa.

**Qué se muestra de una clave.** Para `PartialJson`, una clave está completa cuando ya empezó la siguiente. La que se
está escribiendo se muestra solo si es texto que crece (`LIVE_TEXT = ("name", "look", "story", "chronicle")`): un id a medio
escribir (`"dw"` de `"dwarf"`) o un número cortado (`1` de `12`) no se muestran nunca. El texto que crece sale como
mucho cada ~150 ms; una clave recién completada, enseguida.

**Las puntuaciones no cambian al final.** `preview_payload` aplica las tiradas apenas hay clase, con la misma semilla
que después usa `build_payload`. Si el pedido no trae `seed`, `generate_character` elige una al empezar, así la vista
previa y el final tiran los mismos dados.

**El tesoro tampoco.** Depende del nivel, que el modelo escribe al principio (`LLM_ORDER`). Apenas está `lvl` (o
`cls` como lista, en multiclase), `apply_request` tira el tesoro con su propio generador (`{seed}:loot`) y lo pone en
su lugar: la hoja 3 lo muestra desde ahí, y el final es el mismo. También saca `chronicle` si la historia no es larga.

**La vista previa no se valida.** Si `preview_payload` falla, esa instantánea se descarta. El payload que vale es el del
final, validado. La web pasa cada instantánea por `Character.fromPayload`, que tolera lo que falta.

**El commentary con streaming.** Con streaming, LangChain llama a `_astream` y no a `_agenerate`. gpt-6-luna manda
`phase: "commentary"` solo en el primer bloque de cada ítem, y los deltas siguientes traen solo `index`: `_astream`
anota esos `index` y descarta también sus deltas.

Medido con el modelo real: unos 4 s pensando, nombre y clase visibles a los 5 s, la historia que crece y el personaje
final a los 9,7 s.

### En la web

| Archivo | Qué hace |
| --- | --- |
| `app/api/characters/generate/route.ts` | `POST /api/characters/generate`, que reemplaza a la Server Action `generateCharacter`. Revisa la sesión (`getApiToken`), se defiende de CSRF (cuerpo JSON y `Origin` del mismo host: un Route Handler no trae la defensa de las Server Actions), pasa por `normalizeRequest` y reenvía el body SSE de FastAPI tal cual. Los errores antes del stream vuelven como JSON `{ error }`, ya traducido, con el status de la API. Con `GENERATOR=mock` usa `mock-stream.ts` |
| `lib/api.ts` | `apiFetch` combina `init.signal` con su timeout (`AbortSignal.any`). La ruta le pasa `request.signal`: cerrar la pestaña corta el pedido a FastAPI. El timeout (90 s) cuenta hasta el final del stream |
| `characters/stream.ts` | `streamCharacter(data, locale, signal)` lee el SSE y devuelve `GenerationEvent` tipados. Termina siempre con `done` o `error`, salvo que se aborte |
| `characters/mock-stream.ts` | El mock contado como la API: etapas, instantáneas que crecen en el orden de `LLM_ORDER` (con el tesoro junto al nivel) y `done` |
| `characters/characters.tsx` | Al enviar cierra el drawer, muestra la etapa en la línea `role="status"` del encabezado (`drawer.stages`), deja la hoja de solo lectura y los botones deshabilitados, y pasa las vistas previas como `liveValues` (una por cuadro, con lo ya cargado encima). Si falla, la hoja vuelve a como estaba y el drawer se reabre con el error |
| `@repo/character-sheet` | `liveValues?: SheetValues` en `SheetProvider`, `CharacterSheet` y `Dnd2024Sheet`: cada objeto nuevo reemplaza el estado entero, sin remontar la hoja |

## El flujo completo

Con streaming, que es lo que usa la web. El modo JSON es igual hasta el cupo; después responde un error HTTP (502 si
falló el modelo) donde acá va el evento `error`, y un 200 con `{ payload, catalog }` donde acá va `done`.

```mermaid
sequenceDiagram
    autonumber
    actor U as Navegador (stream.ts)
    participant RH as Next.js /api/characters/generate
    participant AF as apiFetch
    participant NA as Neon Auth
    participant API as FastAPI /personajes/generar
    participant DB as Postgres (cupo)
    participant G as generate_character
    participant AG as create_agent
    participant M as gpt-6-luna

    U->>RH: POST { data, locale } (JSON, mismo origen)
    RH->>RH: isSameOriginJson, getApiToken y normalizeRequest(data, lang)
    RH->>AF: POST /personajes/generar, Accept text/event-stream, con la señal del pedido
    AF->>NA: GET /token (JWT de 15 minutos)
    NA-->>AF: JWT EdDSA
    AF->>API: POST con Authorization Bearer
    API->>API: get_current_user verifica el JWT y valida el body (CharacterRequest)
    API->>DB: require_generation_quota (INSERT ON CONFLICT, commit)
    alt sin cupo
        DB-->>API: sin fila
        API-->>AF: 429 daily_limit_reached
        AF-->>RH: Response 429
        RH-->>U: 429 { error } con el cupo y cuándo se renueva
    else con cupo
        DB-->>API: used = n
        API-->>U: 200 text/event-stream
        Note over RH: reenvía cada evento sin tocarlo
        API->>G: generate_character(request, on_event)
        G-->>U: stage thinking
        G->>AG: astream(messages, context, stream_mode messages y values)
        AG->>M: messages + esquema estricto (llm_schema con LLM_ORDER) + effort
        opt error pasajero (rate limit, 5xx, timeout)
            AG->>M: ModelRetryMiddleware reintenta una vez (la vista previa empieza de cero)
        end
        loop mientras el modelo escribe
            M-->>AG: tokens del JSON
            AG-->>G: chunk del nodo model
            G-->>U: stage writing (la primera vez) y partial con la instantánea
        end
        alt rechazo o JSON inválido, después del reintento
            G-->>API: CharacterGenerationError
            API->>DB: quota.refund(session), con tope diario
            API-->>U: error generation_failed
        else válido
            G->>G: build_payload valida, pone v = 1, las tiradas y el tesoro (misma semilla)
            G-->>API: payload
            API-->>U: stage choosing y partial con el personaje validado (aventureros)
            API->>API: add_choices y catalog_for (segundo paso)
            API-->>U: done con payload y catalog
        end
    end
    Note over U,API: Si el navegador corta, se corta el fetch, FastAPI cancela la llamada al modelo y no devuelve la planilla
```

## Archivos a crear y a tocar

| Archivo | Qué hace |
| --- | --- |
| `apps/api/agents/__init__.py` | Paquete de los agentes |
| `apps/api/agents/context.py` | `GenerationContext(locale)`: el `context_schema` del agente |
| `apps/api/agents/models.py` | `build_chat_model()`: `ChatAnthropic` desde `settings`, con `effort`, `max_tokens` y fallbacks del servidor; `TRANSIENT_ERRORS` |
| `apps/api/agents/schemas.py` | `llm_schema()` y `schema_complexity()`. Lee el esquema con `payloads.load_schema` (no lo duplica) |
| `apps/api/agents/character.py` | `CharacterRequest`, el prompt por idioma, `apply_scores`, `build_request_message`, `apply_request`, el agente y `generate_character` |
| `apps/api/agents/abilities.py` | `AbilityMethod`, `roll_scores` (estándar, heroico y compra de puntos) y `assign_rolls`. Espejo de `dice.ts` y `scoring.ts` de `@repo/rules` |
| `apps/api/agents/loot.py` | El tesoro tirado en las tablas A–E ([tablas de tesoro](loot-tables.md)) |
| `apps/api/agents/routes.py` | `POST /personajes/generar` con `GenerationQuotaDep` y la devolución del cupo |
| `apps/api/app.py` | `app.include_router(generation_router)` |
| `apps/api/settings.py` | `anthropic_api_key`, `llm_model`, `llm_effort`, `llm_max_tokens` |
| `apps/api/.env.example` | Las variables nuevas, comentadas |
| `apps/api/tests/test_character.py`, `tests/test_generation_route.py` | Tests con modelo falso y la guarda del pedido ([tests y evals](testing-and-evals.md)) |
| `apps/web/app/[lang]/characters/generate.ts` | Cambiar el mock por `apiFetch`. Hoy esto está en el Route Handler `apps/web/app/api/characters/generate/route.ts` y en `generate.ts` solo queda `fetchQuota` |

La etapa 2 suma `agents/progression.py` y `agents/choices.py` ([etapas](stages.md#etapa-2-conjuros-y-dotes-por-id)).
El streaming suma `agents/partial.py` y los archivos de la web de [streaming con SSE](#en-la-web).

### Dependencias

Desde `apps/api`:

```bash
uv add "langchain>=1.5" "langchain-anthropic>=1.7"
```

`jsonschema` y `pydantic-settings` ya están en `pyproject.toml`. `langgraph` llega como dependencia de `langchain`.

### Variables de entorno

| Variable | Default | Para qué |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | (obligatoria para generar) | Clave de la API de Anthropic. En Vercel, en el proyecto `compendios-api`, marcada como sensitive |
| `LLM_MODEL` | `claude-opus-5-5` | Id del modelo, sin sufijo de fecha. Cambiarlo es una decisión explícita, no un ajuste |
| `LLM_EFFORT` | `medium` | `low`, `medium`, `high`, `xhigh` o `max`. Es la palanca de costo y calidad |
| `LLM_MAX_TOKENS` | `16000` | Tope de la respuesta. Sin él, LangChain pone 128000 |

:::warning `ANTHROPIC_API_KEY` en `apps/api/.env`
`pydantic-settings` lee `apps/api/.env` para llenar `Settings`, pero **no copia** esos valores a `os.environ`.
`ChatAnthropic` busca la clave en `os.environ`. Por eso `build_chat_model` le pasa `api_key=` explícito desde
`settings`: así funciona igual con la variable en el entorno (Vercel) o en el `.env` (local).
:::

## Paso a paso, con el código propuesto

### 1. Configuración (`settings.py`)

```python
from typing import Literal

from pydantic import SecretStr

Effort = Literal["low", "medium", "high", "xhigh", "max"]


class Settings(BaseSettings):
    # ... lo que ya existe (database_url, neon_auth_base_url, cupos) ...

    # Generación con Claude. Sin clave, `POST /personajes/generar` falla al llamar al modelo (y devuelve el cupo).
    anthropic_api_key: SecretStr | None = None
    # El modelo sale del entorno: cambiarlo no toca código.
    llm_model: str = "claude-opus-5-5"
    llm_effort: Effort = "medium"
    # LangChain usa 128000 por defecto con Opus 5.5; un payload entra holgado en 16000.
    llm_max_tokens: int = 16_000
```

### 2. El modelo (`agents/models.py`)

```python
"""
Modelo de chat compartido por los agentes. El id, el esfuerzo y el tope salen de `settings`.

Con los modelos actuales de Claude:
- Nada de `temperature`, `top_p` ni `top_k`: la API responde 400. `ChatAnthropic` no los manda si no se ponen.
- El razonamiento (thinking) no se apaga en Opus 5.5: se regula con `effort`.
- Fallbacks del servidor: si el modelo rechaza, la API reintenta con otro modelo dentro de la misma llamada.
"""

from langchain_anthropic import ChatAnthropic
from langchain_core.exceptions import ModelAPIError, ModelConnectionError, ModelRateLimitError, ModelTimeoutError

from settings import settings

# Lo único que vale reintentar. Un JSON inválido casi siempre es un rechazo: reintentarlo es pagar otro "no".
TRANSIENT_ERRORS = (ModelRateLimitError, ModelAPIError, ModelConnectionError, ModelTimeoutError)

# Modelos que aceptan `fallbacks: "default"` con la beta del servidor.
FALLBACK_MODELS = {"claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"}
FALLBACK_BETA = "server-side-fallback-2026-07-01"


def build_chat_model(*, effort: str | None = None, max_tokens: int | None = None, fallbacks: bool = True) -> ChatAnthropic:
    options: dict = {}
    if fallbacks and settings.llm_model in FALLBACK_MODELS:
        options = {"betas": [FALLBACK_BETA], "model_kwargs": {"fallbacks": "default"}}
    if settings.anthropic_api_key is not None:
        # `pydantic-settings` no exporta el `.env` a os.environ: se pasa explícita.
        options["api_key"] = settings.anthropic_api_key
    return ChatAnthropic(
        model=settings.llm_model,
        effort=effort or settings.llm_effort,
        max_tokens=max_tokens or settings.llm_max_tokens,
        **options,
    )
```

### 3. El contexto (`agents/context.py`)

Lo que el modelo **no** puede cambiar viaja en `context_schema`, no en los mensajes. Hoy es solo el idioma; mañana
puede ser el usuario o el plan.

```python
from dataclasses import dataclass
from typing import Literal

Locale = Literal["es", "en", "pt"]


@dataclass(frozen=True)
class GenerationContext:
    """Datos de cada ejecución que leen el prompt dinámico y las tools vía `runtime.context`."""

    locale: Locale = "es"
```

### 4. El pedido como modelo Pydantic (espejo de `contract.ts`)

FastAPI valida el body con este modelo y responde 422 si no cumple. Las listas son las mismas de `contract.ts`: si
cambian allá, cambian acá (un test puede compararlas leyendo el archivo TS).

```python
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from .context import Locale

Species = Literal["human", "elf", "dwarf", "halfling", "gnome", "orc", "tiefling", "dragonborn"]
Profession = Literal[
    "blacksmith", "innkeeper", "guard", "farmer", "merchant", "priest", "scribe", "sailor", "minstrel", "healer",
]
Age = Literal["young", "adult", "elder"]
Setting = Literal["village", "city", "port", "road", "frontier", "underworld"]
Disposition = Literal["friendly", "helpful", "wary", "indifferent", "greedy", "hostile"]
Tone = Literal[
    "everyday", "quaint", "grim", "mysterious", "comic", "heroic", "tragic", "sinister", "whimsical", "melancholic",
    "gritty", "warm",
]
# Mismos topes que `normalizeSheet` en contract.ts.
SheetValue = Annotated[str, Field(max_length=500)] | bool


class CharacterRequest(BaseModel):
    """Espejo de `CharacterRequest` (contract.ts). La web ya lo normaliza; acá se valida igual."""

    description: str | None = Field(default=None, max_length=500)
    species: Species | None = None
    profession: Profession | None = None
    age: Age | None = None
    setting: Setting | None = None
    disposition: Disposition | None = None
    tones: list[Tone] | None = Field(default=None, max_length=3)
    sheet: dict[str, SheetValue] | None = Field(default=None, max_length=300)
    locale: Locale  # obligatorio, como en el contrato
    seed: float | None = None
```

### 5. Las tiradas, en código

Claude **no tiene `seed`** (ni `temperature`). La parte que en la mesa se tira con dados se tira en Python, con
`random.Random`, igual que el mock la tira con `mulberry32`:

El método lo elige el usuario en el drawer (`scoring` del pedido) y queda en el payload (`scoring`), así la hoja
sabe cómo se armó el personaje:

- **`standard`** (el de siempre): 4d6 descartando el dado menor; la gente común (`civilian`), 3d6.
- **`heroic`**: 7 grupos de 4d6 volviendo a tirar los 1 y descartando el dado menor (6–18 cada uno); se descarta el
  grupo más bajo. Volver a tirar un 1 es lo mismo que tirar 1d5+1, y así cada grupo usa siempre cuatro números.
- **`points`**: compra de puntos de la 2024 (27 puntos, de 8 a 15). El código reparte `[15, 14, 13, 12, 10, 8]`, que
  cuesta justo 27; en la hoja, el rótulo «Compra de puntos» abre un editor para redistribuirlos sin salir de las
  reglas (`point-buy-dialog.tsx`, que recalcula con `withAbilityScores` de `@repo/rules`).

Heroico y por puntos valen también para la gente común: quien los elige los pide para todos.

El código de abajo es el del primer diseño, con el método estándar solo; el de hoy está en `agents/abilities.py`.

Las tiradas se hacen **después** de que el modelo eligió la clase, porque el método depende de ella. Después
reemplazan las puntuaciones del modelo **respetando su orden**: la ability que el modelo puso más alta recibe la
tirada más alta. Así la historia sigue siendo coherente con lo que el modelo priorizó (un mago con INT alta, una
herrera con STR alta, un anciano con WIS alta).

```python
import random

ABILITIES = ("STR", "DEX", "CON", "INT", "WIS", "CHA")


def roll_scores(seed: float | None, class_id: str) -> list[int]:
    """Seis tiradas. Misma semilla y misma clase, mismas tiradas. Sin semilla, `random.Random(None)` usa entropía del sistema."""
    rng = random.Random(seed)
    if class_id == "civilian":
        return [sum(rng.randint(1, 6) for _ in range(3)) for _ in range(6)]
    return [sum(sorted(rng.randint(1, 6) for _ in range(4))[1:]) for _ in range(6)]


def assign_rolls(rolls: list[int], abilities: dict[str, int]) -> dict[str, int]:
    """La puntuación más alta del modelo recibe la tirada más alta, y así hacia abajo."""
    ranked = sorted(ABILITIES, key=lambda ability: -abilities.get(ability, 0))
    return dict(zip(ranked, sorted(rolls, reverse=True)))


def first_class(payload: dict) -> str:
    """Clase inicial: `cls` es un id o una lista (multiclase), y la primera es la inicial."""
    cls = payload.get("cls")
    if isinstance(cls, list) and cls:
        return str(cls[0].get("id", "civilian"))
    return str(cls or "civilian")
```

:::note Diferencia con la plantilla de la skill
La plantilla tira **solo si viene `seed`**; sin semilla deja las puntuaciones que eligió el modelo. Esta propuesta
tira **siempre** (con o sin semilla), que es lo que hace el mock: las puntuaciones son dados de verdad y no números
que el modelo "eligió". Es una decisión abierta, listada al final.
:::

### 6. El mensaje del usuario y el system prompt

El **system prompt es estable**: una variante por idioma. Lo que cambia en cada pedido (descripción, tonos, la hoja
ya cargada) va en el **mensaje del usuario**. Hay dos razones:

1. **Caché de prompts:** la caché de Anthropic funciona por prefijo; un system prompt que cambia en cada pedido no
   se cachea nunca.
2. **Separar instrucciones de contenido:** el texto del usuario es contenido, no instrucciones. Mezclarlo con el
   system prompt facilita que un pedido "reprograme" al modelo.

El prompt tiene que replicar las reglas que hoy implementa `mock.ts`:

| Regla del mock | Cómo la cumple el servicio |
| --- | --- |
| La clase sale de la hoja (`sheet.class`), si no de la descripción ("una exploradora" → `ranger`), si no `civilian` | System prompt. El cliente igual vuelve a poner la hoja encima del resultado |
| Nivel: el de la hoja; si no, 1 para `civilian` y de 1 a 5 para aventureros | System prompt |
| `civilian` tira 3d6 con el atributo del oficio primero; aventureros, 4d6 descartando el menor con la prioridad de su clase; los ancianos priorizan WIS | Tiradas en código; el orden lo propone el modelo según el prompt |
| Cada clase de aventurero lleva su equipo de partida (`CLASS_KIT`: un guerrero con `longsword`, `chain_mail` y escudo) y el oficio suma trasfondo, herramientas y equipo | System prompt (con la tabla de kits resumida) |
| Texto narrativo en el idioma del pedido; nombres de personas iguales en los tres | Variante del system prompt por `locale` |
| Nada calculado | System prompt y esquema (no hay campos para CA ni PG) |

```python
import json

from langchain.agents.middleware import ModelRequest, dynamic_prompt

LANGUAGE_NAMES = {"es": "español", "en": "English", "pt": "português"}

SYSTEM_PROMPT = """\
Generás un personaje de D&D 2024, de cualquier clase, para quien dirige la partida. Devolvés solo la ficha
compacta del esquema: elecciones y narrativa, nunca valores que se calculan (modificadores, competencia, CA, PG, CD).

- Lo que venga en "Ficha ya cargada" lo escribió el usuario: respetalo y armá el personaje alrededor de eso.
- Clase: la de la ficha; si no hay, la que nombre el pedido (una exploradora, un druida); si describe a alguien
  sin clase de aventurero (un herrero, un posadero), "civilian".
- Nivel: el de la ficha; si no hay, 1 para "civilian" y de 1 a 5 para aventureros.
- Puntuaciones entre 3 y 18, más altas en lo que pide la clase o el oficio (los ancianos, sabiduría alta).
- Aventureros: el equipo de partida de su clase (arma, armadura y escudo si corresponde) además del de su oficio.
- Usá los ids del esquema (en inglés) para especie, clase, pericias, armas, armadura y alineamiento.
- Las listas que no apliquen van vacías.
- Escribí en {language} todo el texto narrativo: bg, look, story, traits, tools, langs y gear.
"""


@dynamic_prompt
def character_system_prompt(request: ModelRequest) -> str:
    # Tres variantes posibles, siempre iguales: cacheables.
    return SYSTEM_PROMPT.format(language=LANGUAGE_NAMES[request.runtime.context.locale])


def build_request_message(request: CharacterRequest) -> str:
    """El pedido como mensaje del usuario: es contenido, no instrucciones."""
    fields = (
        ("Pedido", request.description),
        ("Especie", request.species),
        ("Profesión", request.profession),
        ("Edad", request.age),
        ("Dónde vive", request.setting),
        ("Cómo recibe al grupo", request.disposition),
        ("Tonos", ", ".join(request.tones) if request.tones else None),
    )
    lines = [f"{label}: {value}" for label, value in fields if value]
    if request.sheet:
        lines.append(f"Ficha ya cargada: {json.dumps(request.sheet, ensure_ascii=False)}")
    return "\n".join(lines) or "Generá un personaje al azar."
```

### 7. El agente

```python
from functools import cache

from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware, ModelRetryMiddleware
from langchain.agents.structured_output import ProviderStrategy
from langchain_core.language_models import BaseChatModel

from .context import GenerationContext
from .models import TRANSIENT_ERRORS, build_chat_model
from .schemas import llm_schema

# Lo que el modelo no completa: `v` lo pone el código, `over` es para valores fijados a mano, y conjuros y dotes los
# elige el segundo paso (etapa 2), de una lista de ids.
LLM_OMIT = ("v", "over", "feats", "spells")
# Lo que el modelo completa siempre: obligatorio = menos opcionales en la gramática.
LLM_REQUIRE = ("bg", "prof", "weapons", "tools", "langs", "gear", "traits", "look", "story", "align", "coins")


def build_character_agent(model: BaseChatModel | None = None):
    """Sin tools equivale a una llamada estructurada, pero ya trae el middleware."""
    return create_agent(
        model=model or build_chat_model(),
        tools=[],
        middleware=[
            character_system_prompt,
            # `on_failure="error"`: con el default ("continue"), al agotar los reintentos el agente termina
            # "bien" con `structured_response=None` y el error se pierde.
            ModelRetryMiddleware(max_retries=2, retry_on=TRANSIENT_ERRORS, on_failure="error"),
            # Sin tools alcanza una llamada: esto corta cualquier vuelta de más (y su costo).
            ModelCallLimitMiddleware(run_limit=3, exit_behavior="error"),
        ],
        # Salida nativa de Claude. ToolStrategy forzaría tool_choice y daría 400.
        response_format=ProviderStrategy(llm_schema("character", omit=LLM_OMIT, require=LLM_REQUIRE)),
        context_schema=GenerationContext,
    )


@cache
def get_character_agent():
    """Un agente por proceso, creado la primera vez que se usa (importar el módulo no exige API key)."""
    return build_character_agent()
```

### 8. Generar y validar

```python
from langchain.agents.structured_output import StructuredOutputValidationError
from langchain_core.exceptions import ModelRefusalError

from payloads import validation_errors

PAYLOAD_VERSION = 1


class CharacterGenerationError(Exception):
    """El pedido era válido, pero el modelo no devolvió un personaje usable (rechazo, JSON inválido o fuera de rango)."""


async def generate_character(request: CharacterRequest, *, agent=None) -> dict:
    """Genera y valida un `CharacterPayload`. `agent` se inyecta en los tests con un modelo falso."""
    try:
        result = await (agent or get_character_agent()).ainvoke(
            {"messages": [{"role": "user", "content": build_request_message(request)}]},
            context=GenerationContext(locale=request.locale),
        )
    except (StructuredOutputValidationError, ModelRefusalError) as error:
        # Con ProviderStrategy, un rechazo del modelo llega como StructuredOutputValidationError.
        raise CharacterGenerationError("El modelo no devolvió un personaje válido.") from error

    structured = result.get("structured_response")
    if structured is None:
        raise CharacterGenerationError("El agente terminó sin devolver un personaje.")

    payload = {"v": PAYLOAD_VERSION, **structured}
    # Las tiradas, ya con la clase elegida: el método depende de si es gente común o aventurero.
    rolls = roll_scores(request.seed, first_class(payload))
    payload["abilities"] = assign_rolls(rolls, payload.get("abilities", {}))

    # Contra el esquema COMPLETO: con minimum, maximum y pattern, que la gramática no aplica.
    if errors := validation_errors("character", payload):
        raise CharacterGenerationError("; ".join(errors[:5]))
    return payload
```

:::note Hoy
`generate_character` usa `agent.astream(...)` en vez de `ainvoke` y avisa lo que va escribiendo con `on_event`. Ver
[streaming con SSE](#streaming-con-sse).
:::

### 9. La ruta, con el cupo (`agents/routes.py`)

`require_generation_quota` descuenta la planilla **antes** de llamar al modelo (con commit, para que pedidos en
paralelo no se pasen del límite). Si la generación falla por nuestra culpa o la del modelo, se devuelve, hasta el tope
diario de devoluciones (`DAILY_GENERATION_REFUNDS`, 3): un rechazo lo puede provocar el usuario a propósito.

```python
"""`POST /personajes/generar`: genera un personaje con Claude. Gasta una planilla del cupo diario."""

from fastapi import APIRouter, HTTPException, status
from starlette.concurrency import run_in_threadpool

from accounts.deps import GenerationQuotaDep
from db import SessionDep

from .character import CharacterGenerationError, CharacterRequest, generate_character

router = APIRouter(prefix="/personajes", tags=["generation"])


@router.post("/generar")
async def generate_character_route(body: CharacterRequest, quota: GenerationQuotaDep, session: SessionDep) -> dict:
    """Devuelve `GeneratedCharacter` (`{ payload }`). 401 sin sesión, 429 sin cupo, 502 si el modelo falla."""
    try:
        payload = await generate_character(body)
    except CharacterGenerationError as error:
        # La sesión de SQLModel es síncrona: la devolución corre en el threadpool para no bloquear el loop.
        await run_in_threadpool(quota.refund, session)
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            detail={"code": "generation_failed", "message": str(error)},
        ) from error
    except Exception:
        # Cualquier otra falla (clave inválida, modelo inexistente, bug): el usuario no pierde la planilla.
        await run_in_threadpool(quota.refund, session)
        raise
    return {"payload": payload}
```

Y en `app.py`:

```python
from agents.routes import router as generation_router

app.include_router(generation_router)
```

No choca con el CRUD: `/personajes/{character_id}` no tiene `POST`, y `POST /personajes` es otra ruta.

:::warning El cupo se descuenta antes de validar el body
En FastAPI 0.165, `solve_dependencies` ejecuta las dependencias (entre ellas `require_generation_quota`) **antes**
de validar el body. Un pedido con un body inválido responde 422 **después** de haber descontado la planilla, y
nadie la devuelve. Hay que cubrirlo con un test (`test_invalid_body_does_not_consume_quota`) y elegir una salida:
descontar el cupo dentro del endpoint (ya con el body validado) llamando a `require_generation_quota(user, session)`
en el threadpool, o devolverlo en un handler de `RequestValidationError` para esta ruta. La web normaliza el pedido
antes de mandarlo, así que en la práctica solo afecta a quien llame a la API directo.
:::

### 10. El cambio en la web (`generate.ts`)

:::note Reemplazado por un Route Handler
Esto se implementó así y después se reemplazó: la Server Action `generateCharacter` ya no existe. La generación pasa
por `apps/web/app/api/characters/generate/route.ts`, que pide el stream SSE ([en la web](#en-la-web)). Los tres
detalles de abajo siguen valiendo ahí: el timeout de 90 s, `ApiUnreachable` como `API_DOWN` y `generation_failed` como
`GENERATION_FAILED` (que ahora vive en `api-errors.ts`).
:::

```ts
const request = normalizeRequest(data, lang);
try {
  // Un modelo con razonamiento tarda más que los 15 s por defecto de apiFetch.
  const res = await apiFetch("/personajes/generar", { method: "POST", body: JSON.stringify(request) }, { timeoutMs: 90_000 });
  if (!res.ok) return { ok: false, error: await apiErrorMessage(res, GENERATION_FAILED, lang) };
  return { ok: true, character: await res.json() };
} catch (error) {
  if (error instanceof ApiUnreachable) return { ok: false, error: translate(API_DOWN, lang) };
  throw error;
}
```

Tres detalles que el comentario actual de `generate.ts` no tiene:

- **Timeout:** `apiFetch` corta a los 15 s. Una generación con `effort="medium"` puede tardar más. Si Next corta
  pero FastAPI termina bien, el usuario pierde la planilla sin ver el personaje. Hay que medir la latencia real
  (p95) y fijar el timeout de `apiFetch` y la duración máxima de la función de Vercel de `compendios-api` por encima.
- **`ApiUnreachable`:** `apiFetch` la tira si la API no responde; hay que traducirla a `API_DOWN`.
- **El 502:** `apiErrorMessage` hoy traduce todo 5xx como "El compendio no responde". Para un rechazo del modelo
  conviene mirar `detail.code === "generation_failed"` y mostrar `GENERATION_FAILED` ("No se pudo generar el
  personaje. Probá de nuevo.").

Más adelante, según [la web contra la API](../specs/characters-web-api.md), el payload generado pasa por
`POST /personajes/calcular` para que la web reciba la hoja ya calculada.

## Qué ve el usuario en cada falla

| Falla | Dónde se detecta | Cupo | Respuesta |
| --- | --- | --- | --- |
| Rate limit, 5xx o timeout de Anthropic | `ModelRetryMiddleware` reintenta 2 veces; si sigue, la excepción sube | Se devuelve | 500 (hoy la web lo muestra como "no responde") |
| El modelo rechaza el pedido | Fallback del servidor primero; si igual rechaza, `StructuredOutputValidationError` | Se devuelve | 502 `generation_failed` |
| JSON que no cumple la gramática | `StructuredOutputValidationError` | Se devuelve | 502 |
| JSON fuera de rango (`STR: 35`, `lvl: 25`, dados mal escritos) | `validation_errors` | Se devuelve | 502 |
| Vuelta de más del agente | `ModelCallLimitMiddleware(exit_behavior="error")` | Se devuelve | 500 |
| Falta `ANTHROPIC_API_KEY` o es inválida | Error de autenticación del modelo (no se reintenta) | Se devuelve | 500 |

Con SSE, todo lo que falla después de abrir el stream llega como evento `error` (`generation_failed`) en vez de 500 o
502, con la misma devolución del cupo ([status HTTP o evento](#status-http-o-evento-error)).

## Costo y modelo

- Una generación es **una llamada** al modelo (más reintentos solo por errores pasajeros).
- `effort` es la primera palanca: antes de cambiar de modelo, medir el mismo modelo con `effort="low"`.
- Cómo medir antes de tocar nada: [tests y evals](testing-and-evals.md#medir-costo-y-latencia).
- Las previews de la web llaman a la API de **producción** (ver `docs/deployment.md`): generar desde una preview
  gasta tokens y cupo reales.
