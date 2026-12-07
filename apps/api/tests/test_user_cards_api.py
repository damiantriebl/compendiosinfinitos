"""Tarjetas de conjuros y dotes del usuario (`docs/specs/user-cards.md`), contra la branch de test de Neon.

Las tarjetas viven en las mismas tablas que la SRD, con `owner_id` e ids desde 1.000.000. Cada test deshace lo que
carga.
"""

import pytest
from sqlalchemy.exc import IntegrityError

from catalog.models import FIRST_CARD_ID, Spell
from catalog.seed import seed_catalog


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def _spell(**overrides) -> dict:
    """Cuerpo válido de `POST /conjuros`: una tarjeta escrita en español."""
    return {
        "name": "Bola helada",
        "level": 3,
        "school": "evocation",
        "casting_time": "1 acción",
        "range": "45 m",
        "duration": "Instantánea",
        "verbal": True,
        "somatic": True,
        "material": True,
        "material_text": "una bola de nieve",
        "concentration": False,
        "ritual": False,
        "description": "Una esfera de escarcha estalla en un punto que elijas.",
        "higher_levels": "El daño aumenta 1d6 por cada nivel de espacio por encima del 3.",
        "classes": ["wizard", "sorcerer"],
        "locale": "es",
        **overrides,
    }


def _feat(**overrides) -> dict:
    return {
        "name": "Cazador de dragones",
        "category": "general",
        "prerequisite": "Nivel 4 o más",
        "repeatable": False,
        "description": "Ventaja en las salvaciones contra el aliento de los dragones.",
        "locale": "es",
        **overrides,
    }


def _create(client, path: str, body: dict) -> dict:
    response = client.post(path, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def _anonymous(*, verifier_fails: bool = False) -> None:
    """Saca la sesión del `client`: las dependencias reales de auth, sin token."""
    from fastapi import HTTPException

    from app import app
    from auth import get_current_user, get_optional_user, get_token_verifier

    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_optional_user, None)

    def unavailable():
        raise HTTPException(503, "sin auth configurada")

    app.dependency_overrides[get_token_verifier] = unavailable if verifier_fails else (lambda: None)


# ── Conjuros: crear, leer y el rango de ids ─────────────────


def test_created_spell_takes_id_from_card_range_and_is_mine(client):
    created = _create(client, "/conjuros", _spell())
    assert created["id"] >= FIRST_CARD_ID
    assert created["mine"] is True
    detail = client.get(f"/conjuros/{created['id']}", params={"locale": "en"}).json()
    # Una tarjeta tiene un solo idioma y se ve igual desde las tres rutas.
    assert detail == {
        **detail,
        "name": "Bola helada",
        "level": 3,
        "school": "evocation",
        "casting_time": "1 acción",
        "range": "45 m",
        "duration": "Instantánea",
        "verbal": True,
        "somatic": True,
        "material": True,
        "material_text": "una bola de nieve",
        "higher_levels": "El daño aumenta 1d6 por cada nivel de espacio por encima del 3.",
        "classes": ["sorcerer", "wizard"],
        "source": "homebrew",
        "locale": "es",
        "mine": True,
    }


def test_srd_spell_detail_brings_the_full_srd_card(client, seeded):
    detail = client.get("/conjuros/21", params={"locale": "es"}).json()
    assert detail["mine"] is False
    assert detail["locale"] is None
    # El seed trae la tarjeta entera de la SRD 5.2.1, con los textos traducidos al español.
    assert detail["duration"] == "Instantáneo"
    assert detail["verbal"] is True
    assert detail["somatic"] is True
    assert detail["material_text"] == "una bolita de guano de murciélago y azufre"
    assert "8d6 de daño de fuego" in detail["description"]
    # Lo que no tiene traducción cae al inglés: el portugués todavía no tiene los materiales.
    pt = client.get("/conjuros/21", params={"locale": "pt"}).json()
    assert pt["material_text"] == "a ball of bat guano and sulfur"


