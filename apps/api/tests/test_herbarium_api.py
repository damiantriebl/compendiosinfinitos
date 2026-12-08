"""El herbolario (`docs/specs/herbarium.md`): `/herbolario`, su seed y las referencias `{"herb": id}` en el equipo.

Contra la branch `test` de Neon; cada test deshace lo que carga.
"""

import json

import pytest
from sqlmodel import func, select

from catalog.models import FIRST_CARD_ID, GEAR_SEPARATORS, Herb
from catalog.seed import SEEDS_DIR, seed_catalog

from test_user_cards_api import _anonymous, _create, _spell

# Ids fijos del seed (`scripts/srd/herb_names.tsv`).
SERPENT_VENOM = 10
POTION_OF_HEALING = 30


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def _herb(**overrides) -> dict:
    """Cuerpo válido de `POST /herbolario`: una tarjeta escrita en español."""
    return {
        "name": "Raíz de mandrágora",
        "category": "root",
        "cost_gp": 25,
        "rarity": None,
        "poison_type": None,
        "description": "Molida y hervida, calma el dolor.",
        "locale": "es",
        **overrides,
    }


def _character(client, valid_payload, gear) -> dict:
    response = client.post("/personajes", json={"payload": {**valid_payload, "gear": gear}, "locale": "es"})
    assert response.status_code == 201, response.text
    return response.json()


# ── El seed ─────────────────────────────────────────────────


def test_seed_has_the_40_srd_entries_with_fixed_ids(session, seeded):
    assert seeded["herbs"] == 40
    rows = session.exec(select(Herb).where(Herb.owner_id == None).order_by(Herb.id)).all()  # noqa: E711
    assert [h.id for h in rows] == list(range(1, 41))
    by_category: dict[str, int] = {}
    for h in rows:
        by_category[h.category] = by_category.get(h.category, 0) + 1
    assert by_category == {"poison": 15, "potion": 22, "ointment": 3}
    assert session.get(Herb, SERPENT_VENOM).names == {"es": "Ponzoña de serpiente", "en": "Serpent Venom", "pt": "Peçonha de Serpente"}


def test_seed_is_idempotent(session, seeded):
    seed_catalog(session)
    assert session.exec(select(func.count()).select_from(Herb)).one() == 40


def test_seed_names_have_no_gear_separators():
    # Un nombre con `,` o `;` se partiría en dos en el equipo de la hoja y perdería su id.
    rows = json.loads((SEEDS_DIR / "herbs.json").read_text(encoding="utf8"))
    assert [name for row in rows for name in row["names"].values() if GEAR_SEPARATORS.search(name)] == []


# ── Lectura ─────────────────────────────────────────────────


def test_list_filters_by_category_and_name(client, seeded):
    oils = client.get("/herbolario", params={"categoria": "ointment", "locale": "en"}).json()
    assert [h["name"] for h in oils] == ["Oil of Etherealness", "Oil of Sharpness", "Oil of Slipperiness"]
    found = client.get("/herbolario", params={"q": "ponzona", "locale": "es"}).json()
    assert [(h["id"], h["name"], h["category"], h["mine"]) for h in found] == [
        (SERPENT_VENOM, "Ponzoña de serpiente", "poison", False)
    ]


def test_detail_in_requested_locale(client, seeded):
    venom = client.get(f"/herbolario/{SERPENT_VENOM}", params={"locale": "es"}).json()
    assert venom == {
        **venom,
        "name": "Ponzoña de serpiente",
        "category": "poison",
        "cost_gp": 200,
        "poison_type": "injury",
        "rarity": None,
        "source": "srd-5.2",
    }
    assert "CD 11" in venom["description"]
    healing = client.get(f"/herbolario/{POTION_OF_HEALING}", params={"locale": "pt"}).json()
    assert (healing["name"], healing["rarity"], healing["cost_gp"]) == ("Poção de Cura", "varies", None)
    assert "10d4 + 20" in healing["description"]


def test_unknown_entry_is_404(client, seeded):
    assert client.get("/herbolario/9999").status_code == 404


# ── Tarjetas propias ────────────────────────────────────────


def test_herb_card_round_trip(client, seeded):
    card = _create(client, "/herbolario", _herb())
    assert card["id"] >= FIRST_CARD_ID
    detail = client.get(f"/herbolario/{card['id']}", params={"locale": "pt"}).json()
    assert detail == {**detail, "name": "Raíz de mandrágora", "category": "root", "cost_gp": 25, "source": "homebrew", "mine": True, "locale": "es"}
    mine = client.get("/herbolario", params={"origen": "mios"}).json()
    assert [h["id"] for h in mine] == [card["id"]]

    response = client.put(f"/herbolario/{card['id']}", json=_herb(name="Raíz de mandrágora seca", category="herb"))
    assert response.status_code == 200, response.text
    assert (response.json()["name"], response.json()["category"]) == ("Raíz de mandrágora seca", "herb")


@pytest.mark.parametrize(
    "overrides",
    [
        {"category": "mushroom"},
        {"name": "Raíz de mandrágora, molida"},
        {"name": "Raíz; molida"},
        {"name": "Raíz\nmolida"},
        {"category": "potion", "poison_type": "ingested"},
        {"poison_type": "smelled", "category": "poison"},
        {"rarity": "mythic"},
        {"cost_gp": -1},
    ],
)
def test_create_herb_validates_fields(client, overrides):
    assert client.post("/herbolario", json=_herb(**overrides)).status_code == 422


