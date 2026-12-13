"""Vectores de los conjuros de la SRD (`catalog/embeddings.py`)."""

import uuid

from sqlmodel import Session, select

from accounts.models import Account
from catalog.embeddings import rank_spells, refresh_spell_embeddings, spell_embedding_text
from catalog.models import Spell, SpellEmbedding
from tests.conftest import FakeEmbedder

# Ids de la SRD que no chocan con el seed (que usa los más bajos).
BASE_ID = 990_000


def make_spell(spell_id: int, name: str, description: str, owner_id: uuid.UUID | None = None) -> Spell:
    spell = Spell(
        id=spell_id if owner_id is None else None,
        owner_id=owner_id,
        level=1,
        school="evocation",
        names={"en": name},
        descriptions={"en": description},
        casting_time={},
        range={},
    )
    return spell


def test_text_is_english_and_drops_other_locales():
    spell = Spell(
        level=1,
        school="evocation",
        names={"en": "Guiding Bolt", "es": "Saeta guía"},
        descriptions={"en": "A flash of light streaks toward a creature.", "es": "Un destello…"},
        casting_time={},
        range={},
    )
    text = spell_embedding_text(spell)
    assert "name: Guiding Bolt" in text and "level: 1" in text and "A flash of light" in text
    assert "Saeta" not in text


def test_text_falls_back_to_the_first_locale_present():
    spell = Spell(
        level=0, school="evocation", names={"es": "Rayo"}, descriptions={"es": "Un rayo."}, casting_time={}, range={}
    )
    text = spell_embedding_text(spell)
    assert "name: Rayo" in text and "Un rayo." in text


def test_refresh_embeds_once_and_skips_user_cards(session: Session, embedder: FakeEmbedder):
    account = Account(user_id=uuid.uuid4())
    session.add(account)
    session.flush()
    srd = [make_spell(BASE_ID + 1, "Fire Bolt", "fire burn"), make_spell(BASE_ID + 2, "Frost", "ice cold")]
    card = make_spell(0, "Mine", "my own spell", owner_id=account.user_id)
    session.add_all([*srd, card])
    session.flush()

    assert refresh_spell_embeddings(session, embedder, [*srd, card]) == 2
    assert session.get(SpellEmbedding, BASE_ID + 1) is not None
    assert card.id is not None and session.get(SpellEmbedding, card.id) is None
    assert refresh_spell_embeddings(session, embedder, [*srd, card]) == 0
    assert len(embedder.calls) == 2


def test_rank_orders_by_closeness_and_omits_unembedded(session: Session, embedder: FakeEmbedder):
    stars_sky_map = make_spell(BASE_ID + 11, "Map", "stars sky map")
    stars_night = make_spell(BASE_ID + 12, "Night", "stars night")
    fire_burn = make_spell(BASE_ID + 13, "Fire", "fire burn")
    unembedded = make_spell(BASE_ID + 14, "Plain", "stars sky")
    session.add_all([stars_sky_map, stars_night, fire_burn, unembedded])
    session.flush()
    refresh_spell_embeddings(session, embedder, [stars_sky_map, stars_night, fire_burn])

    query = embedder.embed(["stars sky"])[0]
    ids = [BASE_ID + n for n in (14, 13, 12, 11)]
    assert rank_spells(session, query, ids) == [BASE_ID + 11, BASE_ID + 12, BASE_ID + 13]
    assert rank_spells(session, query, []) == []


def test_deleting_a_spell_deletes_its_vector(session: Session, embedder: FakeEmbedder):
    spell = make_spell(BASE_ID + 21, "Fire Bolt", "fire burn")
    session.add(spell)
    session.flush()
    refresh_spell_embeddings(session, embedder, [spell])
    assert session.get(SpellEmbedding, BASE_ID + 21) is not None

    session.delete(spell)
    session.flush()
    session.expire_all()
    assert session.exec(select(SpellEmbedding).where(SpellEmbedding.spell_id == BASE_ID + 21)).first() is None
