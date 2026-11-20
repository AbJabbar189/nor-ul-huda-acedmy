"""add_account_identifier_to_payment_account_configs

Revision ID: b8c2d5e55e01
Revises: a1e4b89de55f
Create Date: 2026-11-20 19:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b8c2d5e55e01'
down_revision: Union[str, None] = 'a1e4b89de55f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('payment_account_configs', schema=None) as batch_op:
        batch_op.add_column(sa.Column('account_identifier', sa.String(length=100), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('payment_account_configs', schema=None) as batch_op:
        batch_op.drop_column('account_identifier')
