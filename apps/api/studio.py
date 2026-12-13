"""Los grafos que se ven y se corren en LangGraph Studio. Solo para desarrollo: `pnpm --filter @repo/api studio`.

`langgraph.json` apunta acá. `langgraph dev` carga el `.env`, levanta un servidor en `127.0.0.1:2024` y Studio
(smith.langchain.com/studio) se conecta a ese servidor. Cada corrida queda trazada en LangSmith con la
`LANGSMITH_API_KEY` del `.env`.

- `character`: el agente del generador tal cual (`agents/character.py`). Se le escribe el pedido como mensaje (el que
  arma `build_request_message`; en LangSmith se puede copiar de una traza de `character`) y el idioma va en el
  contexto (`locale`).
- `portrait`: el grafo del retrato (`portraits/graph.py`) con un personaje de la base de `DATABASE_URL`. Se le pasa
  `character_id`. Usa el proveedor de `PORTRAITS_BACKEND` (con `mock` no gasta) y guarda la lámina en
  `.portraits/studio/` para verla. **No toca el cupo ni el estado del retrato**: es para revisar el prompt y los pasos.
- Los conjuros y dotes (`agents/choices.py`) no están: su esquema se arma en cada pedido con los candidatos.
"""

import uuid
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph
from sqlmodel import Session

from agents.character import build_character_agent
from characters.models import Character, Locale
from db import engine
from portraits.deps import get_provider, reference_count
from portraits.graph import PortraitContext, portrait_graph
from portraits.storage import LocalStorage
from settings import API_DIR

character = build_character_agent()


class PortraitInput(TypedDict):
    character_id: str


class PortraitOutput(TypedDict):
    prompt: str
    file: str


class StudioPortraitState(PortraitInput, PortraitOutput, total=False):
    pass


STUDIO_DIR = API_DIR / ".portraits"
STUDIO_STORAGE = LocalStorage(STUDIO_DIR)


def draw(state: PortraitInput) -> dict[str, Any]:
    """Corre `portrait_graph` como subgrafo: en Studio se abre y se ven sus nodos."""
    provider = get_provider()
    if provider is None:
        raise RuntimeError("Falta configurar el proveedor de imágenes: con PORTRAITS_BACKEND=mock no gasta.")
    character_id = uuid.UUID(state["character_id"])
    path = f"studio/{character_id}/{uuid.uuid4().hex}.webp"
    with Session(engine) as session:
        sheet = session.get(Character, character_id)
        if sheet is None or sheet.owner_id is None:
            raise ValueError(f"No hay un personaje con dueño y el id {character_id} en esta base.")
        result = portrait_graph.invoke(
            {
                "character_id": sheet.id,
                "owner_id": sheet.owner_id,
                "payload": dict(sheet.payload),
                "locale": Locale(sheet.locale),
                "path": path,
            },
            context=PortraitContext(
                session=session, provider=provider, storage=STUDIO_STORAGE, references=reference_count()
            ),
        )
    return {"prompt": result["prompt"], "file": str(STUDIO_DIR / path)}


def build_portrait_graph():
    builder = StateGraph(StudioPortraitState, input_schema=PortraitInput, output_schema=PortraitOutput)
    builder.add_node("draw", draw)
    builder.add_edge(START, "draw")
    builder.add_edge("draw", END)
    return builder.compile()


portrait = build_portrait_graph()
