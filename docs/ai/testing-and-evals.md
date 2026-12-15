---
title: Tests y evals del pipeline de IA
sidebar_label: Tests y evals
sidebar_position: 9
description: Cómo se prueba la generación con IA sin llamar al modelo (agentes y modelos falsos, FakeEmbedder, trazas grabadas), cómo se prueba la web sin gastar tokens (GENERATOR=mock), qué ofrecen LangGraph Studio y LangSmith, y qué no hay todavía (evals offline).
---

El pipeline de IA se prueba **sin red y sin gastar tokens**: ningún test de `apps/api` llama a OpenAI, a Gemini ni a
LangSmith. Lo que rodea al modelo (proyección del esquema, tiradas, validación, reintentos, cupo, streaming, trazas,
vectores) se prueba con agentes, modelos y embedders falsos. La calidad de lo que escribe el modelo se mira a mano, con
LangGraph Studio y las trazas de LangSmith: **no hay evals offline** (ni datasets ni evaluadores) en el repo.

## Cómo se usa

```bash
# Todos los tests de la API (los que usan la base se saltean sin TEST_DATABASE_URL)
pnpm --filter @repo/api test

# Solo el generador
cd apps/api; uv run pytest tests/test_character.py tests/test_choices.py tests/test_generation_route.py

# Uno suelto
cd apps/api; uv run pytest tests/test_character.py -k commentary
```

En la web, Playwright levanta `next dev` con `GENERATOR=mock` (`apps/web/playwright.config.ts`): el Route Handler de
generación responde con el generador falso y no gasta tokens ni cupo.

## Qué reemplaza a qué

```mermaid
flowchart LR
    subgraph REAL["En producción"]
        M["gpt-6-luna<br/>(FinalAnswerChatOpenAI)"]
        E["OpenAIEmbedder"]
        L["LangSmith"]
        G["generate_character / add_choices"]
        DB["Neon"]
    end
    subgraph TEST["En los tests"]
        FA["FakeAgent (astream / ainvoke)"]
        SF["StreamingFake (GenericFakeChatModel)"]
        FL["FakeListChatModel"]
        FE["FakeEmbedder (bolsa de palabras)"]
        RC["RecordingClient"]
        MP["monkeypatch de generate_character y add_choices"]
        TDB["branch test de Neon, transacción que se deshace"]
    end
    M -.-> FA
    M -.-> SF
    M -.-> FL
    E -.-> FE
    L -.-> RC
    G -.-> MP
    DB -.-> TDB
```

1. **El paso 1, sin modelo** (`tests/test_character.py`). Tres falsos, según lo que se prueba:
   - `FakeAgent`: devuelve (o tira) lo que le pasen como último estado del stream. Sirve para la política de
     reintentos: `test_invalid_answer_is_retried_once`, `test_two_invalid_answers_fail` y
     `test_refusal_is_not_retried` cuentan las llamadas.
   - `StreamingFake` (un `GenericFakeChatModel` con `bind_tools` que devuelve `self`, porque `ProviderStrategy` lo
     necesita): escribe el JSON de a pedazos dentro del agente real (`build_character_agent`). Prueba la vista previa:
     `test_the_sheet_is_previewed_while_the_model_writes`,
     `test_the_preview_rolls_the_same_dice_as_the_final_sheet_even_without_a_seed`.
   - `FakeListChatModel`: alcanza para comprobar que el agente se arma (`test_agent_builds_with_a_fake_model`).
2. **La proyección del esquema**, sin falsos: `test_llm_schema_is_strict` comprueba que todo objeto tenga todas sus
   propiedades en `required` y `additionalProperties: false`, que no queden `minimum` ni `pattern`, que el título sea
   `"Character"`, que `cls` no acepte homebrew, que el tesoro no esté y que `chronicle` admita `null`.
   `test_llm_schema_puts_who_they_are_first` (orden de `LLM_ORDER`) y `test_llm_schema_hides_card_refs` (sin
   referencias a la Forja ni al herbolario) completan la guarda.
3. **El commentary**, con el cliente real de OpenAI pero sin red: `test_commentary_blocks_are_removed` prueba
   `drop_commentary` y `test_streamed_commentary_is_dropped` reemplaza `ChatOpenAI._astream` con `monkeypatch` para
   que `FinalAnswerChatOpenAI` reciba bloques `commentary` como los del modelo real.
