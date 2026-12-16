"""El Bestiario: `seeds/monsters.json` (de `scripts/srd/build_monster_seed.py`), sus columnas y su carga.

Los tests sin `session` no tocan la base. El bloque entero contra el PDF lo compara `packages/rules`
(`src/srd-monsters.test.ts`).
"""

import json

import pytest
from sqlmodel import func, select

from catalog.models import Monster
from catalog.monsters import cr_value, hit_points, monster_columns
from catalog.seed import SEEDS_DIR, seed_catalog
from payloads import validation_errors

SEED = json.loads((SEEDS_DIR / "monsters.json").read_text(encoding="utf8"))
BY_NAME = {row["payload"]["name"]: row for row in SEED}
# Ids fijos (`scripts/srd/monster_names.tsv`).
ABOLETH = 1
TARRASQUE = 204


def test_seed_has_330_monsters_with_fixed_ids():
    assert [row["id"] for row in SEED] == list(range(1, 331))
    assert BY_NAME["Aboleth"]["id"] == ABOLETH
    assert BY_NAME["Tarrasque"]["id"] == TARRASQUE
    assert all(row["names"]["en"] == row["payload"]["name"] for row in SEED)


def test_every_payload_matches_the_schema():
    errors = {row["payload"]["name"]: validation_errors("monster", row["payload"]) for row in SEED}
    assert {name: e for name, e in errors.items() if e} == {}


@pytest.mark.parametrize(
    ("name", "hp", "cr", "size", "type_", "alignment", "ac"),
    [
        # PG, VD, tamaño, tipo, alineamiento y CA como los imprime la SRD 5.2.1.
        ("Aboleth", 150, 10.0, "L", "aberration", "LE", 17),
        ("Tarrasque", 697, 30.0, "G", "monstrosity", "U", 25),
        ("Adult Red Dragon", 256, 17.0, "H", "dragon", "CE", 19),
        ("Commoner", 4, 0.0, "M", "humanoid", "N", 10),
        ("Swarm of Bats", 11, 0.25, "L", "beast", "U", 12),
        ("Lich", 315, 21.0, "M", "undead", "NE", 20),
    ],
)
def test_monster_columns_match_the_srd(name, hp, cr, size, type_, alignment, ac):
    columns = monster_columns(BY_NAME[name]["payload"])
    assert (columns["hp"], columns["cr_value"], columns["size"], columns["type"], columns["alignment"], columns["ac"]) == (
        hp, cr, size, type_, alignment, ac,
    )


def test_hit_points_use_the_override_when_there_is_one():
    payload = {**BY_NAME["Aboleth"]["payload"], "over": {"hp": 99}}
    assert hit_points(payload) == 99


def test_cr_value():
    assert [cr_value(c) for c in ("0", "1/8", "1/4", "1/2", "1", "30")] == [0, 0.125, 0.25, 0.5, 1, 30]


# ── La carga ────────────────────────────────────────────────


def test_seed_loads_the_monsters(session):
    counts = seed_catalog(session)
    assert counts["monsters"] == 330
    assert session.exec(select(func.count()).select_from(Monster).where(Monster.owner_id == None)).one() == 330  # noqa: E711
    aboleth = session.get(Monster, ABOLETH)
    assert (aboleth.names, aboleth.cr, aboleth.cr_value, aboleth.hp, aboleth.source) == (
        {"en": "Aboleth"}, "10", 10.0, 150, "srd-5.2",
    )
    assert aboleth.payload == BY_NAME["Aboleth"]["payload"]


def test_seed_is_idempotent(session):
    seed_catalog(session)
    seed_catalog(session)
    assert session.exec(select(func.count()).select_from(Monster)).one() == 330
