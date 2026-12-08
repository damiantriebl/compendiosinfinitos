"""La Forja (`docs/specs/forge.md`): `/forja`, su seed y las referencias `{"forge": id}` en el equipo, las armas y la
armadura de un personaje.

Contra la branch `test` de Neon; cada test deshace lo que carga. Los tests no dependen de cuántas filas tenga
`seeds/forge.json`: los conteos y los datos de la SRD se leen del archivo.
"""

import json
from collections import Counter

import pytest
from sqlmodel import func, select

from catalog.models import FIRST_CARD_ID, FORGE_SECTIONS, GEAR_SEPARATORS, ForgeCategory, ForgeItem, validate_forge_stats
from catalog.seed import SEEDS_DIR, seed_catalog

from test_herbarium_api import SERPENT_VENOM
from test_user_cards_api import _anonymous, _create, _spell

# Ids fijos del seed (`scripts/srd/forge_equipment.tsv`): no cambian entre reconstrucciones.
CLUB = 1001
GREATSWORD = 1019
CHAIN_MAIL = 2010
SHIELD = 2013
FIXED_IDS = {CLUB: "Club", GREATSWORD: "Greatsword", CHAIN_MAIL: "Chain Mail", SHIELD: "Shield"}


def _seed_rows(name: str = "forge.json") -> list[dict]:
    return json.loads((SEEDS_DIR / name).read_text(encoding="utf8"))


def _seed_row(item_id: int) -> dict:
    return next(row for row in _seed_rows() if row["id"] == item_id)


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def _weapon(**overrides) -> dict:
    """Cuerpo válido de `POST /forja`: un arma escrita en español."""
    return {
        "name": "Hoja de obsidiana",
        "category": "weapon",
        "section": "martial_melee",
        "description": "Tallada en vidrio volcánico.",
        "cost_cp": 2500,
        "weight_lb": 3,
        "stats": {
            "damage": "1d8",
            "damage_type": "slashing",
            "mastery": "vex",
            "properties": [{"id": "finesse"}, {"id": "versatile", "dice": "1d10"}],
        },
        "locale": "es",
        **overrides,
    }


def _magic(**overrides) -> dict:
    return {
        "name": "Anillo de brasas",
        "category": "magic",
        "section": "ring",
        "description": "Mientras lo llevás puesto, tenés resistencia al daño de frío.",
        "rarity": "rare",
        "attunement": True,
        "attunement_by": "por un mago",
        "locale": "es",
        **overrides,
    }


def _armor(**overrides) -> dict:
    return {
        "name": "Coraza de escamas de dragón",
        "category": "armor",
        "section": "medium",
        "cost_cp": 400_000,
        "weight_lb": 20,
        "stats": {"ac": 15, "stealth_disadvantage": False},
        "locale": "es",
        **overrides,
    }


def _character(client, valid_payload, **fields) -> dict:
    response = client.post("/personajes", json={"payload": {**valid_payload, **fields}, "locale": "es"})
    assert response.status_code == 201, response.text
    return response.json()


def _payload_after(client, character: dict) -> dict:
    """El payload guardado, que además tiene que seguir siendo válido: se vuelve a guardar igual."""
    payload = client.get(f"/personajes/{character['id']}").json()["payload"]
    response = client.put(f"/personajes/{character['id']}", json={"payload": payload, "locale": "es"})
    assert response.status_code == 200, response.text
    return payload


# ── El seed ─────────────────────────────────────────────────


def test_seed_keeps_the_fixed_ids(session, seeded):
    rows = _seed_rows()
    assert seeded["forge"] == len(rows)
    srd = session.exec(select(ForgeItem).where(ForgeItem.owner_id == None)).all()  # noqa: E711
    assert Counter(i.category for i in srd) == Counter(row["category"] for row in rows)
    for item_id, english in FIXED_IDS.items():
        assert session.get(ForgeItem, item_id).names["en"] == english
    assert (session.get(ForgeItem, GREATSWORD).category, session.get(ForgeItem, GREATSWORD).section) == ("weapon", "martial_melee")
    assert (session.get(ForgeItem, CHAIN_MAIL).category, session.get(ForgeItem, CHAIN_MAIL).section) == ("armor", "heavy")
    assert (session.get(ForgeItem, SHIELD).category, session.get(ForgeItem, SHIELD).section) == ("armor", "shield")


def test_seed_is_idempotent(session, seeded):
    seed_catalog(session)
    srd = select(func.count()).select_from(ForgeItem).where(ForgeItem.owner_id == None)  # noqa: E711
    assert session.exec(srd).one() == len(_seed_rows())