4. **El paso 2** (`tests/test_choices.py`): los candidatos salen de un catálogo sintético (las dotes, de
   `seeds/feats.json`) y el agente es un `FakeAgent` con `ainvoke` que guarda el mensaje. Prueba los casilleros por
   clase y nivel, las listas cortas que se toman enteras, la dote excluida, el prerrequisito de STR o DEX 13, a
   `civilian` sin nada, que no se pida lo que la hoja ya trae, `pick`, el esquema estricto
   (`test_schema_is_strict`) y que sin nada que elegir no se llame al modelo
   (`test_nothing_to_choose_skips_the_model`).
   - **Los conjuros afines (RAG).** Un fixture autouse, `no_embedder`, pone `agents.choices.get_embedder` en
     `lambda: None`: con `OPENAI_API_KEY` en el `.env`, si no, se llamaría a OpenAI. Los tests del RAG lo reemplazan
     por `FakeEmbedder` y, cuando hace falta, `rank_spells` por un orden fijo. Prueban que sin afines el mensaje no
     cambie (`test_message_without_related_is_unchanged`), que los afines vayan primero con su resumen y el resto en
     «Otros», que el `enum` no cambie, que haya **un solo** embedding para todos los casilleros
     (`test_add_choices_uses_one_embedding_for_every_spell_slot`), el tope de afines por casillero, que no se embeba
     si la hoja ya trae conjuros o no hay casilleros de conjuros, y que un embedder lento o roto, o un ranking que
     falla, vuelvan al mensaje de siempre (`test_slow_or_failing_embedder_falls_back_to_the_plain_message`,
     `test_failing_ranking_falls_back_to_the_plain_message`). Todo sin base: el catálogo es sintético.
5. **La ruta** (`tests/test_generation_route.py`): `fake_generator` y `fake_choices` reemplazan `generate_character`
   y `add_choices` en `agents.routes`. Prueba cuándo se cobra la planilla y cuándo se devuelve: 429 sin cupo, body
   inválido y falta de clave sin cobrar, devolución con tope diario, paso 2 que falla o se pasa de tiempo
   (`test_slow_choices_are_cut` baja `GENERATION_TIMEOUT_SECONDS` a 0,05 s), los eventos SSE y que cortar el stream
   cancele el modelo y **no** devuelva la planilla
   (`test_closing_the_stream_stops_the_model_and_keeps_the_charge`). Usa el fixture `client`, que necesita la base.
6. **Las trazas** (`tests/test_observability.py`): `RecordingClient` es un `Client` de LangSmith que graba las
   corridas en vez de mandarlas (con los mismos `hide_inputs`/`hide_outputs` que el real). Los fixtures `recorder` y
   `agent_recorder` prenden la traza hacia un proyecto o un agente falsos. Prueba que una generación sea **una**
   traza con el usuario (`test_generation_is_one_trace_with_the_user`), que no viajen bytes, el uso de Gemini y que
   los embeddings carguen los tokens que se cobran (`test_embeddings_record_the_tokens_they_bill`).
7. **Los vectores de conjuros** (`tests/test_spell_embeddings.py`): el texto en inglés, que el refresco no vuelva a
   pedir lo que está al día ni embeba tarjetas de usuario, el orden de `rank_spells` y el borrado en cascada. Usa la
   base y `FakeEmbedder`.

## Fixtures comunes (`tests/conftest.py`)

| Fixture | Qué hace |
| --- | --- |
| `no_tracing` (autouse) | Apaga LangSmith en `settings` y en el entorno, aunque el `.env` lo tenga prendido. Saca también `LANGSMITH_AGENT_ID`, `LANGSMITH_AGENT_ENVIRONMENT` y `LANGSMITH_PROJECT` del entorno |
| `session` | Con `TEST_DATABASE_URL` (branch `test` de Neon), una transacción por test que se deshace al final; sin ella, el test se saltea |
| `client` | `TestClient` con sesión iniciada: reemplaza la sesión, el usuario, `get_embedder` (por `FakeEmbedder`) y la fábrica de sesiones de las tareas de fondo |
| `current_user`, `login_as` | Quién hace los pedidos del `client`; `login_as()` pasa a un usuario nuevo y `login_as(user_id)`, a uno conocido |
| `embedder` | `FakeEmbedder`: un vector por bolsa de palabras (sha256 de cada palabra, no `hash()`, que cambia entre corridas). Dos textos con palabras en común quedan cerca. `calls` guarda los textos embebidos |
| `valid_payload` | Un payload mínimo válido |

