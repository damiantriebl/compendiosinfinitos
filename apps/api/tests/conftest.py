"""Fixtures. Los tests con base usan la branch `test` de Neon (`TEST_DATABASE_URL`) y deshacen todo al terminar."""

import os
from collections.abc import Iterator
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
def client(session: Session) -> Iterator[TestClient]:
    # `app` importa `db`, que necesita DATABASE_URL; en CI alcanza con la de test (la sesión se reemplaza igual).
    os.environ.setdefault("DATABASE_URL", _test_database_url() or "")
    from app import app
    from db import get_session

    app.dependency_overrides[get_session] = lambda: session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
