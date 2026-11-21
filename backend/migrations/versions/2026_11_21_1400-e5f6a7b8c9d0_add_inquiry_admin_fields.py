"""add inquiry admin fields
Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-11-21 14:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('inquiries', schema=None) as batch_op:
        batch_op.add_column(sa.Column('admin_notes', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('assigned_to_id', sa.String(length=36), nullable=True))
        batch_op.create_foreign_key(
            'fk_inquiries_assigned_to_id_users',
            'users',
            ['assigned_to_id'],
            ['id'],
            ondelete='SET NULL'
        )
        batch_op.create_index(batch_op.f('ix_inquiries_assigned_to_id'), ['assigned_to_id'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('inquiries', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_inquiries_assigned_to_id'))
        batch_op.drop_constraint('fk_inquiries_assigned_to_id_users', type_='foreignkey')
        batch_op.drop_column('assigned_to_id')
        batch_op.drop_column('admin_notes')
