"""Rutas `/bestiario` contra la branch `test`: el listado con filtros, orden y páginas, y la lectura de una criatura.

Cada test carga el seed (las 330 criaturas de la SRD más la Farolera y el Cenizo) y lo deshace al terminar.
"""

import pytest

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