def test_poison_card_keeps_its_type(client):
    card = _create(client, "/herbolario", _herb(name="Sombra de belladona", category="poison", poison_type="ingested", rarity="uncommon"))
    assert (card["poison_type"], card["rarity"]) == ("ingested", "uncommon")


def test_writing_requires_a_session(client):
    _anonymous()
    assert client.post("/herbolario", json=_herb()).status_code == 401


def test_srd_entries_cannot_be_edited_or_deleted(client, seeded):
    assert client.put(f"/herbolario/{SERPENT_VENOM}", json=_herb()).status_code == 404
    assert client.delete(f"/herbolario/{SERPENT_VENOM}").status_code == 404


def test_card_limit_is_per_kind(client, monkeypatch):
    import catalog.routes

    monkeypatch.setattr(catalog.routes, "MAX_CARDS_PER_KIND", 1)
    _create(client, "/herbolario", _herb())
    assert client.post("/herbolario", json=_herb(name="Otra")).status_code == 409
    _create(client, "/conjuros", _spell())


# ── Comunidad ───────────────────────────────────────────────


def test_private_cards_of_others_are_hidden(client, seeded, login_as):
    card = _create(client, "/herbolario", _herb())
    login_as()
    assert client.get(f"/herbolario/{card['id']}").status_code == 404
    assert card["id"] not in {h["id"] for h in client.get("/herbolario", params={"origen": "todos"}).json()}


def test_published_cards_and_stars(client, seeded, login_as):
    card = _create(client, "/herbolario", _herb(published=True))
    login_as()
    community = client.get("/herbolario", params={"origen": "comunidad"}).json()
    assert [(h["id"], h["published"], h["mine"]) for h in community] == [(card["id"], True, False)]
    assert client.put(f"/herbolario/{card['id']}/favorito").status_code == 204
    starred = client.get("/herbolario", params={"origen": "favoritos"}).json()
    assert [(h["id"], h["favorites"], h["favorite"]) for h in starred] == [(card["id"], 1, True)]
    assert client.delete(f"/herbolario/{card['id']}/favorito").status_code == 204
    assert client.get("/herbolario", params={"origen": "favoritos"}).json() == []


# ── En el equipo de un personaje ────────────────────────────


def test_character_catalog_resolves_herb_refs_in_gear(client, seeded, valid_payload, login_as):
    me = login_as()
    mine = _create(client, "/herbolario", _herb())
    login_as()
    theirs = _create(client, "/herbolario", _herb(name="Raíz ajena"))
    login_as(me.id)

    gear = [{"herb": SERPENT_VENOM}, "Cuerda de cáñamo (15 m)", {"herb": mine["id"]}, {"herb": theirs["id"]}, {"herb": 9999}]
    created = _character(client, valid_payload, gear)
    body = client.get(f"/personajes/{created['id']}").json()
    # Las claves salen como texto. Una tarjeta privada de otro usuario y un id que no existe quedan afuera.
    assert body["catalog"]["herbs"] == {str(SERPENT_VENOM): {"name": "Ponzoña de serpiente"}, str(mine["id"]): {"name": "Raíz de mandrágora"}}
    assert body["payload"]["gear"] == gear


def test_renaming_a_card_changes_it_in_my_characters(client, seeded, valid_payload):
    card = _create(client, "/herbolario", _herb())
    created = _character(client, valid_payload, [{"herb": card["id"]}])
    client.put(f"/herbolario/{card['id']}", json=_herb(name="Mandrágora"))
    assert client.get(f"/personajes/{created['id']}").json()["catalog"]["herbs"] == {str(card["id"]): {"name": "Mandrágora"}}


def test_deleting_a_card_leaves_its_name_in_the_gear(client, seeded, valid_payload):
    card = _create(client, "/herbolario", _herb())
    created = _character(client, valid_payload, ["Cuerda", {"herb": card["id"]}, {"herb": SERPENT_VENOM}])
    assert client.delete(f"/herbolario/{card['id']}").status_code == 204
    gear = client.get(f"/personajes/{created['id']}").json()["payload"]["gear"]
    assert gear == ["Cuerda", "Raíz de mandrágora", {"herb": SERPENT_VENOM}]


def test_old_text_gear_is_still_valid(client, valid_payload):
    _character(client, valid_payload, ["Mochila", "Antorcha (10)"])


@pytest.mark.parametrize("item", [{"herb": 0}, {"herb": "3"}, {"herb": 3, "extra": 1}, {"herb": 3, "forge": 3}, {"spell": 3}, 3])
def test_gear_rejects_malformed_refs(client, valid_payload, item):
    response = client.post("/personajes", json={"payload": {**valid_payload, "gear": [item]}, "locale": "es"})
    assert response.status_code == 422


# ── Biblioteca ──────────────────────────────────────────────


def test_library_lists_herb_cards(client):
    card = _create(client, "/herbolario", _herb())
    items = client.get("/biblioteca", params={"kind": "herb"}).json()
    assert [(i["kind"], i["id"], i["title"], i["details"]) for i in items] == [("herb", card["id"], "Raíz de mandrágora", {"category": "root"})]
