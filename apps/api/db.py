"""Conexión a Postgres (Neon) y sesión por pedido para FastAPI."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlmodel import Session, create_engine

from settings import settings

# Neon suspende el compute cuando no hay actividad y corta las conexiones abiertas: `pool_pre_ping` descarta las
# que murieron antes de usarlas, y `pool_recycle` las renueva antes de que las corte el pooler.
engine = create_engine(settings.database_url, pool_pre_ping=True, pool_recycle=300)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]


def like_pattern(text: str) -> str:
    """`ILIKE` por substring: escapa los comodines para que `%` o `_` del usuario se busquen literales. Usar con
    `escape="\\"`."""
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
