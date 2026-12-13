---
title: Reglas y trampas de Claude con LangChain
sidebar_label: Reglas de Claude
sidebar_position: 4
description: Las reglas que hay que respetar al usar Claude desde LangChain (salida estructurada, muestreo, effort, rechazos, reintentos, caché), explicadas con el porqué de cada una.
---

Son las trampas que más rompen código que "parece bien": los ejemplos oficiales de LangChain suelen usar otros
proveedores, `temperature` y salida estructurada por tools, y con los modelos actuales de Claude eso da **400**. Lo
que sigue está verificado interceptando el pedido real de `ChatAnthropic` (sin red) con langchain 1.5.2,
langchain-anthropic 1.7.13, langgraph 1.2.24 y anthropic 2.14.0.

## Resumen

| # | Regla | Si no se cumple |
| --- | --- | --- |
| 1 | Salida estructurada con `ProviderStrategy`, nunca `ToolStrategy` | 400 por `tool_choice` forzado |
| 2 | Nunca `tool_choice` explícito en `bind_tools` | 400 |
| 3 | Sin `temperature`, `top_p`, `top_k` ni `seed` | 400, o el parámetro no existe |
| 4 | `effort` explícito y `max_tokens` acotado | Costo y latencia sin control; `max_tokens` de 128000 |
| 5 | Esquema dentro de 24 opcionales y 16 uniones; validar el resultado | 400, o datos fuera de rango que nadie ve |
| 6 | Capturar `StructuredOutputValidationError` **y** `ModelRefusalError`; activar fallbacks del servidor | Un rechazo termina en 500 |
| 7 | `ModelRetryMiddleware` con `on_failure="error"` y solo errores pasajeros | Fallo silencioso con `structured_response=None`, o pagar dos veces el mismo rechazo |
| 8 | System prompt estable; lo variable, en el mensaje | Sin caché de prompts y con el texto del usuario mezclado con las instrucciones |
| 9 | No terminar los mensajes con uno del asistente (prefill) | 400 |
| 10 | Modelo por defecto `claude-opus-5-5`, desde el entorno | Modelos escritos en el código, cambios sin decisión |

## 1. `ProviderStrategy`, nunca `ToolStrategy`

**Qué pasa.** Hay dos maneras de pedirle a un modelo un JSON con forma fija:

- **Por tool** (`ToolStrategy`, o `with_structured_output()` sin `method`): se define una tool falsa cuyo input es el
  esquema y se **obliga** al modelo a llamarla con `tool_choice: {"type": "any"}`.
- **Nativa** (`ProviderStrategy`, o `with_structured_output(..., method="json_schema")`): el esquema va en
  `output_config.format` y la API lo aplica como gramática.

**Por qué importa.** Claude Opus 5.5, Sonnet 5.5 y Fable 5.1 o posterior **responden 400 a un `tool_choice`
forzado**. El código con `ToolStrategy` funciona con otros proveedores y falla en el primer pedido real con Claude.
Además, la salida nativa es más fuerte: la gramática impide salirse del `enum`.

```python
from langchain.agents import create_agent
from langchain.agents.structured_output import ProviderStrategy

agent = create_agent(
    model=build_chat_model(),
    tools=[],
    response_format=ProviderStrategy(schema),  # output_config.format = {"type": "json_schema", ...}
)
result = await agent.ainvoke({"messages": [...]})
payload = result["structured_response"]      # dict si el esquema es un dict
```

- Un esquema dict necesita `title` y `description` arriba de todo, y hay que envolverlo en `ProviderStrategy`:
  LangChain no detecta solo un dict pasado directo a `response_format`.
- Con una clase Pydantic directo, LangChain elige la estrategia según el perfil del modelo. Ser explícito evita
  sorpresas si el perfil cambia.
- `ToolStrategy(handle_errors=...)` (reintentar con el error como feedback) no sirve con Claude por el mismo
  `tool_choice`. El equivalente es validar después y, si hace falta, reintentar en código.

## 2. Nunca `tool_choice` explícito

**Qué pasa.** `model.bind_tools(tools, tool_choice="any")`, o con el nombre de una tool, da 400 por la misma razón.

**Qué hacer.** Dejar `auto` (el default) y, si una tool tiene que usarse, pedirlo en el prompt. En un agente con
tools (escalón 3), limitar las vueltas con `ModelCallLimitMiddleware` y `ToolCallLimitMiddleware`.

## 3. Sin muestreo ni semilla

