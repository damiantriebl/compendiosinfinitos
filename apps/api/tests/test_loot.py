"""Tesoro tirado en las tablas A–E: receta por nivel, salto de 91–100, agrupado y dónde va en el payload."""

import re

import pytest

from agents.loot import (
    LOOT_FIELDS,
    is_extended,
    load_tables,
    place_loot,
    recipe,
    roll_entry,
    roll_loot,
)


class Dice:
    """Un `random.Random` falso: devuelve los d100 dados, en orden."""

    def __init__(self, *rolls: int):
        self.rolls = list(rolls)

    def randint(self, low: int, high: int) -> int:
        assert (low, high) == (1, 100)
        return self.rolls.pop(0)


def entry_at(kind: str, letter: str, roll: int) -> dict:
    return next(e for e in load_tables()["tables"][kind][letter] if e["from"] <= roll <= e["to"])


def counted(lines: list[str]) -> int:
    """Cuántos ítems hay en una lista con «×n» para los repetidos."""
    return sum(int(m.group(1)) if (m := re.search(r" ×(\d+)$", line)) else 1 for line in lines)


def test_every_table_covers_1_to_90_without_gaps():
    tables = load_tables()
    assert tables["escalateFrom"] == 91
    for kind in LOOT_FIELDS:
        for letter in tables["letters"]:
            entries = tables["tables"][kind][letter]
            assert entries[0]["from"] == 1 and entries[-1]["to"] == 90, (kind, letter)
            for before, after in zip(entries, entries[1:]):
                assert after["from"] == before["to"] + 1, (kind, letter, before, after)
            for entry in entries:
                assert set(entry["name"]) == {"es", "en", "pt"}


def test_recipe_by_equipment_and_level():
    assert recipe("basic", 1) == []
    assert recipe("basic", 5) == [{"kind": "potion", "letter": "A", "count": 1}]
    assert {"kind": "item", "letter": "E", "count": 1} in recipe("full", 20)
    # Fuera de 1–20 se acota.
    assert recipe("full", 0) == recipe("full", 1)
    assert recipe("full", 25) == recipe("full", 20)


def test_1_to_90_stays_and_91_to_100_moves_to_the_next_table():
    assert roll_entry("potion", "A", Dice(42)) == entry_at("potion", "A", 42)
    assert roll_entry("potion", "A", Dice(95, 10)) == entry_at("potion", "B", 10)
    # Puede encadenar.
    assert roll_entry("item", "A", Dice(91, 100, 3)) == entry_at("item", "C", 3)


def test_table_e_rolls_again_on_itself():
    assert roll_entry("scroll", "E", Dice(99, 97, 5)) == entry_at("scroll", "E", 5)


def test_same_seed_same_loot_and_every_roll_is_there():
    first = roll_loot(7, "full", 9, "es")
    assert first == roll_loot(7, "full", 9, "es")
    expected = {kind: 0 for kind in LOOT_FIELDS}
    for roll in recipe("full", 9):
        expected[roll["kind"]] += roll["count"]
    assert {kind: counted(lines) for kind, lines in first.items()} == expected
    # Repetidos agrupados: cada nombre aparece una sola vez.
    for lines in first.values():
        names = [re.sub(r" ×\d+$", "", line) for line in lines]
        assert len(names) == len(set(names))
    assert any(roll_loot(seed, "full", 9, "es") != first for seed in range(1, 6))


def test_loot_is_written_in_the_request_language():
    english = roll_loot(3, "full", 12, "en")
    assert any(line.startswith("Spell Scroll:") for line in english["scroll"])
    spanish = roll_loot(3, "full", 12, "es")
    assert any(line.startswith("Pergamino de conjuro:") for line in spanish["scroll"])


@pytest.mark.parametrize(
    ("equipment", "backstory", "extended"),
    [("basic", "medium", False), ("intermediate", "short", False), ("full", "short", True), ("basic", "long", True)],
)
def test_extended_means_full_or_long(equipment, backstory, extended):
    assert is_extended(equipment, backstory) is extended


def test_extended_loot_goes_to_its_own_fields():
    loot = {"item": ["Bolsa de contención"], "potion": ["Poción de curación ×2"], "scroll": []}
    payload = place_loot({"gear": ["Cuerda"]}, loot, extended=True)
    assert payload == {"gear": ["Cuerda"], "items": ["Bolsa de contención"], "potions": ["Poción de curación ×2"]}


def test_otherwise_loot_is_added_at_the_end_of_the_gear():
    loot = {"item": ["Bolsa de contención"], "potion": ["Poción de curación ×2"], "scroll": []}
    payload = place_loot({"gear": ["Cuerda"]}, loot, extended=False)
    assert payload == {"gear": ["Cuerda", "Bolsa de contención", "Poción de curación ×2"]}
    assert place_loot({}, {"item": [], "potion": [], "scroll": []}, extended=False) == {}
