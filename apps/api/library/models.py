"""Lo que devuelve la biblioteca: una lista común para todo lo que guarda el usuario, sea del tipo que sea."""

import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlmodel import SQLModel

from catalog.lookup import CatalogOut
from characters.models import Locale


class Kind(StrEnum):
    """Tipo de creación. Sumar un tipo (conjuro, objeto, monstruo) es sumar un valor acá y una fuente en `sources`."""

    character = "character"


class LibraryItem(SQLModel):
    """Una creación en la biblioteca. `details` depende del tipo: para un personaje, `species`, `class_ids` y
    `level`; la web lo formatea según `kind`."""

    kind: Kind
    id: uuid.UUID
    title: str
    details: dict[str, Any]
    locale: Locale
    shared: bool
    created_at: datetime
    updated_at: datetime


class SharedItem(SQLModel):
    """Lo que ve quien abre un link compartido: el contenido completo, sin `id` ni dueño. `catalog` trae los
    conjuros y dotes de la base que referencia el payload, para mostrar sus nombres."""

    kind: Kind
    title: str
    locale: Locale
    payload: dict[str, Any]
    catalog: CatalogOut
    updated_at: datetime