Para que `settings` se pueda importar sin base, `conftest.py` pone un `DATABASE_URL` de relleno: SQLAlchemy no se
conecta hasta el primer pedido.

## Por qué así

### Ningún test llama a un modelo

- **Por qué:** los tests corren en CI (`ci.yml` corre `uv run pytest` sin base) y en cada cambio. Con un modelo de
  verdad serían lentos, costarían plata y fallarían al azar. Lo que se puede romper con un cambio de código (la
  proyección, los reintentos, el cupo, el streaming) no depende de lo que escriba el modelo.
- **Qué se descartó:** grabar respuestas reales (tipo cassettes) y tests contra el modelo en CI.
- **Consecuencia o costo:** un cambio de comportamiento del proveedor (como el mensaje `commentary`) no lo detecta
  ningún test hasta que alguien lo reproduce con un falso.

### Falsos al nivel justo

- **Por qué:** cada falso reemplaza lo mínimo para lo que se prueba. La política de reintentos se prueba con un
  `FakeAgent` que no tiene LangChain adentro; la vista previa, con el agente real y un modelo que escribe de a
  pedazos; el commentary, con `FinalAnswerChatOpenAI` de verdad y solo `_astream` reemplazado. La ruta reemplaza los
  dos pasos enteros: ahí lo que importa es el cupo.
- **Qué se descartó:** un único falso para todo.
- **Consecuencia o costo:** si cambia la forma del stream de LangGraph (`stream_mode=["messages", "values"]`),
  `FakeAgent` puede seguir pasando y el agente real fallar; lo cubren los tests con `StreamingFake`.

### Las trazas se graban, no se mandan

- **Por qué:** lo que se quiere asegurar es la estructura (una raíz `character_generation` con `character` colgando,
  el `user_id` en la metadata, sin bytes), y eso se ve en las corridas grabadas.
- **Qué se descartó:** un proyecto de LangSmith para tests.
- **Consecuencia o costo:** `no_tracing` es autouse: un test nuevo que necesite trazas las tiene que prender a mano,
  con `recorder`.

## En la web: `GENERATOR=mock`

`apps/web/app/api/characters/generate/route.ts` mira `process.env.GENERATOR`: con `mock`, responde con
`mockGenerationStream` (`app/[lang]/characters/mock-stream.ts`), que cuenta la generación como la API (etapas,
instantáneas que crecen en el orden de `LLM_ORDER`, el tesoro junto al nivel y `done`), sin llamar a FastAPI. Lo usa
Playwright (`playwright.config.ts` lo pone en el `env` del servidor de prueba). Más en
[tests de la web](../web/testing.md).

## LangGraph Studio

```bash
pnpm --filter @repo/api studio
```

Corre `langgraph dev --no-browser` (grupo `dev`, `langgraph-cli[inmem]`) con los grafos de `apps/api/langgraph.json`,
que salen de `apps/api/studio.py`:

- **`character`:** el agente del paso 1 tal cual (`build_character_agent()`). Se le escribe el pedido como mensaje
  (el que arma `build_request_message`; se puede copiar de una traza) y el idioma va en el contexto (`locale`).
  **Llama al modelo real y gasta tokens**, pero no cupo.
- **`portrait`:** el grafo del retrato con un personaje de la base de `DATABASE_URL`. No toca el cupo ni el estado del
  retrato; con `PORTRAITS_BACKEND=mock` no gasta.
- El paso 2 (`choices`) no está: su esquema se arma en cada pedido con los candidatos.

