---
title: Etapas de la generación con IA
sidebar_label: Etapas futuras
sidebar_position: 5
description: Las cuatro etapas del generador (personaje, conjuros y dotes por id, pueblo con LangGraph, asistente para quien dirige), con sus flujos, el código propuesto y cómo cada una usa el cupo diario.
---

Cada etapa sube un escalón solo cuando el anterior no alcanza (ver [la escalera](index.md#la-escalera-subir-de-escalón-solo-si-el-de-abajo-no-alcanza)).
Todas reusan la etapa 1: el generador de un personaje es la pieza que después se encadena, se paraleliza o se ofrece
como tool.

:::note Diseño, todavía no implementado
Ninguna etapa está implementada. La etapa 2 ya tiene lo que necesitaba de la base: las tablas `spells`,
`spell_classes` y `feats` con ids fijos, el seed (23 conjuros de nivel 0 a 3 y 8 dotes) y `GET /conjuros` ordenado
por `(level, id)`.
:::

## Resumen

| Etapa | Qué hace | Escalón | Llamadas al modelo | Cupo |
| --- | --- | --- | --- | --- |
| 1 | Un personaje | 1: llamada estructurada | 1 | 1 planilla |
| 2 | Conjuros y dotes por id | 2: workflow de dos pasos | 1 o 2 (2 solo si lanza conjuros) | 1 planilla (es el mismo personaje) |
| 3 | Un pueblo de N personajes coherentes | 2: orquestador-workers con `Send` | N + 1 | N planillas (propuesta) |
| 4 | Asistente conversacional para quien dirige | 4: supervisor con subagentes | Variable, con tope por turno | Contador propio de mensajes, y planillas por cada ficha que genere (propuesta) |

## Etapa 1: un personaje

Es [el endpoint de generación](generation-endpoint.md): `create_agent` sin tools, `ProviderStrategy` con la
proyección `llm_schema`, prompt por idioma, tiradas en código y validación con `jsonschema`. Los monstruos siguen el
mismo patrón con `monster.schema.json` (que necesita su propia proyección: tiene 48 opcionales) y su propio prompt;
los ataques, CD y PG los calcula el motor de reglas.

## Etapa 2: conjuros y dotes por id

**Problema.** Sin conjuros, los lanzadores (druidas, clérigos, magos, exploradores) salen incompletos. Y si el modelo
escribe conjuros como texto, inventa nombres, gasta tokens repitiendo descripciones y la hoja no los puede resolver.

**Solución.** Un segundo paso fijo, **solo para clases que lanzan conjuros**: el código arma la lista de candidatos
desde la base y el modelo elige **ids** de un `enum`. Es un workflow de dos llamadas, no un agente: el código sabe de
antemano qué pasos hay.

```mermaid
flowchart TD
    P1["Paso 1: personaje<br/>(proyección sin spells ni feats)"] --> CL["cls y lvl del payload"]
    CL --> Q{"¿Alguna clase lanza conjuros?"}
    Q -->|"no"| DONE["Payload sin spells"]
    Q -->|"sí"| CAND["Candidatos desde la base:<br/>spells JOIN spell_classes<br/>hasta el nivel máximo, orden (level, id)"]
    CAND --> MSG["Mensaje compacto:<br/>4:Druidismo(0) 9:Curar heridas(1) 13:Enmarañar(1) ..."]
    MSG --> P2["Paso 2: create_agent con effort low<br/>ProviderStrategy con enum de esos ids"]
    P2 --> CHK{"¿Ids de la lista, sin repetir, dentro del tope?"}
    CHK -->|"sí"| ADD["payload.spells = ids elegidos"]
    CHK -->|"no"| ERR["502 y devolución del cupo"]
    ADD --> VAL["validation_errors contra el esquema completo"]
```

### El catálogo contra la base

La plantilla de la skill define el contrato (`SpellCatalog`) y un stub en memoria. Contra la base es un join con
índice, el mismo de `GET /conjuros`:

```python
"""Catálogo de conjuros para el generador: los candidatos que el modelo puede elegir, por id."""

from dataclasses import dataclass
from typing import Protocol

from sqlmodel import Session, col, select

from catalog.models import Spell, SpellClass


@dataclass(frozen=True)
class CatalogSpell:
    id: int
    level: int  # 0 = truco
    names: dict[str, str]

    def name(self, locale: str) -> str:
        return self.names.get(locale) or self.names["en"]


class SpellCatalog(Protocol):
    def spells_for(self, class_id: str, max_level: int) -> list[CatalogSpell]:
        """Conjuros de la lista de `class_id` hasta `max_level`, ordenados por (nivel, id)."""
        ...


class DbSpellCatalog:
    """Implementación sobre `spells` + `spell_classes` (índice `(class_id, spell_id)`)."""

    def __init__(self, session: Session):
        self._session = session

    def spells_for(self, class_id: str, max_level: int) -> list[CatalogSpell]:
        query = (
            select(Spell)
            .join(SpellClass, col(SpellClass.spell_id) == col(Spell.id))
            .where(SpellClass.class_id == class_id, col(Spell.level) <= max_level)
            # El orden es parte del contrato: mismo orden, mismo enum, gramática cacheada.
            .order_by(col(Spell.level), col(Spell.id))
        )
        return [CatalogSpell(id=s.id, level=s.level, names=s.names) for s in self._session.exec(query).all()]
```

La sesión de SQLModel es síncrona: desde el endpoint `async`, la consulta de candidatos corre con
`run_in_threadpool`.

### El paso de elección

```python
from functools import lru_cache

from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware, ModelRetryMiddleware
from langchain.agents.structured_output import ProviderStrategy, StructuredOutputValidationError
from langchain_core.exceptions import ModelRefusalError

from .models import TRANSIENT_ERRORS, build_chat_model

MAX_SPELLS = 12  # aproximación: la cantidad real de conjuros preparados sale de la tabla de la clase

SPELLS_PROMPT = """\
Elegís los conjuros que tiene preparados un personaje de D&D 2024. Devolvés solo ids de la lista de conjuros
disponibles: los que mejor encajen con su clase, su nivel y su historia. Entre 2 y {max_spells}.
"""


def build_spells_agent(ids: tuple[int, ...], model=None):
    return create_agent(
        # Elegir de una lista es una tarea simple: effort bajo y respuesta corta.
        model=model or build_chat_model(effort="low", max_tokens=2_000),
        tools=[],
        system_prompt=SPELLS_PROMPT.format(max_spells=MAX_SPELLS),
        middleware=[
            ModelRetryMiddleware(max_retries=2, retry_on=TRANSIENT_ERRORS, on_failure="error"),
            ModelCallLimitMiddleware(run_limit=3, exit_behavior="error"),
        ],
        response_format=ProviderStrategy(spell_choice_schema(ids)),  # enum de enteros: ver "Esquema para el LLM"
    )


@lru_cache(maxsize=128)
def cached_spells_agent(ids: tuple[int, ...]):
    """Un agente por lista de candidatos: las listas se repiten (dependen de clase y nivel)."""
    return build_spells_agent(ids)


def build_spells_message(payload: dict, candidates: list[CatalogSpell], locale: str) -> str:
    available = " ".join(f"{s.id}:{s.name(locale)}({s.level})" for s in candidates)
    return "\n".join([
        f"Personaje: {payload.get('name', '')} ({payload.get('cls')} {payload.get('lvl', '')})",
        f"Historia: {payload.get('story', '')}",
        f"Conjuros disponibles (id:nombre(nivel), 0 = truco): {available}",
    ])


def choice_errors(chosen: object, ids: tuple[int, ...]) -> list[str]:
    """LangChain no valida esquemas dict: la elección se revisa acá."""
    if not isinstance(chosen, list) or not all(isinstance(i, int) for i in chosen):
        return ["spells: se esperaba una lista de ids enteros"]
    errors = [f"spells: {i} no está en la lista de disponibles" for i in chosen if i not in ids]
    if len(set(chosen)) != len(chosen):
        errors.append("spells: hay ids repetidos")
    if len(chosen) > MAX_SPELLS:
        errors.append(f"spells: más de {MAX_SPELLS} conjuros")
    return errors
```

En `generate_character`, después del paso 1 y **antes** de `validation_errors`: como `character.schema.json` ya
acepta enteros en `spells`, los ids elegidos se validan junto con el resto del payload.

### Detalles

- **Nivel máximo de conjuro por clase:** la plantilla lo aproxima (`max_spell_level`: lanzadores completos,
  medios y de pacto). Hay que reemplazarlo por la tabla del motor de reglas en Python
  ([motor de reglas](../specs/rules-engine-python.md)), igual que la cantidad de conjuros preparados.
- **Lo que trae la hoja:** si el usuario ya escribió conjuros, el código los busca en la base por nombre. Si existen,
  quedan con su id; si no, quedan como homebrew en línea (`{ name, lvl, … }`). Al modelo no se le pide reescribirlos.
- **Dotes:** el mismo patrón con `feats`. Las de origen salen del trasfondo (el código las conoce sin preguntar);
  las generales y los estilos de combate dependen de clase y nivel, y se eligen de un `enum` igual que los conjuros.
- **Multiclase:** los candidatos son la unión de las listas de cada clase lanzadora, sin repetir y en el mismo orden.

### Por qué no una tool de búsqueda

Con una tool (`search_spells(query)`), cada búsqueda es **otra vuelta del modelo** (más tokens y latencia), y el
modelo igual puede escribir un id que no buscó. La lista de candidatos con `enum` es **una sola llamada** y no admite
ids inventados. Una tool se justifica solo si el catálogo elegible no entra en un mensaje (miles de entradas) o si
hay que buscar por significado ("algo que congele"); la SRD completa tiene unos 340 conjuros, y filtrados por clase y
nivel quedan decenas.

### Por qué no fine-tuning

Claude no ofrece LoRA, y un modelo afinado aprende a **parecer** correcto, no garantiza que el id exista. Además
quedaría desactualizado cada vez que cambia la base. El problema no es de conocimiento sino de **restricción**, y eso
lo resuelve el esquema. Afinar sirve para estilo o formato, no para ids válidos.

### Cupo

Es el mismo personaje: **una planilla**. Si el paso 2 falla, el personaje entero falla (502) y se devuelve el cupo.
Alternativa a decidir: devolver el personaje sin conjuros y con un aviso, en vez de fallar.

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

# Tope de llamadas simultáneas al modelo: protege el rate limit de Anthropic.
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
    # El worker ES la etapa 1: el rol y sus vínculos entran como `description`. effort="low" para bajar costo.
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
  mantener. `village_worker_agent()` es el mismo agente con `build_chat_model(effort="low")`.
- **Costo:** N + 1 llamadas. Medir primero con `effort="low"` en los workers antes de pensar en otro modelo.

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
    participant AN as Anthropic API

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
        model=build_chat_model(effort="medium"),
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
- **Caché de prompts:** acá sí conviene `AnthropicPromptCachingMiddleware`: el system prompt y las tools se repiten
  en cada turno.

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