def test_srd_range_and_card_range_cannot_mix(session, client):
    owner = _create(client, "/conjuros", _spell())  # crea la cuenta del dueño
    card = session.get(Spell, owner["id"])
    spell = Spell(
        id=5_000, owner_id=card.owner_id, level=0, school="evocation", names={"es": "x"}, descriptions={"es": "x"},
        casting_time={"es": "x"}, range={"es": "x"}, source="homebrew",
    )
    session.add(spell)
    with pytest.raises(IntegrityError):
        session.flush()


# ── Búsqueda ────────────────────────────────────────────────


def test_search_finds_srd_and_my_cards_ignoring_case_and_accents(client, seeded):
    mine = _create(client, "/conjuros", _spell())
    body = client.get("/conjuros", params={"q": "BOLA", "locale": "es"}).json()
    by_name = {s["name"]: s for s in body}
    assert by_name["Bola de fuego"]["mine"] is False
    assert by_name["Bola helada"] == {
        "id": mine["id"], "level": 3, "name": "Bola helada", "school": "evocation", "mine": True,
        "published": False, "favorites": 0, "favorite": False,
    }
    assert [(s["level"], s["id"]) for s in body] == sorted((s["level"], s["id"]) for s in body)
    assert {s["name"] for s in client.get("/conjuros", params={"q": "orientacion", "locale": "es"}).json()} == {"Orientación"}


def test_search_finds_my_card_from_another_locale(client, seeded):
    _create(client, "/conjuros", _spell())
    names = {s["name"] for s in client.get("/conjuros", params={"q": "helada", "locale": "en"}).json()}
    assert names == {"Bola helada"}


def test_search_limit(client, seeded):
    assert len(client.get("/conjuros", params={"limite": 3}).json()) == 3


def test_search_treats_wildcards_literally(client, seeded):
    assert client.get("/conjuros", params={"q": "%"}).json() == []


def test_anonymous_search_sees_only_srd_without_asking_for_the_verifier(client, seeded):
    _create(client, "/conjuros", _spell())
    _anonymous(verifier_fails=True)
    response = client.get("/conjuros", params={"q": "bola", "locale": "es"})
    assert response.status_code == 200, response.text
    assert {s["name"] for s in response.json()} == {"Bola de fuego", "Bola de fuego de explosión retardada"}


# ── Aislamiento entre usuarios ──────────────────────────────


def test_other_users_cards_are_invisible(client, seeded, login_as):
    card = _create(client, "/conjuros", _spell())
    login_as()
    assert "Bola helada" not in {s["name"] for s in client.get("/conjuros", params={"q": "bola"}).json()}
    assert client.get(f"/conjuros/{card['id']}").status_code == 404
    assert client.put(f"/conjuros/{card['id']}", json=_spell(name="Robada")).status_code == 404
    assert client.delete(f"/conjuros/{card['id']}").status_code == 404


def test_character_catalog_only_resolves_srd_and_owner_cards(client, seeded, valid_payload, login_as):
    foreign = _create(client, "/conjuros", _spell(name="Secreta"))
    login_as()
    mine = _create(client, "/conjuros", _spell())
    payload = {**valid_payload, "cls": "wizard", "spells": [21, mine["id"], foreign["id"]]}
    created = client.post("/personajes", json={"payload": payload, "locale": "es"}).json()
    catalog = client.get(f"/personajes/{created['id']}").json()["catalog"]
    assert set(catalog["spells"]) == {"21", str(mine["id"])}
    assert catalog["spells"][str(mine["id"])] == {
        "name": "Bola helada", "lvl": 3, "time": "1 acción", "range": "45 m",
        "conc": False, "ritual": False, "mat": True, "notes": "Instantánea",
    }


def test_shared_character_shows_its_owner_cards(client, seeded, valid_payload):
    card = _create(client, "/conjuros", _spell())
    payload = {**valid_payload, "cls": "wizard", "spells": [card["id"]]}
    created = client.post("/personajes", json={"payload": payload, "locale": "es"}).json()
    token = client.post(f"/personajes/{created['id']}/compartir").json()["share_token"]
    _anonymous()
    shared = client.get(f"/compartidos/{token}").json()
    assert shared["catalog"]["spells"][str(card["id"])]["name"] == "Bola helada"


