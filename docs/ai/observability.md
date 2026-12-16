---
title: Trazas de IA (LangSmith) y LangGraph Studio
sidebar_label: Trazas y Studio
sidebar_position: 7
description: Cómo ver en LangSmith qué se le pide a cada modelo, qué responde, cuántos tokens gasta y para qué usuario, y cómo correr los grafos en LangGraph Studio.
---

Cada llamada a un modelo que hace `apps/api` puede quedar registrada en **LangSmith**: el prompt, la respuesta, los
tokens, el costo, la duración, los errores y **qué usuario la pidió**. Para desarrollar, **LangGraph Studio** muestra
los grafos y deja correrlos paso a paso.

:::note Apagado por defecto
Sin `LANGSMITH_TRACING=true` y `LANGSMITH_API_KEY` no se manda nada a LangSmith. Los tests nunca mandan trazas
(`tests/conftest.py`, fixture `no_tracing`).
:::

## Qué se traza

| Operación (`operation`) | Dónde empieza | Qué cuelga adentro |
| --- | --- | --- |
| `character_generation` | `agents/routes.py` `run_generation` | `character` (el agente de la ficha, con streaming), `embeddings` (los conjuros afines a la historia, si hay casilleros que ordenar), `choices` (conjuros y dotes), y cada `ChatOpenAI` con sus tokens |
| `portrait` | `portraits/service.py` `start` | El grafo `portrait` con sus nodos, `look_translation` (si traduce el aspecto) y `gemini_image` o `mai_image` |
| `embedding` | `characters/embeddings.py` `refresh_embedding_task` | `embeddings`, con los textos y la cantidad de vectores |

`db:embed` (`scripts/embed.py`) no abre ningún `ai_trace`: el backfill no se traza.

Todas las corridas llevan esta metadata, que sirve para filtrar en LangSmith:

- `user_id`: el id de la cuenta.
- `operation`: el nombre de la operación, que también va como etiqueta.
- Según la operación, también `locale`, `plan`, `character_id`, `backend` y `references`.

Para ver lo que gastó una persona, filtrá por `metadata.user_id`.

Dos cosas no viajan nunca:

- **Las imágenes.** `strip_binary` (`observability.py`) cambia todo `bytes` por su tamaño (`<bytes: 1.4 MB>`) antes
  de subir. Las láminas de referencia aparecen solo por su nombre.
- **Las claves.** La de Gemini va en un header y no forma parte de las entradas.

:::caution El texto de los usuarios sí viaja
Las descripciones, el aspecto y la historia que escribe el usuario quedan guardados en LangSmith como parte del
prompt.
:::

### Costo

- **gpt-6-luna:** LangChain reporta los tokens solo. Si LangSmith no conoce el precio del modelo, se carga en
  **Settings → Model pricing** con el nombre `gpt-6-luna`.
- **Gemini (imágenes):** la corrida `gemini_image` lleva `usage_metadata`, armado desde `usageMetadata`. El
  razonamiento cuenta como salida y figura en `output_token_details.reasoning`. Además lleva
  `ls_provider=google_genai` y `ls_model_name` con el modelo (por defecto `gemini-3.1-flash-lite-image`). Los
  tokens de salida de imagen tienen otro precio que los de texto: cargá el modelo en Model pricing con el precio
  de salida de imagen.
- **MAI:** cobra por imagen, no por token. La corrida lleva el deployment pero no tokens.
- **Embeddings:** `embed_documents` no devuelve el uso, así que `OpenAIEmbedder.embed` (`embedder.py`) cuenta los
  tokens con `tiktoken`, con el tokenizador del modelo (o `cl100k_base`, el de los `text-embedding-3`, si `tiktoken` no
  lo conoce), y los carga en la corrida `embeddings` como `usage_metadata`, con `ls_provider=openai` y
  `ls_model_name`. Así LangSmith calcula el costo igual que si OpenAI lo hubiera informado. Lo prueba
  `test_embeddings_record_the_tokens_they_bill`.

## Configuración

En `apps/api/.env` (local) o en las variables del proyecto de Vercel:

| Variable | Valor |
| --- | --- |
| `LANGSMITH_TRACING` | `true` para activar |
| `LANGSMITH_API_KEY` | smith.langchain.com → Settings → API Keys |
| `LANGSMITH_ENDPOINT` | `https://api.smith.langchain.com` (EE. UU.); la UE es `https://eu.api.smith.langchain.com` |
| `LANGSMITH_AGENT_ID` | `compendiosinfinitos`: el id del agente en LangSmith, no su nombre visible |
| `LANGSMITH_AGENT_ENVIRONMENT` | `local` en la máquina de desarrollo; `development`, `staging` o `production` en los desplegados |
| `LANGSMITH_PROJECT` | Solo sin agente: `compendios-dev` (el valor por defecto), `compendios-preview` y `compendios-prod` |

