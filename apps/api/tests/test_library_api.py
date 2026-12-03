"""Rutas `/biblioteca`, `/personajes/{id}/compartir` y `/compartidos/{token}` contra la branch `test` de Neon."""

import uuid
from datetime import UTC, datetime

from characters.models import Character


def _create(client, payload, name=None):
    body = {**payload, "name": name} if name else payload
    response = client.post("/personajes", json={"payload": body, "locale": "es"})
    assert response.status_code == 201, response.text
    return response.json()


def _share(client, character_id):
    response = client.post(f"/personajes/{character_id}/compartir")
    assert response.status_code == 200, response.text
    return response.json()["share_token"]


def test_library_lists_own_creations_by_last_update(client, valid_payload):
    first = _create(client, valid_payload, "Primera")
    _create(client, valid_payload, "Segunda")
    # Editar la primera la vuelve la más reciente.
    client.put(f"/personajes/{first['id']}", json={"payload": {**valid_payload, "name": "Primera"}, "locale": "es"})

    items = client.get("/biblioteca").json()
    assert [i["title"] for i in items] == ["Primera", "Segunda"]
    assert items[0] == {
        **items[0],
        "kind": "character",
        "id": first["id"],
        "details": {"species": "dwarf", "class_ids": ["fighter"], "level": 3},
        "shared": False,
    }
    assert [i["title"] for i in client.get("/biblioteca", params={"limit": 1, "offset": 1}).json()] == ["Segunda"]
    assert len(client.get("/biblioteca", params={"kind": "character"}).json()) == 2
    assert client.get("/biblioteca", params={"kind": "dragon"}).status_code == 422


def test_library_hides_other_users_creations(client, valid_payload, login_as):
    _create(client, valid_payload)
    login_as()
    assert client.get("/biblioteca").json() == []


def test_share_is_idempotent_and_marks_item_shared(client, valid_payload):
    created = _create(client, valid_payload)
    token = _share(client, created["id"])
    assert len(token) >= 20
    assert _share(client, created["id"]) == token
    assert client.get("/biblioteca").json()[0]["shared"] is True
    assert client.get("/personajes").json()[0]["shared"] is True
    assert client.get(f"/personajes/{created['id']}").json()["share_token"] == token


def test_shared_link_is_public_and_hides_owner(client, valid_payload):
    from app import app
    from auth import get_current_user, get_token_verifier

    created = _create(client, valid_payload)
    token = _share(client, created["id"])

    # Sin sesión: la dependencia real de auth, sin token.
    app.dependency_overrides.pop(get_current_user)
    app.dependency_overrides[get_token_verifier] = lambda: None
    response = client.get(f"/compartidos/{token}")
    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "character"
    assert body["title"] == "Brunilda Martillo"
    assert body["payload"] == valid_payload
    assert "id" not in body and "owner_id" not in body
    # La biblioteca sí pide sesión.
    assert client.get("/biblioteca").status_code == 401


def test_unshare_revokes_link_and_resharing_makes_a_new_one(client, valid_payload):
    created = _create(client, valid_payload)
    token = _share(client, created["id"])
    assert client.delete(f"/personajes/{created['id']}/compartir").status_code == 204
    assert client.get(f"/compartidos/{token}").status_code == 404
    assert client.get("/biblioteca").json()[0]["shared"] is False
    assert _share(client, created["id"]) != token


def test_unknown_token_is_404(client):
    assert client.get("/compartidos/no-existe-este-token").status_code == 404


def test_other_users_cannot_share_or_unshare(client, valid_payload, login_as):
    created = _create(client, valid_payload)
    login_as()
    assert client.post(f"/personajes/{created['id']}/compartir").status_code == 404
    assert client.delete(f"/personajes/{created['id']}/compartir").status_code == 404
    assert client.post(f"/personajes/{uuid.uuid4()}/compartir").status_code == 404


def test_deleting_a_shared_character_kills_the_link(client, valid_payload):
    created = _create(client, valid_payload)
    token = _share(client, created["id"])
    client.delete(f"/personajes/{created['id']}")
    assert client.get(f"/compartidos/{token}").status_code == 404


def test_library_pages_are_stable_when_updated_at_ties(client, session, valid_payload):
    """Con `updated_at` iguales, el desempate por `id` de la base y el de la mezcla tienen que coincidir: si no, una
    página repite o saltea creaciones."""
    ids = [_create(client, valid_payload, f"Gemelo {i}")["id"] for i in range(5)]
    same = datetime(2026, 1, 1, tzinfo=UTC)
    for character_id in ids:
        character = session.get(Character, uuid.UUID(character_id))
        character.updated_at = same
        session.add(character)
    session.flush()

    pages = [client.get("/biblioteca", params={"limit": 2, "offset": offset}).json() for offset in (0, 2, 4)]
    seen = [item["id"] for page in pages for item in page]
    assert sorted(seen) == sorted(ids)
    assert seen == sorted(ids, reverse=True)
