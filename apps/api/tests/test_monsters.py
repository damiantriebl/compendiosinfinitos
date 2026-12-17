"""El Bestiario: `seeds/monsters.json` (de `scripts/srd/build_monster_seed.py`), sus columnas y su carga.

Los tests sin `session` no tocan la base. El bloque entero contra el PDF lo compara `packages/rules`
(`src/srd-monsters.test.ts`).
"""

import json
import re

import pytest
from sqlmodel import func, select

from catalog.models import Monster, localized
from catalog.monsters import cr_value, hit_points, monster_columns
from catalog.seed import SEEDS_DIR, seed_catalog
from payloads import validation_errors
from scripts.srd.build_monster_seed import check_reserved_ids, mark_distances, read_names
from scripts.srd.monster_texts import check_texts, english_texts, source_hash
from scripts.srd.parse_monsters_en import fix_distances, paragraphs, strip_headings

SEED = json.loads((SEEDS_DIR / "monsters.json").read_text(encoding="utf8"))
BY_NAME = {row["payload"]["name"]: row for row in SEED}
# La Farolera y el Cenizo, escritos a mano (ids 331 y 332, reservados).
COMPENDIOS = json.loads((SEEDS_DIR / "monsters-compendios.json").read_text(encoding="utf8"))
# Ids fijos (`scripts/srd/monster_names.tsv`).
ABOLETH = 1
TARRASQUE = 204


def test_seed_has_330_monsters_with_fixed_ids():
    assert [row["id"] for row in SEED] == list(range(1, 331))
    assert BY_NAME["Aboleth"]["id"] == ABOLETH
    assert BY_NAME["Tarrasque"]["id"] == TARRASQUE
    assert all(row["names"]["en"] == row["payload"]["name"] for row in SEED)


def test_compendios_seed_has_the_lamplighter_and_the_ashwalker():
    assert [(r["id"], r["names"]["en"], r["source"]) for r in COMPENDIOS] == [
        (331, "Lamplighter", "compendios"), (332, "Ashwalker", "compendios"),
    ]
    assert [validation_errors("monster", r["payload"]) for r in COMPENDIOS] == [[], []]
    assert [monster_columns(r["payload"])["hp"] for r in COMPENDIOS] == [27, 114]


def test_compendios_texts_fit_the_english():
    for row in COMPENDIOS:
        english = english_texts(row["payload"])
        for loc in ("es", "pt"):
            assert check_texts(english, row["texts"][loc], loc) == []
            assert row["texts"][loc]["source_hash"] == source_hash(row["names"]["en"], english)


def test_srd_and_compendios_ids_never_clash():
    tsv_ids = {int(r["id"]) for r in read_names()}
    assert tsv_ids.isdisjoint({r["id"] for r in COMPENDIOS})
    with pytest.raises(SystemExit):
        check_reserved_ids([{"id": "331", "en": "Something New"}], {331, 332})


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


# ── Distancias en la prosa ─────────────────────────────────


@pytest.mark.parametrize(
    ("text", "marked"),
    [
        ("within 30 feet of it", "within ⟦9|feet⟧ of it"),
        ("a 60-foot Cone", "a ⟦18|foot⟧ Cone"),
        ("a 90-foot-long, 5-foot-wide Line", "a ⟦27|foot⟧-long, ⟦1.5|foot⟧-wide Line"),
        ("Abyssal; telepathy 120 ft.", "Abyssal; telepathy ⟦36|ft⟧."),
        ("reach 5 ft or range 20/60 ft.", "reach ⟦1.5|ft⟧ or range ⟦6/18|ft⟧."),
        ("if it is 2 feet away", "if it is ⟦0.6|feet⟧ away"),
        ("moved 20+ feet straight toward", "moved ⟦6+|feet⟧ straight toward"),
        ("within 1 mile of its lair", "within ⟦1500|mile⟧ of its lair"),
        ("30 percent of the time, after Druidcraft", "30 percent of the time, after Druidcraft"),
    ],
)
def test_mark_distances(text, marked):
    assert mark_distances(text) == marked


def test_parser_restores_lost_hyphens():
    assert fix_distances("a 15foot radius and a 5-footwide Line") == "a 15-foot radius and a 5-foot-wide Line"


