"""Rutas del catálogo: `/conjuros`, `/dotes`, `/herbolario` y `/forja`. Rutas y parámetros en español; claves JSON en
inglés.

- **Lectura** con sesión opcional: sin sesión se ve la SRD; con sesión, la SRD y las tarjetas propias (`mine`). Una
  tarjeta ajena responde 404, igual que un id que no existe, salvo que su dueño la haya publicado (`published`).
- **Origen** (`?origen=`): `todos` (SRD, propias y publicadas), `srd`, `comunidad` (publicadas, de cualquiera), `favoritos` (las que marqué con estrella) o
  `mios`. Sin `origen`, la SRD más las propias, como siempre: lo usan el generador y la búsqueda de la hoja.
- **Favoritos:** `PUT` y `DELETE /conjuros/{id}/favorito` (y `/dotes/…`). Cada resumen trae cuántas estrellas tiene
  la tarjeta (`favorites`) y si quien pregunta le puso una (`favorite`).
- **Escritura** (tarjetas, `docs/specs/user-cards.md`): pide sesión y solo toca las tarjetas propias. La SRD no se
  edita por la API.

El orden de `/conjuros` por `(level, id)` es parte del contrato: el generador arma con esa lista el `enum` de
candidatos, y si el orden cambiara entre pedidos, la gramática no se podría cachear.
"""

import re
import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Path, Query, status
from sqlalchemy import false
from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col, delete, func, or_, select

from accounts.quota import ensure_account
from auth import AuthUser, CurrentUser, OptionalUser
from characters.models import Character, Locale, utc_now
from db import SessionDep, like_pattern

from .lookup import Card, CardModel, feat_info, forge_info, herb_info, spell_info, visible_to
from .models import (
    CARD_SOURCE,
    Feat,
    FeatCardIn,
    FeatFavorite,
    FeatRead,
    FeatSummary,
    ForgeCardIn,
    ForgeCategory,
    ForgeFavorite,
    ForgeItem,
    ForgeRead,
    ForgeSummary,
    Herb,
    HerbCardIn,
    HerbFavorite,
    HerbRead,
    HerbSummary,
    Spell,
    SpellCardIn,
    SpellClass,
    SpellFavorite,
    SpellRead,
    SpellSummary,
    localized,
)

spells_router = APIRouter(prefix="/conjuros", tags=["catalog"])
feats_router = APIRouter(prefix="/dotes", tags=["catalog"])
herbs_router = APIRouter(prefix="/herbolario", tags=["catalog"])
forge_router = APIRouter(prefix="/forja", tags=["catalog"])
# Los conjuros de un personaje compartido: el token de `/compartidos/{token}` es la llave.
shared_spells_router = APIRouter(prefix="/compartidos", tags=["catalog"])

# Tope de tarjetas por tipo y por usuario.
MAX_CARDS_PER_KIND = 500

LocaleQuery = Annotated[Locale, Query(description="Idioma de los textos; si falta la traducción, sale en inglés.")]
# Sin NUL: Postgres no lo acepta en un `text` y la consulta reventaría con un 500 en lugar de un 422.
SearchQuery = Annotated[
    str | None,
    Query(
        min_length=1,
        max_length=80,
        pattern=r"^[^\x00]*$",
        description="Parte del nombre, sin distinguir mayúsculas ni acentos.",
    ),
]
LimitQuery = Annotated[int | None, Query(ge=1, le=200, description="Cuántos resultados como máximo.")]
Origin = Literal["todos", "srd", "comunidad", "favoritos", "mios"]
OriginQuery = Annotated[
    Origin | None,
    Query(
        description="`todos` (SRD, propias y publicadas), `srd`, `comunidad` (publicadas), `favoritos` (con mi estrella) "
        "o `mios`. Sin él: SRD y propias."
    ),
]

SPELL_NOT_FOUND = "Conjuro no encontrado."
FEAT_NOT_FOUND = "Dote no encontrada."
HERB_NOT_FOUND = "Entrada del herbolario no encontrada."
FORGE_NOT_FOUND = "Objeto de la Forja no encontrado."

type FavoriteModel = type[SpellFavorite] | type[FeatFavorite] | type[HerbFavorite] | type[ForgeFavorite]


# ── Ayudas comunes ──────────────────────────────────────────


def _mine(row: Card, user: AuthUser | None) -> bool:
    return user is not None and row.owner_id == user.id


def _owner_of(user: AuthUser | None) -> uuid.UUID | None:
    return user.id if user else None


def _name_matches(model: CardModel, locale: Locale, text: str) -> Any:
    """El nombre en el idioma pedido (o en el de la tarjeta, o en inglés) contiene `text`, sin mayúsculas ni acentos.

    Una tarjeta tiene una sola clave de idioma: sin el `coalesce` con `locale` de la fila, mi tarjeta en español no
    aparecería buscando desde `/en`.
    """
    names = col(model.names)
    name = func.coalesce(names.op("->>")(locale.value), names.op("->>")(col(model.locale)), names.op("->>")("en"))
    return func.unaccent(name).ilike(func.unaccent(like_pattern(text)), escape="\\")


