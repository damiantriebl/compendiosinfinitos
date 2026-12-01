"""Rutas `/conjuros` y `/dotes` y el seed del catálogo, contra la branch `test`. Cada test deshace lo que carga."""

import pytest
from sqlmodel import func, select

from catalog.models import Feat, Spell, SpellClass
from catalog.seed import seed_catalog


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def test_seed_is_idempotent(session, seeded):
    seed_catalog(session)
    assert session.exec(select(func.count()).select_from(Spell)).one() == seeded["spells"]
    assert session.exec(select(func.count()).select_from(SpellClass)).one() == seeded["spell_classes"]
    assert session.exec(select(func.count()).select_from(Feat)).one() == seeded["feats"]


def test_spells_filter_by_class_and_max_level_in_order(client, seeded):
    response = client.get("/conjuros", params={"clase": "druid", "nivel_max": 1, "locale": "es"})
    assert response.status_code == 200
    body = response.json()
    assert body, "el seed tiene conjuros de druida"
    assert all(s["level"] <= 1 for s in body)
    assert [(s["level"], s["id"]) for s in body] == sorted((s["level"], s["id"]) for s in body)
    names = {s["name"] for s in body}
    assert {"Orientación", "Curar heridas", "Enmarañar"} <= names
    assert "Bola de fuego" not in names


def test_spell_detail_in_requested_locale(client, seeded):
    body = client.get("/conjuros/21", params={"locale": "pt"}).json()
    assert body["name"] == "Bola de Fogo"
    assert body["level"] == 3
    assert body["classes"] == ["sorcerer", "wizard"]
    assert body["material"] is True


def test_missing_translation_falls_back_to_english(client, session, seeded):
    spell = session.get(Spell, 1)
    spell.names = {"en": "Fire Bolt"}
    session.add(spell)
    session.flush()
    assert client.get("/conjuros/1", params={"locale": "es"}).json()["name"] == "Fire Bolt"


def test_unknown_spell_and_feat_are_404(client, seeded):
    assert client.get("/conjuros/9999").status_code == 404
    assert client.get("/dotes/9999").status_code == 404


def test_feats_filter_by_category(client, seeded):
    body = client.get("/dotes", params={"categoria": "origin", "locale": "en"}).json()
    assert [f["name"] for f in body] == ["Alert", "Magic Initiate", "Savage Attacker", "Skilled"]
    detail = client.get("/dotes/6", params={"locale": "es"}).json()
    assert detail["prerequisite"].startswith("Nivel 4")


def test_character_accepts_integer_spell_ids(client, valid_payload):
    payload = {**valid_payload, "cls": "wizard", "spells": [1, 21], "feats": [1]}
    response = client.post("/personajes", json={"payload": payload, "locale": "es"})
    assert response.status_code == 201, response.text


@pytest.mark.parametrize("spells", [["sp_fire_bolt"], [0]])
def test_character_rejects_text_uids_and_zero(client, valid_payload, spells):
    payload = {**valid_payload, "cls": "wizard", "spells": spells}
    response = client.post("/personajes", json={"payload": payload, "locale": "es"})
    assert response.status_code == 422
