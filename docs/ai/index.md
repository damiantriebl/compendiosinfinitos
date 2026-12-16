---
title: Generación con IA (LangChain, LangGraph y OpenAI)
sidebar_label: Visión general
sidebar_position: 1
description: Cómo se usa LangChain v1, LangGraph y gpt-6-luna de OpenAI para generar personajes, qué decide el modelo y qué decide el código, qué proveedor usa cada paso y en qué etapa está cada pieza.
---

Esta sección explica **cómo se usa LangChain** en Compendios Infinitos para generar personajes de D&D 2024 (y,
más adelante, pueblos enteros y un asistente para quien dirige), y cómo se usan los otros modelos de la API: los
retratos y los vectores. Describe lo que está hecho, el porqué de cada decisión y las trampas del modelo que hay que
evitar.

:::note Estado: etapas 1 y 2 implementadas con gpt-6-luna
`POST /personajes/generar` existe (`apps/api/agents/`) con `langchain` y `langchain-openai`, y la web lo llama con
streaming por SSE desde el Route Handler `app/api/characters/generate/route.ts` (el mock queda para `GENERATOR=mock`).
El modelo es **gpt-6-luna de OpenAI**. El diseño original se había escrito para Claude, pero el código nunca lo usó:
no hay Claude ni `langchain-anthropic` en ningún paso ([reglas del modelo](model-rules.md#antes-se-pensaba-con-claude)).
:::

## Qué proveedor usa cada paso

| Paso | Proveedor y modelo | Dónde | Página |
| --- | --- | --- | --- |
| Personaje (paso 1) | OpenAI `gpt-6-luna`, Responses API, effort `low` | `agents/character.py` | [Endpoint](generation-endpoint.md) |
| Conjuros y dotes (paso 2) | OpenAI `gpt-6-luna`, mismo cliente | `agents/choices.py` | [Etapas](stages.md#etapa-2-conjuros-y-dotes-por-id) |
| Traducción del aspecto para el retrato | OpenAI `gpt-6-luna`, `max_tokens=2000` y `timeout=8` | `portraits/translation.py` | [Retratos](../api/portraits.md) |
| Imagen del retrato | Gemini `gemini-3.1-flash-lite-image` (por defecto), MAI o `mock` (`PORTRAITS_BACKEND`) | `portraits/` | [Flujo del retrato](../architecture/flow-portrait.md) |
| Vectores de personajes y conjuros | OpenAI `text-embedding-3-small`, 1536 dimensiones | `embedder.py` | [Vectores y RAG](embeddings-and-rag.md) |

Los tres usos de `gpt-6-luna` salen de `build_chat_model()` (`agents/models.py`): `FinalAnswerChatOpenAI`, con
`timeout=40` (salvo la traducción) y `max_retries=0`. Las tiradas de dados y el tesoro no son de ningún modelo: los tira
el código con semilla.

## Estado actual y plan

| Pieza | Hoy | Plan |
| --- | --- | --- |
| Route Handler `POST /api/characters/generate` (`app/api/characters/generate/route.ts`) | Pide `/personajes/generar` con `Accept: text/event-stream` y reenvía el stream; con `GENERATOR=mock`, `mock-stream.ts`. El cliente lo lee con `stream.ts` y la hoja se llena mientras el modelo escribe | Hecho ([streaming](generation-endpoint.md#streaming-con-sse)) |
| `POST /personajes/generar` | FastAPI + `create_agent` de LangChain con gpt-6-luna (`apps/api/agents/`). Eventos SSE con `Accept: text/event-stream`; si no, JSON al final | Hecho ([endpoint](generation-endpoint.md)) |
| Cupo diario | Se cobra en el endpoint y se devuelve si el modelo falla (hasta 3 veces por día); la web lo muestra | Hecho |
| Esquema del payload | `character.schema.json`, generado desde `packages/rules/src/schema.ts` | El modelo recibe una proyección reducida ([esquema para el LLM](llm-schema.md)) |
| Conjuros y dotes | Segundo paso del generador: el modelo elige ids de una lista armada desde la base (`agents/choices.py`) | Hecho ([etapas](stages.md#etapa-2-conjuros-y-dotes-por-id)) |
| Conjuros afines a la historia | El paso 2 ordena cada casillero de conjuros por cercanía a la historia (`spell_embeddings`, `db:embed`) | Hecho y medido: no hace las elecciones más temáticas; está por decidirse si se apaga ([vectores y RAG](embeddings-and-rag.md#medición-repetida-45-corridas-2026-12-14)) |
| Retratos | Grafo de LangGraph con Gemini, MAI o `mock` | Hecho ([flujo del retrato](../architecture/flow-portrait.md)) |
| Pueblos y asistente | Nada | [Etapas 3 y 4](stages.md) |

## Por qué LangChain v1, LangGraph y OpenAI

- **`create_agent` de LangChain v1** es la pieza central aunque la primera etapa no tenga tools. Sin tools equivale
  a una sola llamada con salida estructurada, pero ya trae **middleware**: prompt dinámico por idioma, reintentos
  solo de errores pasajeros y un tope de llamadas. Pasar a un agente con tools es agregar tools, no reescribir.
- **LangGraph** (`StateGraph`, `Send`, checkpointers) es lo que viene debajo de `create_agent` y lo que se usa
  directo cuando los pasos los decide el código: el grafo del retrato (`portraits/graph.py`), y más adelante el
  "generá un pueblo" en paralelo y la memoria por partida del asistente. El workflow de dos pasos de conjuros se
  encadena en código, en `agents/routes.py`.
- **gpt-6-luna vía `langchain-openai`** (`FinalAnswerChatOpenAI`, una subclase de `ChatOpenAI`) da **salida
  estructurada estricta** con `ProviderStrategy(schema, strict=True)`: el modelo no puede devolver un id que no esté
  en un `enum`. El modelo sale de `LLM_MODEL` (por defecto `gpt-6-luna`), no queda escrito en el código.
- **Tests sin red:** con un modelo falso se prueba todo lo que rodea al modelo (validación, tiradas, errores,
  cupo) en segundos y sin gastar tokens ([tests y evals](testing-and-evals.md)).

`uv.lock` fija hoy **langchain 1.5.2** y **langchain-openai 1.8.7** o posterior (`pyproject.toml`). Al actualizarlos,
corré los tests de `apps/api`: los del commentary y del modo estricto son los que se rompen primero
([reglas del modelo](model-rules.md)).

## La escalera: subir de escalón solo si el de abajo no alcanza

Un agente cuesta más, tarda más y es menos predecible que una llamada. La regla es usar el escalón más bajo que
resuelva el problema.

| Escalón | Cuándo | Con qué | Etapa del proyecto |
| --- | --- | --- | --- |
| 1. Llamada estructurada | Un pedido produce un JSON | `create_agent(tools=[], response_format=ProviderStrategy(schema))` | **Etapa 1:** un personaje (y monstruos con el mismo patrón) |
| 2. Workflow | Los pasos se conocen de antemano | `StateGraph`, con `Send` para paralelo dinámico | **Etapa 2:** conjuros y dotes por id (dos llamadas fijas, encadenadas en código). **Etapa 3:** un pueblo de N personajes |
| 3. Agente con tools | El modelo tiene que buscar o iterar sin saber cuántas veces | `create_agent(tools=[...])` con límites | Solo como alternativa, si un catálogo no entra en una lista |
| 4. Multi-agente | Dominios grandes, conversación, piezas que se mantienen por separado | Supervisor con subagentes como tools | **Etapa 4:** asistente para quien dirige |

```mermaid
flowchart LR
    E1["Etapa 1: personaje<br/>escalón 1"] --> E2["Etapa 2: conjuros y dotes<br/>escalón 2"]
    E2 --> E3["Etapa 3: pueblo<br/>escalón 2 con Send"]
    E3 --> E4["Etapa 4: asistente<br/>escalón 4"]
```

## Qué decide el modelo y qué decide el código

El principio es el mismo que el del payload compacto: **el modelo elige y narra; el código tira, calcula, fija y
valida**.

| Decide el modelo | Decide el código |
| --- | --- |
| Clase y nivel cuando la hoja no los trae (igual que `resolveClass` y `resolveLevel` del mock) | Las **tiradas** de puntuaciones con el método del pedido (estándar: 3d6 para `civilian` y 4d6 descartando el menor para aventureros; heroico; compra de puntos) con un RNG con semilla |
| El orden de prioridad de las abilities (cuál va más alta) | Reemplazar las puntuaciones del modelo por las tiradas, respetando ese orden |
| Nombre, trasfondo, pericias, armas y armadura por id, rasgos, aspecto, historia, alineamiento, monedas | `v` (versión del payload) y todo lo calculable: modificadores, CA, PG, CD, bonificadores (los calcula `@repo/rules` o el motor en Python) |
| Qué conjuros y dotes, **eligiendo ids de una lista** | La lista de candidatos (desde la base, por clase y nivel) y el `enum` del esquema |
| El idioma del texto narrativo | Qué variante del system prompt se usa (por `locale`, vía `context_schema`) |
| El equipo común y las monedas según el nivel de equipo, y una historia del largo pedido (`chronicle` solo si es larga) | El **tesoro**: objetos mágicos, pociones y pergaminos tirados en las tablas A–E con la semilla ([tablas de tesoro](loot-tables.md)) |
| | La **validación** contra el esquema completo (`payloads.validation_errors`), el cupo y la devolución del cupo si algo falla |

## Diagrama general

```mermaid
flowchart LR
    B["Navegador (stream.ts)"] -->|"POST JSON"| N["Next.js: Route Handler /api/characters/generate"]
    N -->|"apiFetch con Bearer JWT, Accept text/event-stream"| F["FastAPI: POST /personajes/generar"]
    F --> Q["Cupo diario (Postgres)"]
    F --> G["generate_character"]
    G --> A["create_agent sin tools"]
    A -->|"ProviderStrategy (strict)"| C["gpt-6-luna (OpenAI, Responses API)"]
    G --> R["Tiradas con RNG con semilla"]
    G --> V["Validación con jsonschema"]
    F -->|"add_choices (paso 2)"| K["Catálogo: spells y feats"]
    K -->|"candidatos como enum"| C
    G -.->|"stage y partial mientras escribe"| N
    V -->|"done con payload y catalog"| N
    V -->|"error y devolución del cupo"| N
    N -->|"SSE sin tocar"| B
```

## Mapa de esta sección

| Página | Qué tiene |
| --- | --- |
| [El endpoint de generación](generation-endpoint.md) | `POST /personajes/generar` paso a paso: request, tiradas, mensaje, agente, validación, cupo, errores, streaming por SSE, diagrama de secuencia, archivos y variables |
| [El esquema para el LLM](llm-schema.md) | Por qué no se manda `character.schema.json` entero y cómo se arma la proyección `llm_schema` |
| [Reglas del modelo](model-rules.md) | Las reglas y trampas de gpt-6-luna con LangChain (modo estricto, commentary, effort, reintentos, tiempos), con el porqué de cada una |
| [Etapas futuras](stages.md) | Conjuros y dotes por id, "generá un pueblo" con LangGraph y el asistente con memoria, y cómo cada una usa el cupo |
| [Equipo, historia y tesoro](loot-tables.md) | Nivel de equipo, largo de la historia y el tesoro tirado en las tablas A–E |
| [Trazas y Studio](observability.md) | LangSmith: qué se le pide a cada modelo, tokens y costo por usuario; LangGraph Studio para correr los grafos en local |
| [Vectores y RAG](embeddings-and-rag.md) | Vectores de personajes y de conjuros, `db:embed` y el estado de los conjuros afines a la historia |
| [Tests y evals](testing-and-evals.md) | Agentes y modelos falsos, `GENERATOR=mock`, Studio, LangSmith y cómo medir costo y latencia |
| [Retratos (API)](../api/portraits.md) y [flujo del retrato](../architecture/flow-portrait.md) | El otro uso de IA: la imagen del personaje con Gemini, MAI o `mock` |

Relacionadas: [cuentas y cupo diario](../specs/auth-and-limits.md), [conjuros y dotes en la
base](../specs/spells-and-feats.md), [la web contra la API](../specs/characters-web-api.md), [motor de reglas en
Python](../specs/rules-engine-python.md), [base de datos](../database.md) y el [glosario](../glossary.md).
