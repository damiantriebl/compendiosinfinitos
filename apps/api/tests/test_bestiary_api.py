"""Rutas `/bestiario` contra la branch `test`: el listado con filtros, orden y páginas, y la lectura de una criatura.

Cada test carga el seed (las 330 criaturas de la SRD más la Farolera y el Cenizo) y lo deshace al terminar.
"""

import pytest

from catalog.bestiary import BESTIARY_FILTERS
from catalog.seed import seed_catalog


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def test_list_defaults_to_cr_then_name_with_total(client, seeded):
    body = client.get("/bestiario", params={"locale": "es"}).json()
    assert body["total"] == 332
    assert len(body["items"]) == 20
    assert [m["name"] for m in body["items"][:3]] == ["Águila", "Araña", "Arbusto despertado"]
    assert set(body["items"][0]) == {"id", "name", "cr", "type", "tag", "size", "alignment", "ac", "hp", "source"}


def test_page_past_the_end_is_empty_with_total(client, seeded):
    assert len(client.get("/bestiario", params={"pagina": 17}).json()["items"]) == 12
    assert client.get("/bestiario", params={"pagina": 18}).json() == {"items": [], "total": 332}


def test_filters_by_type_and_cr(client, seeded):
    body = client.get("/bestiario", params={"tipo": "dragon", "vd_min": "17", "vd_max": "17", "locale": "en"}).json()
    assert [m["name"] for m in body["items"]] == ["Adult Gold Dragon", "Adult Red Dragon", "Dragon Turtle"]
    assert client.get("/bestiario", params={"tipo": "dragon"}).json()["total"] == 45
    assert [m["name"] for m in client.get("/bestiario", params={"vd_min": "30", "locale": "es"}).json()["items"]] == [
        "Tarasca"
    ]


def test_size_counts_the_second_size(client, seeded):
    assert client.get("/bestiario", params={"tamano": "S"}).json()["total"] == 59


def test_ac_hp_and_source(client, seeded):
    names = [m["name"] for m in client.get("/bestiario", params={"ca_min": 22, "locale": "en"}).json()["items"]]
    assert sorted(names) == [
        "Ancient Black Dragon",
        "Ancient Blue Dragon",
        "Ancient Bronze Dragon",
        "Ancient Gold Dragon",
        "Ancient Red Dragon",
        "Ancient Silver Dragon",
        "Tarrasque",
    ]
    body = client.get("/bestiario", params={"fuente": "compendios", "locale": "es"}).json()
    assert [m["name"] for m in body["items"]] == ["Farolera", "Cenizo"]  # VD 1 y VD 5


def test_order_by_hp_descending(client, seeded):
    items = client.get("/bestiario", params={"orden": "-pg", "locale": "en"}).json()["items"]
    assert [(m["name"], m["hp"]) for m in items[:3]] == [
        ("Tarrasque", 697),
        ("Ancient Gold Dragon", 546),
        ("Ancient Red Dragon", 507),
    ]


def test_search_ignores_accents(client, seeded):
    wyrmlings = [
        m["name"] for m in client.get("/bestiario", params={"q": "dragon", "vd_max": "1", "locale": "es"}).json()["items"]
    ]
    assert wyrmlings == ["Pseudodragón", "Cría de dragón de cobre", "Cría de dragón de oropel"]
    spiders = [m["name"] for m in client.get("/bestiario", params={"q": "arana", "locale": "es"}).json()["items"]]
    assert "Araña gigante" in spiders


@pytest.mark.parametrize(
    "params",
    [{"tipo": "dragn"}, {"vd_min": "1/3"}, {"tamano": "X"}, {"alineamiento": "XX"}, {"orden": "foo"}, {"pagina": 0}],
)
def test_unknown_values_are_422(client, seeded, params):
    assert client.get("/bestiario", params=params).status_code == 422


def test_detail_has_payload_and_one_locale_of_texts(client, seeded):
    body = client.get("/bestiario/204", params={"locale": "es"}).json()
    assert body["name"] == "Tarasca"
    assert body["names"] == {"en": "Tarrasque", "es": "Tarasca", "pt": "Tarrasque"}
    assert body["payload"]["cr"] == "30"
    assert body["texts"]["source"] == "en"
    assert client.get("/bestiario/204", params={"locale": "en"}).json()["texts"] == {}
    assert client.get("/bestiario/9999").status_code == 404


