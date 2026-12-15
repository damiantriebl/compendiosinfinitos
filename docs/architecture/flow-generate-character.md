---
title: "Flujo: generar un personaje"
sidebar_label: Generar un personaje
sidebar_position: 4
description: De punta a punta, del textarea del drawer a la hoja llena — route handler SSE, cupo, los dos pasos con gpt-6-luna, dados con semilla, botín en tablas y vistas previas en vivo — con el porqué de cada decisión.
---

Este flujo sigue un pedido de «Generar con IA» desde el drawer de `/es/personajes` hasta la hoja llena. Es la **vista
de flujo**: qué pieza llama a cuál y por qué está armado así. El contrato de la API, los eventos y los códigos de error
en detalle están en [Endpoint de generación](../ai/generation-endpoint.md); las etapas del pipeline (y las que vienen),
en [Etapas](../ai/stages.md).

## Qué es y para qué

El usuario describe un personaje (o no escribe nada) y el sistema le devuelve una hoja de D&D 2024 completa. El modelo
(`gpt-6-luna` de OpenAI, vía LangChain) **elige y narra**; el código **tira los dados, pone el botín, valida y
calcula**. La hoja se llena mientras el modelo escribe, por SSE.

## Cómo se usa

- **Pantalla:** `/es/personajes?generar` abre el drawer. Se escribe el pedido, se eligen tonos, nivel de equipo, largo
  de la historia y método de puntuaciones, y «Generar». Lo que ya esté cargado en la hoja viaja en el pedido y se
  respeta.
- **HTTP (desde el servidor de Next):**

  ```http
  POST /personajes/generar
  Authorization: Bearer <jwt>
  Accept: text/event-stream
  Content-Type: application/json

  {"description": "una herrera enana gruñona", "tones": ["grim"], "equipment": "basic",
   "backstory": "medium", "scoring": "standard", "locale": "es", "seed": 123456}
  ```

  Sin `Accept: text/event-stream` responde un JSON `{ payload, catalog }` al final.
- **Sin gastar tokens:** con `GENERATOR=mock` en la web, la ruta usa el generador falso (`mock-stream.ts`), que cuenta
  el personaje con los mismos eventos. Es lo que usa Playwright.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant U as characters.tsx (navegador)
  participant S as stream.ts
  participant R as app/api/characters/generate/route.ts
  participant A as agents/routes.py
  participant Q as accounts/quota.py
  participant C as agents/character.py
  participant L as gpt-6-luna
  participant H as agents/choices.py
  participant DB as Postgres

  U->>S: streamCharacter(data, locale, signal)
  S->>R: POST /api/characters/generate {data, locale}
  R->>R: isSameOriginJson, getApiToken, normalizeRequest
  R->>A: POST /personajes/generar (Accept SSE, señal del navegador, corte 90 s)
  A->>Q: require_generation_quota (en el handler)
  Q-->>A: cupo cobrado o 429
  A-->>R: 200 text/event-stream
  R-->>S: el mismo stream, sin tocar
  A->>C: generate_character (semilla fijada)
  C-->>S: stage thinking
  C->>L: astream (ProviderStrategy strict)
  L-->>C: tokens del JSON
  C-->>S: stage writing, partial (snapshots completos)
  C->>C: build_payload: valida, tira dados, pone botín
  A-->>S: stage choosing, partial (personaje entero)
  A->>H: add_choices (tope: lo que queda de los 80 s)
  H->>DB: candidatos SRD por clase
  H->>DB: related_spells: afines por vector (tope 5 s)
  H->>L: ainvoke con enum de ids (si hay algo que elegir)
  L-->>H: ids
  A->>DB: catalog_for (nombres de conjuros y dotes)
  A-->>S: done {payload, catalog}
  S-->>U: eventos tipados
  U->>U: Character.fromPayload(...).toSheetValues(...)
