"""El generador sin red: proyección del esquema, tiradas, validación y reintentos, con un agente falso."""

import asyncio
import json

import pytest
from langchain_core.exceptions import ModelRefusalError
from langchain_core.language_models.fake_chat_models import FakeListChatModel, GenericFakeChatModel
from langchain_core.messages import AIMessage, AIMessageChunk
from langchain_core.outputs import ChatGeneration, ChatGenerationChunk, ChatResult
from langchain_openai import ChatOpenAI

from agents.character import (
    LLM_OMIT,
    LLM_ORDER,
    LLM_REQUIRE,
    CharacterGenerationError,
    CharacterRequest,
    assign_rolls,
    build_character_agent,
    build_payload,
    generate_character,
    preview_payload,
    roll_scores,
)
from agents.models import FinalAnswerChatOpenAI, drop_commentary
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
    """Devuelve (o tira) lo que le pasen, en orden, como el último estado del stream."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.calls = 0

    async def astream(self, *args, **kwargs):
        self.calls += 1
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        yield "values", {"structured_response": outcome}


class StreamingFake(GenericFakeChatModel):
    """Modelo falso que escribe la respuesta de a pedazos. `ProviderStrategy` necesita `bind_tools`."""

    def bind_tools(self, tools, **kwargs):
        return self


def run(agent) -> dict:
    return asyncio.run(generate_character(CharacterRequest(locale="es", seed=7), agent=agent))


def run_streaming(answer: dict, request: CharacterRequest) -> tuple[dict, list[tuple[str, dict]]]:
    events: list[tuple[str, dict]] = []

    async def collect(kind: str, data: dict) -> None:
        events.append((kind, data))

    agent = build_character_agent(StreamingFake(messages=iter([AIMessage(content=json.dumps(answer))])))
    payload = asyncio.run(generate_character(request, agent=agent, on_event=collect))
    return payload, events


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


def test_llm_schema_puts_who_they_are_first():
    # El modelo escribe en el orden del esquema: la hoja se llena de arriba a abajo y la clase llega antes que las
    # puntuaciones, así las tiradas se pueden mostrar mientras se escribe.
    schema = llm_schema("character", omit=LLM_OMIT, require=LLM_REQUIRE, order=LLM_ORDER)
    assert list(schema["properties"])[: len(LLM_ORDER)] == list(LLM_ORDER)
    assert set(schema["properties"]) == set(llm_schema("character", omit=LLM_OMIT, require=LLM_REQUIRE)["properties"])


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


def test_the_sheet_is_previewed_while_the_model_writes():
    payload, events = run_streaming(STRUCTURED, CharacterRequest(locale="es", seed=7))
    kinds = [kind for kind, _ in events]
    assert kinds[:2] == ["stage", "stage"]
    assert [data["stage"] for _, data in events[:2]] == ["thinking", "writing"]
    previews = [data["payload"] for kind, data in events if kind == "partial"]
    # Primero quién es; las puntuaciones, después.
    assert previews[0]["name"].startswith("Brun") and "abilities" not in previews[0]
    assert all(preview["v"] == 1 for preview in previews)
    assert payload["name"] == "Brunilda"


def test_the_preview_rolls_the_same_dice_as_the_final_sheet_even_without_a_seed():
    payload, events = run_streaming(STRUCTURED, CharacterRequest(locale="es"))
    shown = [data["payload"]["abilities"] for kind, data in events if kind == "partial" and "abilities" in data["payload"]]
    assert shown and shown[-1] == payload["abilities"]


def test_preview_payload_drops_nulls_and_rolls_once_the_class_is_known():
    preview = preview_payload({"name": "A", "sub": None, "cls": "fighter", "abilities": STRUCTURED["abilities"]}, 7)
    assert preview["v"] == 1 and "sub" not in preview
    assert preview["abilities"] == build_payload(STRUCTURED, 7)["abilities"]


def test_commentary_blocks_are_removed():
    message = AIMessage(content=[{"type": "text", "text": "notas", "phase": "commentary"}, {"type": "text", "text": "{}"}])
    result = drop_commentary(ChatResult(generations=[ChatGeneration(message=message)]))
    assert result.generations[0].message.content == [{"type": "text", "text": "{}"}]


def test_streamed_commentary_is_dropped(monkeypatch):
    # Al hacer streaming, LangChain usa `_astream` y no `_agenerate`. La fase llega solo en el primer bloque de cada
    # ítem; los deltas siguientes traen nada más que el `index`.
    chunks = [
        [{"type": "text", "text": "", "phase": "commentary", "index": 0}],
        [{"type": "text", "text": "notas internas", "index": 0}],
        [{"type": "text", "text": "", "phase": "final_answer", "index": 1}],
        [{"type": "text", "text": '{"a":', "index": 1}],
        [{"type": "text", "text": " 1}", "index": 1}],
    ]

    async def fake_astream(self, *args, **kwargs):
        for content in chunks:
            yield ChatGenerationChunk(message=AIMessageChunk(content=content))

    monkeypatch.setattr(ChatOpenAI, "_astream", fake_astream)
    model = FinalAnswerChatOpenAI(model="gpt-6-luna", api_key="test", use_responses_api=True)

    async def collect() -> list:
        return [chunk async for chunk in model.astream("hola")]

    streamed = asyncio.run(collect())
    text = "".join(
        block["text"] for chunk in streamed for block in chunk.content if isinstance(block, dict) and "text" in block
    )
    assert text == '{"a": 1}'