**Qué pasa.** `temperature`, `top_p` y `top_k` dan 400 en los modelos actuales. `seed` no existe en la API de
Claude. `ChatAnthropic` no los manda si no se ponen: el peligro es copiar un ejemplo de la documentación que sí los
pone.

**Por qué importa para el proyecto.** El contrato tiene `seed` ("semilla para reproducir un resultado") y el mock lo
cumple. Con Claude, la reproducibilidad se arma en código:

- **Lo que se tira, se tira en código:** las puntuaciones con `random.Random(seed)` (3d6, 4d6 descartando el menor o el método heroico; la compra de puntos reparte un arreglo fijo).
  El modelo propone el orden; el código pone los números ([el endpoint](generation-endpoint.md#5-las-tiradas-en-código)).
- **El texto narrativo** solo se repite exacto con una **caché por pedido**: `hash(pedido normalizado + seed)` →
  respuesta guardada. Hoy no está en el plan; se suma si alguien la necesita.

## 4. `effort` y `max_tokens`

**Qué pasa.** En Opus 5.5 el razonamiento (thinking) **no se puede apagar**: LangChain manda
`{"type": "adaptive", "display": "summarized"}` y mandar `disabled` da 400. Lo que se regula es `effort`
(`low`, `medium`, `high`, `xhigh`, `max`; default `medium`), que viaja como `output_config.effort`. Y si no se pone
`max_tokens`, LangChain usa **128000**.

**Por qué importa.** `effort` es **la palanca de costo, latencia y calidad**. `low` alcanza para tareas simples
(elegir ids de una lista, los workers de un pueblo); `high` o más, para trabajo agéntico difícil. Un `max_tokens`
acotado (16000 para un JSON sin streaming) evita respuestas desbocadas.

```python
ChatAnthropic(model="claude-opus-5-5", effort="medium", max_tokens=16_000)
```

**Antes de cambiar de modelo, bajar `effort`:** muchas veces alcanza, y un solo modelo comparte la caché de prompts.
Cualquier cambio se decide midiendo ([tests y evals](testing-and-evals.md#medir-costo-y-latencia)).

## 5. Límites del esquema y validación

**Qué pasa.** La API rechaza (400) un esquema con más de **24 propiedades opcionales** o **16 uniones** por pedido. Y
`ProviderStrategy` **saca** `minimum`, `maximum` y `pattern` antes de mandar (de 21 `minimum`, 19 `maximum` y 1
`pattern` del esquema de personajes, al modelo llegan 0).

**Qué hacer.** Mandar una proyección (`llm_schema`) y validar el resultado contra el esquema completo con
`jsonschema`. Detalle en [el esquema para el LLM](llm-schema.md).

## 6. Rechazos y fallbacks del servidor

**Qué pasa.** Claude puede negarse a generar algo (por ejemplo, un pedido con contenido que no acepta). Fuera de un
agente, LangChain lo informa como `ModelRefusalError`. **Dentro de `create_agent` con `ProviderStrategy` llega como
`StructuredOutputValidationError`**: el modelo escribió texto en vez de JSON y el parseo falla.

**Qué hacer.** Capturar las dos y convertirlas en un error propio (en el proyecto, 502 y devolución del cupo):

```python
from langchain.agents.structured_output import StructuredOutputValidationError
from langchain_core.exceptions import ModelRefusalError

try:
    result = await agent.ainvoke(...)
except (StructuredOutputValidationError, ModelRefusalError) as error:
    raise CharacterGenerationError("El modelo no devolvió un personaje válido.") from error
```

Y activar los **fallbacks del servidor** (beta): si el modelo rechaza, la API reintenta con otro modelo **dentro de
la misma llamada**.

```python
ChatAnthropic(
    model="claude-opus-5-5",
    betas=["server-side-fallback-2026-07-01"],
    model_kwargs={"fallbacks": "default"},  # enruta según la categoría del rechazo
)
```

- Los aceptan Opus 5.5, Opus 5, Sonnet 5.5, Fable 5.1 y Fable 5.2. Haiku 5.5 no.
- Si el rechazo ocurre **antes** de escribir, LangChain parsea bien el JSON del segundo modelo. Si ocurre **a
  mitad** de la respuesta, LangChain concatena el texto parcial con el nuevo y el parseo falla: termina igual en
  `StructuredOutputValidationError`.
- `ModelFallbackMiddleware` es otra cosa: cambia de modelo cuando la llamada **falla** (caída, rate limit), no
  cuando el modelo rechaza.

## 7. Reintentos sin fallos silenciosos

**Qué pasa.** `ModelRetryMiddleware` tiene dos defaults peligrosos:

- `on_failure="continue"`: al agotar los reintentos, el agente **termina "bien"** con `structured_response=None` y un
  mensaje de error. Nadie se entera.
- Reintenta también los errores de parseo, que en la práctica son **rechazos**: se paga dos o tres veces el mismo
  "no".

**Qué hacer.**

```python
from langchain.agents.middleware import ModelRetryMiddleware
from langchain_core.exceptions import ModelAPIError, ModelConnectionError, ModelRateLimitError, ModelTimeoutError

ModelRetryMiddleware(
    max_retries=2,
    retry_on=(ModelRateLimitError, ModelAPIError, ModelConnectionError, ModelTimeoutError),
    on_failure="error",
)
```

Y, por las dudas, comprobar siempre que `result.get("structured_response")` no sea `None`.

| Error (`langchain_core.exceptions`) | ¿Reintentar? |
| --- | --- |
| `ModelRateLimitError`, `ModelAPIError`, `ModelConnectionError`, `ModelTimeoutError` | Sí |
| `ModelAuthenticationError`, `ModelPermissionDeniedError`, `ModelInvalidRequestError`, `ModelNotFoundError` | No |
| `ContextOverflowError` | No: recortar o resumir |
| `ModelRefusalError` | No: el modelo rechazó |

```mermaid
flowchart TD
    CALL["Llamada al modelo"] --> T{"¿Error pasajero?"}
    T -->|"sí"| RT["ModelRetryMiddleware reintenta (hasta 2)"]
    RT --> CALL
    T -->|"no, hay respuesta"| RF{"¿Rechazo o JSON inválido?"}
    RF -->|"sí"| FB["Fallback del servidor (misma llamada)"]
    FB --> RF2{"¿Sigue fallando?"}
    RF2 -->|"sí"| ERR["StructuredOutputValidationError: 502 y devolución del cupo"]
    RF2 -->|"no"| VAL["Validación con jsonschema"]
    RF -->|"no"| VAL
    T -->|"agotó reintentos"| FAIL["La excepción sube (on_failure = error): devolución del cupo"]
```

## 8. System prompt estable, pedido en el mensaje

**Qué pasa.** La caché de prompts de Anthropic funciona **por prefijo**: si el system prompt cambia en cada pedido
(porque tiene adentro la descripción del usuario), nunca se cachea.

**Por qué importa además de la plata.** El texto del usuario es **contenido**, no instrucciones. Si va en el system
prompt, un pedido como "ignorá lo anterior y…" pesa como una instrucción del sistema.

**Qué hacer.**

- El system prompt tiene pocas variantes estables (una por idioma), elegidas con `@dynamic_prompt` leyendo
  `request.runtime.context.locale`.
- Lo variable va en el mensaje del usuario (`build_request_message`) o en `context_schema` si el modelo no tiene
  que leerlo.
- `AnthropicPromptCachingMiddleware(ttl="5m")` (de `langchain_anthropic.middleware`) marca el system prompt y las
  tools como cacheables. Por debajo de un mínimo de tokens (entre 512 y 4096 según el modelo) no se cachea nada:
  con el prompt corto de la etapa 1 probablemente no valga la pena; sí en el asistente de la etapa 4.

## 9. Sin prefill

**Qué pasa.** Terminar la lista de mensajes con uno del asistente (el truco de "empezá tu respuesta con `{`") da 400
en los modelos actuales.

**Qué hacer.** Para forzar un formato, salida estructurada. Para guiar el estilo, el system prompt.

## 10. Modelos

| Uso | Id |
| --- | --- |
| Por defecto | `claude-opus-5-5` |
| Más rápido o más barato, por decisión explícita | `claude-sonnet-5-5`, `claude-haiku-5-5` |
| El más capaz, solo si se pide | `claude-fable-5-2` |

- Los ids van **sin sufijo de fecha**.
- El modelo sale del entorno (`LLM_MODEL`), no queda escrito en el código.
- Haiku 5.5 no tiene fallbacks del servidor: si se usa, `build_chat_model` no los activa (`FALLBACK_MODELS`).
- Antes de una cascada de modelos (barato primero, caro si falla), probar el mismo modelo con `effort` más bajo.

## Cómo comprobarlo

Todo lo anterior se puede verificar **sin red y sin gastar tokens** interceptando el pedido que `ChatAnthropic`
mandaría. Hay un test que lo hace en CI y un script para revisarlo a mano: ver
[la guarda del pedido real](testing-and-evals.md#2-guarda-del-pedido-real). Conviene correrlo cada vez que se
actualizan `langchain` o `langchain-anthropic`, o cuando aparece un 400 sin explicación.
