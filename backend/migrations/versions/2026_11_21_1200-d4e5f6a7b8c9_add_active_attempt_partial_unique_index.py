"""Add partial unique index for active exam attempts

Revision ID: d4e5f6a7b8c9
Revises: c9d3e8f11a01
Create Date: 2026-11-21 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'd4e5f6a7b8c9'
down_revision = 'c9d3e8f11a01'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Partial unique index ensuring at most ONE 'IN_PROGRESS' attempt per student per exam
    op.create_index(
        'uq_exam_student_active_attempt',
        'exam_attempts',
        ['exam_id', 'student_id'],
        unique=True,
        postgresql_where=sa.text("status = 'IN_PROGRESS'"),
        sqlite_where=sa.text("status = 'IN_PROGRESS'"),
    )


def downgrade() -> None:
    op.drop_index(
        'uq_exam_student_active_attempt',
        table_name='exam_attempts',
    )
