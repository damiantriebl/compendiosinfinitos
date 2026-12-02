"""Validación contra `character.schema.json` completo (incluye lo que Claude no soporta: rangos y patrones)."""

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


def test_class_outside_enum_is_rejected(valid_payload):
    valid_payload["cls"] = [{"id": "necromancer", "lvl": 1}]
    assert validation_errors("character", valid_payload)
