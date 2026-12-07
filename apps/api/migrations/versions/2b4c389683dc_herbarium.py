"""herbarium: el herbolario (`herbs`) y sus estrellas (`herb_favorites`)

Ver `docs/specs/herbarium.md`. Venenos, pociones, ungüentos, hierbas, raíces y plasmas: la SRD con ids fijos y las
tarjetas de los usuarios desde 1.000.000, igual que `spells` y `feats`.

Solo agrega tablas: no toca `spells`, `feats` ni `characters` (el equipo vive en el JSON del payload). El `downgrade`
las borra; un personaje con `{"herb": id}` en `gear` queda con esa referencia suelta y la hoja la conserva tal cual.

Revision ID: 2b4c389683dc
Revises: 1c95ad0226cb
Create Date: 2026-12-07 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel  # noqa: F401  Las migraciones autogeneradas usan AutoString y UTCDateTime.
import sqlmodel.sql.sqltypes  # noqa: F401
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '2b4c389683dc'
down_revision: Union[str, Sequence[str], None] = '1c95ad0226cb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Igual que `catalog.models.FIRST_CARD_ID`. Escrito acá: una migración no importa código que puede cambiar.
FIRST_CARD_ID = 1_000_000


def upgrade() -> None:
    """Aplica el cambio."""
    op.create_table('herbs',
    # `BY DEFAULT`: la SRD inserta su id fijo; una tarjeta lo deja vacío y lo pone la secuencia.
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=FIRST_CARD_ID), nullable=False),
    sa.Column('owner_id', sa.Uuid(), nullable=True),
    sa.Column('category', sa.String(length=20), nullable=False),
    sa.Column('names', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('descriptions', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('cost_gp', sa.Integer(), nullable=True),
    sa.Column('rarity', sa.String(length=20), nullable=True),
    sa.Column('poison_type', sa.String(length=20), nullable=True),
    sa.Column('locale', sa.String(length=5), nullable=True),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint(f'(owner_id IS NULL) = (id < {FIRST_CARD_ID})', name='ck_herbs_owner_matches_id_range'),
    sa.ForeignKeyConstraint(['owner_id'], ['accounts.user_id'], name='fk_herbs_owner_id_accounts', ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_herbs_owner_id'), 'herbs', ['owner_id'], unique=False)
    op.create_table('herb_favorites',
    sa.Column('user_id', sa.Uuid(), nullable=False),
    sa.Column('card_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['card_id'], ['herbs.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['user_id'], ['accounts.user_id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id', 'card_id')
    )
    op.create_index(op.f('ix_herb_favorites_card_id'), 'herb_favorites', ['card_id'], unique=False)


def downgrade() -> None:
    """Revierte el cambio. Borra las tarjetas del herbolario y sus estrellas."""
    op.drop_index(op.f('ix_herb_favorites_card_id'), table_name='herb_favorites')
    op.drop_table('herb_favorites')
    op.drop_index(op.f('ix_herbs_owner_id'), table_name='herbs')
    op.drop_table('herbs')
