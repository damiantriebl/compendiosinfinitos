"""forge: la Forja (`forge_items`) y sus estrellas (`forge_favorites`)

Ver `docs/specs/forge.md`. Armas, armaduras, objetos mágicos, baratijas y objetos no mágicos: la SRD con ids fijos y
las tarjetas de los usuarios desde 1.000.000, igual que `spells`, `feats` y `herbs`.

Solo agrega tablas: no toca `herbs` ni `characters` (el equipo, las armas y la armadura viven en el JSON del payload).
El `downgrade` las borra; un personaje con `{"forge": id}` en `gear`, `weapons` o `armor` queda con esa referencia
suelta, y la hoja la muestra como «forja #id».

Revision ID: aee28022b195
Revises: 2b4c389683dc
Create Date: 2026-12-07 20:55:33.516953

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'aee28022b195'
down_revision: Union[str, Sequence[str], None] = '2b4c389683dc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Igual que `catalog.models.FIRST_CARD_ID`. Escrito acá: una migración no importa código que puede cambiar.
FIRST_CARD_ID = 1_000_000


def upgrade() -> None:
    """Aplica el cambio."""
    op.create_table('forge_items',
    # `BY DEFAULT`: la SRD inserta su id fijo; una tarjeta lo deja vacío y lo pone la secuencia.
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=FIRST_CARD_ID), nullable=False),
    sa.Column('owner_id', sa.Uuid(), nullable=True),
    sa.Column('category', sa.String(length=20), nullable=False),
    sa.Column('section', sa.String(length=20), nullable=False),
    sa.Column('names', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('descriptions', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('base_item', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('attunement_by', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('cost_cp', sa.Integer(), nullable=True),
    sa.Column('weight_lb', sa.Float(), nullable=True),
    sa.Column('rarity', sa.String(length=20), nullable=True),
    sa.Column('attunement', sa.Boolean(), nullable=False),
    sa.Column('stats', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False),
    sa.Column('locale', sa.String(length=5), nullable=True),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint(f'(owner_id IS NULL) = (id < {FIRST_CARD_ID})', name='ck_forge_items_owner_matches_id_range'),
    sa.ForeignKeyConstraint(['owner_id'], ['accounts.user_id'], name='fk_forge_items_owner_id_accounts', ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_forge_items_owner_id'), 'forge_items', ['owner_id'], unique=False)
    op.create_table('forge_favorites',
    sa.Column('user_id', sa.Uuid(), nullable=False),
    sa.Column('card_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['card_id'], ['forge_items.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['accounts.user_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id', 'card_id')
    )
    op.create_index(op.f('ix_forge_favorites_card_id'), 'forge_favorites', ['card_id'], unique=False)


def downgrade() -> None:
    """Revierte el cambio. Borra las tarjetas de la Forja y sus estrellas."""
    op.drop_index(op.f('ix_forge_favorites_card_id'), table_name='forge_favorites')
    op.drop_table('forge_favorites')
    op.drop_index(op.f('ix_forge_items_owner_id'), table_name='forge_items')
    op.drop_table('forge_items')
