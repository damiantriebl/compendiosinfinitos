---
title: "El endpoint POST /personajes/generar"
sidebar_label: Endpoint de generación
sidebar_position: 2
description: Diseño paso a paso del endpoint que genera un personaje con LangChain y Claude, con el código propuesto, el cupo, los errores y el diagrama de secuencia completo.
---

:::info Implementado (2026-12-04) con gpt-6-luna
El endpoint existe: `apps/api/agents/` (`models.py`, `schemas.py`, `character.py`, `routes.py`) y la web lo llama desde
`generate.ts`. Este diseño se escribió para Claude; el código real cambia en esto:

- **Modelo:** `gpt-6-luna` de OpenAI con la Responses API (`ChatOpenAI`, `langchain-openai`), `reasoning.effort`
  `low` por defecto. Variables: `OPENAI_API_KEY`, `LLM_MODEL`, `LLM_EFFORT`, `LLM_MAX_TOKENS` (no las de Anthropic de
  la tabla de abajo). Sin fallbacks del servidor.
- **Esquema:** `ProviderStrategy(..., strict=True)`. El modo estricto pide todas las propiedades en `required`: las
  opcionales admiten `null` y el código las borra antes de validar (`agents/schemas.py`). No hay tope de 24 opcionales.
- **Cupo:** `require_generation_quota` se llama dentro del endpoint, después de validar el body (resuelve la
  advertencia del paso 9). Sin clave: 503 sin cobrar.
- **Reintento:** si el JSON no parsea o no valida, un intento más; un rechazo no se reintenta. Corte total de 80 s.
- **Mensaje extra:** los bloques con `phase: "commentary"` se descartan antes de parsear (`FinalAnswerChatOpenAI`).
- **Tiradas:** siempre, con o sin semilla (decidida la cuestión abierta del paso 5). Se valida lo que mandó el modelo
  antes de reemplazar las puntuaciones.
- **Web:** `apiFetch(..., { timeoutMs: 90_000 })` y el 502 `generation_failed` con su propio mensaje. `GENERATOR=mock`
  usa el mock (Playwright).
:::

El código de abajo es la propuesta original, basada en las plantillas de la skill `langchain-agents`.

## El contrato que no hay que romper

La web ya está escrita contra este contrato (`apps/web/app/[lang]/characters/contract.ts`). El servicio real tiene
que cumplir exactamente lo mismo que hoy cumple el mock.

