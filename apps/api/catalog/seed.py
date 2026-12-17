"""Carga del catálogo desde `seeds/spells.json`, `seeds/feats.json`, `seeds/herbs.json`, `seeds/forge.json` y
`seeds/monsters.json`.

Es un upsert por id: correrlo dos veces deja las mismas filas. Las clases de cada conjuro se reemplazan enteras,
así sacar una clase del archivo también la saca de la base.
"""

import json
from pathlib import Path
from typing import Any

from sqlalchemy.dialects.postgresql import insert
from sqlmodel import Session, col, delete

from .models import Feat, ForgeItem, Herb, Monster, Spell, SpellClass
from .monsters import monster_columns

SEEDS_DIR = Path(__file__).resolve().parent.parent / "seeds"


def _load(name: str) -> list[dict[str, Any]]:
    return json.loads((SEEDS_DIR / name).read_text(encoding="utf8"))


def _upsert(session: Session, model: type, rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    statement = insert(model).values(rows)
    # Solo las columnas del archivo: lo que el seed no trae (dueño, fechas, campos de tarjeta) no se pisa.
    updates = {name: statement.excluded[name] for name in rows[0] if name != "id"}
    session.execute(statement.on_conflict_do_update(index_elements=["id"], set_=updates))


def seed_catalog(session: Session) -> dict[str, int]:
    """Carga conjuros, dotes, el herbolario, la Forja y el Bestiario. No hace `commit`: lo decide quien llama."""
    spells = _load("spells.json")
    _upsert(session, Spell, [{k: v for k, v in s.items() if k != "classes"} for s in spells])
    ids = [s["id"] for s in spells]
    session.execute(delete(SpellClass).where(col(SpellClass.spell_id).in_(ids)))
    links = [{"spell_id": s["id"], "class_id": c} for s in spells for c in s["classes"]]
    if links:
        session.execute(insert(SpellClass).values(links))
    feats = _load("feats.json")
    _upsert(session, Feat, feats)
    herbs = _load("herbs.json")
    _upsert(session, Herb, herbs)
    forge = _load("forge.json")
    _upsert(session, ForgeItem, forge)
    monsters = _load("monsters.json")
    _upsert(session, Monster, [{**m, **monster_columns(m["payload"])} for m in monsters])
    # Las criaturas propias (escritas a mano, ids reservados). Van en su propio upsert: `_upsert` arma las columnas a
    # actualizar desde la primera fila, y las de la SRD no traen `source`.
    compendios = _load("monsters-compendios.json")
    _upsert(session, Monster, [{**m, **monster_columns(m["payload"])} for m in compendios])
    return {
        "spells": len(spells), "spell_classes": len(links), "feats": len(feats), "herbs": len(herbs), "forge": len(forge),
        "monsters": len(monsters), "monsters_compendios": len(compendios),
    }