def test_tag_is_translated(client, seeded):
    items = client.get("/bestiario", params={"tipo": "dragon", "vd_max": "1", "locale": "es"}).json()["items"]
    assert [m["tag"] for m in items] == [None, None, "Metálico", "Metálico"]
    english = client.get("/bestiario", params={"tipo": "dragon", "vd_max": "1", "locale": "en"}).json()["items"]
    assert english[2]["tag"] == "Metallic"


def test_tag_starts_with_a_capital_like_the_subtypes(client, seeded):
    # Los lotes escriben algunos subtipos en minúscula («cromático»): la fila los muestra como `/bestiario/subtipos`.
    items = client.get("/bestiario", params={"subtipo": "Chromatic", "locale": "es"}).json()["items"]
    assert {m["tag"] for m in items} == {"Cromático"}


# ── Filtros sobre el payload ─────────────────────────────


def total(client, **params):
    return client.get("/bestiario", params=params).json()["total"]


def names_en(client, **params):
    return sorted(m["name"] for m in client.get("/bestiario", params={**params, "locale": "en"}).json()["items"])


def test_movement_and_senses(client, seeded):
    assert total(client, movimiento="hover") == 16
    assert total(client, movimiento="burrow") == 22  # 21 de la SRD + el Cenizo
    assert names_en(client, sentido="tremorsense") == [
        "Ankheg", "Ashwalker", "Bulette", "Earth Elemental", "Purple Worm", "Remorhaz", "Xorn",
    ]


def test_or_within_a_filter_and_across_filters(client, seeded):
    assert total(client, tipo=["dragon", "undead"], movimiento="fly") == 46


def test_languages_count_all_and_understands(client, seeded):
    assert names_en(client, idioma="Druidic") == ["Couatl", "Deva", "Druid", "Lich", "Planetar", "Solar", "Treant"]
    assert names_en(client, idioma="Undercommon") == ["Cloaker", "Couatl", "Deva", "Drider", "Lich", "Planetar", "Solar"]
    assert total(client, idioma="telepathy") == 25
    assert total(client, idioma="Thieves’ Cant") == 8  # 3 con «Thieves’ Cant» y las 5 de «All»


def test_every_filter_language_is_spoken_by_some_creature(client, seeded):
    # Las 5 que hablan «All» entran en todos los idiomas salvo telepatía: hace falta alguna más.
    for language in BESTIARY_FILTERS["languages"]:
        assert total(client, idioma=language) > (0 if language == "telepathy" else 5), language


def test_damage_and_conditions(client, seeded):
    assert names_en(client, vulnerabilidad="fire") == [
        "Awakened Shrub", "Awakened Tree", "Dust Mephit", "Ice Mephit", "Mummy", "Mummy Lord", "Treant",
    ]
    assert names_en(client, inmune_condicion="incapacitated") == ["Swarm of Crawling Claws"]
    assert "Lamplighter" in names_en(client, resistencia="fire", vd_max="1")


def test_saves_skills_legendary_lair_and_subtype(client, seeded):
    assert total(client, legendario="true") == 30
    assert total(client, guarida="true") == 27
    assert total(client, subtipo="Metallic") == 20
    assert total(client, salvacion="INT") == 11
    assert total(client, habilidad="STE") == 123  # 122 de la SRD + el Cenizo


def test_subtypes_are_translated(client, seeded):
    options = client.get("/bestiario/subtipos", params={"locale": "es"}).json()
    assert {"value": "Metallic", "label": "Metálico"} in options
    # Los lotes traducen «Chromatic» como «cromático» (8) y «Cromático» (12): la etiqueta es una sola, con mayúscula.
    assert [o for o in options if o["value"] == "Chromatic"] == [{"value": "Chromatic", "label": "Cromático"}]
    assert [o["label"] for o in options] == sorted(o["label"] for o in options)


@pytest.mark.parametrize(
    "params",
    [
        {"idioma": "Klingon"},
        {"movimiento": "walk"},
        {"sentido": "smell"},
        {"resistencia": "fuego"},
        {"inmune_condicion": "sleepy"},
        {"salvacion": "LCK"},
        {"habilidad": "XYZ"},
    ],
)
def test_unknown_payload_values_are_422(client, seeded, params):
    assert client.get("/bestiario", params=params).status_code == 422


@pytest.mark.parametrize("params", [{"q": "dra\x00gon"}, {"subtipo": "\x00"}])
def test_a_nul_character_is_422_not_500(client, seeded, params):
    # Postgres no acepta NUL en un `text`: sin validar, la consulta revienta con 500.
    assert client.get("/bestiario", params=params).status_code == 422


def test_a_nul_character_in_the_spell_search_is_422(client):
    assert client.get("/conjuros", params={"q": "\x00"}).status_code == 422
