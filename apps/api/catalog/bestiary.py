"""Rutas `/bestiario`: el listado de criaturas con filtros, orden y páginas, y la lectura de una.

- **Listado** (`GET /bestiario`): resúmenes livianos (`MonsterSummary`) de a `PAGE_SIZE`, con el `total` de las que
  cumplen los filtros. Dentro de un filtro repetible, cualquiera de los valores (`?tipo=dragon&tipo=undead`); entre
  filtros, todos. Una página más allá de la última devuelve `items: []` con el `total` real.
- **Subtipos** (`GET /bestiario/subtipos`): los valores de `subtipo`, con su etiqueta en el idioma pedido.
- **Lectura** (`GET /bestiario/{id}`): el payload en inglés y solo los textos del idioma pedido; la web arma la ficha
  con `@repo/rules`.

Los ids que aceptan los filtros salen de `schemas/bestiary-filters.json`, que escribe un test de `@repo/rules`
(`pnpm --filter @repo/rules schema`): un valor desconocido es un 422, no una lista vacía.

Sin sesión se ve la SRD y lo de «Compendios»; con sesión, también las criaturas propias (todavía no hay).
"""

import json
import re
from collections import Counter, defaultdict
from collections.abc import Iterable
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import Text, cast
from sqlmodel import col, func, or_, select

from auth import OptionalUser
from characters.models import Locale
from db import SessionDep
from payloads import SCHEMAS_DIR

from .lookup import visible_to
from .models import Monster, MonsterPage, MonsterRead, MonsterSummary, SubtypeOption, localized
from .monsters import cr_value
from .routes import LocaleQuery, SearchQuery, _name_matches, _owner_of

bestiary_router = APIRouter(prefix="/bestiario", tags=["catalog"])

# Criaturas por página, fijo: la web arma «Página 3 de 17» con el `total`.
PAGE_SIZE = 20
MONSTER_NOT_FOUND = "Criatura no encontrada."

# Los ids válidos de cada filtro (`types`, `sizes`, `challenge_ratings`…), de `@repo/rules`.
BESTIARY_FILTERS: dict[str, list[str]] = json.loads(
    (SCHEMAS_DIR / "bestiary-filters.json").read_text(encoding="utf-8")
)
SOURCES = ("srd-5.2", "compendios")
# Con `-` adelante, la primera clave va de mayor a menor; el desempate (nombre e id) sigue ascendente.
ORDERS = ("vd", "-vd", "nombre", "-nombre", "ca", "-ca", "pg", "-pg")
_ORDER_COLUMNS = {"vd": Monster.cr_value, "ca": Monster.ac, "pg": Monster.hp}

# Los filtros del payload con una lista de ids: parámetro → (clave del payload, lista de `BESTIARY_FILTERS`).
_LIST_FILTERS = {
    "resistencia": ("res", "damage_types"),
    "inmunidad": ("imm", "damage_types"),
    "vulnerabilidad": ("vuln", "damage_types"),
    "inmune_condicion": ("cond_imm", "conditions"),
    "salvacion": ("saves", "abilities"),
}

type Repeated = Annotated[list[str] | None, Query()]
type Bound = Annotated[int | None, Query(ge=0)]
type OnlyTrue = Annotated[Literal["true"] | None, Query()]
type ChallengeRating = Annotated[str | None, Query(max_length=5, description="VD como en el bloque: `1/4`, `10`.")]


def _known(param: str, values: Iterable[str], allowed: Iterable[str]) -> list[str]:
    """`values` tal cual si todos están en `allowed`; si no, un 422 que nombra el parámetro y el valor."""
    values, allowed = list(values), set(allowed)
    for value in values:
        if value not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"{param}: valor desconocido «{value}»."
            )
    return values


