"""add_course_review_workflow_fields

Revision ID: a1e4b89de55f
Revises: c8243ca0237e
Create Date: 2026-11-19 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1e4b89de55f'
down_revision: Union[str, None] = 'c8243ca0237e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add review workflow columns to courses table
    with op.batch_alter_table('courses', schema=None) as batch_op:
        batch_op.add_column(sa.Column('review_status', sa.String(length=30), server_default='DRAFT', nullable=False))
        batch_op.add_column(sa.Column('review_feedback', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('reviewed_by_id', sa.String(length=36), nullable=True))
        batch_op.add_column(sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.create_index(batch_op.f('ix_courses_review_status'), ['review_status'], unique=False)
        batch_op.create_foreign_key('fk_courses_reviewed_by_id_users', 'users', ['reviewed_by_id'], ['id'], ondelete='SET NULL')

    # 2. Backfill existing courses according to approved business policy:
    #    - Existing PUBLISHED, UNPUBLISHED, and ARCHIVED courses receive review_status = 'APPROVED'
    #    - Existing DRAFT courses receive review_status = 'DRAFT'
    op.execute(
        sa.text("UPDATE courses SET review_status = 'APPROVED' WHERE status IN ('PUBLISHED', 'UNPUBLISHED', 'ARCHIVED')")
    )
    op.execute(
        sa.text("UPDATE courses SET review_status = 'DRAFT' WHERE status = 'DRAFT'")
    )


def downgrade() -> None:
    with op.batch_alter_table('courses', schema=None) as batch_op:
        batch_op.drop_constraint('fk_courses_reviewed_by_id_users', type_='foreignkey')
        batch_op.drop_index(batch_op.f('ix_courses_review_status'))
        batch_op.drop_column('reviewed_at')
        batch_op.drop_column('reviewed_by_id')
        batch_op.drop_column('review_feedback')
        batch_op.drop_column('review_status')
