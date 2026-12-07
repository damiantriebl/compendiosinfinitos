"""generation refund cap

Agrega `generation_usage.refunded`: cuántas generaciones fallidas se devolvieron ese día, para el tope
`daily_generation_refunds`. Solo agrega (NOT NULL con default 0: las filas que ya están quedan en 0, sin reescribir la
tabla).

downgrade: borra la columna; se pierde solo el conteo de devoluciones de cada día.

Revision ID: 11acb092d44e
Revises: 231f32cdfade
Create Date: 2026-12-06 21:05:43.978569

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401


# revision identifiers, used by Alembic.
revision: str = '11acb092d44e'
down_revision: Union[str, Sequence[str], None] = '231f32cdfade'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Aplica el cambio."""
    op.add_column('generation_usage', sa.Column('refunded', sa.SmallInteger(), server_default=sa.text('0'), nullable=False))


def downgrade() -> None:
    """Revierte el cambio."""
    op.drop_column('generation_usage', 'refunded')
