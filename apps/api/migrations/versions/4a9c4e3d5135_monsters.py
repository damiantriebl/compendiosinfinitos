"""monsters: el Bestiario (`monsters`)

Las criaturas de la SRD 5.2.1 con ids fijos (`scripts/srd/monster_names.tsv`) y, más adelante, las de los usuarios
desde 1.000.000, igual que `spells`, `feats`, `herbs` y `forge_items`. El bloque viaja en `payload` (MonsterPayload);
`cr`, `cr_value`, `size`, `type`, `alignment`, `ac` y `hp` son copias para filtrar y ordenar.

Solo agrega una tabla. El `downgrade` la borra; nada apunta a ella todavía.

Revision ID: 4a9c4e3d5135
Revises: 92598f385d14
Create Date: 2026-12-16 18:27:42.273586

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '4a9c4e3d5135'
down_revision: Union[str, Sequence[str], None] = '92598f385d14'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Igual que `catalog.models.FIRST_CARD_ID`. Escrito acá: una migración no importa código que puede cambiar.
FIRST_CARD_ID = 1_000_000


def upgrade() -> None:
    """Aplica el cambio."""
    op.create_table('monsters',
    # `BY DEFAULT`: la SRD inserta su id fijo; una criatura de usuario lo deja vacío y lo pone la secuencia.
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=FIRST_CARD_ID), nullable=False),
    sa.Column('owner_id', sa.Uuid(), nullable=True),
    sa.Column('names', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('cr', sa.String(length=5), nullable=False),
    sa.Column('cr_value', sa.Float(), nullable=False),
    sa.Column('size', sa.String(length=1), nullable=False),
    sa.Column('type', sa.String(length=40), nullable=False),
    sa.Column('alignment', sa.String(length=2), nullable=False),
    sa.Column('ac', sa.SmallInteger(), nullable=False),
    sa.Column('hp', sa.Integer(), nullable=False),
    sa.Column('locale', sa.String(length=5), nullable=True),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint(f'(owner_id IS NULL) = (id < {FIRST_CARD_ID})', name='ck_monsters_owner_matches_id_range'),
    sa.ForeignKeyConstraint(['owner_id'], ['accounts.user_id'], name='fk_monsters_owner_id_accounts', ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_monsters_cr_value'), 'monsters', ['cr_value'], unique=False)
    op.create_index(op.f('ix_monsters_owner_id'), 'monsters', ['owner_id'], unique=False)


def downgrade() -> None:
    """Revierte el cambio. Borra las criaturas (las de la SRD vuelven con `db:seed`)."""
    op.drop_index(op.f('ix_monsters_owner_id'), table_name='monsters')
    op.drop_index(op.f('ix_monsters_cr_value'), table_name='monsters')
    op.drop_table('monsters')