def test_seed_rows_have_the_same_keys_and_srd_ids():
    # `_upsert` toma las columnas de la primera fila: una fila con otras claves no se cargaría entera.
    rows = _seed_rows()
    assert {frozenset(row) for row in rows} == {frozenset(rows[0])}
    ids = [row["id"] for row in rows]
    assert len(ids) == len(set(ids))
    assert all(1 <= i < FIRST_CARD_ID for i in ids)


def test_seed_names_have_no_gear_separators():
    # Un nombre con `,` o `;` se partiría en dos en el equipo de la hoja y perdería su id.
    assert [name for row in _seed_rows() for name in row["names"].values() if GEAR_SEPARATORS.search(name)] == []


def test_seed_sections_and_stats_are_valid():
    for row in _seed_rows():
        assert row["section"] in FORGE_SECTIONS[ForgeCategory(row["category"])], row["id"]
        validate_forge_stats(row["category"], row["stats"])


def test_seed_names_do_not_clash_with_the_herbarium():
    # El equipo de la hoja vuelve a hacer referencia por nombre exacto: un nombre en las dos tablas sería ambiguo.
    def names(rows: list[dict]) -> set[tuple[str, str]]:
        return {(locale, name.casefold()) for row in rows for locale, name in row["names"].items()}

    assert names(_seed_rows()) & names(_seed_rows("herbs.json")) == set()


# ── Lectura ─────────────────────────────────────────────────


def test_list_filters_by_category_and_section(client, seeded):
    shields = client.get("/forja", params={"categoria": "armor", "seccion": "shield", "locale": "en"}).json()
    assert SHIELD in {i["id"] for i in shields}
    assert {(i["category"], i["section"]) for i in shields} == {("armor", "shield")}
    heavy = client.get("/forja", params={"seccion": "heavy", "origen": "srd"}).json()
    assert CHAIN_MAIL in {i["id"] for i in heavy}
    assert {i["section"] for i in heavy} == {"heavy"}


def test_list_is_ordered_by_category_section_and_id(client, seeded):
    items = client.get("/forja", params={"origen": "srd"}).json()
    assert len(items) == len(_seed_rows())
    keys = [(i["category"], i["section"], i["id"]) for i in items]
    assert keys == sorted(keys)


def test_list_searches_by_name_without_accents(client, seeded):
    found = client.get("/forja", params={"q": "espadon", "locale": "es"}).json()
    assert GREATSWORD in {i["id"] for i in found}
    assert all("espad" in i["name"].casefold().replace("ó", "o") for i in found)


def test_summary_brings_what_the_row_shows(client, seeded):
    row = _seed_row(GREATSWORD)
    summary = next(i for i in client.get("/forja", params={"categoria": "weapon", "locale": "en"}).json() if i["id"] == GREATSWORD)
    assert summary == {
        "id": GREATSWORD,
        "category": "weapon",
        "section": "martial_melee",
        "name": row["names"]["en"],
        "mine": False,
        "published": False,
        "favorites": 0,
        "favorite": False,
        "rarity": None,
        "attunement": False,
        "cost_cp": row["cost_cp"],
        "weight_lb": row["weight_lb"],
        "stats": row["stats"],
    }


def test_list_filters_by_rarity_and_attunement(client):
    rare = _create(client, "/forja", _magic())
    plain = _create(client, "/forja", _magic(name="Capa de sombras", section="wondrous", rarity="uncommon", attunement=False, attunement_by=None))
    by = lambda **params: [i["id"] for i in client.get("/forja", params={"origen": "mios", **params}).json()]  # noqa: E731
    assert by(rareza="rare") == [rare["id"]]
    assert by(rareza="uncommon") == [plain["id"]]
    assert by(rareza="artifact") == []
    assert by(sintonizacion="si") == [rare["id"]]
    assert by(sintonizacion="no") == [plain["id"]]
    assert client.get("/forja", params={"sintonizacion": "quizas"}).status_code == 422
    # Ordenadas por sección: `ring` antes que `wondrous`.
    assert by(categoria="magic") == [rare["id"], plain["id"]]


