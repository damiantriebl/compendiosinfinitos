"""Validación contra `character.schema.json` completo.

Incluye lo que el modo strict de OpenAI no soporta: rangos y patrones.
"""

from payloads import validation_errors


def test_valid_payload_has_no_errors(valid_payload):
    assert validation_errors("character", valid_payload) == []


def test_unknown_key_is_rejected(valid_payload):
    valid_payload["hp"] = 30  # Se calcula: no va en el payload.
    errors = validation_errors("character", valid_payload)
    assert len(errors) == 1
    assert "hp" in errors[0]


def test_score_out_of_range_is_rejected(valid_payload):
    valid_payload["abilities"]["STR"] = 40
    errors = validation_errors("character", valid_payload)
    assert errors and errors[0].startswith("abilities/STR:")


def test_missing_name_is_rejected(valid_payload):
    del valid_payload["name"]
    errors = validation_errors("character", valid_payload)
    assert errors == ["(raíz): 'name' is a required property"]


def test_homebrew_class_is_accepted(valid_payload):
    # Una clase fuera de la tabla viaja por su nombre, igual que la especie homebrew.
    valid_payload["cls"] = "Artificiero"
    assert validation_errors("character", valid_payload) == []
    valid_payload["cls"] = [{"id": "fighter", "lvl": 3}, {"id": "Artificiero", "lvl": 2}]
    assert validation_errors("character", valid_payload) == []


def test_class_that_is_not_text_is_rejected(valid_payload):
    valid_payload["cls"] = [{"id": 42, "lvl": 1}]
    assert validation_errors("character", valid_payload)


def test_homebrew_class_data_is_validated(valid_payload):
    # Dado de golpe, salvaciones (hasta 2) y atributo de lanzamiento propios de una clase homebrew.
    valid_payload["cls"] = [{"id": "Artificiero", "lvl": 3, "hd": 10, "saves": ["INT", "CON"], "cast": "INT"}]
    assert validation_errors("character", valid_payload) == []
    valid_payload["cls"] = [{"id": "Artificiero", "lvl": 3, "hd": 7}]
    assert any(e.startswith("cls") for e in validation_errors("character", valid_payload))
    valid_payload["cls"] = [{"id": "Artificiero", "lvl": 3, "saves": ["STR", "DEX", "CON"]}]
    assert validation_errors("character", valid_payload)


def test_srd_subclass_and_background_ids_or_homebrew_text(valid_payload):
    valid_payload.update({"cls": "fighter", "sub": "champion", "bg": "soldier"})
    assert validation_errors("character", valid_payload) == []
    valid_payload.update({"sub": "Maestro de runas", "bg": "Artesano"})
    assert validation_errors("character", valid_payload) == []
