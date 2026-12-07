"""El segundo paso (conjuros y dotes) sin base ni red: candidatos del seed y modelo falso."""

import asyncio
import json
from pathlib import Path

import pytest
from langchain_core.language_models.fake_chat_models import FakeListChatModel

import agents.choices
from agents.character import CharacterRequest
from agents.choices import add_choices, build_choices_agent, build_slots, choices_schema, class_levels, pick
from catalog.models import Feat, Spell
from payloads import validation_errors

SEEDS = Path(__file__).parents[1] / "seeds"
FEATS = [Feat(**row) for row in json.loads((SEEDS / "feats.json").read_text(encoding="utf-8"))]


# Catálogo sintético: el del seed es tan chico que casi todo se toma entero sin preguntar.
LEVELS = [0] * 6 + [1] * 5 + [2] * 5 + [3] * 5


def spells_of(class_id: str) -> list[Spell]:
    return [
        Spell(id=100 + i, level=level, school="evocation", names={"es": f"Conjuro {i}"}, descriptions={},
              casting_time={}, range={})
        for i, level in enumerate(LEVELS)
    ]


def payload(**changes) -> dict:
    base = {
        "v": 1,
        "name": "Brunilda",
        "species": "dwarf",
        "cls": "wizard",
        "lvl": 5,
        "bg": "sage",
        "abilities": {"STR": 8, "DEX": 12, "CON": 14, "INT": 16, "WIS": 11, "CHA": 10},
    }
    return base | changes


def slots_for(data: dict, sheet: dict | None = None):
    spells = {class_id: spells_of(class_id) for class_id, _, _ in class_levels(data)}
    fixed, slots = build_slots(data, spells, FEATS, "es", sheet)
    return fixed, {slot.key: slot for slot in slots}


def option_ids(slot) -> list[int]:
    return [option_id for option_id, _ in slot.options]


class FakeAgent:
    def __init__(self, chosen):
        self.chosen = chosen
        self.messages = []

    async def ainvoke(self, state, **kwargs):
        self.messages.append(state["messages"][0]["content"])
        return {"structured_response": self.chosen}


@pytest.fixture(autouse=True)
def candidates(monkeypatch):
    def load(session, class_ids):
        return {class_id: spells_of(class_id) for class_id in class_ids}, FEATS

    monkeypatch.setattr(agents.choices, "load_candidates", load)


def run(data: dict, agent=None, **request) -> dict:
    return asyncio.run(add_choices(data, CharacterRequest(locale="es", **request), session=None, agent=agent))


def test_class_levels():
    assert class_levels({"cls": "wizard"}) == [("wizard", 1, None)]
    assert class_levels({"cls": "civilian"}) == []
    multiclass = {"cls": [{"id": "fighter", "lvl": 7, "sub": "champion"}, {"id": "cleric", "lvl": 2}]}
    assert class_levels(multiclass) == [("fighter", 7, "champion"), ("cleric", 2, None)]


def test_wizard_slots_follow_level_and_list():
    fixed, slots = slots_for(payload())
    assert fixed["feats"] == [2]
    assert set(slots) == {"cantrips_wizard", "spells_wizard"}
    by_id = {s.id: s for s in spells_of("wizard")}
    assert all(by_id[i].level == 0 for i in option_ids(slots["cantrips_wizard"]))
    assert all(1 <= by_id[i].level <= 3 for i in option_ids(slots["spells_wizard"]))
    assert slots["cantrips_wizard"].count == 4
    assert slots["spells_wizard"].count == 9


def test_short_lists_are_taken_whole_without_asking():
    few = spells_of("wizard")[:3]
    fixed, slots = build_slots(payload(lvl=1), {"wizard": few}, FEATS, "es", None)
    assert fixed["spells"] == [s.id for s in few]
    assert slots == []


def test_ability_score_improvement_is_never_offered():
    fixed, slots = slots_for(payload())
    assert 5 not in fixed["feats"]
    assert "general" not in slots


def test_grappler_needs_strength_or_dexterity():
    weak = payload(abilities={"STR": 8, "DEX": 12, "CON": 14, "INT": 16, "WIS": 11, "CHA": 10})
    strong = payload(abilities={"STR": 8, "DEX": 13, "CON": 14, "INT": 16, "WIS": 11, "CHA": 10})
    assert 6 not in slots_for(weak)[0]["feats"]
    # Una sola general posible: se toma sin preguntar.
    assert 6 in slots_for(strong)[0]["feats"]


def test_origin_feats_for_humans_and_free_backgrounds():
    fixed, slots = slots_for(payload(species="human", bg="soldier", cls="rogue", lvl=1))
    assert fixed["feats"] == [3]
    assert slots["origin"].count == 1
    assert 3 not in option_ids(slots["origin"])
    fixed, slots = slots_for(payload(species="human", bg="Pescador", cls="rogue", lvl=1))
    assert fixed["feats"] == []
    assert slots["origin"].count == 2


def test_civilians_get_nothing():
    fixed, slots = slots_for(payload(cls="civilian", species="human"))
    assert fixed == {"spells": [], "feats": []}
    assert slots == {}


def test_content_already_on_the_sheet_is_not_generated():
    fixed, slots = slots_for(payload(), {"cantrips_and_spells.1.name": "Luz"})
    assert slots == {}
    assert fixed["feats"] == [2]
    fixed, slots = slots_for(payload(), {"feats": "Alerta"})
    assert fixed["feats"] == []
    assert set(slots) == {"cantrips_wizard", "spells_wizard"}


def test_pick_keeps_only_valid_ids():
    slot = slots_for(payload())[1]["spells_wizard"]
    first, second = option_ids(slot)[:2]
    assert pick([999, first, first, True, "3", second], slot) == [first, second]
    assert pick(option_ids(slot) * 3, slot) == option_ids(slot)[: slot.count]
    assert pick(None, slot) == []


def test_schema_is_strict():
    slots = list(slots_for(payload())[1].values())
    schema = choices_schema(slots)
    assert schema["title"] == "Choices"
    assert schema["additionalProperties"] is False
    assert schema["required"] == [slot.key for slot in slots]
    for slot in slots:
        assert schema["properties"][slot.key]["items"] == {"type": "integer", "enum": option_ids(slot)}


def test_agent_builds_with_a_fake_model():
    schema = choices_schema(list(slots_for(payload())[1].values()))
    assert build_choices_agent(schema, FakeListChatModel(responses=["{}"]))


def test_add_choices_merges_fixed_and_picked():
    data = payload()
    _, slots = slots_for(data)
    chosen = {key: option_ids(slot)[: slot.count] for key, slot in slots.items()}
    agent = FakeAgent(chosen)
    result = run(data, agent)
    assert "spells" not in data
    assert result["feats"] == [2]
    assert set(result["spells"]) == set(chosen["cantrips_wizard"]) | set(chosen["spells_wizard"])
    assert not validation_errors("character", result)
    assert "Brunilda" in agent.messages[0]


def test_nothing_to_choose_skips_the_model():
    agent = FakeAgent({})
    result = run(payload(cls="rogue", lvl=1, bg="criminal"), agent)
    assert result["feats"] == [1]
    assert "spells" not in result
    assert agent.messages == []


def test_missing_response_raises():
    with pytest.raises(RuntimeError):
        run(payload(), FakeAgent(None))
