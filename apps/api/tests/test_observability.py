"""Trazas de LangSmith sin red: un cliente que graba lo que mandaría, con los mismos filtros que el de verdad."""

import asyncio
import base64
import json
import uuid

import httpx
import pytest
import tiktoken
from langchain_core.messages import AIMessage
from langsmith import Client, traceable
from langsmith.utils import tracing_is_enabled
from pydantic import SecretStr, ValidationError

import observability
from agents import character as character_module
from agents import routes as routes_module
from agents.character import CharacterRequest, build_character_agent, ignore_events
from characters.embeddings import OpenAIEmbedder
from observability import ai_trace, strip_binary
from portraits.provider import GeminiProvider, gemini_usage
from settings import Settings, settings
from tests.test_character import STRUCTURED, StreamingFake
from tests.test_portraits import SQUARE

USER_ID = uuid.UUID(int=7)


class RecordingClient(Client):
    """Graba las corridas en vez de mandarlas. Aplica `hide_inputs`/`hide_outputs` como el cliente real."""

    def __init__(self) -> None:
        super().__init__(
            api_key="test",
            api_url="http://127.0.0.1:9",
            auto_batch_tracing=False,
            hide_inputs=strip_binary,
            hide_outputs=strip_binary,
        )
        self.recorded: dict[str, dict] = {}

    def create_run(self, name, inputs, run_type, **kwargs) -> None:
        self.recorded[str(kwargs.get("id"))] = {
            "name": name,
            "run_type": run_type,
            "inputs": self._hide_run_inputs(inputs),
            **kwargs,
        }

    def update_run(self, run_id, **kwargs) -> None:
        if kwargs.get("outputs") is not None:
            kwargs["outputs"] = self._hide_run_outputs(kwargs["outputs"])
        self.recorded.setdefault(str(run_id), {}).update({k: v for k, v in kwargs.items() if v is not None})

    def flush(self, timeout=None) -> None:
        pass

    def named(self, name: str) -> dict:
        return next(run for run in self.recorded.values() if run.get("name") == name)


def metadata(run: dict) -> dict:
    return (run.get("extra") or {}).get("metadata") or {}


@pytest.fixture
def recorder(monkeypatch: pytest.MonkeyPatch) -> RecordingClient:
    """Traza prendida hacia el proyecto `compendios-test`, sin agente."""
    client = RecordingClient()
    monkeypatch.setattr(settings, "langsmith_tracing", True)
    monkeypatch.setattr(settings, "langsmith_api_key", SecretStr("test"))
    monkeypatch.setattr(settings, "langsmith_project", "compendios-test")
    monkeypatch.setattr(settings, "langsmith_agent_id", None)
    monkeypatch.setattr(settings, "langsmith_agent_environment", None)
    monkeypatch.setattr(observability, "langsmith_client", lambda: client)
    return client


@pytest.fixture
def agent_recorder(recorder: RecordingClient, monkeypatch: pytest.MonkeyPatch) -> RecordingClient:
    """La misma traza, pero hacia el agente `compendiosinfinitos` en `local`."""
    monkeypatch.setattr(settings, "langsmith_agent_id", "compendiosinfinitos")
    monkeypatch.setattr(settings, "langsmith_agent_environment", "local")
    return recorder


def test_strip_binary_replaces_nested_bytes():
    value = {"image": b"x" * 2048, "parts": [b"ab", {"deep": bytearray(3)}], "prompt": "hola", "n": 3}
    assert strip_binary(value) == {
        "image": "<bytes: 2.0 KB>",
        "parts": ["<bytes: 2 B>", {"deep": "<bytes: 3 B>"}],
        "prompt": "hola",
        "n": 3,
    }


def test_ai_trace_does_nothing_when_disabled():
    # `conftest.no_tracing` la deja apagada.
    with ai_trace("character_generation", user_id=USER_ID):
        assert not tracing_is_enabled()


def test_ai_trace_needs_the_key(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "langsmith_tracing", True)
    monkeypatch.setattr(settings, "langsmith_api_key", None)
    with ai_trace("portrait", user_id=USER_ID):
        assert not tracing_is_enabled()


def test_gemini_usage_counts_reasoning_as_output():
    data = {"usageMetadata": {"promptTokenCount": 300, "candidatesTokenCount": 1290, "thoughtsTokenCount": 40}}
    assert gemini_usage(data) == {
        "input_tokens": 300,
        "output_tokens": 1330,
        "total_tokens": 1630,
        "output_token_details": {"reasoning": 40},
    }
    assert gemini_usage({"candidates": []}) is None


def test_gemini_usage_splits_image_tokens():
    # LangSmith cobra los tokens de imagen de salida a otra tarifa: tienen que llegar aparte.
    data = {
        "usageMetadata": {
            "promptTokenCount": 1726,
            "candidatesTokenCount": 1180,
            "thoughtsTokenCount": 334,
            "promptTokensDetails": [{"modality": "TEXT", "tokenCount": 606}, {"modality": "IMAGE", "tokenCount": 1120}],
            "candidatesTokensDetails": [{"modality": "IMAGE", "tokenCount": 1120}, {"modality": "TEXT", "tokenCount": 60}],
        }
    }
    usage = gemini_usage(data)
    assert usage is not None
    assert usage["output_tokens"] == 1514
    assert usage["output_token_details"] == {"reasoning": 334, "image": 1120}
    assert usage["input_token_details"] == {"image": 1120}