def _share(client, payload: dict) -> str:
    created = client.post("/personajes", json={"payload": payload, "locale": "es"}).json()
    return client.post(f"/personajes/{created['id']}/compartir").json()["share_token"]


def test_shared_character_opens_its_spells_in_full(client, seeded, valid_payload):
    card = _create(client, "/conjuros", _spell())
    token = _share(client, {**valid_payload, "cls": "wizard", "spells": [21, card["id"]]})
    _anonymous()
    own = client.get(f"/compartidos/{token}/conjuros/{card['id']}")
    assert own.status_code == 200, own.text
    # La tarjeta entera, aunque quien mira no sea el dueño (y por eso no es "mía").
    assert own.json() == {
        **own.json(),
        "name": "Bola helada",
        "description": "Una esfera de escarcha estalla en un punto que elijas.",
        "higher_levels": "El daño aumenta 1d6 por cada nivel de espacio por encima del 3.",
        "material_text": "una bola de nieve",
        "classes": ["sorcerer", "wizard"],
        "mine": False,
    }
    srd = client.get(f"/compartidos/{token}/conjuros/21", params={"locale": "en"}).json()
    assert srd["id"] == 21
    assert srd["description"]


def test_shared_spell_opens_only_what_the_character_uses(client, seeded, valid_payload, login_as):
    foreign = _create(client, "/conjuros", _spell(name="Secreta"))
    login_as()
    unused = _create(client, "/conjuros", _spell(name="Guardada"))
    # Un payload armado a mano con el id de una tarjeta ajena: el link no la deja ver.
    token = _share(client, {**valid_payload, "cls": "wizard", "spells": [21, foreign["id"]]})
    _anonymous()
    assert client.get(f"/compartidos/{token}/conjuros/{foreign['id']}").status_code == 404
    assert client.get(f"/compartidos/{token}/conjuros/{unused['id']}").status_code == 404
    # De la SRD también, solo los del personaje.
    assert client.get(f"/compartidos/{token}/conjuros/1").status_code == 404
    assert client.get("/compartidos/no-existe-este-token/conjuros/21").status_code == 404


# ── Escritura ───────────────────────────────────────────────


@pytest.mark.parametrize(
    "overrides",
    [
        {"level": 10},
        {"school": "pyromancy"},
        {"name": "x" * 81},
        {"name": "   "},
        {"classes": ["dragon"]},
        {"duration": "x" * 41},
        {"description": "x" * 4001},
        {"locale": "fr"},
    ],
)
def test_create_spell_validates_fields(client, overrides):
    assert client.post("/conjuros", json=_spell(**overrides)).status_code == 422


def test_writing_cards_requires_a_session(client):
    _anonymous()
    assert client.post("/conjuros", json=_spell()).status_code == 401
    assert client.post("/dotes", json=_feat()).status_code == 401


def test_update_replaces_the_card(client):
    card = _create(client, "/conjuros", _spell())
    response = client.put(f"/conjuros/{card['id']}", json=_spell(name="Bola gélida", level=4, classes=["wizard"]))
    assert response.status_code == 200, response.text
    detail = client.get(f"/conjuros/{card['id']}").json()
    assert (detail["name"], detail["level"], detail["classes"]) == ("Bola gélida", 4, ["wizard"])


def test_srd_spells_cannot_be_edited_or_deleted(client, seeded):
    assert client.put("/conjuros/21", json=_spell()).status_code == 404
    assert client.delete("/conjuros/21").status_code == 404


def test_card_limit_per_user(client, monkeypatch):
    import catalog.routes

    monkeypatch.setattr(catalog.routes, "MAX_CARDS_PER_KIND", 1)
    _create(client, "/conjuros", _spell())
    assert client.post("/conjuros", json=_spell(name="Otra")).status_code == 409
    # El tope es por tipo: una dote todavía entra.
    _create(client, "/dotes", _feat())