| | Qué es |
| --- | --- |
| Entrada | `CharacterRequest`: todo opcional menos `locale`. `description` (500 caracteres como mucho), `species`, `profession`, `age`, `setting`, `disposition`, `tones` (3 como mucho), `sheet` (campos ya cargados en la hoja, clave → texto o casilla), `locale` (`es`, `en` o `pt`) y `seed` |
| Salida (200) | `{ "payload": CharacterPayload, "catalog": Catalog }`, que es `GeneratedCharacter`. `catalog` trae los nombres de los conjuros y dotes por id ([etapa 2](stages.md#etapa-2-conjuros-y-dotes-por-id)). `generate.ts` lo envuelve en `{ ok: true, character }` |
| `CharacterPayload` | Solo lo que no se puede calcular: puntuaciones, pericias, clase y nivel, armas por id, narrativa. Nada de modificadores, CA ni PG |
| Ids | En inglés (`dwarf`, `civilian`, `light_hammer`, `LN`); los garantizan los `enum` del esquema |

| Status | Cuándo | Qué muestra la web (`api-errors.ts`) |
| --- | --- | --- |
| 200 | Personaje generado y válido | La hoja |
| 401 | Sin sesión o JWT inválido (`get_current_user`) | "Iniciá sesión para guardar y generar personajes." |
| 422 | El pedido no cumple `CharacterRequest` (FastAPI) | El mensaje propio de la acción |
| 429 | Sin cupo (`detail.code = "daily_limit_reached"`) | "Ya generaste las N planillas de hoy…" |
| 502 | Rechazo del modelo, JSON inválido o fuera de rango. **El cupo se devuelve**, hasta 3 veces por día (`DAILY_GENERATION_REFUNDS`) | Hoy: "El compendio no responde" (ver el paso 10) |
| 503 | Falta `NEON_AUTH_BASE_URL` o no se pudo bajar el JWKS | "El compendio no responde" |

## El flujo completo

```mermaid
sequenceDiagram
    autonumber
    actor U as Navegador
    participant SA as Next.js generateCharacter
    participant AF as apiFetch
    participant NA as Neon Auth
    participant API as FastAPI /personajes/generar
    participant DB as Postgres (cupo)
    participant G as generate_character
    participant AG as create_agent
    participant AN as Anthropic API

    U->>SA: generateCharacter(form, locale)
    SA->>SA: normalizeRequest(data, lang)
    SA->>AF: POST /personajes/generar con el CharacterRequest
    AF->>NA: GET /token (JWT de 15 minutos)
    NA-->>AF: JWT EdDSA
    AF->>API: POST con Authorization Bearer
    API->>API: get_current_user verifica el JWT con el JWKS
    API->>DB: require_generation_quota (INSERT ON CONFLICT, commit)
    alt sin cupo
        DB-->>API: sin fila
        API-->>AF: 429 daily_limit_reached
        AF-->>SA: Response 429
        SA-->>U: mensaje de cupo y cuándo se renueva
    else con cupo
        DB-->>API: used = n
        API->>API: valida el body (CharacterRequest)
        API->>G: generate_character(request)
        G->>G: build_request_message(request)
        G->>AG: ainvoke(messages, context = GenerationContext(locale))
        AG->>AG: dynamic_prompt elige el system prompt del idioma
        AG->>AN: messages + output_config.format json_schema (llm_schema) + effort
        alt error pasajero (rate limit, 5xx, timeout)
            AN-->>AG: error
            AG->>AN: ModelRetryMiddleware reintenta (hasta 2 veces)
        end
        AN-->>AG: JSON (o un rechazo)
        alt rechazo o JSON inválido
            AG-->>G: StructuredOutputValidationError
            G-->>API: CharacterGenerationError
            API->>DB: quota.refund(session)
            API-->>AF: 502 generation_failed
            AF-->>SA: Response 502
            SA-->>U: mensaje de error traducido
        else JSON válido para la gramática
            AG-->>G: structured_response
            G->>G: v = 1, roll_scores y assign_rolls
            G->>G: validation_errors contra el esquema completo
            alt fuera de rango
                G-->>API: CharacterGenerationError
                API->>DB: quota.refund(session)
                API-->>AF: 502
            else válido
                G-->>API: payload
                API-->>AF: 200 con payload
                AF-->>SA: Response 200
                SA-->>U: ok true con el character
            end
        end
    end
```

## Archivos a crear y a tocar

| Archivo | Qué hace |
| --- | --- |
| `apps/api/agents/__init__.py` | Paquete de los agentes |
| `apps/api/agents/context.py` | `GenerationContext(locale)`: el `context_schema` del agente |
| `apps/api/agents/models.py` | `build_chat_model()`: `ChatAnthropic` desde `settings`, con `effort`, `max_tokens` y fallbacks del servidor; `TRANSIENT_ERRORS` |
| `apps/api/agents/schemas.py` | `llm_schema()` y `schema_complexity()`. Lee el esquema con `payloads.load_schema` (no lo duplica) |
| `apps/api/agents/character.py` | `CharacterRequest`, el prompt por idioma, `roll_scores`, `assign_rolls`, `build_request_message`, el agente y `generate_character` |
| `apps/api/agents/routes.py` | `POST /personajes/generar` con `GenerationQuotaDep` y la devolución del cupo |
| `apps/api/app.py` | `app.include_router(generation_router)` |
| `apps/api/settings.py` | `anthropic_api_key`, `llm_model`, `llm_effort`, `llm_max_tokens` |
| `apps/api/.env.example` | Las variables nuevas, comentadas |
| `apps/api/tests/test_character.py`, `tests/test_generation_route.py` | Tests con modelo falso y la guarda del pedido ([tests y evals](testing-and-evals.md)) |
| `apps/web/app/[lang]/characters/generate.ts` | Cambiar el mock por `apiFetch` |

La etapa 2 suma `agents/progression.py` y `agents/choices.py` ([etapas](stages.md#etapa-2-conjuros-y-dotes-por-id)).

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

- **`civilian`** (gente común): 3d6 por ability.
- **Aventureros** (cualquier otra clase): 4d6 descartando el dado menor.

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

## Costo y modelo

- Una generación es **una llamada** al modelo (más reintentos solo por errores pasajeros).
- `effort` es la primera palanca: antes de cambiar de modelo, medir el mismo modelo con `effort="low"`.
- Cómo medir antes de tocar nada: [tests y evals](testing-and-evals.md#medir-costo-y-latencia).
- Las previews de la web llaman a la API de **producción** (ver `docs/deployment.md`): generar desde una preview
  gasta tokens y cupo reales.
