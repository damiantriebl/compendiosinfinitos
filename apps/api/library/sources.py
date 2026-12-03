"""Fuentes de la biblioteca: una por tipo de creación, cada una con su tabla.

Cada tipo guarda en su propia tabla (con sus columnas para filtrar) y la biblioteca las junta. Sumar un tipo es
escribir una `Source` más y agregarla a `SOURCES`.
"""

import uuid
from collections.abc import Callable
from dataclasses import dataclass

from sqlmodel import Session, col, select

from catalog.lookup import catalog_for
from characters.models import Character, Locale

from .models import Kind, LibraryItem, SharedItem


@dataclass(frozen=True)
class Source:
    kind: Kind
    # Las `limit` creaciones más recientes del usuario (por `updated_at`), sin saltear ninguna.
    latest: Callable[[Session, uuid.UUID, int], list[LibraryItem]]
    # La creación con ese token de compartir (con el `catalog` en ese idioma, o en el suyo si es None), o None.
    shared: Callable[[Session, str, Locale | None], SharedItem | None]


def _character_item(character: Character) -> LibraryItem:
    return LibraryItem(
        kind=Kind.character,
        id=character.id,
        title=character.name,
        details={"species": character.species, "class_ids": character.class_ids, "level": character.level},
        locale=character.locale,
        shared=character.shared,
        created_at=character.created_at,
        updated_at=character.updated_at,
    )


def _latest_characters(session: Session, owner_id: uuid.UUID, limit: int) -> list[LibraryItem]:
    query = (
        select(Character)
        .where(Character.owner_id == owner_id)
        # El desempate tiene que ser el mismo que el de la mezcla en `routes.list_library` (`id` descendente): si no,
        # con `updated_at` iguales en el borde de la ventana, una página repite o saltea creaciones.
        .order_by(col(Character.updated_at).desc(), col(Character.id).desc())
        .limit(limit)
    )
    return [_character_item(c) for c in session.exec(query).all()]


def _shared_character(session: Session, token: str, locale: Locale | None) -> SharedItem | None:
    character = session.exec(select(Character).where(Character.share_token == token)).first()
    if character is None:
        return None
    return SharedItem(
        kind=Kind.character,
        title=character.name,
        locale=character.locale,
        payload=character.payload,
        catalog=catalog_for(session, character.payload, locale or character.locale),
        updated_at=character.updated_at,
    )


SOURCES: tuple[Source, ...] = (
    Source(kind=Kind.character, latest=_latest_characters, shared=_shared_character),
)