```

### En la web

1. **`characters.tsx` → `submit`.** Junta el formulario, los tonos y lo ya cargado en la hoja (`filledValues`), crea
   un `AbortController`, cierra el drawer y llama a `generate` con una semilla nueva
   (`Math.floor(Math.random() * 2 ** 31)`).
2. **`stream.ts` → `streamCharacter`.** Hace `fetch` a `/api/characters/generate` con `{ data, locale }` y la señal.
   Si la respuesta no es OK, lee `{ error }` (ya traducido) y devuelve un evento `error` con el `status` (401 ofrece
   ingresar). Si es un stream, lo parte en bloques `event:`/`data:` (`parseEvent`) y los convierte en
   `GenerationEvent` (`readEvent`). El mensaje de un `error` de la API se cambia por `GENERATION_FAILED` en el idioma
   del usuario: el de la API es para el log.
3. **`app/api/characters/generate/route.ts` → `POST`.** Revisa `isSameOriginJson` (defensa CSRF), que haya sesión
   (`getApiToken`; sin sesión, 401 sin llegar a la API) y normaliza el pedido (`normalizeRequest` de `contract.ts`:
   descarta lo que no está en las listas y recorta la hoja a 300 entradas de 500 caracteres). Con `GENERATOR=mock`
   devuelve `mockGenerationStream`. Si no, llama a la API con `apiFetch`, `Accept: text/event-stream`,
   `signal: request.signal` y `timeoutMs: 90_000`, y devuelve `res.body` tal cual con `Cache-Control: no-cache,
   no-transform` y `X-Accel-Buffering: no`.
4. **`characters.tsx` → `generate`.** Por cada `partial` llama a `showPreview`, que calcula la hoja con
   `Character.fromPayload` como mucho una vez por cuadro (`requestAnimationFrame`) y le pone encima lo que el usuario
   ya había cargado. Con `done`, `showCharacter` carga la hoja final y suma el `catalog` al catálogo local. Con
   `error`, la hoja vuelve a como estaba (`before`) y el drawer se reabre con el mensaje.

### En la API

1. **`agents/routes.py` → `generate_character_route`.** Valida el body (`CharacterRequest`, espejo de `contract.ts`),
   responde 503 si falta `OPENAI_API_KEY` y **recién ahí** cobra el cupo con `require_generation_quota` (detalle en
   [Cupo diario](./flow-quota.md)). Con `Accept: text/event-stream` devuelve un `StreamingResponse` sobre
   `generation_events`; si no, espera `run_generation` y responde JSON (502 si el modelo falla).
2. **`generation_events`.** Una `asyncio.Queue` une los avisos del generador (`emit`) con la respuesta. La producción
   corre en una tarea aparte; cuando Starlette cierra el generador (el cliente se fue), la tarea se cancela y la
   llamada al modelo se corta.
3. **`run_generation` → `generate_steps`.** Abre la traza (`ai_trace`, raíz `character_generation` en LangSmith) y
   corre los dos pasos. Si el paso 1 falla, devuelve la planilla con `quota.refund` (con tope diario) y relanza.
4. **Paso 1: `agents/character.py` → `generate_character`.**
   - Fija la semilla al empezar: la del pedido o `random.random()`.
   - Emite `stage: thinking` y corre el agente (`stream_once`) con `astream(stream_mode=["messages", "values"])`.
   - El agente sale de `build_character_agent`: `create_agent` **sin tools**, con el system prompt dinámico por idioma,
     `ModelRetryMiddleware(max_retries=1, retry_on=TRANSIENT_ERRORS, on_failure="error")`,
     `ModelCallLimitMiddleware(run_limit=3)` y `response_format=ProviderStrategy(character_llm_schema(), strict=True)`.
   - El esquema que ve el modelo es la proyección de `character.schema.json` que arma `agents/schemas.py` →
     `llm_schema` (ver abajo).
   - Con el primer texto emite `stage: writing`; cada pedazo pasa por `PartialJson.feed` y, si hay snapshot nuevo, por
     `preview_payload`, y sale como `partial`.
5. **`build_payload`.** Borra los `null` (`drop_nulls`), agrega `v: 1`, **valida contra el esquema completo**
   (`payloads.validation_errors`) y después tira los dados (`apply_scores`) y pone el botín (`apply_request`). Si el
   JSON no valida, hay un intento más (`MAX_ATTEMPTS = 2`). Todo el paso tiene `asyncio.wait_for(…, 80)`.
6. **Dados: `agents/abilities.py`.** `roll_scores(seed, clase, método)` tira con `random.Random(seed)`: 4d6 sin el
    menor (3d6 para `civilian`), heroico (7 grupos de 4d6 sin unos, se descarta el peor) o compra de puntos (el
    arreglo fijo `15, 14, 13, 12, 10, 8`). `assign_rolls` le da la tirada más alta a la puntuación más alta que puso
    el modelo.
7. **Botín: `agents/loot.py`.** `roll_loot` tira la receta del nivel de equipo en las tablas d100 A–E de
    `schemas/loot-tables.json`, con su propio generador (`random.Random(f"{seed}:loot")`). `place_loot` lo pone en
    `items`/`potions`/`scrolls` (hoja 3) si la ficha es extensa, o al final de `gear`. Detalle en
    [Tablas de botín](../ai/loot-tables.md).
8. **Entre pasos.** Si el personaje tiene clases de aventurero (`class_levels`), se emite `stage: choosing` y un
    `partial` con el personaje entero y validado, para que se vea mientras se eligen conjuros y dotes.
9. **Paso 2: `agents/choices.py` → `add_choices`.** Corre con `asyncio.timeout` igual a lo que queda de los 80 s.
    - `load_candidates` trae de la base los conjuros de la lista de cada clase lanzadora y las dotes, **solo SRD**
      (`owner_id IS NULL`), en orden estable.
    - `build_slots` calcula cuántos tocan con `progression.py` (trucos, preparados, dotes de origen, generales,
      estilos de combate). Si un casillero pide tantos como opciones hay, se toman todos sin preguntar.
    - Si quedan casilleros (`slots`), `related_spells` busca los conjuros afines a la historia (ver la nota de abajo)
      y `build_choices_message` los pone primero en cada casillero.
    - Arma un agente con `choices_schema`: un array de enteros por casillero, con `enum` de los ids válidos. El modelo devuelve ids; `pick` se queda con los válidos, sin repetir y hasta la
      cantidad pedida.
    - **Si no hay nada que elegir, no se llama al modelo.** Lo que el usuario ya escribió en la hoja (conjuros o dotes)
      tampoco se pide.
    - El resultado se vuelve a validar contra el esquema.
10. **`catalog_for`.** Con los ids elegidos, busca sus nombres en el idioma del pedido (SRD y tarjetas propias). Si
    algo del paso 2 falla, se loguea y el personaje sale **sin conjuros ni dotes**, con la planilla cobrada.
11. **`done`** con `{ payload, catalog }`, o **`error`** con `{ code: "generation_failed", message }`.

:::note Conjuros afines a la historia (RAG)
Antes de armar el mensaje del paso 2, `choices.py` → `related_spells` embebe el texto del personaje (una sola llamada
a OpenAI, con tope de 5 s, `RELATED_TIMEOUT_SECONDS`). Después `rank_by_slot` ordena cada casillero de conjuros contra
`spell_embeddings` (`rank_spells`). En el mensaje, cada casillero lista primero sus 20 conjuros más afines (5 si son
trucos), uno por línea con la primera oración de su descripción (`spell_summary`), y deja el resto en «Otros».

- El `enum` del esquema **no cambia**: solo cambia el orden y el contexto que ve el modelo, así que nunca puede
  elegir algo fuera de la lista.
- Las dotes y las listas más cortas que el tope no se ordenan (`related_limit`).
- Ante cualquier falla (no hay embedder u OpenAI tarda), `related_spells` devuelve `{}`; con la tabla vacía, listas
  vacías. En los dos casos el mensaje sale como antes, solo con nombres.
- La consulta a la base corre aparte y solo si llegó el vector. Así un hilo colgado esperando a OpenAI nunca comparte
  la `Session` del pedido.

Lo introdujo `f8b845e`. En producción, `spell_embeddings` lo llena `migrate-production.yml`, que corre
`scripts/embed.py` después del seed, pero solo si el environment `production` tiene `OPENAI_API_KEY`; si no, el paso
se saltea y la generación funciona igual, sin afines. El detalle está en
[Embeddings y RAG](../ai/embeddings-and-rag.md).
:::

## Por qué así

### Un route handler y no una Server Action

- **Por qué:** una Server Action devuelve un solo valor al final; para que la hoja se llene en vivo hace falta pasar un
  stream. El route handler deja la URL de la API y el JWT en el servidor, como `apiFetch`.
- **Qué se descartó:** llamar a la API desde el navegador (expondría el JWT y obligaría a CORS) y la Server Action que
  había antes (`generate.ts` hoy solo trae el cupo).
- **Consecuencia o costo:** un route handler no trae la defensa CSRF de las acciones: se agrega a mano con
  `isSameOriginJson`. Y `next/root-params` no anda ahí, así que el idioma viaja en el cuerpo.

### `no-transform`, `X-Accel-Buffering` y la señal del navegador

- **Por qué:** cualquier proxy que comprima junta los pedazos y se pierde el streaming; `no-transform` lo prohíbe y
  `X-Accel-Buffering: no` apaga el buffer de nginx. La señal del pedido (`request.signal`) llega hasta el `fetch` a la
  API: si el usuario cierra la pestaña, se corta la conexión, Starlette cierra el generador y la tarea cancela la
  llamada al modelo.
- **Qué se descartó:** dejar que el pedido siga solo (gastaría tokens para nadie).
- **Consecuencia o costo:** una desconexión **no** devuelve la planilla: el modelo ya gastó. Lo protege
  `test_closing_the_stream_stops_the_model_and_keeps_the_charge`.

### El cupo se cobra en el handler

- **Por qué:** FastAPI resuelve las dependencias antes de validar el body; si el cupo fuera una dependencia, un 422 (o
  el 503 por falta de clave) costaría una planilla.
- **Qué se descartó:** `Depends(require_generation_quota)`.
- **Consecuencia o costo:** el handler tiene que acordarse de cobrar antes de responder en los dos modos. Lo protegen
  `test_invalid_body_does_not_consume_quota` y `test_missing_key_does_not_consume_quota`. El 429 sale como status
  también en SSE, porque se revisa antes de abrir el stream.

### 80 s en la API, 90 s en la web, un solo presupuesto

- **Por qué:** el que corta tiene que ser la API, que sabe devolver la planilla y mandar un `error` prolijo. Los dos
  pasos comparten el tope: el paso 2 recibe `GENERATION_TIMEOUT_SECONDS - transcurrido`.
- **Qué se descartó:** topes separados por paso, que podían sumar más que el corte de la web.
- **Consecuencia o costo:** un paso 1 lento deja poco para el paso 2, que entonces se corta y el personaje sale sin
  conjuros (`test_slow_choices_are_cut`).

### Salida estructurada estricta con una proyección del esquema

- **Por qué:** con `ProviderStrategy(strict=True)` OpenAI garantiza JSON que cumple la gramática. Pero el modo strict
  exige que toda propiedad esté en `required` y no acepta `minimum`, `maximum`, `pattern` ni `maxItems`.
  `llm_schema` arma una proyección: las opcionales pasan a `anyOf [tipo, null]`, saca lo no soportado, deja solo los
  ids de tabla en `cls` (el generador no inventa clases), oculta las referencias a tarjetas (`{"herb": 3}`,
  `{"forge": 7}`) y omite lo que pone el código (`LLM_OMIT`: `v`, `scoring`, `over`, `feats`, `spells`, `items`,
  `potions`, `scrolls`). Después, `drop_nulls` borra los `null` y se valida contra el esquema **completo**.
- **Qué se descartó:** `ToolStrategy` (una tool falsa para forzar la forma) y mandar el esquema completo.
- **Consecuencia o costo:** los rangos (puntuaciones de 3 a 18, largos) se validan después, no en la gramática; un JSON
  fuera de rango cuesta un intento más. Si `schema.ts` renombra un campo de `LLM_REQUIRE` o `LLM_ORDER`, `llm_schema`
  tira `KeyError` al arrancar, no en producción. Más en [Esquema para el LLM](../ai/llm-schema.md).

### El orden del esquema es el orden de escritura

- **Por qué:** en modo strict el modelo escribe las claves en el orden del esquema. `LLM_ORDER` pone primero `name`,
  `species`, `cls`, `sub`, `lvl`, `bg` y `abilities`: la hoja se llena de arriba a abajo y las tiradas se aplican
  apenas hay clase.
- **Qué se descartó:** dejar el orden de `schema.ts`, que pone la historia antes que la clase.
- **Consecuencia o costo:** el mock (`WRITE_ORDER` en `mock-stream.ts`) copia este orden a mano; si cambia uno, hay
  que cambiar el otro. `test_llm_schema_puts_who_they_are_first` lo protege del lado de la API.

### El modelo ordena, el código tira

- **Por qué:** un modelo no tira dados: pondría siempre puntuaciones altas o repetidas. Le pide qué puntuación es la
  más alta y el código tira con semilla. La semilla se fija **al empezar** para que las vistas previas y el payload
  final tiren exactamente los mismos dados: nada salta al terminar.
- **Qué se descartó:** aceptar las puntuaciones del modelo, o tirar al final (la vista previa mostraría otras).
- **Consecuencia o costo:** se valida **antes** de tirar, porque las tiradas taparían puntuaciones del modelo fuera de
  rango o ausentes. `abilities.py` es espejo de `packages/rules/src/dice.ts` y `scoring.ts`: si cambia una regla,
  cambian las dos. Lo protegen `test_rolls_are_reproducible_and_follow_the_model_order` y
  `test_the_preview_rolls_the_same_dice_as_the_final_sheet_even_without_a_seed`.

### El botín sale de tablas, con su propio RNG

- **Por qué:** objetos mágicos, pociones y pergaminos inventados por el modelo romperían el equilibrio. Se tiran en las
  tablas d100 de `loot-tables.json` (generadas desde `packages/rules/src/loot.ts`). El generador aparte
  (`{seed}:loot`) hace que tener o no tener botín no cambie las tiradas de puntuaciones.
- **Qué se descartó:** pedirle al modelo los objetos, o compartir el RNG con las puntuaciones.
- **Consecuencia o costo:** el prompt le prohíbe escribir objetos mágicos. Sin semilla no hay botín (no sería
  reproducible), pero el endpoint siempre fija una.

### Conjuros y dotes por id entero, en un segundo paso

- **Por qué:** elegir de un `enum` de enteros armado desde la base garantiza que cada conjuro existe, es de la lista de
  la clase y del nivel correcto; y cuesta menos tokens que escribir nombres. Las cantidades salen de las tablas de la
  SRD (`progression.py`), no del modelo.
- **Qué se descartó:** que el paso 1 escriba conjuros por nombre, una tool de búsqueda y fine-tuning (ver
  [Etapas](../ai/stages.md#por-qué-no-una-tool-de-búsqueda)).
- **Consecuencia o costo:** dos llamadas al modelo por personaje lanzador. Las tarjetas de usuario nunca entran como
  candidatas (`test_candidates_leave_out_user_cards`).

### Si el paso 2 falla, el personaje sale igual

- **Por qué:** el personaje del paso 1 ya está entero y validado; perderlo por un fallo de conjuros sería peor que
  entregarlo sin ellos.
- **Qué se descartó:** fallar todo y devolver la planilla.
- **Consecuencia o costo:** la planilla se cobra aunque falten conjuros. El `catalog` se asigna recién cuando todo
  salió bien: sin catálogo, la hoja mostraría ids pelados. Lo protege `test_failed_choices_keep_the_character`.

### Snapshots completos, no deltas

- **Por qué:** `PartialJson` (`agents/partial.py`) devuelve el objeto entero hasta ahí. Si el modelo reintenta, la
  siguiente instantánea pisa a la anterior sin que el cliente tenga que deshacer nada. Una clave está completa cuando
  empezó la siguiente; la que se está escribiendo solo se muestra si es texto que crece (`LIVE_TEXT`: `name`, `look`,
  `story`, `chronicle`), nunca un id o un número a medias. El texto se manda como mucho cada 0,15 s.
- **Qué se descartó:** mandar deltas de texto y reconstruir el JSON en el navegador.
- **Consecuencia o costo:** más bytes por evento. Cuando cambia el id de mensaje del stream (otra llamada al modelo,
  por un reintento del middleware), `stream_once` llama a `partial.reset()` y la vista previa empieza de cero.

### Una sola capa de reintentos

- **Por qué:** los errores pasajeros del proveedor (`ModelRateLimitError`, `ModelAPIError`, `ModelConnectionError`,
  `ModelTimeoutError`) se reintentan **una vez** con `ModelRetryMiddleware`; el cliente tiene `max_retries=0` para
  que dos capas no multipliquen los pedidos. Un JSON inválido tiene **un intento más**. Un rechazo
  (`ModelRefusalError`) **nunca** se reintenta: sería pagar otro «no».
- **Qué se descartó:** los reintentos del SDK de OpenAI, y reintentar todo igual.
- **Consecuencia o costo:** `on_failure="error"` es obligatorio: con el default, al agotar los reintentos el agente
  termina «bien» sin respuesta. Ningún test lo protege: los tests del paso 1 usan `FakeAgent`, que no pasa por
  `ModelRetryMiddleware`. La regla de «JSON inválido un intento más, rechazos nunca» sí la protegen
  `test_invalid_answer_is_retried_once`, `test_two_invalid_answers_fail` y `test_refusal_is_not_retried`.

### `FinalAnswerChatOpenAI` limpia el `commentary`

- **Por qué:** en algunos pedidos con salida estructurada, la Responses API manda un mensaje extra con
  `phase: "commentary"`, y LangChain concatena todos los bloques de texto antes de parsear el JSON. `agents/models.py`
  lo saca en `_generate`, `_agenerate` y `_astream` (en streaming, la fase llega solo en el primer bloque de cada ítem,
  así que anota sus `index`). El modelo corre con effort `low`, `timeout=40` y sin `temperature`, `top_p` ni `seed`,
  que `gpt-6-luna` no documenta.
- **Qué se descartó:** parsear a mano la salida del modelo.
- **Consecuencia o costo:** una subclase que hay que revisar al actualizar `langchain-openai`. Lo protegen
  `test_commentary_blocks_are_removed` y `test_streamed_commentary_is_dropped`. Más en
  [Reglas para el modelo](../ai/model-rules.md).

## Qué se hizo

| Commit | Qué introdujo |
| --- | --- |
| `e16bf3c` (#15) | Generador real con conjuros y dotes por id y cupo visible |
| `1f44b9d` (#17) | Tope diario a las devoluciones de cupo por generación fallida |
| `7e215b3` (#18) | La hoja se llena en vivo: SSE, `PartialJson`, route handler, mock con stream y etapas |
| `ea438eb` (#19) | Nivel de equipo, largo de la historia y botín tirado en tablas |
| `3a73b4e` | Campos `gender` y `portrait` en lo que escribe el modelo |
| `ab95e76` | Métodos de puntuación (heroico, compra de puntos) y trazas de LangSmith |
| `f8b845e` | Conjuros afines a la historia en el paso 2 (vectores de `spell_embeddings`) |

## Trampas

| Si cambiás… | Se rompe… | Lo protege |
| --- | --- | --- |
| El cupo a una dependencia | Un 422 cobra una planilla | `test_invalid_body_does_not_consume_quota` |
| `LLM_ORDER` sin tocar el mock | El mock deja de parecerse al real | — (revisión a mano de `WRITE_ORDER`) |
| Un campo de `schema.ts` que está en `LLM_REQUIRE`/`LLM_ORDER` | `llm_schema` tira `KeyError` | `test_llm_schema_is_strict` |
| Validar después de tirar | Pasan puntuaciones del modelo fuera de rango | — (`test_out_of_range_is_rejected` prueba un `lvl` fuera de rango, que las tiradas no tocan) |
| El RNG del botín por el de las puntuaciones | Las tiradas cambian según haya o no botín | — (`test_loot.py` cubre solo la reproducibilidad del botín) |
| `max_retries` del cliente | Reintentos multiplicados | — |
| Quitar `on_failure="error"` | El agente termina sin respuesta y sin error | — |
| El orden de `load_candidates` (`level`, `id`) | El `enum` y el mensaje cambian entre pedidos con los mismos datos | — |
| El tope de 80 s por encima del de la web | Corta Next antes que la API y no se devuelve el cupo | — |
| Los nombres de evento | La web ignora los eventos que no conoce (`WIRE_EVENTS`) | `test_stream_shows_progress_then_the_character` |

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/characters/characters.tsx` | Drawer, `submit`, `generate`, vistas previas y carga final |
| `apps/web/app/[lang]/characters/stream.ts` | Cliente SSE: `streamCharacter`, `parseEvent`, `readEvent` |
| `apps/web/app/[lang]/characters/contract.ts` | `CharacterRequest`, `normalizeRequest`, tipos de eventos |
| `apps/web/app/[lang]/characters/mock-stream.ts` | Stream falso con `GENERATOR=mock` |
| `apps/web/app/api/characters/generate/route.ts` | Route handler: sesión, CSRF, pasa el stream de la API |
| `apps/web/lib/api.ts` | `apiFetch`: JWT, corte y señal combinada |
| `apps/api/agents/routes.py` | Ruta, cupo, SSE, presupuesto compartido y devoluciones |
| `apps/api/agents/character.py` | Paso 1: agente, semilla, reintentos, `build_payload`, vistas previas |
| `apps/api/agents/schemas.py` | Proyección strict del esquema y `drop_nulls` |
| `apps/api/agents/abilities.py` | Tiradas con semilla y asignación por orden |
| `apps/api/agents/loot.py` | Botín en tablas d100 con su propio RNG |
| `apps/api/agents/choices.py` | Paso 2: candidatos, casilleros, `enum` de ids y `pick` |
| `apps/api/agents/progression.py` | Cuántos conjuros y dotes por clase y nivel (SRD) |
| `apps/api/agents/partial.py` | `PartialJson`: snapshots completos del JSON a medio escribir |
| `apps/api/agents/models.py` | `FinalAnswerChatOpenAI`, `build_chat_model` y errores reintentables |
| `apps/api/tests/test_generation_route.py`, `test_character.py`, `test_choices.py`, `test_partial.py`, `test_loot.py` | Tests sin red ni modelo |
