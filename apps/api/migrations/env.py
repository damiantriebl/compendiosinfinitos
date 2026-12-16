"""Entorno de Alembic. Las tablas salen de los modelos SQLModel (`SQLModel.metadata`).

La URL viene de `settings.migration_url` (conexión directa de Neon, sin PgBouncer). Si quien llama pasa una
conexión en `config.attributes["connection"]` (los tests), se usa esa: es la receta "sharing a connection" de
Alembic.
"""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import Connection, create_engine, pool
from sqlmodel import SQLModel

import accounts.models  # noqa: F401  Registran las tablas en SQLModel.metadata.
import catalog.models  # noqa: F401
import characters.models  # noqa: F401
import portraits.models  # noqa: F401

config = context.config

if config.config_file_name is not None and config.attributes.get("configure_logger", True):
    fileConfig(config.config_file_name)

target_metadata = SQLModel.metadata


def _migration_url() -> str:
    # Import tardío: los tests pasan su propia conexión y no necesitan DATABASE_URL.
    from settings import settings

    return settings.migration_url


def run_migrations_offline() -> None:
    """`alembic upgrade --sql`: escribe el SQL sin conectarse."""
    context.configure(
        url=_migration_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def _run_with(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connection = config.attributes.get("connection")
    if connection is not None:
        _run_with(connection)
        return
    engine = create_engine(_migration_url(), poolclass=pool.NullPool)
    with engine.connect() as connection:
        _run_with(connection)


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
