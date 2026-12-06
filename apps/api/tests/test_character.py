"""El generador sin red: proyección del esquema, tiradas, validación y reintentos, con un agente falso."""

import asyncio

import pytest
from langchain_core.exceptions import ModelRefusalError
from langchain_core.language_models.fake_chat_models import FakeListChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from agents.character import (
    LLM_OMIT,
    LLM_REQUIRE,
    CharacterGenerationError,
    CharacterRequest,
    assign_rolls,
    build_character_agent,
    build_payload,
    generate_character,
    roll_scores,
)
from agents.models import drop_commentary
from agents.schemas import llm_schema

STRUCTURED = {
    "name": "Brunilda",
    "species": "dwarf",
    "cls": "fighter",
    "lvl": 3,
    "sub": None,
    "abilities": {"STR": 16, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8},
}


class FakeAgent:
    """Devuelve (o tira) lo que le pasen, en orden."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.calls = 0

    async def ainvoke(self, *args, **kwargs):
        self.calls += 1
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return {"structured_response": outcome}


def run(agent) -> dict:
    return asyncio.run(generate_character(CharacterRequest(locale="es", seed=7), agent=agent))


def _objects(node):
    if isinstance(node, dict):
        if "properties" in node:
            yield node
        for child in node.values():
            yield from _objects(child)
    elif isinstance(node, list):
        for child in node:
            yield from _objects(child)


def test_llm_schema_is_strict():
    schema = llm_schema("character", omit=LLM_OMIT, require=LLM_REQUIRE)
    assert schema["title"] == "Character"
    assert not set(LLM_OMIT) & set(schema["properties"])
    for node in _objects(schema):
        assert set(node["required"]) == set(node["properties"])
        assert node["additionalProperties"] is False
    assert "minimum" not in str(schema) and "pattern" not in str(schema)
    # La clase solo puede salir de la tabla.
    assert "homebrew" not in str(schema["properties"]["cls"]).lower()


def test_agent_builds_with_a_fake_model():
    assert build_character_agent(FakeListChatModel(responses=["{}"])) is not None


def test_rolls_are_reproducible_and_follow_the_model_order():
    assert roll_scores(7, "fighter") == roll_scores(7, "fighter")
    assigned = assign_rolls([8, 18, 10, 12, 14, 9], STRUCTURED["abilities"])
    assert assigned["STR"] == 18 and assigned["CHA"] == 8


def test_build_payload_drops_nulls_and_adds_version():
    payload = build_payload(STRUCTURED, 7)
    assert payload["v"] == 1
    assert "sub" not in payload


def test_out_of_range_is_rejected():
    with pytest.raises(CharacterGenerationError):
        build_payload({**STRUCTURED, "lvl": 25}, 7)


def test_invalid_answer_is_retried_once():
    agent = FakeAgent({**STRUCTURED, "lvl": 25}, STRUCTURED)
    assert run(agent)["name"] == "Brunilda"
    assert agent.calls == 2


def test_two_invalid_answers_fail():
    agent = FakeAgent(None, None)
    with pytest.raises(CharacterGenerationError):
        run(agent)
    assert agent.calls == 2


def test_refusal_is_not_retried():
    agent = FakeAgent(ModelRefusalError("no"))
    with pytest.raises(CharacterGenerationError):
        run(agent)
    assert agent.calls == 1


def test_commentary_blocks_are_removed():
    message = AIMessage(content=[{"type": "text", "text": "notas", "phase": "commentary"}, {"type": "text", "text": "{}"}])
    result = drop_commentary(ChatResult(generations=[ChatGeneration(message=message)]))
    assert result.generations[0].message.content == [{"type": "text", "text": "{}"}]
