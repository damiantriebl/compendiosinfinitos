"""spell embeddings: vectores de los conjuros de la SRD

- `spell_embeddings`: un vector de 1536 dimensiones por conjuro (`catalog/embeddings.py`), con el hash del texto
  embebido y el modelo. Sin índice HNSW: se ordenan pocas filas ya filtradas por clase y nivel. Se llena con
  `pnpm db:embed`. La extensión `vector` ya existe (la creó `d62bec814aa5`).

downgrade: borra la tabla; los vectores se recalculan con el script.

Revision ID: 92598f385d14
Revises: d62bec814aa5
Create Date: 2026-12-13 16:14:46.936095

"""
from typing import Sequence, Union

from alembic import op
import pgvector.sqlalchemy
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401


# revision identifiers, used by Alembic.
revision: str = '92598f385d14'
down_revision: Union[str, Sequence[str], None] = 'd62bec814aa5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Aplica el cambio."""
    op.create_table('spell_embeddings',
    sa.Column('spell_id', sa.Integer(), nullable=False),
    sa.Column('embedding', pgvector.sqlalchemy.vector.VECTOR(dim=1536), nullable=False),
    sa.Column('content_hash', sa.String(length=64), nullable=False),
    sa.Column('model', sa.String(length=64), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['spell_id'], ['spells.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('spell_id')
    )


def downgrade() -> None:
    """Revierte el cambio."""
    op.drop_table('spell_embeddings')
