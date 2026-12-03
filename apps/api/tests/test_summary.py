"""Columnas derivadas del payload: tienen que coincidir con lo que calcula `@repo/rules`."""

from characters.summary import summarize


def test_single_class_uses_root_level(valid_payload):
    assert summarize(valid_payload) == {
        "name": "Brunilda Martillo",
        "species": "dwarf",
        "class_ids": ["fighter"],
        "level": 3,
    }


def test_single_class_without_level_is_level_one(valid_payload):
    del valid_payload["lvl"]
    assert summarize(valid_payload)["level"] == 1


def test_multiclass_keeps_order_and_sums_levels(valid_payload):
    # El `lvl` de la raíz se ignora en multiclase.
    valid_payload["cls"] = [{"id": "wizard", "lvl": 5}, {"id": "rogue", "lvl": 2, "sub": "thief"}]
    summary = summarize(valid_payload)
    assert summary["class_ids"] == ["wizard", "rogue"]
    assert summary["level"] == 7


def test_repeated_class_adds_levels(valid_payload):
    valid_payload["cls"] = [{"id": "cleric", "lvl": 2}, {"id": "monk", "lvl": 1}, {"id": "cleric", "lvl": 3}]
    summary = summarize(valid_payload)
    assert summary["class_ids"] == ["cleric", "monk"]
    assert summary["level"] == 6


def test_total_level_is_capped_at_twenty(valid_payload):
    valid_payload["cls"] = [{"id": "fighter", "lvl": 15}, {"id": "rogue", "lvl": 10}]
    assert summarize(valid_payload)["level"] == 20


def test_empty_class_list_falls_back_to_civilian(valid_payload):
    valid_payload["cls"] = []
    summary = summarize(valid_payload)
    assert summary["class_ids"] == ["civilian"]
    assert summary["level"] == 3


def test_homebrew_species_is_kept_as_text(valid_payload):
    valid_payload["species"] = "Hombre polilla"
    assert summarize(valid_payload)["species"] == "Hombre polilla"


def test_homebrew_class_keeps_its_name(valid_payload):
    valid_payload["cls"] = [{"id": "fighter", "lvl": 3}, {"id": "Artificiero", "lvl": 2}]
    summary = summarize(valid_payload)
    assert summary["class_ids"] == ["fighter", "Artificiero"]
    assert summary["level"] == 5