def test_parser_starts_a_new_entry_after_a_spell_list():
    lines = [
        "Spellcasting. The dragon casts one of the following spells (spell save DC 21):",
        "At Will: Detect Magic",
        "1/Day Each: Flame Strike, Zone of Truth",
        "Weakening Breath. Strength Saving Throw: DC 21, each creature in a 60-foot",
        "Cone. Failure: The target has Disadvantage.",
    ]
    assert paragraphs(lines) == [
        "Spellcasting. The dragon casts one of the following spells (spell save DC 21):",
        "At Will: Detect Magic",
        "1/Day Each: Flame Strike, Zone of Truth",
        "Weakening Breath. Strength Saving Throw: DC 21, each creature in a 60-foot Cone. Failure: The target has Disadvantage.",
    ]
    # Una lista de conjuros cortada en dos líneas sigue siendo una.
    assert paragraphs(["1/Day Each: Creation, Invisibility, Major", "Image, Plane Shift"]) == [
        "1/Day Each: Creation, Invisibility, Major Image, Plane Shift"
    ]


def test_strip_headings_keeps_the_end_of_a_spell_list():
    cut = ["Spellcasting. The djinni casts:", "1/Day Each: Creation, Invisibility, Major", "Image, Plane Shift"]
    assert strip_headings(cut) == cut
    assert strip_headings(["Spellcasting. The rakshasa casts:", "1/Day Each: Fly, Plane Shift", "Red Dragons"]) == [
        "Spellcasting. The rakshasa casts:",
        "1/Day Each: Fly, Plane Shift",
    ]


@pytest.mark.parametrize(
    ("name", "ending"),
    [("Djinni", "Major Image, Plane Shift"), ("Druid", "Animal Messenger, Longstrider, Moonbeam")],
)
def test_seed_spell_lists_are_whole(name, ending):
    spellcasting = next(a for a in BY_NAME[name]["payload"]["actions"] if a["name"] == "Spellcasting")
    assert spellcasting["desc"].endswith(ending)


@pytest.mark.parametrize("name", ["Adult Gold Dragon", "Ancient Gold Dragon"])
def test_seed_keeps_the_action_after_a_spell_list(name):
    actions = {a["name"]: a for a in BY_NAME[name]["payload"]["actions"]}
    assert "Weakening Breath" in actions
    assert "Saving Throw" not in actions["Spellcasting"]["desc"]


def prose(payload: dict):
    """Los textos libres del payload: los que llevan marcadores y se traducen."""
    for key in ("langs", "gear", "res", "imm", "vuln", "cond_imm"):
        yield from payload.get(key, [])
    if "speed_text" in payload:
        yield payload["speed_text"]
    yield from payload.get("sense_notes", {}).values()
    for section in ("traits", "actions", "bonus", "reactions", "legendary"):
        for entry in payload.get(section, []):
            yield entry["name"]
            yield from (entry[k] for k in ("desc", "reach") if isinstance(entry.get(k), str))


def test_seed_prose_has_no_raw_distances():
    raw = {
        (row["payload"]["name"], text)
        for row in SEED
        for text in prose(row["payload"])
        if re.search(r"\b(feet|foot|ft|miles?)\b", re.sub(r"⟦[^⟧]*⟧", "", text))
    }
    assert raw == set()


# ── La carga ────────────────────────────────────────────────


def test_seed_loads_the_monsters(session):
    counts = seed_catalog(session)
    assert counts["monsters"] == 330
    assert counts["monsters_compendios"] == 2
    assert session.exec(select(func.count()).select_from(Monster).where(Monster.owner_id == None)).one() == 332  # noqa: E711
    aboleth = session.get(Monster, ABOLETH)
    assert (aboleth.names, aboleth.cr, aboleth.cr_value, aboleth.hp, aboleth.source) == (
        {"en": "Aboleth", "es": "Aboleth", "pt": "Abolete"}, "10", 10.0, 150, "srd-5.2",
    )
    assert aboleth.payload == BY_NAME["Aboleth"]["payload"]
    assert session.get(Monster, 332).source == "compendios"
    assert session.get(Monster, 331).names["es"] == "Farolera"


def test_seed_loads_the_texts(session):
    seed_catalog(session)
    aboleth = session.get(Monster, ABOLETH)
    assert aboleth.texts == SEED[0].get("texts", {})
    names = SEED[0]["names"]
    assert localized(aboleth.names, "es") == names.get("es", names["en"])


def test_seed_is_idempotent(session):
    seed_catalog(session)
    seed_catalog(session)
    assert session.exec(select(func.count()).select_from(Monster)).one() == 332
