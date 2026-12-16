"""Fixtures. Los tests con base usan la branch `test` de Neon (`TEST_DATABASE_URL`) y deshacen todo al terminar."""

import hashlib
import os
import uuid
from collections.abc import Callable, Iterator
from contextlib import nullcontext
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, pool
from sqlmodel import Session

API_DIR = Path(__file__).resolve().parent.parent


def _test_database_url() -> str | None:
    url = os.environ.get("TEST_DATABASE_URL") or dotenv_values(API_DIR / ".env").get("TEST_DATABASE_URL")
    if not url:
        return None
    return "postgresql+psycopg://" + url.split("://", 1)[1]


# `settings` exige DATABASE_URL al importarse, y casi todo el código lo importa. Si el entorno no la trae, se fija a
# TEST_DATABASE_URL cuando la hay (así `db.engine` también apunta al branch `test`, no a la base de `.env`); en CI no
# hay base: una URL de relleno alcanza para importar (SQLAlchemy no se conecta hasta el primer pedido) y los tests con
# base se saltean.
os.environ.setdefault("DATABASE_URL", _test_database_url() or "postgresql+psycopg://ci@localhost/ci")


@pytest.fixture(autouse=True)
def no_tracing(monkeypatch: pytest.MonkeyPatch) -> None:
    """Ningún test manda trazas a LangSmith, aunque el `.env` o el entorno las tengan prendidas. Los de
    `test_observability.py` las prenden a mano, con un cliente falso."""
    from settings import settings

    monkeypatch.setattr(settings, "langsmith_tracing", False)
    for name in ("LANGSMITH_TRACING", "LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING_V2", "LANGCHAIN_TRACING"):
        monkeypatch.setenv(name, "false")
    # Si el entorno trae un agente (Studio carga el `.env` en os.environ), que no se mezcle con el proyecto del test.
    for name in ("LANGSMITH_AGENT_ID", "LANGSMITH_AGENT_ENVIRONMENT", "LANGSMITH_PROJECT"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def valid_payload() -> dict:
    """Payload mínimo válido: una clase con nivel en la raíz."""
    return {
        "v": 1,
        "name": "Brunilda Martillo",
        "species": "dwarf",
        "cls": "fighter",
        "lvl": 3,
        "abilities": {"STR": 16, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8},
    }


@pytest.fixture(scope="session")
def engine() -> Iterator[Engine]:
    url = _test_database_url()
    if url is None:
        pytest.skip("Falta TEST_DATABASE_URL (branch `test` de Neon): ver apps/api/.env.example.")
    engine = create_engine(url, poolclass=pool.NullPool)
    # Lleva la branch de test a la última migración, con la misma conexión (receta de Alembic).
    with engine.begin() as connection:
        config = Config(API_DIR / "alembic.ini")
        config.attributes["connection"] = connection
        config.attributes["configure_logger"] = False
        command.upgrade(config, "head")
    yield engine
    engine.dispose()


@pytest.fixture
def session(engine: Engine) -> Iterator[Session]:
    """Cada test corre dentro de una transacción que se deshace: los `commit` de las rutas son savepoints."""
    with engine.connect() as connection:
        transaction = connection.begin()
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


@pytest.fixture
def current_user() -> dict:
    """Quién hace los pedidos del `client`. Un test puede cambiarlo con `login_as`."""
    from auth import AuthUser

    return {"user": AuthUser(id=uuid.uuid4(), email="tester@example.com", email_verified=True)}


@pytest.fixture
def login_as(current_user: dict) -> Callable[[uuid.UUID | None], object]:
    """`login_as()` pasa a un usuario nuevo; `login_as(user_id)`, a uno conocido. Devuelve el `AuthUser`."""
    from auth import AuthUser

    def switch(user_id: uuid.UUID | None = None):
        current_user["user"] = AuthUser(id=user_id or uuid.uuid4(), email="otro@example.com")
        return current_user["user"]

    return switch


class FakeEmbedder:
    """Embedder determinista, sin OpenAI: una bolsa de palabras. Cada palabra suma 1 en una posición fija (sha256, no
    `hash()`, que cambia entre corridas), así dos textos con palabras en común quedan cerca. `calls` cuenta los
    textos embebidos."""

    model = "fake-embedding"

    def __init__(self) -> None:
        self.calls: list[str] = []

    def embed(self, texts: list[str]) -> list[list[float]]:
        from embedder import EMBEDDING_DIMENSIONS

        self.calls.extend(texts)
        vectors = []
        for text in texts:
            vector = [0.0] * EMBEDDING_DIMENSIONS
            for word in text.lower().replace(",", " ").replace(":", " ").split():
                vector[int(hashlib.sha256(word.encode()).hexdigest(), 16) % EMBEDDING_DIMENSIONS] += 1.0
            vectors.append(vector)
        return vectors


@pytest.fixture
def embedder() -> FakeEmbedder:
    return FakeEmbedder()


@pytest.fixture
def client(session: Session, current_user: dict, embedder: FakeEmbedder) -> Iterator[TestClient]:
    """Cliente con sesión iniciada: la verificación del JWT se prueba aparte, en `test_auth.py`.

    Los vectores de personajes salen de `FakeEmbedder` y la tarea de fondo usa la sesión del test: si no, llamaría a
    OpenAI y abriría una conexión propia a la base de `DATABASE_URL`."""
    from app import app
    from auth import get_current_user, get_optional_user
    from characters.embeddings import get_session_factory
    from db import get_session
    from embedder import get_embedder

    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: current_user["user"]
    # Las rutas con sesión opcional (`/conjuros`, `/dotes`) ven al mismo usuario.
    app.dependency_overrides[get_optional_user] = lambda: current_user["user"]
    app.dependency_overrides[get_embedder] = lambda: embedder
    app.dependency_overrides[get_session_factory] = lambda: (lambda: nullcontext(session))
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