def test_detail_in_requested_locale(client, seeded):
    row = _seed_row(CHAIN_MAIL)
    for locale in ("es", "en", "pt"):
        detail = client.get(f"/forja/{CHAIN_MAIL}", params={"locale": locale}).json()
        assert detail == {
            **detail,
            "name": row["names"][locale],
            "category": "armor",
            "section": "heavy",
            "stats": row["stats"],
            "source": "srd-5.2",
            "locale": None,
            "mine": False,
        }
        assert detail["description"] == ((row["descriptions"] or {}).get(locale) or (row["descriptions"] or {}).get("en"))


def test_unknown_item_is_404(client, seeded):
    assert client.get("/forja/999999").status_code == 404


# ── Tarjetas propias ────────────────────────────────────────


def test_forge_card_round_trip(client, seeded):
    card = _create(client, "/forja", _weapon())
    assert card["id"] >= FIRST_CARD_ID
    detail = client.get(f"/forja/{card['id']}", params={"locale": "pt"}).json()
    assert detail == {
        **detail,
        "name": "Hoja de obsidiana",
        "category": "weapon",
        "section": "martial_melee",
        "description": "Tallada en vidrio volcánico.",
        "base_item": None,
        "attunement_by": None,
        "cost_cp": 2500,
        "weight_lb": 3,
        "rarity": None,
        "attunement": False,
        "stats": _weapon()["stats"],
        "source": "homebrew",
        "mine": True,
        "locale": "es",
    }
    assert [i["id"] for i in client.get("/forja", params={"origen": "mios"}).json()] == [card["id"]]

    response = client.put(f"/forja/{card['id']}", json=_magic(name="Hoja de obsidiana encantada", section="weapon", base_item="Cualquier espada"))
    assert response.status_code == 200, response.text
    edited = response.json()
    assert (edited["name"], edited["category"], edited["section"], edited["stats"]) == ("Hoja de obsidiana encantada", "magic", "weapon", {})
    assert (edited["rarity"], edited["attunement"], edited["attunement_by"], edited["base_item"]) == ("rare", True, "por un mago", "Cualquier espada")


def test_stats_are_normalized(client):
    stats = {"damage": "1", "damage_type": "piercing", "mastery": None, "rules_id": None,
             "properties": [{"id": "ammunition", "range": [25, 100], "ammo": "needle", "dice": None}, {"id": "loading"}]}
    card = _create(client, "/forja", _weapon(name="Cerbatana de hueso", section="simple_ranged", stats=stats))
    assert card["stats"] == {"damage": "1", "damage_type": "piercing",
                             "properties": [{"id": "ammunition", "range": [25, 100], "ammo": "needle"}, {"id": "loading"}]}
    armor = _create(client, "/forja", _armor(stats={"ac": 15, "strength": None}))
    assert armor["stats"] == {"ac": 15, "stealth_disadvantage": False}


def test_blank_texts_are_none(client):
    card = _create(client, "/forja", _magic(description="", base_item="", attunement_by=""))
    assert (card["description"], card["base_item"], card["attunement_by"]) == (None, None, None)


@pytest.mark.parametrize(
    "overrides",
    [
        # Sección ajena a la categoría, o que no existe.
        {"section": "heavy"},
        {"section": "laser"},
        {"category": "potion"},
        # `stats` de otra categoría, o que no cumple el de la suya.
        {"category": "armor", "section": "light"},
        {"category": "trinket", "section": "trinket"},
        {"stats": {"damage": "2d6"}},
        {"stats": {"damage": "2d6", "damage_type": "laser"}},
        {"stats": {"damage": "dos", "damage_type": "slashing"}},
        {"stats": {"damage": "1d6", "damage_type": "slashing", "properties": [{"id": "thrown"}]}},
        {"stats": {"damage": "1d6", "damage_type": "slashing", "properties": [{"id": "light"}, {"id": "light"}]}},
        {"stats": {"damage": "1d6", "damage_type": "slashing", "mastery": "smash"}},
        {"stats": {"damage": "1d6", "damage_type": "slashing", "weight": 3}},
        # Rareza, sintonización y objeto base solo en mágicos.
        {"rarity": "rare"},
        {"attunement": True},
        {"base_item": "Cualquier espada"},
        # Nombres con separadores del equipo.
        {"name": "Hoja de obsidiana, afilada"},
        {"name": "Hoja; afilada"},
        {"name": "Hoja\nafilada"},
        {"cost_cp": -1},
        {"weight_lb": -1},
    ],
)
def test_create_weapon_validates_fields(client, overrides):
    assert client.post("/forja", json=_weapon(**overrides)).status_code == 422


