"""Rutas `/personajes` contra la branch `test` de Neon. Sin `TEST_DATABASE_URL`, se saltean."""

import uuid
from datetime import datetime


def _create(client, payload, locale="es"):
    response = client.post("/personajes", json={"payload": payload, "locale": locale})
    assert response.status_code == 201, response.text
    return response.json()


def test_create_returns_derived_columns(client, valid_payload):
    body = _create(client, valid_payload)
    assert body["name"] == "Brunilda Martillo"
    assert body["species"] == "dwarf"
    assert body["class_ids"] == ["fighter"]
    assert body["level"] == 3
    assert body["locale"] == "es"
    assert body["payload"] == valid_payload
    uuid.UUID(body["id"])


def test_create_rejects_payload_outside_schema(client, valid_payload):
    valid_payload["abilities"]["STR"] = 40
    response = client.post("/personajes", json={"payload": valid_payload, "locale": "es"})
    assert response.status_code == 422
    assert "abilities/STR" in response.text


def test_create_requires_known_locale(client, valid_payload):
    response = client.post("/personajes", json={"payload": valid_payload, "locale": "fr"})
    assert response.status_code == 422


def test_list_filters_by_name_class_and_species(client, valid_payload):
    _create(client, valid_payload)
    multiclass = {**valid_payload, "name": "Ilsa Brumaverde", "species": "elf",
                  "cls": [{"id": "wizard", "lvl": 5}, {"id": "rogue", "lvl": 2}]}
    multiclass.pop("lvl")
    _create(client, multiclass, locale="en")

    def names(**params):
        response = client.get("/personajes", params=params)
        assert response.status_code == 200
        return [c["name"] for c in response.json()]

    # De más nuevo a más viejo.
    assert names() == ["Ilsa Brumaverde", "Brunilda Martillo"]
    assert names(cls="rogue") == ["Ilsa Brumaverde"]
    assert names(name="MARTI") == ["Brunilda Martillo"]
    assert names(species="elf") == ["Ilsa Brumaverde"]
    # Los comodines del usuario se buscan literales.
    assert names(name="%") == []
    assert names(limit=1, offset=1) == ["Brunilda Martillo"]
    # La lista no trae el payload.
    assert "payload" not in client.get("/personajes").json()[0]


def test_read_returns_payload_or_404(client, valid_payload):
    created = _create(client, valid_payload)
    response = client.get(f"/personajes/{created['id']}")
    assert response.status_code == 200
    assert response.json()["payload"] == valid_payload
    assert client.get(f"/personajes/{uuid.uuid4()}").status_code == 404


def test_replace_recomputes_columns(client, valid_payload):
    created = _create(client, valid_payload)
    valid_payload.pop("lvl")
    valid_payload["cls"] = [{"id": "fighter", "lvl": 3}, {"id": "paladin", "lvl": 2}]
    response = client.put(f"/personajes/{created['id']}", json={"payload": valid_payload, "locale": "pt"})
    assert response.status_code == 200
    body = response.json()
    assert body["class_ids"] == ["fighter", "paladin"]
    assert body["level"] == 5
    assert body["locale"] == "pt"
    assert body["created_at"] == created["created_at"]
    assert datetime.fromisoformat(body["updated_at"]) > datetime.fromisoformat(created["updated_at"])


def test_replace_missing_character_is_404(client, valid_payload):
    response = client.put(f"/personajes/{uuid.uuid4()}", json={"payload": valid_payload, "locale": "es"})
    assert response.status_code == 404


def test_delete_then_read_is_404(client, valid_payload):
    created = _create(client, valid_payload)
    assert client.delete(f"/personajes/{created['id']}").status_code == 204
    assert client.get(f"/personajes/{created['id']}").status_code == 404
    assert client.delete(f"/personajes/{created['id']}").status_code == 404


def test_other_users_characters_are_invisible(client, valid_payload, login_as):
    created = _create(client, valid_payload)
    login_as()  # otro usuario
    # 404 y no 403: no se puede averiguar qué ids existen.
    assert client.get(f"/personajes/{created['id']}").status_code == 404
    assert client.put(f"/personajes/{created['id']}", json={"payload": valid_payload, "locale": "es"}).status_code == 404
    assert client.delete(f"/personajes/{created['id']}").status_code == 404
    assert client.get("/personajes").json() == []


def test_owner_still_sees_it_after_another_user_tried(client, valid_payload, login_as, current_user):
    owner = current_user["user"]
    created = _create(client, valid_payload)
    login_as()
    client.delete(f"/personajes/{created['id']}")
    login_as(owner.id)
    assert client.get(f"/personajes/{created['id']}").status_code == 200


def test_requests_without_session_are_401(client, valid_payload):
    from app import app
    from auth import get_current_user, get_token_verifier

    # Sin el usuario fijo del fixture: la dependencia real, con un verificador que no hace falta (no hay token).
    app.dependency_overrides.pop(get_current_user)
    app.dependency_overrides[get_token_verifier] = lambda: None
    assert client.get("/personajes").status_code == 401
    assert client.post("/personajes", json={"payload": valid_payload, "locale": "es"}).status_code == 401
    assert client.get(f"/personajes/{uuid.uuid4()}").status_code == 401
    assert client.put(f"/personajes/{uuid.uuid4()}", json={"payload": valid_payload, "locale": "es"}).status_code == 401
    assert client.delete(f"/personajes/{uuid.uuid4()}").status_code == 401
    assert client.post(f"/personajes/{uuid.uuid4()}/compartir").status_code == 401
    assert client.delete(f"/personajes/{uuid.uuid4()}/compartir").status_code == 401