def test_deleting_a_spell_leaves_an_inline_copy_in_my_characters(client, seeded, valid_payload):
    card = _create(client, "/conjuros", _spell())
    payload = {**valid_payload, "cls": "wizard", "spells": [card["id"], 21]}
    created = client.post("/personajes", json={"payload": payload, "locale": "es"}).json()

    assert client.delete(f"/conjuros/{card['id']}").status_code == 204
    assert client.get(f"/conjuros/{card['id']}").status_code == 404
    spells = client.get(f"/personajes/{created['id']}").json()["payload"]["spells"]
    assert spells == [
        {"name": "Bola helada", "lvl": 3, "time": "1 acción", "range": "45 m", "mat": True, "notes": "Instantánea"},
        21,
    ]


# ── Dotes ───────────────────────────────────────────────────


def test_feat_card_round_trip_and_search(client, seeded):
    card = _create(client, "/dotes", _feat())
    assert card["id"] >= FIRST_CARD_ID
    detail = client.get(f"/dotes/{card['id']}", params={"locale": "pt"}).json()
    assert detail == {
        **detail,
        "name": "Cazador de dragones",
        "category": "general",
        "prerequisite": "Nivel 4 o más",
        "repeatable": False,
        "source": "homebrew",
        "mine": True,
        "locale": "es",
    }
    found = {f["name"]: f["mine"] for f in client.get("/dotes", params={"q": "cazador"}).json()}
    assert found == {"Cazador de dragones": True}
    srd = client.get("/dotes", params={"q": "alert", "locale": "en"}).json()
    assert [(f["name"], f["mine"]) for f in srd] == [("Alert", False)]


def test_character_catalog_puts_each_feat_on_one_line(client, seeded, valid_payload):
    # La hoja guarda una dote por línea: un párrafo la partiría en varias. El detalle conserva los párrafos.
    card = _create(client, "/dotes", _feat(description="Primer beneficio.\n\nSegundo beneficio.\n"))
    created = client.post("/personajes", json={"payload": {**valid_payload, "feats": [1, card["id"]]}, "locale": "en"}).json()
    feats = client.get(f"/personajes/{created['id']}").json()["catalog"]["feats"]
    assert feats[str(card["id"])]["desc"] == "Primer beneficio. Segundo beneficio."
    assert feats["1"]["name"] == "Alert"
    assert "\n" not in feats["1"]["desc"]
    detail = client.get("/dotes/1", params={"locale": "en"}).json()
    assert "\n\nInitiative Swap." in detail["description"]


def test_create_feat_validates_category(client):
    assert client.post("/dotes", json=_feat(category="legendary")).status_code == 422


def test_deleting_a_feat_leaves_an_inline_copy(client, seeded, valid_payload):
    card = _create(client, "/dotes", _feat())
    created = client.post("/personajes", json={"payload": {**valid_payload, "feats": [1, card["id"]]}, "locale": "es"}).json()
    assert client.delete(f"/dotes/{card['id']}").status_code == 204
    feats = client.get(f"/personajes/{created['id']}").json()["payload"]["feats"]
    assert feats == [1, {"name": "Cazador de dragones", "desc": "Ventaja en las salvaciones contra el aliento de los dragones."}]


# ── Biblioteca ──────────────────────────────────────────────


def test_library_lists_cards_with_their_kind(client, valid_payload):
    client.post("/personajes", json={"payload": valid_payload, "locale": "es"})
    spell = _create(client, "/conjuros", _spell())
    feat = _create(client, "/dotes", _feat())

    items = client.get("/biblioteca").json()
    assert [i["kind"] for i in items] == ["feat", "spell", "character"]
    assert items[0] == {**items[0], "id": feat["id"], "title": "Cazador de dragones", "details": {"category": "general"}, "shared": False}
    assert items[1] == {**items[1], "id": spell["id"], "title": "Bola helada", "details": {"level": 3, "school": "evocation"}, "locale": "es"}
    assert [i["kind"] for i in client.get("/biblioteca", params={"kind": "spell"}).json()] == ["spell"]


def test_seed_does_not_touch_user_cards(client, session, seeded):
    card = _create(client, "/conjuros", _spell())
    seed_catalog(session)
    assert client.get(f"/conjuros/{card['id']}").json()["name"] == "Bola helada"
