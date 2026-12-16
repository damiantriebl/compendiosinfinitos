"""«Personajes parecidos»: vectores al guardar, `GET /personajes/{id}/parecidos` y publicar.

Los vectores salen de `FakeEmbedder` (`conftest.py`): una bolsa de palabras, así que dos personajes con la misma
especie, clase e historia quedan más cerca que uno distinto. Sin `TEST_DATABASE_URL`, los tests con base se saltean.
"""

from sqlmodel import select

from characters.embeddings import embedding_text
from embedder import content_hash
from characters.models import CharacterEmbedding

STARGAZER = "Estudia las estrellas en una torre del bosque y escribe mapas del cielo."


def _payload(name, species="elf", cls="wizard", story=STARGAZER, **extra):
    return {
        "v": 1,
        "name": name,
        "species": species,
        "cls": cls,
        "lvl": 3,
        "abilities": {"STR": 8, "DEX": 14, "CON": 12, "INT": 16, "WIS": 13, "CHA": 10},
        "story": story,
        **extra,
    }


def _create(client, payload):
    response = client.post("/personajes", json={"payload": payload, "locale": "es"})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _similar(client, character_id, **params):
    response = client.get(f"/personajes/{character_id}/parecidos", params=params)
    assert response.status_code == 200, response.text
    return response.json()


# --- El texto que se embebe (sin base) ---


def test_embedding_text_keeps_concept_and_drops_name_and_gear():
    payload = _payload(
        "Ilsa", sub="evoker", bg="sage", align="CG", look="Pelo plateado.",
        traits=[{"name": "Curiosa"}], items=["Bastón +1"], chronicle="Una crónica larga.",
    )
    text = embedding_text(payload)
    for expected in ("species: elf", "classes: wizard", "subclasses: evoker", "background: sage", "alignment: CG",
                     "traits: Curiosa", "appearance: Pelo plateado.", "story: Estudia las estrellas"):
        assert expected in text
    for dropped in ("Ilsa", "Bastón", "crónica"):
        assert dropped not in text


def test_changing_gear_keeps_the_hash():
    before = _payload("Ilsa")
    after = {**before, "items": ["Anillo de protección"], "abilities": {**before["abilities"], "STR": 10}}
    assert content_hash(embedding_text(before)) == content_hash(embedding_text(after))


def test_multiclass_lists_every_class_and_subclass():
    payload = _payload("Ilsa", cls=[{"id": "wizard", "lvl": 5, "sub": "evoker"}, {"id": "rogue", "lvl": 2}])
    payload.pop("lvl")
    text = embedding_text(payload)
    assert "classes: wizard, rogue" in text
    assert "subclasses: evoker" in text


# --- Vectores al guardar ---


def test_saving_stores_the_vector_once(client, session, embedder):
    character_id = _create(client, _payload("Ilsa"))
    row = session.get(CharacterEmbedding, character_id)
    assert row is not None and row.model == "fake-embedding" and len(row.embedding) == 1536
    assert len(embedder.calls) == 1

    # Mismo texto (cambia solo el nombre): no se vuelve a pedir.
    client.put(f"/personajes/{character_id}", json={"payload": _payload("Ilsa la Sabia"), "locale": "es"})
    assert len(embedder.calls) == 1

    # Otra historia: sí.
    client.put(f"/personajes/{character_id}", json={"payload": _payload("Ilsa", story="Pirata."), "locale": "es"})
    assert len(embedder.calls) == 2


def test_deleting_the_character_deletes_its_vector(client, session):
    character_id = _create(client, _payload("Ilsa"))
    assert client.delete(f"/personajes/{character_id}").status_code == 204
    session.expire_all()
    assert session.get(CharacterEmbedding, character_id) is None


# --- Parecidos ---


def test_similar_are_ordered_by_closeness_and_skip_itself(client):
    source = _create(client, _payload("Ilsa"))
    _create(client, _payload("Brunilda", species="dwarf", cls="fighter", story="Herrera de la montaña, bebe cerveza."))
    _create(client, _payload("Lirien"))  # Misma especie, clase e historia: el más cercano.

    similar = _similar(client, source)
    assert [c["name"] for c in similar] == ["Lirien", "Brunilda"]
    assert similar[0]["similarity"] > similar[1]["similarity"]
    assert similar[0]["mine"] is True and similar[0]["id"] and similar[0]["share_token"] is None
    assert len(_similar(client, source, limite=1)) == 1


def test_others_characters_appear_only_when_published(client, login_as, current_user):
    me = current_user["user"]
    source = _create(client, _payload("Ilsa"))

    other = login_as()
    theirs = _create(client, _payload("Lirien"))
    login_as(me.id)
    # Privado: no aparece.
    assert _similar(client, source) == []

    login_as(other.id)
    token = client.post(f"/personajes/{theirs}/publicar").json()["share_token"]
    login_as(me.id)
    [suggestion] = _similar(client, source)
    # Ajeno: sin id ni dueño, con el link compartido.
    assert suggestion == {**suggestion, "id": None, "mine": False, "share_token": token, "name": "Lirien"}

    # Dejar de compartir también despublica.
    login_as(other.id)
    assert client.delete(f"/personajes/{theirs}/compartir").status_code == 204
    assert client.get(f"/personajes/{theirs}").json()["published"] is False
    login_as(me.id)
    assert _similar(client, source) == []


def test_unpublishing_keeps_the_share_link(client):
    character_id = _create(client, _payload("Ilsa"))
    token = client.post(f"/personajes/{character_id}/publicar").json()["share_token"]
    # Publicar de nuevo conserva el link.
    assert client.post(f"/personajes/{character_id}/publicar").json()["share_token"] == token
    assert client.delete(f"/personajes/{character_id}/publicar").status_code == 204
    body = client.get(f"/personajes/{character_id}").json()
    assert body["published"] is False and body["share_token"] == token


def test_without_vector_returns_empty_and_computes_it(client, session, embedder):
    source = _create(client, _payload("Ilsa"))
    _create(client, _payload("Lirien"))
    # Como un personaje guardado antes de los vectores.
    session.delete(session.exec(select(CharacterEmbedding).where(CharacterEmbedding.character_id == source)).one())
    session.commit()

    assert _similar(client, source) == []
    # La tarea de fondo lo calculó: la próxima vez hay sugerencias.
    assert [c["name"] for c in _similar(client, source)] == ["Lirien"]


def test_similar_of_someone_elses_character_is_404(client, login_as):
    theirs = _create(client, _payload("Ilsa"))
    login_as()
    assert client.get(f"/personajes/{theirs}/parecidos").status_code == 404


def test_library_marks_published_characters(client):
    character_id = _create(client, _payload("Ilsa"))
    client.post(f"/personajes/{character_id}/publicar")
    [item] = [i for i in client.get("/biblioteca").json() if i["id"] == character_id]
    assert item["published"] is True and item["shared"] is True