`settings.py` lee las variables y `observability.py` arma el cliente. No se usa el SDK con variables de entorno
porque `pydantic-settings` no exporta el `.env` a `os.environ`.

### Agente o proyecto

El workspace de LangSmith está organizado por agentes. `compendiosinfinitos` es el agente de toda la app y tiene
cuatro entornos fijos, cada uno con su proyecto de trazas (`compendiosinfinitos-local`,
`compendiosinfinitos-development`, `compendiosinfinitos-staging` y `compendiosinfinitos-production`).

- Con `LANGSMITH_AGENT_ID` y `LANGSMITH_AGENT_ENVIRONMENT`, `ai_trace` manda las corridas al agente
  (`tracing_context(address=...)`) e ignora `LANGSMITH_PROJECT`. Si falta una de las dos, `Settings` no arranca:
  el SDK, con medio par, no tira error y deja todo sin trazar.
- Sin agente, `ai_trace` usa `LANGSMITH_PROJECT`. Ese respaldo existe para los entornos que todavía no se migraron.
- No hay que poner las dos cosas en el mismo `.env`. LangGraph Studio (`langgraph.json`) carga el archivo en
  `os.environ`, y ahí el SDK, si ve proyecto y agente a la vez, no traza nada.

Para encontrar una traza: LangSmith → el agente → el entorno, y filtrar por `metadata.operation` o
`metadata.user_id`.

### Por qué hay un flush

LangSmith manda las trazas por lotes desde un hilo aparte, y en Vercel la función se puede congelar apenas
responde. Por eso cada operación termina con `flush_traces()`, también cuando el usuario corta el SSE a mitad: lo
que el modelo alcanzó a gastar queda registrado.

- **Por qué:** sin el flush, las trazas que todavía no salieron del hilo se pierden cuando Vercel congela la función
  al responder. `run_generation` lo llama en un `finally`, y `refresh_embedding_task` también.
- **Qué se descartó:** confiar en que el hilo de LangSmith alcance a mandar todo solo.
- **Consecuencia o costo:** `flush_traces()` bloquea hasta que salen las trazas; desde código async va con
  `run_in_threadpool`. Si LangSmith falla, se loguea y el pedido sigue.

## Cómo se arma (para sumar una llamada nueva)

1. La operación corre dentro de `with ai_trace("mi_operacion", user_id=...)`, y al final llama a `flush_traces()`
   (con `run_in_threadpool` si el código es async). Lo que corra adentro con LangChain o LangGraph se traza solo.
2. Si la llamada es a un modelo **fuera de LangChain** (HTTP directo), la función va con
   `@traceable(run_type="llm", name=..., process_inputs=..., process_outputs=...)`. Adentro, con
   `get_current_run_tree().set(...)`, se cargan `ls_provider`, `ls_model_name` y `usage_metadata`
   (ejemplo: `annotate_run` en `portraits/provider.py`).
3. A las corridas de LangChain se les da nombre con `config={"run_name": "..."}`.

## LangGraph Studio (solo local)

```bash
pnpm --filter @repo/api studio
```

Levanta `langgraph dev` (paquete `langgraph-cli[inmem]`, solo en el grupo `dev`) en `http://127.0.0.1:2024`. Studio se
abre en `https://smith.langchain.com/studio/?baseUrl=http://127.0.0.1:2024`, con la sesión de LangSmith iniciada.
Los grafos se declaran en `apps/api/langgraph.json` y salen de `apps/api/studio.py`:

- **`character`:** el agente del generador. El pedido se escribe como mensaje (se puede copiar de una traza de
  `character` en LangSmith) y el idioma va en el contexto (`locale`).
- **`portrait`:** recibe `character_id` (de la base de `DATABASE_URL`) y corre el grafo del retrato como subgrafo.
  Guarda la lámina en `apps/api/.portraits/studio/` y **no toca el cupo ni el estado del retrato**. Usa el
  proveedor de `PORTRAITS_BACKEND`: con `gemini` o `mai` **cobra**, así que para revisar el prompt conviene
  `PORTRAITS_BACKEND=mock`.
- `choices` no está en Studio: su esquema se arma en cada pedido a partir de los candidatos.
