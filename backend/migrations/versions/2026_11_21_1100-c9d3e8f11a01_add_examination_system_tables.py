"""add_examination_system_tables

Revision ID: c9d3e8f11a01
Revises: b8c2d5e55e01
Create Date: 2026-11-21 11:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c9d3e8f11a01'
down_revision: Union[str, None] = 'b8c2d5e55e01'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Question Banks
    op.create_table(
        'question_banks',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('course_id', sa.String(length=36), nullable=True),
        sa.Column('created_by_user_id', sa.String(length=36), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='ACTIVE'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['course_id'], ['courses.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['created_by_user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_question_banks_course_id', 'question_banks', ['course_id'], unique=False)
    op.create_index('ix_question_banks_created_by', 'question_banks', ['created_by_user_id'], unique=False)

    # 2. Questions
    op.create_table(
        'questions',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('question_bank_id', sa.String(length=36), nullable=False),
        sa.Column('question_text', sa.Text(), nullable=False),
        sa.Column('question_type', sa.String(length=50), nullable=False, server_default='SINGLE_CHOICE'),
        sa.Column('difficulty', sa.String(length=50), nullable=False, server_default='MEDIUM'),
        sa.Column('explanation', sa.Text(), nullable=True),
        sa.Column('default_marks', sa.Float(), nullable=False, server_default='1.0'),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='ACTIVE'),
        sa.Column('created_by_user_id', sa.String(length=36), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['question_bank_id'], ['question_banks.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['created_by_user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_questions_bank_id', 'questions', ['question_bank_id'], unique=False)
    op.create_index('ix_questions_type', 'questions', ['question_type'], unique=False)
    op.create_index('ix_questions_created_by', 'questions', ['created_by_user_id'], unique=False)

    # 3. Question Options
    op.create_table(
        'question_options',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('question_id', sa.String(length=36), nullable=False),
        sa.Column('option_text', sa.Text(), nullable=False),
        sa.Column('is_correct', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('display_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['question_id'], ['questions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_question_options_question_id', 'question_options', ['question_id'], unique=False)

    # 4. Exams
    op.create_table(
        'exams',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('course_id', sa.String(length=36), nullable=False),
        sa.Column('module_id', sa.String(length=36), nullable=True),
        sa.Column('lesson_id', sa.String(length=36), nullable=True),
        sa.Column('duration_minutes', sa.Integer(), nullable=False, server_default='30'),
        sa.Column('total_marks', sa.Float(), nullable=False, server_default='100.0'),
        sa.Column('passing_percentage', sa.Float(), nullable=False, server_default='50.0'),
        sa.Column('attempt_limit', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('start_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('end_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('shuffle_questions', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('shuffle_options', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='DRAFT'),
        sa.Column('created_by_user_id', sa.String(length=36), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['course_id'], ['courses.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['module_id'], ['modules.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['lesson_id'], ['lessons.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['created_by_user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_exams_course_id', 'exams', ['course_id'], unique=False)
    op.create_index('ix_exams_module_id', 'exams', ['module_id'], unique=False)
    op.create_index('ix_exams_lesson_id', 'exams', ['lesson_id'], unique=False)
    op.create_index('ix_exams_status', 'exams', ['status'], unique=False)
    op.create_index('ix_exams_created_by', 'exams', ['created_by_user_id'], unique=False)

    # 5. Exam Questions (Associative)
    op.create_table(
        'exam_questions',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('exam_id', sa.String(length=36), nullable=False),
        sa.Column('question_id', sa.String(length=36), nullable=False),
        sa.Column('marks', sa.Float(), nullable=False, server_default='1.0'),
        sa.Column('display_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['exam_id'], ['exams.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['question_id'], ['questions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('exam_id', 'question_id', name='uq_exam_question')
    )
    op.create_index('ix_exam_questions_exam_id', 'exam_questions', ['exam_id'], unique=False)
    op.create_index('ix_exam_questions_question_id', 'exam_questions', ['question_id'], unique=False)
    op.create_index('ix_exam_question_order', 'exam_questions', ['exam_id', 'display_order'], unique=False)

    # 6. Exam Attempts
    op.create_table(
        'exam_attempts',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('exam_id', sa.String(length=36), nullable=False),
        sa.Column('student_id', sa.String(length=36), nullable=False),
        sa.Column('attempt_number', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('status', sa.String(length=50), nullable=False, server_default='IN_PROGRESS'),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('submitted_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('evaluated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('total_marks', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('obtained_marks', sa.Float(), nullable=True),
        sa.Column('percentage', sa.Float(), nullable=True),
        sa.Column('is_passed', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['exam_id'], ['exams.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['student_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('exam_id', 'student_id', 'attempt_number', name='uq_exam_student_attempt')
    )
    op.create_index('ix_exam_attempts_exam_id', 'exam_attempts', ['exam_id'], unique=False)
    op.create_index('ix_exam_attempts_student_id', 'exam_attempts', ['student_id'], unique=False)
    op.create_index('ix_attempt_student_status', 'exam_attempts', ['student_id', 'status'], unique=False)
    op.create_index('ix_attempt_exam_status', 'exam_attempts', ['exam_id', 'status'], unique=False)

    # 7. Student Answers
    op.create_table(
        'student_answers',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('attempt_id', sa.String(length=36), nullable=False),
        sa.Column('exam_question_id', sa.String(length=36), nullable=False),
        sa.Column('selected_option_ids', sa.Text(), nullable=True),
        sa.Column('answer_text', sa.Text(), nullable=True),
        sa.Column('awarded_marks', sa.Float(), nullable=True),
        sa.Column('teacher_feedback', sa.Text(), nullable=True),
        sa.Column('is_graded', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('saved_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('evaluated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['attempt_id'], ['exam_attempts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['exam_question_id'], ['exam_questions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('attempt_id', 'exam_question_id', name='uq_attempt_exam_question_answer')
    )
    op.create_index('ix_student_answers_attempt_id', 'student_answers', ['attempt_id'], unique=False)
    op.create_index('ix_student_answers_eq_id', 'student_answers', ['exam_question_id'], unique=False)


def downgrade() -> None:
    op.drop_table('student_answers')
    op.drop_table('exam_attempts')
    op.drop_table('exam_questions')
    op.drop_table('exams')
    op.drop_table('question_options')
    op.drop_table('questions')
    op.drop_table('question_banks')
