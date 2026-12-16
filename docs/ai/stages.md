---
title: Etapas de la generación con IA
sidebar_label: Etapas futuras
sidebar_position: 5
description: Las cuatro etapas del generador (personaje, conjuros y dotes por id, pueblo con LangGraph, asistente para quien dirige), con sus flujos, el código propuesto y cómo cada una usa el cupo diario.
---

Cada etapa sube un escalón solo cuando el anterior no alcanza (ver [la escalera](index.md#la-escalera-subir-de-escalón-solo-si-el-de-abajo-no-alcanza)).
Todas reusan la etapa 1: el generador de un personaje es la pieza que después se encadena, se paraleliza o se ofrece
como tool.

:::note Estado
Las etapas 1 y 2 están implementadas; la 3 y la 4 son diseño. El catálogo es la SRD 5.2.1 entera: 338 conjuros y
17 dotes.
:::

## Resumen

| Etapa | Qué hace | Escalón | Llamadas al modelo | Cupo |
| --- | --- | --- | --- | --- |
| 1 | Un personaje | 1: llamada estructurada | 1 | 1 planilla |
| 2 | Conjuros y dotes por id | 2: workflow de dos pasos | 1 o 2 (2 solo si hay algo que elegir) | 1 planilla (es el mismo personaje) |
| 3 | Un pueblo de N personajes coherentes | 2: orquestador-workers con `Send` | N + 1 | N planillas (propuesta) |
| 4 | Asistente conversacional para quien dirige | 4: supervisor con subagentes | Variable, con tope por turno | Contador propio de mensajes, y planillas por cada ficha que genere (propuesta) |

## Etapa 1: un personaje

Es [el endpoint de generación](generation-endpoint.md): `create_agent` sin tools, `ProviderStrategy` con la
proyección `llm_schema`, prompt por idioma, tiradas en código y validación con `jsonschema`. Los monstruos siguen el
mismo patrón con `monster.schema.json` (que necesita su propia proyección para el modo estricto) y su propio prompt;
los ataques, CD y PG los calcula el motor de reglas.

## Etapa 2: conjuros y dotes por id

**Problema.** Sin conjuros, los lanzadores (druidas, clérigos, magos, exploradores) salen incompletos. Y si el modelo
escribe conjuros como texto, inventa nombres, gasta tokens repitiendo descripciones y la hoja no los puede resolver.

**Solución (implementada).** Un segundo paso fijo: el código arma las listas elegibles desde la base y el modelo
elige **ids** de un `enum`. Es un workflow, no un agente: el código sabe de antemano qué pasos hay.

```mermaid
flowchart TD
    P1["Paso 1: personaje<br/>(proyección sin spells ni feats)"] --> CL["clases y niveles del payload"]
    CL --> SL["build_slots: candidatos por casillero<br/>(trucos, conjuros, dotes)"]
    SL --> Q{"¿Queda algo por elegir?"}
    Q -->|"no"| ADD["payload con lo ya decidido"]
    Q -->|"sí"| RAG["related_spells: embeber la historia<br/>y ordenar cada casillero por cercanía"]
    RAG -->|"afines o, si falla, nada"| P2["Paso 2: una llamada<br/>un array con enum por casillero"]
    P2 -->|"ok"| ADD
    P2 -->|"falla o se acaba el tiempo"| DONE["Personaje sin conjuros ni dotes<br/>(se cobra la planilla)"]
    ADD --> CAT["catalog_for: respuesta { payload, catalog }"]
```

| Archivo (`apps/api/agents`) | Qué hace |
| --- | --- |
| `progression.py` | Tablas de la SRD 5.2.1: trucos, conjuros preparados, nivel máximo y dotes por clase y nivel |
| `choices.py` | Candidatos, casilleros, esquema, agente y `add_choices` |
| `routes.py` | Llama al paso 2 con el tiempo que quede de los 80 s y arma `catalog` |

Reglas del paso:

- **Si hay tantas opciones como cupos (o menos), se toman todas** sin preguntar (`add` en `build_slots`). Con la SRD
  completa (338 conjuros) pasa menos que con el seed chico del principio, pero sigue pasando con listas cortas, como
  las de dotes (`test_short_lists_are_taken_whole_without_asking`).
- **Cantidades:** se recortan a lo disponible; lo que el modelo devuelva de más, repetido o fuera de la lista se
  descarta.
- **Dotes de origen:** la del trasfondo de la SRD es fija (`BACKGROUND_FEATS`); un trasfondo libre y la especie
  humana suman una de origen elegida.
- **Dotes generales:** una por cada nivel de "Ability Score Improvement" de la clase (4, 8, 12 y 16; el fighter suma
  6 y 14, el rogue 10), según `general_feat_count`. "Mejora de puntuación de característica" (`EXCLUDED_FEATS`) no se
  ofrece: elegirla no subiría las puntuaciones.
- **Estilos de combate:** un casillero propio (`fighting_style`) con las dotes de esa categoría. Tocan al fighter
  desde nivel 1 y al paladin y al ranger desde nivel 2; el fighter Champion suma un segundo estilo en nivel 7
  (`fighting_style_count` en `progression.py`).
- **Prerrequisitos de puntuación:** una dote con mínimo no se ofrece si el personaje no llega.
  `FEAT_ABILITY_PREREQUISITES = {6: (("STR", "DEX"), 13)}`: Grappler pide STR o DEX 13, y se mira con las puntuaciones
  ya tiradas (`_meets_prerequisite`, `test_grappler_needs_strength_or_dexterity`).
- **`civilian`** no recibe conjuros ni dotes.
- **Lo que trae la hoja:** si ya hay conjuros o dotes escritos, esa parte no se genera.
- **Multiclase:** un casillero de conjuros por clase lanzadora.

### Conjuros afines a la historia (RAG)

Sin ayuda, un mago de nivel alto ve hasta ~200 nombres sin descripción y elige los famosos. Antes de preguntar,
`related_spells` embebe el texto del personaje (`embedding_text`, el mismo de «personajes parecidos»), con **una sola**
llamada a OpenAI aunque haya varias clases lanzadoras. Después ordena las opciones de cada casillero por distancia
coseno contra `spell_embeddings` (`rank_spells`). En el mensaje, cada casillero muestra primero sus afines (20 en
conjuros, 5 en trucos) con la primera oración de la descripción en el idioma del pedido, y después «Otros», solo con
el nombre:

```text
spells_wizard — Conjuros de mago (elegí 9):
Afines a la historia:
8:Proyectil mágico(1) — Creás tres dardos brillantes de fuerza mágica.
…
Otros: 26:Alarma(1) 57:Manos ardientes(1) …
```

- **No se recorta la lista:** el `enum` es el mismo de siempre. La búsqueda por significado no sabe de táctica, y un
  mago astrónomo no tiene que quedarse sin *Shield* ni *Misty Step*. Los afines son una sugerencia, no un filtro.
- **Casilleros cortos** (menos opciones que afines) y dotes no se ordenan.
- **Si falla** (sin `OPENAI_API_KEY`, OpenAI caído o lento, error en la base), el mensaje sale **idéntico** al de sin
  RAG y el paso sigue. Solo se espera a OpenAI `RELATED_TIMEOUT_SECONDS` (5 s); la consulta a la base va después y
  aparte, para que un hilo que se quedó esperando a OpenAI nunca use la sesión del pedido.
- **Conjuros sin vector** (sembrados y sin correr `db:embed`): no salen como afines, pero siguen en «Otros».

### Por qué no una tool de búsqueda

Con una tool (`search_spells(query)`), cada búsqueda es **otra vuelta del modelo** (más tokens y latencia), y el
modelo igual puede escribir un id que no buscó. La lista de candidatos con `enum` es **una sola llamada** y no admite
ids inventados. Una tool se justifica solo si el catálogo elegible no entra en un mensaje (miles de entradas) o si
hay que buscar por significado ("algo que congele"); la SRD completa tiene unos 340 conjuros, y filtrados por clase y
nivel quedan decenas.

### Por qué no fine-tuning

Un modelo afinado aprende a **parecer** correcto, no garantiza que el id exista. Además
quedaría desactualizado cada vez que cambia la base. El problema no es de conocimiento sino de **restricción**, y eso
lo resuelve el esquema. Afinar sirve para estilo o formato, no para ids válidos.

### Cupo

Es el mismo personaje: **una planilla**. Si el paso 2 falla, el personaje sale igual, sin conjuros ni dotes, y la
planilla se cobra: no se pierde lo ya generado.

## Etapa 3: "generá un pueblo"

**Problema.** Quien dirige pide "un pueblo pesquero de 8 habitantes, tono sombrío". Generar 8 personajes sueltos da
8 desconocidos; lo valioso son los **vínculos** ("la hermana de la herrera", "le debe plata al posadero").

**Solución.** Un workflow orquestador-workers con LangGraph: una llamada **planifica** el pueblo (roles y vínculos),
y después se generan los N personajes **en paralelo** con `Send`, cada uno con la etapa 1. La coherencia sale del
plan: los vínculos se deciden antes del paralelo y cada worker recibe los suyos.

```mermaid
flowchart TD
    START_NODE(["START"]) --> PLAN["plan_village<br/>1 llamada estructurada:<br/>N roles con profesión, edad y vínculos"]
    PLAN -->|"Send x N"| W1["make_character 1"]
    PLAN -->|"Send"| W2["make_character 2"]
    PLAN -->|"Send"| WN["make_character N"]
    W1 --> RED["characters (reducer operator.add)"]
    W2 --> RED
    WN --> RED
    RED --> END_NODE(["END"])
```

```python
import asyncio
import operator
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

# Tope de llamadas simultáneas al modelo: protege el rate limit de OpenAI.
WORKER_CONCURRENCY = asyncio.Semaphore(4)


class VillageState(TypedDict):
    request: dict                                    # tamaño, setting, tonos, locale
    plan: list[dict]                                 # rol + vínculos de cada habitante, con su index
    characters: Annotated[list[dict], operator.add]  # reducer: cada worker agrega, nadie pisa


async def plan_village(state: VillageState) -> dict:
    # Una llamada estructurada (create_agent + ProviderStrategy) con un esquema propio: lista de roles con
    # index, profession, age, description y vínculos ("hermana de 3", "le debe plata a 5").
    ...


def fan_out(state: VillageState) -> list[Send]:
    # Cada worker recibe solo lo suyo: su rol y los datos del pueblo.
    return [Send("make_character", {"role": role, "village": state["request"]}) for role in state["plan"]]


async def make_character(state: dict) -> dict:
    # El worker ES la etapa 1: el rol y sus vínculos entran como `description`.
    async with WORKER_CONCURRENCY:
        try:
            payload = await generate_character(request_from(state["role"], state["village"]), agent=village_worker_agent())
        except CharacterGenerationError as error:
            return {"characters": [{"index": state["role"]["index"], "error": str(error)}]}
    return {"characters": [{"index": state["role"]["index"], "payload": payload}]}


builder = StateGraph(VillageState)
builder.add_node("plan_village", plan_village)
builder.add_node("make_character", make_character)
builder.add_edge(START, "plan_village")
builder.add_conditional_edges("plan_village", fan_out, ["make_character"])
builder.add_edge("make_character", END)
village_graph = builder.compile()
```

- **Orden:** LangGraph no garantiza el orden de `characters`; por eso cada uno lleva su `index`.
- **Un worker que falla no tira el pueblo:** devuelve un error con su `index`, y el endpoint decide (reintentarlo
  una vez, o devolver el pueblo con ese hueco).
- **Mismo generador:** `make_character` llama a `generate_character` de la etapa 1; no hay un segundo generador que
  mantener. `village_worker_agent()` sería el mismo agente con un esfuerzo propio, pero hoy `build_chat_model` no
  recibe `effort` (solo `max_tokens` y `timeout`; el esfuerzo sale de `LLM_EFFORT` para todos): habría que sumarle ese
  parámetro.
- **Costo:** N + 1 llamadas. Medir primero el mismo modelo con `effort` `low` (el de hoy) antes de pensar en otro.

### Endpoint con progreso

`POST /pueblos/generar`, con streaming de progreso por SSE: generar 8 personajes tarda, y la UI puede ir mostrando
cada habitante a medida que llega.

```python
import json

from fastapi.responses import StreamingResponse


@router.post("/pueblos/generar")
async def generate_village_route(body: VillageRequest, user: CurrentUser) -> StreamingResponse:
    async def events():
        async for part in village_graph.astream(
            {"request": body.model_dump(), "plan": [], "characters": []},
            stream_mode=["updates"],
            version="v2",
        ):
            # part["data"] es {nodo: actualización}: el plan primero, después un evento por habitante.
            yield f"data: {json.dumps(part['data'], ensure_ascii=False, default=str)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")
```

- Dentro del generador de eventos, las operaciones de cupo usan una **sesión propia** (`Session(engine)`), no la de
  `SessionDep`: la respuesta sigue después de que el endpoint retornó.
- La duración máxima de la función en Vercel tiene que cubrir el pueblo entero.

### Cupo

Propuesta: **un pueblo de N habitantes cuesta N planillas** (es lo que el usuario se lleva).

| Momento | Qué hace |
| --- | --- |
| Antes de planificar | Descontar N de una vez, con la misma sentencia atómica pero sumando N y con `count + N <= limit`. Si no entra, 429 antes de gastar tokens |
| Cada worker que falla | Devolver 1 |
| Si falla el plan | Devolver las N |

Con el plan free (3 por día) un pueblo de más de 3 habitantes no entra: decisión abierta si los pueblos son solo
para pro, si tienen un cupo propio o si el plan cuenta como planilla. `consume_generation` hoy suma de a 1: hace
falta una variante para N.

## Etapa 4: asistente para quien dirige

**Problema.** En plena partida, quien dirige quiere conversar: "necesito un guardia sobornable para esta escena",
"¿cómo funcionaba la concentración?", "guardalo en la campaña". Son dominios distintos (personajes, monstruos,
reglas) dentro de una conversación con memoria.

**Solución.** Un **supervisor** conversacional (`create_agent` con tools) cuyas tools son **subagentes**: el
generador de personajes (etapas 1 y 2), el de monstruos y la consulta del compendio. Cada subagente corre con
contexto limpio, así su historia no infla la del supervisor.

```mermaid
sequenceDiagram
    actor DM as Quien dirige
    participant W as Next.js (SSE)
    participant API as FastAPI /asistente
    participant SUP as Supervisor (create_agent)
    participant CK as PostgresSaver (Neon)
    participant SUB as Subagente de personajes
    participant AN as OpenAI API

    DM->>W: Necesito un guardia sobornable
    W->>API: POST mensaje con thread_id de la partida
    API->>CK: carga el estado del hilo
    API->>SUP: astream(mensaje, thread_id)
    SUP->>AN: decide qué tool usar
    AN-->>SUP: tool create_character
    SUP->>SUB: generate_character(descripción)
    SUB->>AN: llamada estructurada (etapa 1)
    AN-->>SUB: payload
    SUB-->>SUP: resumen corto e id del borrador
    SUP->>AN: redacta la respuesta
    AN-->>SUP: tokens
    SUP-->>API: stream de tokens y eventos
    API-->>W: SSE
    W-->>DM: respuesta y ficha
    SUP->>CK: guarda el checkpoint del hilo
    DM->>W: Guardalo en la campaña
    W->>API: mensaje
    API->>SUP: astream
    SUP-->>API: interrupción HITL (save_to_campaign)
    API-->>W: pedido de aprobación
    DM->>W: Aprobar
    W->>API: Command resume approve
    API->>SUP: retoma con el mismo thread_id
```

```python
from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware, ModelCallLimitMiddleware
from langchain.tools import tool
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver


@tool("create_character", description="Genera un personaje de D&D 2024 a partir de una descripción. Devuelve un resumen corto y el id del borrador.")
async def create_character_tool(description: str) -> str:
    payload = await generate_character(CharacterRequest(description=description, locale="es"))
    draft_id = await save_draft(payload)  # borrador del lado del servidor: la tool devuelve poco texto
    return f"{draft_id}: {payload['name']} ({payload['cls']} {payload.get('lvl', 1)})"


async def build_assistant(checkpointer: AsyncPostgresSaver):
    return create_agent(
        model=build_chat_model(),  # con un esfuerzo propio, si build_chat_model llega a recibirlo
        tools=[create_character_tool, create_monster_tool, search_rules_tool, save_to_campaign],
        middleware=[
            # Solo las acciones que escriben datos piden aprobación.
            HumanInTheLoopMiddleware(interrupt_on={"save_to_campaign": True}),
            ModelCallLimitMiddleware(run_limit=8, exit_behavior="error"),
        ],
        checkpointer=checkpointer,
    )


# Por turno: config = {"configurable": {"thread_id": f"campaign-{campaign_id}"}}
```

- **Memoria:** `AsyncPostgresSaver` sobre Neon, con `thread_id` por partida. Los checkpoints crecen sin límite: hace
  falta una limpieza programada de los viejos.
- **Seguridad del hilo:** el `thread_id` no puede venir libre del cliente; sale de una partida que pertenece al
  usuario (`owner_id`), igual que los personajes.
- **Streaming:** `astream(..., stream_mode=["updates", "messages"], version="v2")`, convertido a SSE.
- **Human-in-the-loop:** solo para escribir (guardar en la campaña). Se retoma con `Command(resume={"decisions":
  [{"type": "approve"}]})` y el mismo `thread_id`.
- **Tools que devuelven poco:** todo lo que devuelve una tool entra al contexto. La ficha completa queda en un
  borrador del servidor; al supervisor le llega un resumen.
- **Prompt estable:** el system prompt y las tools se repiten en cada turno; conviene que no cambien entre pedidos,
  como en la etapa 1 ([reglas del modelo](model-rules.md#9-el-texto-del-usuario-es-material-no-instrucciones)).

### Cupo

| Qué | Propuesta |
| --- | --- |
| Cada ficha que genera una tool | 1 planilla, con el mismo `require_generation_quota` y devolución si falla |
| Cada turno de conversación | Un contador aparte (por ejemplo, mensajes por día), porque un turno sin fichas también gasta tokens |
| Plan | Decisión abierta: asistente solo para pro, o un tope bajo de mensajes en free |

## Cupo y planes, todo junto

| Etapa | free (3 por día) | pro (50 por día) |
| --- | --- | --- |
| 1 y 2 | 3 personajes | 50 personajes |
| 3 | Un pueblo de 3 como mucho (si se cobra N) | Pueblos de hasta 50 habitantes en total por día |
| 4 | A decidir | A decidir |

Las cuentas y el cupo están en [cuentas, autenticación y cupo diario](../specs/auth-and-limits.md); los cupos se
cambian por entorno (`FREE_DAILY_GENERATIONS`, `PRO_DAILY_GENERATIONS`) sin migrar.
