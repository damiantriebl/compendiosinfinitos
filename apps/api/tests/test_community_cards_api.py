"""Tarjetas publicadas para la comunidad y favoritos (`docs/specs/user-cards.md`, «Comunidad y favoritos»)."""

import pytest

from catalog.seed import seed_catalog

from test_user_cards_api import _anonymous, _create, _feat, _spell


@pytest.fixture
def seeded(session):
    return seed_catalog(session)


def _names(client, **params) -> set[str]:
    response = client.get("/conjuros", params={"locale": "es", **params})
    assert response.status_code == 200, response.text
    return {s["name"] for s in response.json()}


def test_published_card_is_readable_by_others_but_not_editable(client, seeded, login_as):
    card = _create(client, "/conjuros", _spell(published=True))
    assert card["published"] is True
    login_as()
    detail = client.get(f"/conjuros/{card['id']}")
    assert detail.status_code == 200
    assert detail.json()["mine"] is False
    assert client.put(f"/conjuros/{card['id']}", json=_spell(name="Robada")).status_code == 404
    assert client.delete(f"/conjuros/{card['id']}").status_code == 404


def test_origin_filters(client, seeded, login_as):
    author = login_as()
    _create(client, "/conjuros", _spell(name="Bola pública", published=True))
    _create(client, "/conjuros", _spell(name="Bola privada"))
    login_as()
    _create(client, "/conjuros", _spell(name="Bola mía"))

    assert _names(client, q="bola") == {"Bola de fuego", "Bola de fuego de explosión retardada", "Bola mía"}
    assert _names(client, q="bola", origen="srd") == {"Bola de fuego", "Bola de fuego de explosión retardada"}
    assert _names(client, q="bola", origen="comunidad") == {"Bola pública"}
    assert _names(client, q="bola", origen="mios") == {"Bola mía"}
    assert _names(client, q="bola", origen="todos") == {
        "Bola de fuego", "Bola de fuego de explosión retardada", "Bola pública", "Bola mía"
    }
    login_as(author.id)
    assert _names(client, q="bola", origen="mios") == {"Bola pública", "Bola privada"}


def test_favorites_count_and_filter(client, seeded, login_as):
    card = _create(client, "/conjuros", _spell(name="Bola pública", published=True))
    assert client.put(f"/conjuros/{card['id']}/favorito").status_code == 204
    # Repetirlo no suma otra estrella.
    assert client.put(f"/conjuros/{card['id']}/favorito").status_code == 204
    login_as()
    assert client.put(f"/conjuros/{card['id']}/favorito").status_code == 204
    assert client.put("/conjuros/21/favorito").status_code == 204

    summary = next(s for s in client.get("/conjuros", params={"origen": "comunidad"}).json() if s["id"] == card["id"])
    assert summary["favorites"] == 2
    assert summary["favorite"] is True
    assert _names(client, origen="favoritos") == {"Bola pública", "Bola de fuego"}

    assert client.delete("/conjuros/21/favorito").status_code == 204
    assert _names(client, origen="favoritos") == {"Bola pública"}


def test_unpublishing_hides_the_card_even_from_who_starred_it(client, seeded, login_as):
    author = login_as()
    card = _create(client, "/conjuros", _spell(name="Bola pública", published=True))
    login_as()
    client.put(f"/conjuros/{card['id']}/favorito")
    login_as(author.id)
    assert client.put(f"/conjuros/{card['id']}", json=_spell(name="Bola pública")).json()["published"] is False
    login_as()
    assert client.get(f"/conjuros/{card['id']}").status_code == 404
    assert _names(client, origen="favoritos") == set()


def test_private_cards_cannot_be_starred_by_others(client, seeded, login_as):
    card = _create(client, "/conjuros", _spell())
    login_as()
    assert client.put(f"/conjuros/{card['id']}/favorito").status_code == 404


def test_without_session_only_srd_and_community(client, seeded):
    _create(client, "/conjuros", _spell(name="Bola pública", published=True))
    _anonymous()
    assert _names(client, q="bola", origen="comunidad") == {"Bola pública"}
    assert _names(client, origen="mios") == set()
    assert _names(client, origen="favoritos") == set()
    assert client.put("/conjuros/21/favorito").status_code == 401


def test_feats_have_the_same_community_rules(client, seeded, login_as):
    card = _create(client, "/dotes", _feat(published=True))
    login_as()
    assert client.get(f"/dotes/{card['id']}").status_code == 200
    assert client.put(f"/dotes/{card['id']}/favorito").status_code == 204
    starred = client.get("/dotes", params={"origen": "favoritos"}).json()
    assert [(f["id"], f["favorites"], f["favorite"]) for f in starred] == [(card["id"], 1, True)]
