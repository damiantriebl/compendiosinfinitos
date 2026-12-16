"""El retrato como grafo de nodos (LangGraph): cada nodo toma lo suyo de la planilla guardada.

```
                    ┌─▶ who ────┐   especie, clase y género
START ─▶ read_sheet ─┼─▶ looks ───┼─▶ compose ─▶ render ─▶ encode ─▶ store ─▶ END
                    └─▶ outfit ──┘   armadura, escudo y armas (la Forja, por id)
```

- `read_sheet` lee de la base lo que la ficha guarda por id (los objetos de la Forja, con su nombre en inglés).
- `who`, `looks` y `outfit` corren en paralelo y cada uno escribe su clave del estado.
  `looks` usa la descripción `portrait` que escribe el generador (en inglés, con `{gender}`, `{species}` y
  `{class}`); en una ficha que no la tiene, traduce `look` al inglés si hace falta.
- `compose` junta las piezas con el encuadre y el estilo (`prompt.compose`).
- `render` llama al proveedor (Gemini o MAI), `encode` pasa la salida a la lámina WebP de 832×1248 y `store` la guarda.

El grafo no toca el estado del retrato en la base (reclamo, cupo, listo o fallido): eso es de `service.py`, que lo
corre entre una transición y la otra. Un nodo que falla tira `PortraitFailure` con el código que verá la web.
"""

import logging
import uuid
from dataclasses import dataclass
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime
from sqlmodel import Session

from catalog.lookup import catalog_for
from characters.models import Locale

from .image import ImageError, to_portrait
from .prompt import compose, equipment, resolve_template, subject
from .provider import PortraitProvider, ProviderError
from .storage import PortraitStorage, StorageError
from .style import CONTENT_TYPE, reference_images
from .translation import translate_look

logger = logging.getLogger(__name__)


class PortraitFailure(Exception):
    """Un paso del grafo no se pudo completar. `code` va a `error_code`."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class PortraitContext:
    """Lo que el grafo necesita y no es parte del estado: la base, el proveedor y el almacenamiento."""

    session: Session
    provider: PortraitProvider
    storage: PortraitStorage
    # Cuántas láminas de referencia acompañan al prompt (0 = solo texto). Ver `deps.reference_count`.
    references: int


class PortraitState(TypedDict, total=False):
    # Entrada: la ficha guardada y dónde va la imagen.
    character_id: uuid.UUID
    owner_id: uuid.UUID
    payload: dict[str, Any]
    locale: Locale
    path: str
    # `read_sheet`
    forge_names: dict[int, str]
    # Las tres ramas paralelas: cada una escribe solo lo suyo.
    identity: str
    description: str | None
    look: str | None
    gear: str | None
    # `compose`, `render` y `encode`.
    prompt: str
    image: bytes
    portrait: bytes


def read_sheet(state: PortraitState, runtime: Runtime[PortraitContext]) -> dict[str, Any]:
    """Los nombres en inglés de los objetos de la Forja que la ficha nombra por id (armas, armadura)."""
    session = runtime.context.session
    catalog = catalog_for(session, state["payload"], Locale.en, state["owner_id"])
    # Fin de la lectura: los nodos que siguen llaman afuera y no deben retener una transacción.
    session.rollback()
    return {"forge_names": {item_id: info.name for item_id, info in catalog.forge.items()}}


def identity(state: PortraitState) -> dict[str, Any]:
    """`A female dwarf fighter`: especie, clase inicial y género."""
    return {"identity": subject(state["payload"])}


def appearance(state: PortraitState) -> dict[str, Any]:
    """Cómo se ve. La descripción `portrait` ya está en inglés y sus variables se resuelven con la ficha de ahora (un
    cambio de clase o de género ya está incluido). Sin ella, el aspecto `look`, traducido si la ficha no está en
    inglés."""
    payload = state["payload"]
    template = payload.get("portrait")
    if isinstance(template, str) and template.strip():
        return {"description": resolve_template(template, payload), "look": None}
    look = payload.get("look")
    if not isinstance(look, str) or not look.strip():
        return {"description": None, "look": None}
    return {"description": None, "look": translate_look(look, state["locale"])}


def gear(state: PortraitState) -> dict[str, Any]:
    """Lo que lleva a la vista. Los nombres homebrew solo entran si la ficha está en inglés."""
    return {"gear": equipment(state["payload"], state["forge_names"], free_text=state["locale"] == Locale.en)}


def compose_prompt(state: PortraitState, runtime: Runtime[PortraitContext]) -> dict[str, Any]:
    prompt = compose(
        identity=state["identity"],
        description=state.get("description"),
        look=state.get("look"),
        gear=state.get("gear"),
        references=bool(_references(runtime.context)),
    )
    return {"prompt": prompt}


def _references(context: PortraitContext) -> tuple[tuple[str, bytes], ...]:
    """Las láminas que van al modelo: las primeras `context.references`, o ninguna si la carpeta está vacía."""
    return reference_images()[: max(context.references, 0)]


def render(state: PortraitState, runtime: Runtime[PortraitContext]) -> dict[str, Any]:
    try:
        return {"image": runtime.context.provider.render(state["prompt"], _references(runtime.context))}
    except ProviderError as error:
        logger.warning("El proveedor no generó el retrato de %s: %s", state["character_id"], error)
        raise PortraitFailure(error.code) from error


def encode(state: PortraitState) -> dict[str, Any]:
    try:
        return {"portrait": to_portrait(state["image"])}
    except ImageError as error:
        logger.warning("La salida del proveedor para %s no es una imagen: %s", state["character_id"], error)
        raise PortraitFailure("generation_failed") from error


# Reintentos al guardar: la imagen ya se pagó y no se puede volver a pedir igual.
STORE_ATTEMPTS = 3


def store(state: PortraitState, runtime: Runtime[PortraitContext]) -> dict[str, Any]:
    for attempt in range(1, STORE_ATTEMPTS + 1):
        try:
            runtime.context.storage.put(state["path"], state["portrait"], CONTENT_TYPE)
            return {}
        except StorageError:
            logger.warning("No se pudo guardar %s (intento %d)", state["path"], attempt, exc_info=True)
    raise PortraitFailure("storage_failed")


def build_graph():
    builder = StateGraph(PortraitState, context_schema=PortraitContext)
    builder.add_node("read_sheet", read_sheet)
    builder.add_node("who", identity)
    builder.add_node("looks", appearance)
    builder.add_node("outfit", gear)
    builder.add_node("compose", compose_prompt)
    builder.add_node("render", render)
    builder.add_node("encode", encode)
    builder.add_node("store", store)

    builder.add_edge(START, "read_sheet")
    for branch in ("who", "looks", "outfit"):
        builder.add_edge("read_sheet", branch)
    # `compose` espera a las tres ramas.
    builder.add_edge(["who", "looks", "outfit"], "compose")
    builder.add_edge("compose", "render")
    builder.add_edge("render", "encode")
    builder.add_edge("encode", "store")
    builder.add_edge("store", END)
    return builder.compile()


# Se compila una vez por proceso: el grafo no guarda estado entre corridas.
portrait_graph = build_graph()
