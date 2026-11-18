"""add_phase5_lms_curriculum_enhancements

Revision ID: 8c7eb5d5a30f
Revises: 233c859571b7
Create Date: 2026-11-18 14:10:42.756958

Non-destructive additions:
  courses         → status (default DRAFT), unlock_mode (default FLEXIBLE)
  lessons         → lesson_type (default VIDEO), content_ur/ar/en (nullable),
                    is_published (default True), prerequisite_lesson_id (nullable FK)
  lesson_resources → is_protected (default True), download_count (default 0)
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8c7eb5d5a30f'
down_revision: Union[str, None] = '233c859571b7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── courses ──────────────────────────────────────────────────────────────
    with op.batch_alter_table('courses', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('status', sa.String(length=30),
                      server_default='DRAFT', nullable=False)
        )
        batch_op.add_column(
            sa.Column('unlock_mode', sa.String(length=20),
                      server_default='FLEXIBLE', nullable=False)
        )
        batch_op.create_index('ix_courses_status', ['status'], unique=False)

    # ── lesson_resources ─────────────────────────────────────────────────────
    with op.batch_alter_table('lesson_resources', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('is_protected', sa.Boolean(),
                      server_default=sa.true(), nullable=False)
        )
        batch_op.add_column(
            sa.Column('download_count', sa.Integer(),
                      server_default='0', nullable=False)
        )

    # ── lessons ───────────────────────────────────────────────────────────────
    with op.batch_alter_table('lessons', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('lesson_type', sa.String(length=30),
                      server_default='VIDEO', nullable=False)
        )
        batch_op.add_column(
            sa.Column('content_ur', sa.Text(), nullable=True)
        )
        batch_op.add_column(
            sa.Column('content_ar', sa.Text(), nullable=True)
        )
        batch_op.add_column(
            sa.Column('content_en', sa.Text(), nullable=True)
        )
        batch_op.add_column(
            sa.Column('is_published', sa.Boolean(),
                      server_default=sa.true(), nullable=False)
        )
        batch_op.add_column(
            sa.Column('prerequisite_lesson_id', sa.String(length=36), nullable=True)
        )
        batch_op.create_foreign_key(
            'fk_lesson_prerequisite',   # Named FK — required for clean downgrade
            'lessons',
            ['prerequisite_lesson_id'],
            ['id'],
            ondelete='SET NULL',
        )


def downgrade() -> None:
    with op.batch_alter_table('lessons', schema=None) as batch_op:
        batch_op.drop_constraint('fk_lesson_prerequisite', type_='foreignkey')
        batch_op.drop_column('prerequisite_lesson_id')
        batch_op.drop_column('is_published')
        batch_op.drop_column('content_en')
        batch_op.drop_column('content_ar')
        batch_op.drop_column('content_ur')
        batch_op.drop_column('lesson_type')

    with op.batch_alter_table('lesson_resources', schema=None) as batch_op:
        batch_op.drop_column('download_count')
        batch_op.drop_column('is_protected')

    with op.batch_alter_table('courses', schema=None) as batch_op:
        batch_op.drop_index('ix_courses_status')
        batch_op.drop_column('unlock_mode')
        batch_op.drop_column('status')
