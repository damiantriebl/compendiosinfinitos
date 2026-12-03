"""Biblioteca (`/biblioteca`) y links compartidos (`/compartidos/{token}`).

`/biblioteca` pide sesión y lista solo lo del usuario. `/compartidos/{token}` es público: el token largo y aleatorio
es la llave, y la respuesta no trae ni el `id` ni el dueño.
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Query, status

from auth import CurrentUser
from characters.models import Locale
from db import SessionDep

from .models import Kind, LibraryItem, SharedItem
from .sources import SOURCES

router = APIRouter(tags=["library"])


@router.get("/biblioteca", response_model=list[LibraryItem])
def list_library(
    user: CurrentUser,
    session: SessionDep,
    kind: Annotated[Kind | None, Query(description="Solo un tipo de creación.")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 24,
    offset: Annotated[int, Query(ge=0, le=1000)] = 0,
) -> list[LibraryItem]:
    """Lo guardado por el usuario, de lo último que tocó a lo más viejo.

    Cada fuente trae sus `offset + limit` más recientes; mezclarlas y cortar da la página exacta sin `UNION ALL`
    entre tablas distintas. Con pocos tipos y `offset` acotado, son pocas filas.
    """
    window = offset + limit
    items = [item for source in SOURCES if kind in (None, source.kind) for item in source.latest(session, user.id, window)]
    items.sort(key=lambda item: (item.updated_at, str(item.id)), reverse=True)
    return items[offset:window]


@router.get("/compartidos/{token}", response_model=SharedItem)
def read_shared(
    token: Annotated[str, Path(min_length=8, max_length=32)],
    session: SessionDep,
    locale: Annotated[Locale | None, Query(description="Idioma del `catalog`; por defecto, el de la creación.")] = None,
) -> SharedItem:
    for source in SOURCES:
        item = source.shared(session, token, locale)
        if item is not None:
            return item
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="El link no existe o se dejó de compartir.")