Sirve para revisar el prompt y los pasos de una corrida, no para medir. Detalle en
[trazas y Studio](observability.md#langgraph-studio-solo-local).

## LangSmith

Con `LANGSMITH_TRACING=true` y `LANGSMITH_API_KEY`, cada generación queda trazada con el prompt, la respuesta, los
tokens, el costo y el usuario ([trazas](observability.md)). Es la herramienta para mirar casos reales y fallas. No hay
datasets, evaluadores ni experimentos configurados desde el repo.

## Medir costo y latencia

No hay un benchmark automático. Lo que hay:

- **LangSmith:** filtrar por `metadata.operation` (`character_generation`, `portrait`, `embedding`) y mirar tokens,
  costo y duración de cada corrida. Para ver lo de una persona, `metadata.user_id`.
- **Una medición a mano**, como la que registra [el endpoint](generation-endpoint.md#cómo-está-armado): unos 4 s
  pensando, nombre y clase a los 5 s y el personaje final a los 9,7 s.
- **Para un cambio de prompt o de RAG:** el plan de conjuros afines propone un script descartable que corre
  `add_choices` con tres historias para el mismo personaje, con y sin vectores, y compara las elecciones a ojo
  (`docs/superpowers/plans/2026-12-13-spell-choices-rag.md`, Task 5). Esa medición se hizo dos veces, la segunda con
  5 repeticiones por caso; los resultados están en [vectores y RAG](embeddings-and-rag.md#medición-repetida-45-corridas-2026-12-14).
  El script no quedó en el repo.

Antes de cambiar de modelo, probá bajar o subir `LLM_EFFORT` y medí con esas trazas ([reglas del
modelo](model-rules.md#3-effort-low)).

## Qué se hizo

- `e16bf3c` (#15): `test_character.py`, `test_choices.py` y `test_generation_route.py` con el generador real.
- `7e215b3` (#18): `StreamingFake`, los tests de la vista previa, de SSE y del commentary con streaming.
- `ab95e76`: `test_observability.py` con `RecordingClient`, y `FakeEmbedder` para personajes parecidos.
- `c2c9794`: `test_spell_embeddings.py`.
- `f8b845e`: los tests de los conjuros afines en `test_choices.py`.

## Trampas

| Si… | Qué pasa | Qué lo protege |
| --- | --- | --- |
| Un test nuevo construye el agente sin pasarle un modelo | `build_chat_model()` arma un cliente real; sin clave, falla, y con clave, gasta | Pasar siempre `FakeListChatModel`, `StreamingFake` o un `FakeAgent` |
| Un test usa `client` y llama a algo que guarda personajes | Sin el override, la tarea de fondo llamaría a OpenAI | El `client` de `conftest.py` reemplaza `get_embedder` |
| Un test del paso 2 llega a `related_spells` | `choices.py` llama a `get_embedder()` directo, sin pasar por FastAPI: el override de `client` no alcanza | `no_embedder` (autouse en `test_choices.py`) |
| Corrés pytest con trazas prendidas en el `.env` | Nada: `no_tracing` las apaga | `no_tracing` (autouse) |
| Corrés los tests sin `TEST_DATABASE_URL` | Los que usan `session` o `client` se saltean y parecen pasar | Correrlos con la base antes de mergear (CI los corre en `neon-preview.yml` cuando el PR toca `apps/api/**`) |
| Cambiás el esquema en `schema.ts` | La proyección cambia | `test_llm_schema_is_strict` y compañía |

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/tests/conftest.py` | `no_tracing`, `session`, `client`, `FakeEmbedder`, `valid_payload` |
| `apps/api/tests/test_character.py` | Paso 1: proyección, tiradas, tesoro, reintentos, vista previa y commentary |
| `apps/api/tests/test_choices.py` | Paso 2: casilleros, prerrequisitos, `pick`, esquema, agente falso y conjuros afines con `FakeEmbedder` |
| `apps/api/tests/test_progression.py` | Las tablas de la SRD de trucos, conjuros preparados, dotes generales y estilos de combate |
| `apps/api/tests/test_partial.py` | `PartialJson`: qué se muestra mientras el modelo escribe |
| `apps/api/tests/test_generation_route.py` | La ruta: cupo, devoluciones, tope de tiempo y SSE |
| `apps/api/tests/test_observability.py` | Trazas grabadas con `RecordingClient` |
| `apps/api/tests/test_spell_embeddings.py` | Vectores de conjuros |
| `apps/api/studio.py`, `apps/api/langgraph.json` | Los grafos de LangGraph Studio |
| `apps/web/app/[lang]/characters/mock-stream.ts` | El generador falso de la web (`GENERATOR=mock`) |