@pytest.mark.parametrize(
    "overrides",
    [
        {"attunement": False},  # «por un mago» sin sintonización
        {"rarity": "mythic"},
        {"stats": {"ac": 2}},
        {"section": "potion"},
    ],
)
def test_create_magic_item_validates_fields(client, overrides):
    assert client.post("/forja", json=_magic(**overrides)).status_code == 422


def test_writing_requires_a_session(client):
    _anonymous()
    assert client.post("/forja", json=_weapon()).status_code == 401


def test_srd_items_cannot_be_edited_or_deleted(client, seeded):
    assert client.put(f"/forja/{GREATSWORD}", json=_weapon()).status_code == 404
    assert client.delete(f"/forja/{GREATSWORD}").status_code == 404


def test_card_limit_is_per_kind(client, monkeypatch):
    import catalog.routes

    monkeypatch.setattr(catalog.routes, "MAX_CARDS_PER_KIND", 1)
    _create(client, "/forja", _weapon())
    assert client.post("/forja", json=_weapon(name="Otra")).status_code == 409
    _create(client, "/conjuros", _spell())


# ── Comunidad ───────────────────────────────────────────────


def test_private_cards_of_others_are_hidden(client, seeded, login_as):
    card = _create(client, "/forja", _weapon())
    login_as()
    assert client.get(f"/forja/{card['id']}").status_code == 404
    assert card["id"] not in {i["id"] for i in client.get("/forja", params={"origen": "todos"}).json()}
    assert client.put(f"/forja/{card['id']}", json=_weapon()).status_code == 404
    assert client.delete(f"/forja/{card['id']}").status_code == 404
    assert client.put(f"/forja/{card['id']}/favorito").status_code == 404


def test_published_cards_and_stars(client, seeded, login_as):
    card = _create(client, "/forja", _magic(published=True))
    login_as()
    community = client.get("/forja", params={"origen": "comunidad"}).json()
    assert [(i["id"], i["published"], i["mine"]) for i in community] == [(card["id"], True, False)]
    assert client.put(f"/forja/{card['id']}/favorito").status_code == 204
    assert client.put(f"/forja/{card['id']}/favorito").status_code == 204
    starred = client.get("/forja", params={"origen": "favoritos"}).json()
    assert [(i["id"], i["favorites"], i["favorite"]) for i in starred] == [(card["id"], 1, True)]
    assert client.delete(f"/forja/{card['id']}/favorito").status_code == 204
    assert client.get("/forja", params={"origen": "favoritos"}).json() == []


def test_srd_items_can_be_starred(client, seeded):
    assert client.put(f"/forja/{GREATSWORD}/favorito").status_code == 204
    detail = client.get(f"/forja/{GREATSWORD}").json()
    assert (detail["favorites"], detail["favorite"]) == (1, True)


# ── En un personaje ─────────────────────────────────────────


def test_character_catalog_resolves_forge_refs(client, seeded, valid_payload, login_as):
    me = login_as()
    mine = _create(client, "/forja", _weapon())
    login_as()
    theirs = _create(client, "/forja", _weapon(name="Hoja ajena"))
    login_as(me.id)

    gear = [{"forge": CLUB}, "Cuerda", {"forge": mine["id"]}, {"forge": theirs["id"]}, {"forge": 999_999}, {"herb": SERPENT_VENOM}]
    created = _character(client, valid_payload, gear=gear, weapons=["dagger", {"forge": GREATSWORD}], armor={"forge": CHAIN_MAIL})
    body = client.get(f"/personajes/{created['id']}", params={"locale": "es"}).json()
    # Una tarjeta privada de otro usuario y un id que no existe quedan afuera. El `{"herb": 10}` va a `herbs`, no a `forge`.
    assert set(body["catalog"]["forge"]) == {str(CLUB), str(mine["id"]), str(GREATSWORD), str(CHAIN_MAIL)}
    greatsword = _seed_row(GREATSWORD)
    assert body["catalog"]["forge"][str(GREATSWORD)] == {
        "name": greatsword["names"]["es"], "category": "weapon", "section": "martial_melee", "stats": greatsword["stats"]
    }
    assert body["catalog"]["forge"][str(CHAIN_MAIL)]["stats"] == _seed_row(CHAIN_MAIL)["stats"]
    assert body["catalog"]["forge"][str(mine["id"])]["name"] == "Hoja de obsidiana"
    assert set(body["catalog"]["herbs"]) == {str(SERPENT_VENOM)}
    assert body["payload"]["gear"] == gear