def bestiary_filters(
    q: SearchQuery = None,
    vd_min: ChallengeRating = None,
    vd_max: ChallengeRating = None,
    tipo: Repeated = None,
    tamano: Repeated = None,
    alineamiento: Repeated = None,
    ca_min: Bound = None,
    ca_max: Bound = None,
    pg_min: Bound = None,
    pg_max: Bound = None,
    fuente: Repeated = None,
    subtipo: Repeated = None,
    movimiento: Repeated = None,
    sentido: Repeated = None,
    idioma: Repeated = None,
    resistencia: Repeated = None,
    inmunidad: Repeated = None,
    vulnerabilidad: Repeated = None,
    inmune_condicion: Repeated = None,
    salvacion: Repeated = None,
    habilidad: Repeated = None,
    legendario: OnlyTrue = None,
    guarida: OnlyTrue = None,
    locale: LocaleQuery = Locale.es,
) -> list[Any]:
    """Las condiciones del `WHERE` que piden los parámetros, sin la de visibilidad. Las mismas para la página y para
    el `total`."""
    conditions: list[Any] = []
    if q:
        conditions.append(_name_matches(Monster, locale, q))
    crs = BESTIARY_FILTERS["challenge_ratings"]
    if vd_min is not None:
        conditions.append(col(Monster.cr_value) >= cr_value(_known("vd_min", [vd_min], crs)[0]))
    if vd_max is not None:
        conditions.append(col(Monster.cr_value) <= cr_value(_known("vd_max", [vd_max], crs)[0]))
    if tipo:
        conditions.append(col(Monster.type).in_(_known("tipo", tipo, BESTIARY_FILTERS["types"])))
    if tamano:
        sizes = _known("tamano", tamano, BESTIARY_FILTERS["sizes"])
        # «Medium or Small» entra en los dos tamaños.
        conditions.append(or_(col(Monster.size).in_(sizes), col(Monster.payload)["size_alt"].astext.in_(sizes)))
    if alineamiento:
        conditions.append(col(Monster.alignment).in_(_known("alineamiento", alineamiento, BESTIARY_FILTERS["alignments"])))
    for column, low, high in ((Monster.ac, ca_min, ca_max), (Monster.hp, pg_min, pg_max)):
        if low is not None:
            conditions.append(col(column) >= low)
        if high is not None:
            conditions.append(col(column) <= high)
    if fuente:
        conditions.append(col(Monster.source).in_(_known("fuente", fuente, SOURCES)))
    payload = col(Monster.payload)
    if subtipo:
        # Sin validar contra una tabla: los subtipos salen de los datos (`/bestiario/subtipos`), y uno desconocido da
        # 0. Un NUL, en cambio, es un 422: Postgres no lo acepta en un `text`.
        if any("\x00" in value for value in subtipo):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="subtipo: valor inválido.")
        conditions.append(payload["tag"].astext.in_(subtipo))
    if movimiento:
        conditions.append(or_(*(_moves(m) for m in _known("movimiento", movimiento, BESTIARY_FILTERS["movements"]))))
    if sentido:
        senses = _known("sentido", sentido, BESTIARY_FILTERS["senses"])
        conditions.append(or_(*(payload["senses"].has_key(sense) for sense in senses)))
    if idioma:
        conditions.append(or_(*(_speaks(lang) for lang in _known("idioma", idioma, BESTIARY_FILTERS["languages"]))))
    picked = {
        "resistencia": resistencia,
        "inmunidad": inmunidad,
        "vulnerabilidad": vulnerabilidad,
        "inmune_condicion": inmune_condicion,
        "salvacion": salvacion,
    }
    for param, values in picked.items():
        if values:
            key, table = _LIST_FILTERS[param]
            conditions.append(or_(*(payload[key].contains([v]) for v in _known(param, values, BESTIARY_FILTERS[table]))))
    if habilidad:
        skills = _known("habilidad", habilidad, BESTIARY_FILTERS["skills"])
        conditions.append(or_(*(or_(payload["prof"].contains([s]), payload["expertise"].contains([s])) for s in skills)))
    if legendario:
        conditions.append(payload.has_key("legendary"))
    if guarida:
        conditions.append(payload["lair"].astext == "true")
    return conditions


def _moves(movement: str) -> Any:
    """Tiene esa velocidad; `hover` no es una velocidad sino una marca del vuelo."""
    payload = col(Monster.payload)
    return payload["hover"].astext == "true" if movement == "hover" else payload["speed"].has_key(movement)


