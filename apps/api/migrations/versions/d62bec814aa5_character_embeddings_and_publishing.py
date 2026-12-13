"""character embeddings and publishing: «personajes parecidos» con pgvector

- La extensión `vector` (pgvector 0.8 en Neon).
- `character_embeddings`: un vector de 1536 dimensiones por personaje (`characters/embeddings.py`), con el hash del
  texto embebido y el modelo. Índice HNSW con distancia coseno. Se llena al guardar y con
  `scripts/embed_characters.py` para lo que ya estaba.
- `characters.published_at`: el personaje aparece en las sugerencias de otros usuarios (vacío = privado).

downgrade: borra los vectores (se recalculan con el script) y **despublica todos los personajes**: los links
compartidos siguen andando.

Revision ID: d62bec814aa5
Revises: 8813677abfff
Create Date: 2026-12-12 09:18:59.517420

"""
from typing import Sequence, Union

from alembic import op
import pgvector.sqlalchemy
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401


# revision identifiers, used by Alembic.
revision: str = 'd62bec814aa5'
down_revision: Union[str, Sequence[str], None] = '8813677abfff'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Aplica el cambio."""
    op.execute('CREATE EXTENSION IF NOT EXISTS vector')
    op.create_table('character_embeddings',
    sa.Column('character_id', sa.Uuid(), nullable=False),
    sa.Column('embedding', pgvector.sqlalchemy.vector.VECTOR(dim=1536), nullable=False),
    sa.Column('content_hash', sa.String(length=64), nullable=False),
    sa.Column('model', sa.String(length=64), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['character_id'], ['characters.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('character_id')
    )
    op.create_index('ix_character_embeddings_embedding_hnsw', 'character_embeddings', ['embedding'], unique=False, postgresql_using='hnsw', postgresql_ops={'embedding': 'vector_cosine_ops'})
    op.add_column('characters', sa.Column('published_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Revierte el cambio."""
    op.drop_column('characters', 'published_at')
    op.drop_index('ix_character_embeddings_embedding_hnsw', table_name='character_embeddings', postgresql_using='hnsw', postgresql_ops={'embedding': 'vector_cosine_ops'})
    op.drop_table('character_embeddings')
    op.execute('DROP EXTENSION IF EXISTS vector')
