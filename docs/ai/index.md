---
title: Generación con IA (LangChain, LangGraph y Claude)
sidebar_label: Visión general
sidebar_position: 1
description: Cómo se usa LangChain v1, LangGraph y Claude para generar personajes, qué decide el modelo y qué decide el código, y en qué etapa está cada pieza.
---

Esta sección explica **cómo se va a usar LangChain** en Compendios Infinitos para generar personajes de D&D 2024 (y,
más adelante, pueblos enteros y un asistente para quien dirige). Describe el diseño acordado, el código propuesto y
las trampas de Claude que hay que evitar.

:::note Estado: etapa 1 implementada con gpt-6-luna (2026-12-04)
`POST /personajes/generar` existe (`apps/api/agents/`) con `langchain` y `langchain-openai`, y la web lo llama con
streaming por SSE desde el Route Handler `app/api/characters/generate/route.ts` (el mock queda para `GENERATOR=mock`).
El modelo es **gpt-6-luna de OpenAI**, no Claude: lo que esta sección dice de Claude es el diseño original, y las
diferencias están en [el endpoint](generation-endpoint.md).
Lo que sí existe y el generador va a usar: el cupo diario (`apps/api/accounts/`), la validación de payloads
(`apps/api/payloads.py`), el esquema `apps/api/schemas/character.schema.json` y el catálogo de conjuros y dotes con
ids enteros (`apps/api/catalog/`).
:::

## Estado actual y plan

| Pieza | Hoy | Plan |
| --- | --- | --- |
| Route Handler `POST /api/characters/generate` (`app/api/characters/generate/route.ts`) | Pide `/personajes/generar` con `Accept: text/event-stream` y reenvía el stream; con `GENERATOR=mock`, `mock-stream.ts`. El cliente lo lee con `stream.ts` y la hoja se llena mientras el modelo escribe | Hecho ([streaming](generation-endpoint.md#streaming-con-sse)) |
| `POST /personajes/generar` | FastAPI + `create_agent` de LangChain con gpt-6-luna (`apps/api/agents/`). Eventos SSE con `Accept: text/event-stream`; si no, JSON al final | Hecho ([endpoint](generation-endpoint.md)) |
| Cupo diario | Se cobra en el endpoint y se devuelve si el modelo falla (hasta 3 veces por día); la web lo muestra | Hecho |
| Esquema del payload | `character.schema.json`, generado desde `packages/rules/src/schema.ts` | El modelo recibe una proyección reducida ([esquema para el LLM](llm-schema.md)) |
| Conjuros y dotes | Tablas `spells`, `spell_classes` y `feats` con ids fijos; `GET /conjuros` y `GET /dotes` | Segundo paso del generador: el modelo elige ids de una lista ([etapas](stages.md#etapa-2-conjuros-y-dotes-por-id)) |
| Pueblos y asistente | Nada | [Etapas 3 y 4](stages.md) |

## Por qué LangChain v1, LangGraph y Claude

- **`create_agent` de LangChain v1** es la pieza central aunque la primera etapa no tenga tools. Sin tools equivale
  a una sola llamada con salida estructurada, pero ya trae **middleware**: prompt dinámico por idioma, reintentos
  solo de errores pasajeros y un tope de llamadas. Pasar a un agente con tools es agregar tools, no reescribir.
- **LangGraph** (`StateGraph`, `Send`, checkpointers) es lo que viene debajo de `create_agent` y lo que se usa
  directo cuando los pasos los decide el código: el workflow de dos pasos de conjuros, el "generá un pueblo" en
  paralelo y la memoria por partida del asistente.
- **Claude vía `langchain-anthropic`** (`ChatAnthropic`) da **salida estructurada nativa**: la API compila el JSON
  Schema a una gramática, así el modelo no puede devolver un id que no esté en un `enum`. El modelo por defecto es
  `claude-opus-5-5`, leído del entorno.
- **Tests sin red:** con un modelo falso se prueba todo lo que rodea al modelo (validación, tiradas, errores,
  cupo) en segundos y sin gastar tokens ([tests y evals](testing-and-evals.md)).

El diseño está verificado contra **langchain 1.5.2, langchain-anthropic 1.7.13, langgraph 1.2.24 y anthropic 2.14.0**.
Si se instalan otras versiones, hay que volver a correr la guarda del pedido antes de confiar en los detalles de
[las reglas de Claude](claude-rules.md).

## La escalera: subir de escalón solo si el de abajo no alcanza

Un agente cuesta más, tarda más y es menos predecible que una llamada. La regla es usar el escalón más bajo que
resuelva el problema.

| Escalón | Cuándo | Con qué | Etapa del proyecto |
| --- | --- | --- | --- |
| 1. Llamada estructurada | Un pedido produce un JSON | `create_agent(tools=[], response_format=ProviderStrategy(schema))` | **Etapa 1:** un personaje (y monstruos con el mismo patrón) |
| 2. Workflow | Los pasos se conocen de antemano | `StateGraph`, con `Send` para paralelo dinámico | **Etapa 2:** conjuros y dotes por id (dos llamadas fijas). **Etapa 3:** un pueblo de N personajes |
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
    A -->|"ProviderStrategy (json_schema)"| C["Claude (Anthropic API)"]
    G --> R["Tiradas con RNG con semilla"]
    G --> V["Validación con jsonschema"]
    G -.->|"etapa 2"| K["Catálogo: spells y feats"]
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
| [Reglas de Claude con LangChain](claude-rules.md) | Las trampas que rompen código que "parece bien", con el porqué de cada una |
| [Etapas futuras](stages.md) | Conjuros y dotes por id, "generá un pueblo" con LangGraph y el asistente con memoria, y cómo cada una usa el cupo |
| [Tests y evals](testing-and-evals.md) | Modelo falso, guarda del pedido real, evals y cómo medir costo y latencia |
| [Trazas y Studio](observability.md) | LangSmith: qué se le pide a cada modelo, tokens y costo por usuario; LangGraph Studio para correr los grafos en local |

Relacionadas: [cuentas y cupo diario](../specs/auth-and-limits.md), [conjuros y dotes en la
base](../specs/spells-and-feats.md), [la web contra la API](../specs/characters-web-api.md), [motor de reglas en
Python](../specs/rules-engine-python.md), [base de datos](../database.md) y el [glosario](../glossary.md).