def _readable(row: Card, user: AuthUser | None) -> bool:
    """La SRD, una tarjeta propia o una publicada."""
    return row.owner_id is None or _mine(row, user) or row.published_at is not None


def _readable_filter(model: CardModel, user: AuthUser | None) -> Any:
    return or_(visible_to(model, _owner_of(user)), col(model.published_at).is_not(None))


def _origin_filter(
    model: CardModel, favorites: FavoriteModel, origin: Origin | None, user: AuthUser | None
) -> Any:
    """El `WHERE` de cada origen. `favoritos` y `mios` sin sesión no traen nada."""
    if origin is None:
        return visible_to(model, _owner_of(user))
    if origin == "todos":
        return _readable_filter(model, user)
    if origin == "srd":
        return col(model.owner_id).is_(None)
    if origin == "comunidad":
        return col(model.published_at).is_not(None)
    if user is None:
        return false()
    if origin == "mios":
        return col(model.owner_id) == user.id
    starred = select(favorites.card_id).where(favorites.user_id == user.id)
    return col(model.id).in_(starred) & _readable_filter(model, user)


def _favorite_stats(
    session: Session, favorites: FavoriteModel, ids: list[int], user: AuthUser | None
) -> tuple[dict[int, int], set[int]]:
    """Cuántas estrellas tiene cada tarjeta de `ids` y cuáles marcó `user`. Dos consultas para toda la lista."""
    if not ids:
        return {}, set()
    counts = session.exec(
        select(favorites.card_id, func.count()).where(col(favorites.card_id).in_(ids)).group_by(col(favorites.card_id))
    ).all()
    starred: set[int] = set()
    if user is not None:
        starred = set(
            session.exec(select(favorites.card_id).where(favorites.user_id == user.id, col(favorites.card_id).in_(ids))).all()
        )
    return dict(counts), starred


def _social(row: Card, stats: tuple[dict[int, int], set[int]]) -> dict[str, Any]:
    counts, starred = stats
    return {"published": row.published_at is not None, "favorites": counts.get(row.id, 0), "favorite": row.id in starred}


def _published_at(published: bool, current: Any = None) -> Any:
    """Al publicar se guarda la fecha; si ya estaba publicada, se conserva. Despublicar la borra."""
    return (current or utc_now()) if published else None


