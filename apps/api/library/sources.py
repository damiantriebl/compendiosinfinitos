"""Fuentes de la biblioteca: una por tipo de creación, cada una con su tabla.

Cada tipo guarda en su propia tabla (con sus columnas para filtrar) y la biblioteca las junta. Sumar un tipo es
escribir una `Source` más y agregarla a `SOURCES`.
"""

import uuid
from collections.abc import Callable
from dataclasses import dataclass

from sqlmodel import Session, col, select

from catalog.lookup import Card, catalog_for
from catalog.models import Feat, ForgeItem, Herb, Spell, localized
from characters.models import Character, Locale
from portraits.models import CharacterPortrait, PortraitStatus, to_read

from .models import Kind, LibraryItem, SharedItem


@dataclass(frozen=True)
class Source:
    kind: Kind
    # Las `limit` creaciones más recientes del usuario (por `updated_at`), sin saltear ninguna.
    latest: Callable[[Session, uuid.UUID, int], list[LibraryItem]]
    # La creación con ese token de compartir (con el `catalog` en ese idioma, o en el suyo si es None), o None.
    shared: Callable[[Session, str, Locale | None], SharedItem | None]


def _character_item(character: Character, portrait: CharacterPortrait | None = None) -> LibraryItem:
    return LibraryItem(
        kind=Kind.character,
        id=character.id,
        title=character.name,
        details={"species": character.species, "class_ids": character.class_ids, "level": character.level},
        locale=character.locale,
        shared=character.shared,
        published=character.published,
        portrait=to_read(portrait),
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
    characters = session.exec(query).all()
    # Una sola consulta para los retratos de toda la página.
    found = session.exec(
        select(CharacterPortrait).where(col(CharacterPortrait.character_id).in_([c.id for c in characters]))
    ).all()
    portraits = {p.character_id: p for p in found}
    return [_character_item(c, portraits.get(c.id)) for c in characters]


def _shared_character(session: Session, token: str, locale: Locale | None) -> SharedItem | None:
    character = session.exec(select(Character).where(Character.share_token == token)).first()
    if character is None:
        return None
    portrait = session.get(CharacterPortrait, character.id)
    return SharedItem(
        kind=Kind.character,
        title=character.name,
        locale=character.locale,
        payload=character.payload,
        catalog=catalog_for(session, character.payload, locale or character.locale, character.owner_id),
        portrait=to_read(portrait) if portrait is not None and portrait.status == PortraitStatus.ready else None,
        updated_at=character.updated_at,
    )


def _card_item(kind: Kind, card: Card, details: dict) -> LibraryItem:
    locale = Locale(card.locale or Locale.en)
    assert card.id is not None and card.created_at is not None and card.updated_at is not None  # Siempre, en tarjetas.
    return LibraryItem(
        kind=kind,
        id=card.id,
        title=localized(card.names, locale) or str(card.id),
        details=details,
        locale=locale,
        # Una tarjeta suelta no se comparte por link (todavía); se ve dentro de un personaje compartido.
        shared=False,
        created_at=card.created_at,
        updated_at=card.updated_at,
    )


def _latest_cards[T: (Spell, Feat, Herb, ForgeItem)](session: Session, model: type[T], owner_id: uuid.UUID, limit: int) -> list[T]:
    # Mismo desempate que la mezcla de `routes.list_library` (id descendente, comparado como texto): los ids de las
    # tarjetas tienen todos 7 dígitos, así que el orden de texto y el numérico coinciden.
    query = (
        select(model)
        .where(model.owner_id == owner_id)
        .order_by(col(model.updated_at).desc(), col(model.id).desc())
        .limit(limit)
    )
    return list(session.exec(query).all())


def _latest_spells(session: Session, owner_id: uuid.UUID, limit: int) -> list[LibraryItem]:
    return [
        _card_item(Kind.spell, s, {"level": s.level, "school": s.school})
        for s in _latest_cards(session, Spell, owner_id, limit)
    ]


def _latest_feats(session: Session, owner_id: uuid.UUID, limit: int) -> list[LibraryItem]:
    return [_card_item(Kind.feat, f, {"category": f.category}) for f in _latest_cards(session, Feat, owner_id, limit)]


def _latest_herbs(session: Session, owner_id: uuid.UUID, limit: int) -> list[LibraryItem]:
    return [_card_item(Kind.herb, h, {"category": h.category}) for h in _latest_cards(session, Herb, owner_id, limit)]


def _latest_forge(session: Session, owner_id: uuid.UUID, limit: int) -> list[LibraryItem]:
    return [
        _card_item(Kind.forge, i, {"category": i.category, "section": i.section})
        for i in _latest_cards(session, ForgeItem, owner_id, limit)
    ]


def _not_shared(session: Session, token: str, locale: Locale | None) -> SharedItem | None:
    return None


SOURCES: tuple[Source, ...] = (
    Source(kind=Kind.character, latest=_latest_characters, shared=_shared_character),
    Source(kind=Kind.spell, latest=_latest_spells, shared=_not_shared),
    Source(kind=Kind.feat, latest=_latest_feats, shared=_not_shared),
    Source(kind=Kind.herb, latest=_latest_herbs, shared=_not_shared),
    Source(kind=Kind.forge, latest=_latest_forge, shared=_not_shared),
)