def _speaks(language: str) -> Any:
    """`langs` nombra el idioma como palabra entera, sin mayúsculas («Understands Common» cuenta como Common).

    `langs` es texto libre en inglés, una lista de entradas («Common, Thieves’ Cant»). Se busca en el JSON de la lista
    pasado a texto, con el apóstrofo curvo como recto en los dos lados. Quien habla «All» entra en todos los idiomas,
    salvo en telepatía, que no es un idioma que se aprenda.
    """
    langs = func.translate(cast(col(Monster.payload)["langs"], Text), "’", "'")
    word = langs.op("~*")(rf"\m{re.escape(language.replace('’', "'"))}\M")
    return word if language == "telepathy" else or_(word, langs.op("~")(r'"All\M'))


BestiaryFilters = Annotated[list[Any], Depends(bestiary_filters)]


def _sort_name(locale: Locale) -> Any:
    """El nombre en el idioma pedido (o en inglés), en minúsculas y sin acentos."""
    names = col(Monster.names)
    return func.lower(func.unaccent(func.coalesce(names.op("->>")(locale.value), names.op("->>")("en"))))


def _order_by(orden: str, locale: Locale) -> list[Any]:
    key = orden.removeprefix("-")
    name = _sort_name(locale)
    first = name if key == "nombre" else col(_ORDER_COLUMNS[key])
    first = first.desc() if orden.startswith("-") else first.asc()
    return [first, *([] if key == "nombre" else [name]), col(Monster.id)]


def _capitalized(text: str) -> str:
    """Con la primera letra en mayúscula: los lotes escriben algunos subtipos en minúscula («cromático»)."""
    return text[:1].upper() + text[1:]


def _tag(monster: Monster, locale: Locale) -> str | None:
    tag = (monster.texts.get(locale.value) or {}).get("tag") or monster.payload.get("tag")
    return _capitalized(tag) if tag else None


def _summary_fields(monster: Monster, locale: Locale) -> dict[str, Any]:
    return {
        "id": monster.id,
        "name": localized(monster.names, locale) or str(monster.id),
        "cr": monster.cr,
        "type": monster.type,
        "tag": _tag(monster, locale),
        "size": monster.size,
        "alignment": monster.alignment,
        "ac": monster.ac,
        "hp": monster.hp,
        "source": monster.source,
    }


@bestiary_router.get("", response_model=MonsterPage)
def list_monsters(
    session: SessionDep,
    user: OptionalUser,
    filters: BestiaryFilters,
    orden: Annotated[str, Query(description="`vd`, `nombre`, `ca` o `pg`; con `-` adelante, de mayor a menor.")] = "vd",
    pagina: Annotated[int, Query(ge=1, description=f"De a {PAGE_SIZE} criaturas.")] = 1,
    locale: LocaleQuery = Locale.es,
) -> MonsterPage:
    _known("orden", [orden], ORDERS)
    where = [visible_to(Monster, _owner_of(user)), *filters]
    total = session.exec(select(func.count()).select_from(Monster).where(*where)).one()
    monsters = session.exec(
        select(Monster)
        .where(*where)
        .order_by(*_order_by(orden, locale))
        .offset((pagina - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
    ).all()
    return MonsterPage(items=[MonsterSummary(**_summary_fields(m, locale)) for m in monsters], total=total)


@bestiary_router.get("/subtipos", response_model=list[SubtypeOption])
def list_subtypes(session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> list[SubtypeOption]:
    """Un subtipo por cada `payload->>'tag'` de las criaturas visibles, con la traducción que más usan los lotes.

    Los lotes no escriben igual todas las traducciones de un mismo subtipo («cromático» y «Cromático»): la etiqueta
    va con la primera letra en mayúscula y gana la más frecuente. Va antes que `/{monster_id}`, que si no la tomaría.
    """
    tag = col(Monster.payload)["tag"].astext
    label = func.coalesce(col(Monster.texts)[locale.value]["tag"].astext, tag)
    rows = session.exec(
        select(tag, label, func.count())
        .where(visible_to(Monster, _owner_of(user)), tag.is_not(None))
        .group_by(tag, label)
    ).all()
    labels: defaultdict[str, Counter[str]] = defaultdict(Counter)
    for value, text, count in rows:
        labels[value][_capitalized(text)] += count
    # La más frecuente; si empatan, la primera en orden alfabético.
    options = [SubtypeOption(value=v, label=min(c, key=lambda t: (-c[t], t))) for v, c in labels.items()]
    return sorted(options, key=lambda o: o.label)


@bestiary_router.get("/{monster_id}", response_model=MonsterRead)
def read_monster(monster_id: int, session: SessionDep, user: OptionalUser, locale: LocaleQuery = Locale.es) -> MonsterRead:
    monster = session.exec(
        select(Monster).where(col(Monster.id) == monster_id, visible_to(Monster, _owner_of(user)))
    ).first()
    if monster is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=MONSTER_NOT_FOUND)
    return MonsterRead(
        **_summary_fields(monster, locale),
        names=monster.names,
        payload=monster.payload,
        texts=monster.texts.get(locale.value, {}),
    )