def _set_favorite(
    session: Session,
    model: CardModel,
    favorites: FavoriteModel,
    row_id: int,
    user: AuthUser,
    detail: str,
    on: bool,
) -> None:
    row = session.get(model, row_id)
    if row is None or not _readable(row, user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    if on:
        now = utc_now()
        ensure_account(session, user.id, now)
        statement = insert(favorites).values(user_id=user.id, card_id=row_id, created_at=now)
        session.execute(statement.on_conflict_do_nothing())
    else:
        session.exec(delete(favorites).where(col(favorites.user_id) == user.id, col(favorites.card_id) == row_id))
    session.commit()


def _visible_or_404[T: (Spell, Feat, Herb, ForgeItem)](session: Session, model: type[T], row_id: int, user: AuthUser | None, detail: str) -> T:
    row = session.get(model, row_id)
    if row is None or not _readable(row, user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return row


def _own_card_or_404[T: (Spell, Feat, Herb, ForgeItem)](session: Session, model: type[T], row_id: int, user: AuthUser, detail: str) -> T:
    """Una tarjeta propia. La SRD y las tarjetas ajenas dan 404: no se editan ni se borran."""
    row = session.get(model, row_id)
    if row is None or not _mine(row, user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return row


def _check_card_limit(session: Session, model: CardModel, owner_id: uuid.UUID) -> None:
    count = session.exec(select(func.count()).select_from(model).where(model.owner_id == owner_id)).one()
    if count >= MAX_CARDS_PER_KIND:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Llegaste al máximo de {MAX_CARDS_PER_KIND} tarjetas de este tipo. Borrá alguna para crear otra.",
        )


def _texts(locale: Locale, text: str | None) -> dict[str, str] | None:
    """Un texto de tarjeta: una sola clave, la del idioma en que se escribió. Vacío es `None`."""
    return {locale.value: text} if text else None


def _inline_copy_in_characters(session: Session, owner_id: uuid.UUID, field: str, ref: int | dict, copy: Any) -> None:
    """Antes de borrar una tarjeta: en los personajes del dueño, su referencia pasa a la copia en línea (homebrew). Así
    no queda un id suelto. No toca `updated_at`: la hoja se ve igual.

    `ref` es el id pelado (`spells`, `feats`) o la referencia con tipo (`{"herb": 3}` en `gear`, `{"forge": 7}` en
    `gear` y `weapons`). Una referencia de otro tipo con el mismo número (`{"herb": 7}`) no es igual y no se toca."""
    query = select(Character).where(Character.owner_id == owner_id, col(Character.payload)[field].contains([ref]))
    for character in session.exec(query).all():
        refs = character.payload.get(field) or []
        # `True == 1` en Python: un booleano en la lista no es un id.
        swapped = [copy if (r == ref and not isinstance(r, bool)) else r for r in refs]
        # Un dict nuevo: SQLAlchemy no ve los cambios adentro de un JSONB.
        character.payload = {**character.payload, field: swapped}
        session.add(character)


# ── Conjuros ────────────────────────────────────────────────


def _spell_summary(
    spell: Spell, locale: Locale, user: AuthUser | None, stats: tuple[dict[int, int], set[int]]
) -> SpellSummary:
    return SpellSummary(
        id=spell.id,
        level=spell.level,
        name=localized(spell.names, locale) or "",
        school=spell.school,
        mine=_mine(spell, user),
        **_social(spell, stats),
    )


def _spell_read(session: Session, spell: Spell, locale: Locale, user: AuthUser | None) -> SpellRead:
    classes = session.exec(
        select(SpellClass.class_id).where(SpellClass.spell_id == spell.id).order_by(col(SpellClass.class_id))
    ).all()
    stats = _favorite_stats(session, SpellFavorite, [spell.id], user)
    return SpellRead(
        **_spell_summary(spell, locale, user, stats).model_dump(),
        description=localized(spell.descriptions, locale) or "",
        casting_time=localized(spell.casting_time, locale) or "",
        range=localized(spell.range, locale) or "",
        duration=localized(spell.duration, locale),
        verbal=spell.verbal,
        somatic=spell.somatic,
        concentration=spell.concentration,
        ritual=spell.ritual,
        material=spell.material,
        material_text=localized(spell.material_text, locale),
        higher_levels=localized(spell.higher_levels, locale),
        classes=list(classes),
        source=spell.source,
        locale=spell.locale,
    )


def _spell_columns(body: SpellCardIn) -> dict[str, Any]:
    loc = body.locale
    return {
        "level": body.level,
        "school": body.school.value,
        "names": _texts(loc, body.name),
        "descriptions": _texts(loc, body.description),
        "casting_time": _texts(loc, body.casting_time),
        "range": _texts(loc, body.range),
        "duration": _texts(loc, body.duration),
        "material_text": _texts(loc, body.material_text) if body.material else None,
        "higher_levels": _texts(loc, body.higher_levels),
        "verbal": body.verbal,
        "somatic": body.somatic,
        "material": body.material,
        "concentration": body.concentration,
        "ritual": body.ritual,
        "locale": loc.value,
    }


def _set_spell_classes(session: Session, spell_id: int, classes: list) -> None:
    session.exec(delete(SpellClass).where(col(SpellClass.spell_id) == spell_id))
    for class_id in classes:
        session.add(SpellClass(spell_id=spell_id, class_id=class_id.value))


def _spell_inline(spell: Spell) -> dict[str, Any]:
    """La tarjeta como homebrew en línea (`SpellInfo` de `refs.ts`), en su idioma. Solo lo que tiene valor."""
    info = spell_info(spell, Locale(spell.locale or Locale.en))
    inline: dict[str, Any] = {"name": info.name, "lvl": info.lvl}
    for key in ("time", "range"):
        if getattr(info, key):
            inline[key] = getattr(info, key)
    for key in ("conc", "ritual", "mat"):
        if getattr(info, key):
            inline[key] = True
    if info.notes:
        inline["notes"] = info.notes
    return inline


@spells_router.get("", response_model=list[SpellSummary])
def list_spells(
    session: SessionDep,
    user: OptionalUser,
    q: SearchQuery = None,
    clase: Annotated[str | None, Query(max_length=20, description="Id de clase en inglés: `druid`.")] = None,
    nivel_max: Annotated[int | None, Query(ge=0, le=9, description="Nivel máximo de conjuro; 0 = solo trucos.")] = None,
    origen: OriginQuery = None,
    limite: LimitQuery = None,
    locale: LocaleQuery = Locale.es,
) -> list[SpellSummary]:
    query = select(Spell).where(_origin_filter(Spell, SpellFavorite, origen, user))
    if q:
        query = query.where(_name_matches(Spell, locale, q))
    if clase:
        query = query.join(SpellClass, col(SpellClass.spell_id) == col(Spell.id)).where(SpellClass.class_id == clase)
    if nivel_max is not None:
        query = query.where(col(Spell.level) <= nivel_max)
    query = query.order_by(col(Spell.level), col(Spell.id)).limit(limite)
    spells = session.exec(query).all()
    stats = _favorite_stats(session, SpellFavorite, [s.id for s in spells], user)
    return [_spell_summary(spell, locale, user, stats) for spell in spells]


@spells_router.get("/{spell_id}", response_model=SpellRead)
def read_spell(spell_id: int, session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> SpellRead:
    return _spell_read(session, _visible_or_404(session, Spell, spell_id, user, SPELL_NOT_FOUND), locale, user)


@shared_spells_router.get("/{token}/conjuros/{spell_id}", response_model=SpellRead)
def read_shared_spell(
    token: Annotated[str, Path(min_length=8, max_length=32)],
    spell_id: int,
    session: SessionDep,
    locale: LocaleQuery = Locale.es,
) -> SpellRead:
    """Un conjuro entero de un personaje compartido, para quien abre el link (sin sesión).

    Solo los que el personaje usa por id, y solo de la SRD o del dueño: el token no abre otras tarjetas privadas, ni
    las de otro usuario que se hayan puesto a mano en el payload. `mine` sale `false`.
    """
    character = session.exec(select(Character).where(Character.share_token == token)).first()
    refs = (character.payload.get("spells") or []) if character else []
    # `True == 1` en Python: un booleano en la lista no es un id.
    used = any(r == spell_id and isinstance(r, int) and not isinstance(r, bool) for r in refs)
    spell = session.get(Spell, spell_id) if used else None
    if character is None or spell is None or spell.owner_id not in (None, character.owner_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=SPELL_NOT_FOUND)
    return _spell_read(session, spell, locale, None)


@spells_router.post("", status_code=status.HTTP_201_CREATED, response_model=SpellRead)
def create_spell(body: SpellCardIn, user: CurrentUser, session: SessionDep) -> SpellRead:
    now = utc_now()
    # La cuenta tiene que existir antes por la FK de `owner_id`.
    ensure_account(session, user.id, now)
    _check_card_limit(session, Spell, user.id)
    spell = Spell(
        **_spell_columns(body),
        owner_id=user.id,
        source=CARD_SOURCE,
        published_at=_published_at(body.published),
        created_at=now,
        updated_at=now,
    )
    session.add(spell)
    session.flush()
    _set_spell_classes(session, spell.id, body.classes)
    session.commit()
    session.refresh(spell)
    return _spell_read(session, spell, body.locale, user)


@spells_router.put("/{spell_id}", response_model=SpellRead)
def replace_spell(spell_id: int, body: SpellCardIn, user: CurrentUser, session: SessionDep) -> SpellRead:
    spell = _own_card_or_404(session, Spell, spell_id, user, SPELL_NOT_FOUND)
    spell.sqlmodel_update(
        {**_spell_columns(body), "published_at": _published_at(body.published, spell.published_at), "updated_at": utc_now()}
    )
    session.add(spell)
    _set_spell_classes(session, spell_id, body.classes)
    session.commit()
    session.refresh(spell)
    return _spell_read(session, spell, body.locale, user)


@spells_router.put("/{spell_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def star_spell(spell_id: int, user: CurrentUser, session: SessionDep) -> None:
    """Marca el conjuro con estrella. Repetirlo no cambia nada."""
    _set_favorite(session, Spell, SpellFavorite, spell_id, user, SPELL_NOT_FOUND, on=True)


@spells_router.delete("/{spell_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def unstar_spell(spell_id: int, user: CurrentUser, session: SessionDep) -> None:
    _set_favorite(session, Spell, SpellFavorite, spell_id, user, SPELL_NOT_FOUND, on=False)


@spells_router.delete("/{spell_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_spell(spell_id: int, user: CurrentUser, session: SessionDep) -> None:
    spell = _own_card_or_404(session, Spell, spell_id, user, SPELL_NOT_FOUND)
    _inline_copy_in_characters(session, user.id, "spells", spell_id, _spell_inline(spell))
    session.delete(spell)
    session.commit()


# ── Dotes ───────────────────────────────────────────────────


def _feat_summary(feat: Feat, locale: Locale, user: AuthUser | None, stats: tuple[dict[int, int], set[int]]) -> FeatSummary:
    return FeatSummary(
        id=feat.id, category=feat.category, name=localized(feat.names, locale) or "", mine=_mine(feat, user), **_social(feat, stats)
    )


def _feat_read(session: Session, feat: Feat, locale: Locale, user: AuthUser | None) -> FeatRead:
    stats = _favorite_stats(session, FeatFavorite, [feat.id], user)
    return FeatRead(
        **_feat_summary(feat, locale, user, stats).model_dump(),
        description=localized(feat.descriptions, locale) or "",
        prerequisite=localized(feat.prerequisite, locale),
        repeatable=feat.repeatable,
        source=feat.source,
        locale=feat.locale,
    )


def _feat_columns(body: FeatCardIn) -> dict[str, Any]:
    loc = body.locale
    return {
        "category": body.category.value,
        "names": _texts(loc, body.name),
        "descriptions": _texts(loc, body.description),
        "prerequisite": _texts(loc, body.prerequisite),
        "repeatable": body.repeatable,
        "locale": loc.value,
    }


def _feat_inline(feat: Feat) -> dict[str, Any]:
    """La tarjeta como homebrew en línea (`FeatInfo` de `refs.ts`), en su idioma."""
    info = feat_info(feat, Locale(feat.locale or Locale.en))
    return {"name": info.name, "desc": info.desc} if info.desc else {"name": info.name}


@feats_router.get("", response_model=list[FeatSummary])
def list_feats(
    session: SessionDep,
    user: OptionalUser,
    q: SearchQuery = None,
    categoria: Annotated[str | None, Query(max_length=20, description="`origin`, `general`, `fighting_style` o `epic_boon`.")] = None,
    origen: OriginQuery = None,
    limite: LimitQuery = None,
    locale: LocaleQuery = Locale.es,
) -> list[FeatSummary]:
    query = select(Feat).where(_origin_filter(Feat, FeatFavorite, origen, user))
    if q:
        query = query.where(_name_matches(Feat, locale, q))
    if categoria:
        query = query.where(Feat.category == categoria)
    query = query.order_by(col(Feat.id)).limit(limite)
    feats = session.exec(query).all()
    stats = _favorite_stats(session, FeatFavorite, [f.id for f in feats], user)
    return [_feat_summary(f, locale, user, stats) for f in feats]


@feats_router.get("/{feat_id}", response_model=FeatRead)
def read_feat(feat_id: int, session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> FeatRead:
    return _feat_read(session, _visible_or_404(session, Feat, feat_id, user, FEAT_NOT_FOUND), locale, user)


@feats_router.post("", status_code=status.HTTP_201_CREATED, response_model=FeatRead)
def create_feat(body: FeatCardIn, user: CurrentUser, session: SessionDep) -> FeatRead:
    now = utc_now()
    ensure_account(session, user.id, now)
    _check_card_limit(session, Feat, user.id)
    feat = Feat(
        **_feat_columns(body),
        owner_id=user.id,
        source=CARD_SOURCE,
        published_at=_published_at(body.published),
        created_at=now,
        updated_at=now,
    )
    session.add(feat)
    session.commit()
    session.refresh(feat)
    return _feat_read(session, feat, body.locale, user)


@feats_router.put("/{feat_id}", response_model=FeatRead)
def replace_feat(feat_id: int, body: FeatCardIn, user: CurrentUser, session: SessionDep) -> FeatRead:
    feat = _own_card_or_404(session, Feat, feat_id, user, FEAT_NOT_FOUND)
    feat.sqlmodel_update(
        {**_feat_columns(body), "published_at": _published_at(body.published, feat.published_at), "updated_at": utc_now()}
    )
    session.add(feat)
    session.commit()
    session.refresh(feat)
    return _feat_read(session, feat, body.locale, user)


@feats_router.put("/{feat_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def star_feat(feat_id: int, user: CurrentUser, session: SessionDep) -> None:
    """Marca la dote con estrella. Repetirlo no cambia nada."""
    _set_favorite(session, Feat, FeatFavorite, feat_id, user, FEAT_NOT_FOUND, on=True)


@feats_router.delete("/{feat_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def unstar_feat(feat_id: int, user: CurrentUser, session: SessionDep) -> None:
    _set_favorite(session, Feat, FeatFavorite, feat_id, user, FEAT_NOT_FOUND, on=False)


@feats_router.delete("/{feat_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_feat(feat_id: int, user: CurrentUser, session: SessionDep) -> None:
    feat = _own_card_or_404(session, Feat, feat_id, user, FEAT_NOT_FOUND)
    _inline_copy_in_characters(session, user.id, "feats", feat_id, _feat_inline(feat))
    session.delete(feat)
    session.commit()



# ── Herbolario ──────────────────────────────────────────────


def _herb_summary(herb: Herb, locale: Locale, user: AuthUser | None, stats: tuple[dict[int, int], set[int]]) -> HerbSummary:
    return HerbSummary(
        id=herb.id, category=herb.category, name=localized(herb.names, locale) or "", mine=_mine(herb, user), **_social(herb, stats)
    )


def _herb_read(session: Session, herb: Herb, locale: Locale, user: AuthUser | None) -> HerbRead:
    stats = _favorite_stats(session, HerbFavorite, [herb.id], user)
    return HerbRead(
        **_herb_summary(herb, locale, user, stats).model_dump(),
        description=localized(herb.descriptions, locale) or "",
        cost_gp=herb.cost_gp,
        rarity=herb.rarity,
        poison_type=herb.poison_type,
        source=herb.source,
        locale=herb.locale,
    )


def _herb_columns(body: HerbCardIn) -> dict[str, Any]:
    loc = body.locale
    return {
        "category": body.category.value,
        "names": _texts(loc, body.name),
        "descriptions": _texts(loc, body.description),
        "cost_gp": body.cost_gp,
        "rarity": body.rarity.value if body.rarity else None,
        "poison_type": body.poison_type.value if body.poison_type else None,
        "locale": loc.value,
    }


@herbs_router.get("", response_model=list[HerbSummary])
def list_herbs(
    session: SessionDep,
    user: OptionalUser,
    q: SearchQuery = None,
    categoria: Annotated[
        str | None, Query(max_length=20, description="`poison`, `potion`, `ointment`, `herb`, `root` o `plasm`.")
    ] = None,
    origen: OriginQuery = None,
    limite: LimitQuery = None,
    locale: LocaleQuery = Locale.es,
) -> list[HerbSummary]:
    query = select(Herb).where(_origin_filter(Herb, HerbFavorite, origen, user))
    if q:
        query = query.where(_name_matches(Herb, locale, q))
    if categoria:
        query = query.where(Herb.category == categoria)
    query = query.order_by(col(Herb.id)).limit(limite)
    herbs = session.exec(query).all()
    stats = _favorite_stats(session, HerbFavorite, [h.id for h in herbs], user)
    return [_herb_summary(h, locale, user, stats) for h in herbs]


@herbs_router.get("/{herb_id}", response_model=HerbRead)
def read_herb(herb_id: int, session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> HerbRead:
    return _herb_read(session, _visible_or_404(session, Herb, herb_id, user, HERB_NOT_FOUND), locale, user)


@herbs_router.post("", status_code=status.HTTP_201_CREATED, response_model=HerbRead)
def create_herb(body: HerbCardIn, user: CurrentUser, session: SessionDep) -> HerbRead:
    now = utc_now()
    ensure_account(session, user.id, now)
    _check_card_limit(session, Herb, user.id)
    herb = Herb(
        **_herb_columns(body),
        owner_id=user.id,
        source=CARD_SOURCE,
        published_at=_published_at(body.published),
        created_at=now,
        updated_at=now,
    )
    session.add(herb)
    session.commit()
    session.refresh(herb)
    return _herb_read(session, herb, body.locale, user)


@herbs_router.put("/{herb_id}", response_model=HerbRead)
def replace_herb(herb_id: int, body: HerbCardIn, user: CurrentUser, session: SessionDep) -> HerbRead:
    herb = _own_card_or_404(session, Herb, herb_id, user, HERB_NOT_FOUND)
    herb.sqlmodel_update(
        {**_herb_columns(body), "published_at": _published_at(body.published, herb.published_at), "updated_at": utc_now()}
    )
    session.add(herb)
    session.commit()
    session.refresh(herb)
    return _herb_read(session, herb, body.locale, user)


@herbs_router.put("/{herb_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def star_herb(herb_id: int, user: CurrentUser, session: SessionDep) -> None:
    """Marca la entrada con estrella. Repetirlo no cambia nada."""
    _set_favorite(session, Herb, HerbFavorite, herb_id, user, HERB_NOT_FOUND, on=True)


@herbs_router.delete("/{herb_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def unstar_herb(herb_id: int, user: CurrentUser, session: SessionDep) -> None:
    _set_favorite(session, Herb, HerbFavorite, herb_id, user, HERB_NOT_FOUND, on=False)


@herbs_router.delete("/{herb_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_herb(herb_id: int, user: CurrentUser, session: SessionDep) -> None:
    """En el equipo de los personajes del dueño, `{"herb": id}` pasa a ser el nombre como texto."""
    herb = _own_card_or_404(session, Herb, herb_id, user, HERB_NOT_FOUND)
    name = herb_info(herb, Locale(herb.locale or Locale.en)).name
    _inline_copy_in_characters(session, user.id, "gear", {"herb": herb_id}, name)
    session.delete(herb)
    session.commit()


# ── Forja ───────────────────────────────────────────────────

# Los dados de un arma propia del payload (`DICE` de `packages/rules/src/schema.ts`): «1d8» sí, «1» no.
PAYLOAD_DICE = re.compile(r"^\d{1,2}d\d{1,3}$")
# Las propiedades que acepta un arma propia del payload (`WEAPON_PROPERTIES` de `packages/rules/src/tables.ts`), en
# su orden. Van sin sus datos (alcance, munición, dado de versátil): un arma propia no los guarda.
PAYLOAD_WEAPON_PROPERTIES = (
    "finesse", "light", "thrown", "versatile", "two_handed", "ranged", "reach", "heavy", "ammunition", "loading",
)


def _forge_summary(
    item: ForgeItem, locale: Locale, user: AuthUser | None, social: tuple[dict[int, int], set[int]]
) -> ForgeSummary:
    return ForgeSummary(
        id=item.id,
        category=item.category,
        section=item.section,
        name=localized(item.names, locale) or "",
        mine=_mine(item, user),
        **_social(item, social),
        rarity=item.rarity,
        attunement=item.attunement,
        cost_cp=item.cost_cp,
        weight_lb=item.weight_lb,
        stats=item.stats or {},
    )


def _forge_read(session: Session, item: ForgeItem, locale: Locale, user: AuthUser | None) -> ForgeRead:
    social = _favorite_stats(session, ForgeFavorite, [item.id], user)
    return ForgeRead(
        **_forge_summary(item, locale, user, social).model_dump(),
        description=localized(item.descriptions, locale),
        base_item=localized(item.base_item, locale),
        attunement_by=localized(item.attunement_by, locale),
        source=item.source,
        locale=item.locale,
    )


def _forge_columns(body: ForgeCardIn) -> dict[str, Any]:
    """`ForgeCardIn` ya validó la sección y normalizó `stats` según la categoría."""
    loc = body.locale
    return {
        "category": body.category.value,
        "section": body.section,
        "names": _texts(loc, body.name),
        "descriptions": _texts(loc, body.description),
        "base_item": _texts(loc, body.base_item),
        "attunement_by": _texts(loc, body.attunement_by),
        "cost_cp": body.cost_cp,
        "weight_lb": body.weight_lb,
        "rarity": body.rarity.value if body.rarity else None,
        "attunement": body.attunement,
        "stats": body.stats,
        "locale": loc.value,
    }


# Las secciones de armadura que van puestas (`armor` del personaje); el escudo va aparte (`shield`).
WORN_ARMOR_SECTIONS = ("light", "medium", "heavy")


def _forge_weapon_inline(item: ForgeItem, name: str) -> dict[str, Any] | None:
    """La tarjeta como arma propia del payload (`{name, dice, dmg, props}`), para que siga con ataque calculado.

    `None` si no se puede: no es un arma, o su daño no es un dado (la cerbatana hace «1»)."""
    stats = item.stats or {}
    damage, damage_type = stats.get("damage"), stats.get("damage_type")
    if item.category != ForgeCategory.weapon or not isinstance(damage, str) or not PAYLOAD_DICE.match(damage):
        return None
    if not damage_type:
        return None
    properties = {p.get("id") for p in stats.get("properties") or [] if isinstance(p, dict)}
    if item.section.endswith("_ranged"):
        properties.add("ranged")
    inline: dict[str, Any] = {"name": name, "dice": damage, "dmg": damage_type}
    if props := [p for p in PAYLOAD_WEAPON_PROPERTIES if p in properties]:
        inline["props"] = props
    return inline


def _move_to_gear_in_characters(session: Session, owner_id: uuid.UUID, field: str, ref: dict, moved_as: str | dict) -> None:
    """En los personajes del dueño, `ref` sale de `field` y va al final del equipo como `moved_as`: el nombre como texto
    antes de borrar la tarjeta, o la misma referencia si la tarjeta sigue pero dejó de ser arma o armadura. `field` es
    una lista (`weapons`) o un valor solo (`armor`). No toca `updated_at`."""
    payload = col(Character.payload)
    query = select(Character).where(
        Character.owner_id == owner_id, or_(payload[field].contains([ref]), payload.contains({field: ref}))
    )
    for character in session.exec(query).all():
        value = character.payload.get(field)
        rest = {key: v for key, v in character.payload.items() if key != field}
        if isinstance(value, list):
            kept = [v for v in value if v != ref]
            moved = len(value) - len(kept)
            if kept:
                rest[field] = kept
        else:
            moved = 1
        gear = character.payload.get("gear")
        # Un dict nuevo: SQLAlchemy no ve los cambios adentro de un JSONB.
        character.payload = {**rest, "gear": [*(gear if isinstance(gear, list) else []), *[moved_as] * moved]}
        session.add(character)


@forge_router.get("", response_model=list[ForgeSummary])
def list_forge(
    session: SessionDep,
    user: OptionalUser,
    q: SearchQuery = None,
    categoria: Annotated[
        str | None, Query(max_length=20, description="`weapon`, `armor`, `magic`, `trinket` o `gear`.")
    ] = None,
    seccion: Annotated[
        str | None, Query(max_length=20, description="Una sección de la categoría: `martial_melee`, `heavy`, `ring`…")
    ] = None,
    rareza: Annotated[
        str | None, Query(max_length=20, description="Rareza exacta: `common`… `artifact`, o `varies`.")
    ] = None,
    sintonizacion: Annotated[
        Literal["si", "no"] | None, Query(description="`si`: solo las que requieren sintonización; `no`: las que no.")
    ] = None,
    origen: OriginQuery = None,
    limite: LimitQuery = None,
    locale: LocaleQuery = Locale.es,
) -> list[ForgeSummary]:
    query = select(ForgeItem).where(_origin_filter(ForgeItem, ForgeFavorite, origen, user))
    if q:
        query = query.where(_name_matches(ForgeItem, locale, q))
    if categoria:
        query = query.where(ForgeItem.category == categoria)
    if seccion:
        query = query.where(ForgeItem.section == seccion)
    if rareza:
        query = query.where(ForgeItem.rarity == rareza)
    if sintonizacion:
        query = query.where(col(ForgeItem.attunement).is_(sintonizacion == "si"))
    query = query.order_by(col(ForgeItem.category), col(ForgeItem.section), col(ForgeItem.id)).limit(limite)
    items = session.exec(query).all()
    social = _favorite_stats(session, ForgeFavorite, [i.id for i in items], user)
    return [_forge_summary(i, locale, user, social) for i in items]


@forge_router.get("/{item_id}", response_model=ForgeRead)
def read_forge_item(item_id: int, session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> ForgeRead:
    return _forge_read(session, _visible_or_404(session, ForgeItem, item_id, user, FORGE_NOT_FOUND), locale, user)


@forge_router.post("", status_code=status.HTTP_201_CREATED, response_model=ForgeRead)
def create_forge_item(body: ForgeCardIn, user: CurrentUser, session: SessionDep) -> ForgeRead:
    now = utc_now()
    ensure_account(session, user.id, now)
    _check_card_limit(session, ForgeItem, user.id)
    item = ForgeItem(
        **_forge_columns(body),
        owner_id=user.id,
        source=CARD_SOURCE,
        published_at=_published_at(body.published),
        created_at=now,
        updated_at=now,
    )
    session.add(item)
    session.commit()
    session.refresh(item)
    return _forge_read(session, item, body.locale, user)


@forge_router.put("/{item_id}", response_model=ForgeRead)
def replace_forge_item(item_id: int, body: ForgeCardIn, user: CurrentUser, session: SessionDep) -> ForgeRead:
    item = _own_card_or_404(session, ForgeItem, item_id, user, FORGE_NOT_FOUND)
    item.sqlmodel_update(
        {**_forge_columns(body), "published_at": _published_at(body.published, item.published_at), "updated_at": utc_now()}
    )
    # Si dejó de ser arma, o armadura que se viste, en los personajes del dueño pasa al equipo: si no, el ataque o la
    # CA se perderían sin aviso. Sigue siendo la misma tarjeta, así que va la referencia y no el nombre.
    ref = {"forge": item_id}
    if item.category != ForgeCategory.weapon:
        _move_to_gear_in_characters(session, user.id, "weapons", ref, ref)
    if item.category != ForgeCategory.armor or item.section not in WORN_ARMOR_SECTIONS:
        _move_to_gear_in_characters(session, user.id, "armor", ref, ref)
    session.add(item)
    session.commit()
    session.refresh(item)
    return _forge_read(session, item, body.locale, user)


@forge_router.put("/{item_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def star_forge_item(item_id: int, user: CurrentUser, session: SessionDep) -> None:
    """Marca el objeto con estrella. Repetirlo no cambia nada."""
    _set_favorite(session, ForgeItem, ForgeFavorite, item_id, user, FORGE_NOT_FOUND, on=True)


@forge_router.delete("/{item_id}/favorito", status_code=status.HTTP_204_NO_CONTENT)
def unstar_forge_item(item_id: int, user: CurrentUser, session: SessionDep) -> None:
    _set_favorite(session, ForgeItem, ForgeFavorite, item_id, user, FORGE_NOT_FOUND, on=False)


@forge_router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_forge_item(item_id: int, user: CurrentUser, session: SessionDep) -> None:
    """En los personajes del dueño, `{"forge": id}` no queda suelto:

    - en el equipo pasa a ser el nombre como texto;
    - en las armas, un arma propia con los datos de la tarjeta (o, si no es un arma con dados, el nombre al equipo);
    - en la armadura, se saca y el nombre va al equipo.

    Todo en el idioma de la tarjeta. Un `{"herb": id}` con el mismo número no se toca."""
    item = _own_card_or_404(session, ForgeItem, item_id, user, FORGE_NOT_FOUND)
    name = forge_info(item, Locale(item.locale or Locale.en)).name
    ref = {"forge": item_id}
    _inline_copy_in_characters(session, user.id, "gear", ref, name)
    if (weapon := _forge_weapon_inline(item, name)) is not None:
        _inline_copy_in_characters(session, user.id, "weapons", ref, weapon)
    else:
        _move_to_gear_in_characters(session, user.id, "weapons", ref, name)
    _move_to_gear_in_characters(session, user.id, "armor", ref, name)
    session.delete(item)
    session.commit()