def test_renaming_a_card_changes_it_in_my_characters(client, seeded, valid_payload):
    card = _create(client, "/forja", _weapon())
    created = _character(client, valid_payload, weapons=[{"forge": card["id"]}])
    client.put(f"/forja/{card['id']}", json=_weapon(name="Hoja de vidrio"))
    assert client.get(f"/personajes/{created['id']}").json()["catalog"]["forge"][str(card["id"])]["name"] == "Hoja de vidrio"


def test_deleting_a_card_leaves_its_name_in_the_gear(client, seeded, valid_payload):
    card = _create(client, "/forja", _weapon())
    # Un `{"herb": id}` con el mismo número es de otra tabla: no se toca.
    created = _character(client, valid_payload, gear=["Cuerda", {"forge": card["id"]}, {"herb": card["id"]}, {"forge": CLUB}])
    assert client.delete(f"/forja/{card['id']}").status_code == 204
    assert _payload_after(client, created)["gear"] == ["Cuerda", "Hoja de obsidiana", {"herb": card["id"]}, {"forge": CLUB}]


def test_deleting_a_card_does_not_touch_characters_of_others(client, seeded, valid_payload, login_as):
    me = login_as()
    card = _create(client, "/forja", _weapon())
    other = login_as()
    # Otro usuario puede escribir el id a mano en su payload: no es su tarjeta, y al borrarla no se toca.
    theirs = _character(client, valid_payload, gear=[{"forge": card["id"]}], armor={"forge": card["id"]})
    login_as(me.id)
    assert client.delete(f"/forja/{card['id']}").status_code == 204
    login_as(other.id)
    payload = client.get(f"/personajes/{theirs['id']}").json()["payload"]
    assert (payload["gear"], payload["armor"]) == ([{"forge": card["id"]}], {"forge": card["id"]})


def test_deleting_a_weapon_card_leaves_a_custom_weapon(client, seeded, valid_payload):
    card = _create(client, "/forja", _weapon())
    created = _character(client, valid_payload, weapons=["dagger", {"forge": card["id"]}, {"forge": GREATSWORD}], gear=[{"herb": card["id"]}])
    assert client.delete(f"/forja/{card['id']}").status_code == 204
    payload = _payload_after(client, created)
    assert payload["weapons"] == [
        "dagger",
        {"name": "Hoja de obsidiana", "dice": "1d8", "dmg": "slashing", "props": ["finesse", "versatile"]},
        {"forge": GREATSWORD},
    ]
    assert payload["gear"] == [{"herb": card["id"]}]


def test_a_ranged_weapon_card_keeps_its_properties_and_ranged(client, seeded, valid_payload):
    stats = {"damage": "1d10", "damage_type": "piercing", "mastery": "slow",
             "properties": [{"id": "ammunition", "range": [100, 400], "ammo": "arrow"}, {"id": "loading"},
                            {"id": "heavy"}, {"id": "two_handed"}]}
    card = _create(client, "/forja", _weapon(name="Arco de hueso", section="martial_ranged", stats=stats))
    created = _character(client, valid_payload, weapons=[{"forge": card["id"]}])
    assert client.delete(f"/forja/{card['id']}").status_code == 204
    # Las propiedades van en el orden de `WEAPON_PROPERTIES`, sin sus datos (alcance, munición); `ranged` sale de la
    # sección.
    assert _payload_after(client, created)["weapons"] == [
        {"name": "Arco de hueso", "dice": "1d10", "dmg": "piercing",
         "props": ["two_handed", "ranged", "heavy", "ammunition", "loading"]}
    ]


@pytest.mark.parametrize(
    "body",
    [
        # Su daño no es un dado: no puede ser un arma propia.
        _weapon(name="Cerbatana de hueso", section="simple_ranged",
                stats={"damage": "1", "damage_type": "piercing", "properties": [{"id": "ammunition", "range": [25, 100], "ammo": "needle"}]}),
        # No es un arma (un arma mágica va al equipo).
        _magic(name="Espada flamígera", section="weapon", attunement=False, attunement_by=None),
    ],
)
def test_a_card_that_cannot_be_a_custom_weapon_goes_to_the_gear(client, seeded, valid_payload, body):
    card = _create(client, "/forja", body)
    created = _character(client, valid_payload, weapons=[{"forge": card["id"]}, {"forge": card["id"]}], gear=["Cuerda"])
    assert client.delete(f"/forja/{card['id']}").status_code == 204
    payload = _payload_after(client, created)
    assert "weapons" not in payload
    assert payload["gear"] == ["Cuerda", body["name"], body["name"]]