def test_generation_is_one_trace_with_the_user(recorder: RecordingClient, monkeypatch: pytest.MonkeyPatch):
    agent = build_character_agent(StreamingFake(messages=iter([AIMessage(content=json.dumps(STRUCTURED))])))
    monkeypatch.setattr(character_module, "get_character_agent", lambda: agent)
    monkeypatch.setattr(routes_module, "class_levels", lambda payload: [])

    async def no_choices(payload, body, session):
        return payload

    monkeypatch.setattr(routes_module, "add_choices", no_choices)

    class Quota:
        plan = "free"

    class User:
        id = USER_ID

    async def generate() -> None:
        with ai_trace("character_generation", user_id=USER_ID, locale="es"):
            await routes_module.generate_steps(
                CharacterRequest(locale="es", seed=7, description="Una herrera enana"), User(), None, Quota(), ignore_events
            )

    asyncio.run(generate())

    root = recorder.named("character_generation")
    assert root.get("parent_run_id") is None
    # Solo el pedido: ni la sesión ni el cupo.
    assert list(root["inputs"]) == ["request"]
    assert root["inputs"]["request"]["description"] == "Una herrera enana"
    child = recorder.named("character")
    assert child["parent_run_id"] == root["id"]
    for run in recorder.recorded.values():
        assert run["session_name"] == "compendios-test"
        assert metadata(run)["user_id"] == str(USER_ID)
        assert metadata(run)["operation"] == "character_generation"


def test_agent_address_replaces_the_project(agent_recorder: RecordingClient):
    @traceable(name="smoke_step")
    def step(text: str) -> str:
        return text.upper()

    with ai_trace("character_generation", user_id=USER_ID):
        assert step("hola") == "HOLA"

    run = agent_recorder.named("smoke_step")
    assert run["address"] == {"kind": "AGENT", "id": "compendiosinfinitos", "environment": "LOCAL"}
    # Con agente, el proyecto de respaldo no viaja: el SDK rechaza los dos juntos.
    assert run.get("session_name") in (None, "")
    assert metadata(run)["operation"] == "character_generation"


@pytest.mark.parametrize(
    ("agent_id", "environment"),
    [("compendiosinfinitos", None), (None, "local"), ("Compendios Infinitos", "local")],
)
def test_settings_reject_half_or_invalid_agent(agent_id: str | None, environment: str | None):
    with pytest.raises(ValidationError):
        Settings(
            database_url="postgresql://ci@localhost/ci",
            langsmith_agent_id=agent_id,
            langsmith_agent_environment=environment,
        )


def test_settings_build_the_agent_address():
    configured = Settings(
        database_url="postgresql://ci@localhost/ci",
        langsmith_agent_id="compendiosinfinitos",
        langsmith_agent_environment="local",
    )
    assert configured.langsmith_address == {"kind": "AGENT", "id": "compendiosinfinitos", "environment": "LOCAL"}


def test_gemini_render_is_an_llm_run_without_bytes(recorder: RecordingClient):
    def handler(request: httpx.Request) -> httpx.Response:
        parts = [{"inlineData": {"mimeType": "image/png", "data": base64.b64encode(SQUARE).decode()}}]
        return httpx.Response(
            200,
            json={
                "candidates": [{"content": {"parts": parts}, "finishReason": "STOP"}],
                "usageMetadata": {"promptTokenCount": 560, "candidatesTokenCount": 1290, "totalTokenCount": 1850},
            },
        )

    provider = GeminiProvider("secret", "gemini-3.1-flash-lite-image", client=httpx.Client(transport=httpx.MockTransport(handler)))
    with ai_trace("portrait", user_id=USER_ID):
        assert provider.render("A dwarf smith", [("lead.png", SQUARE)]) == SQUARE

    run = recorder.named("gemini_image")
    assert run["run_type"] == "llm"
    assert run["inputs"] == {"prompt": "A dwarf smith", "references": ["lead.png"]}
    assert run["outputs"]["mime_type"] == "image/png"
    assert run["outputs"]["image"].startswith("<bytes:")
    assert "secret" not in json.dumps(run, default=str)
    meta = metadata(run)
    assert meta["ls_provider"] == "google_genai"
    assert meta["ls_model_name"] == "gemini-3.1-flash-lite-image"
    assert meta["usage_metadata"]["input_tokens"] == 560
    assert meta["usage_metadata"]["output_tokens"] == 1290


def test_embeddings_record_the_tokens_they_bill(recorder: RecordingClient):
    class FakeClient:
        def embed_documents(self, texts: list[str]) -> list[list[float]]:
            return [[0.0] for _ in texts]

    embedder = OpenAIEmbedder("text-embedding-3-small", SecretStr("secret"))
    embedder._client = FakeClient()  # type: ignore[assignment]
    texts = ["species: gnome\nclasses: wizard", "species: dwarf"]
    with ai_trace("embedding", user_id=USER_ID):
        embedder.embed(texts)

    run = recorder.named("embeddings")
    meta = metadata(run)
    assert meta["ls_model_name"] == "text-embedding-3-small"
    expected = sum(len(tiktoken.get_encoding("cl100k_base").encode(text)) for text in texts)
    assert meta["usage_metadata"] == {"input_tokens": expected, "output_tokens": 0, "total_tokens": expected}