def test_deleting_an_armor_card_moves_it_to_the_gear(client, seeded, valid_payload):
    card = _create(client, "/forja", _armor())
    worn = _character(client, valid_payload, armor={"forge": card["id"]}, shield=True, gear=[{"herb": card["id"]}, "Cuerda"])
    bare = _character(client, valid_payload, armor={"forge": card["id"]})
    other = _character(client, valid_payload, armor="chain_mail", gear=[{"herb": card["id"]}])
    assert client.delete(f"/forja/{card['id']}").status_code == 204

    payload = _payload_after(client, worn)
    assert "armor" not in payload and payload["shield"] is True
    assert payload["gear"] == [{"herb": card["id"]}, "Cuerda", "Coraza de escamas de dragón"]
    assert _payload_after(client, bare)["gear"] == ["Coraza de escamas de dragón"]
    assert _payload_after(client, other) == {**valid_payload, "armor": "chain_mail", "gear": [{"herb": card["id"]}]}


def test_a_card_that_changes_category_moves_to_the_gear_as_a_ref(client, seeded, valid_payload):
    armor, weapon = _create(client, "/forja", _armor()), _create(client, "/forja", _weapon())
    created = _character(client, valid_payload, armor={"forge": armor["id"]}, weapons=[{"forge": weapon["id"]}], gear=["Cuerda"])
    # Las dos pasan a ser objetos maravillosos: ya no dan CA ni ataque, pero siguen siendo las mismas tarjetas.
    for card in (armor, weapon):
        body = _magic(name=f"Maravilla {card['id']}", section="wondrous", attunement=False, attunement_by=None)
        assert client.put(f"/forja/{card['id']}", json=body).status_code == 200

    payload = _payload_after(client, created)
    assert "armor" not in payload and "weapons" not in payload
    assert payload["gear"] == ["Cuerda", {"forge": armor["id"]}, {"forge": weapon["id"]}]


def test_an_armor_card_turned_into_a_shield_moves_to_the_gear(client, seeded, valid_payload):
    armor = _create(client, "/forja", _armor())
    created = _character(client, valid_payload, armor={"forge": armor["id"]})
    shield = {**_armor(), "section": "shield", "stats": {"ac": 2, "stealth_disadvantage": False}}
    assert client.put(f"/forja/{armor['id']}", json=shield).status_code == 200
    payload = _payload_after(client, created)
    assert "armor" not in payload
    assert payload["gear"] == [{"forge": armor["id"]}]


def test_editing_a_card_that_is_still_worn_leaves_it_in_place(client, seeded, valid_payload):
    armor = _create(client, "/forja", _armor())
    created = _character(client, valid_payload, armor={"forge": armor["id"]})
    assert client.put(f"/forja/{armor['id']}", json={**_armor(), "section": "heavy"}).status_code == 200
    assert _payload_after(client, created)["armor"] == {"forge": armor["id"]}


def test_deleting_a_herb_card_does_not_touch_forge_refs(client, seeded, valid_payload):
    from test_herbarium_api import _herb

    herb = _create(client, "/herbolario", _herb())
    created = _character(client, valid_payload, gear=[{"forge": herb["id"]}, {"herb": herb["id"]}], armor={"forge": herb["id"]})
    assert client.delete(f"/herbolario/{herb['id']}").status_code == 204
    payload = client.get(f"/personajes/{created['id']}").json()["payload"]
    assert (payload["gear"], payload["armor"]) == ([{"forge": herb["id"]}, "Raíz de mandrágora"], {"forge": herb["id"]})


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("weapons", [{"forge": 0}]),
        ("weapons", [{"forge": "3"}]),
        ("weapons", [{"herb": 3}]),
        ("armor", {"forge": 3, "extra": 1}),
        ("armor", {"herb": 3}),
        ("armor", [{"forge": 3}]),
        ("gear", [{"forge": -1}]),
    ],
)
def test_payload_rejects_malformed_forge_refs(client, valid_payload, field, value):
    response = client.post("/personajes", json={"payload": {**valid_payload, field: value}, "locale": "es"})
    assert response.status_code == 422


# ── Biblioteca ──────────────────────────────────────────────


def test_library_lists_forge_cards(client):
    card = _create(client, "/forja", _weapon())
    items = client.get("/biblioteca", params={"kind": "forge"}).json()
    assert [(i["kind"], i["id"], i["title"], i["details"]) for i in items] == [
        ("forge", card["id"], "Hoja de obsidiana", {"category": "weapon", "section": "martial_melee"})
    ]
