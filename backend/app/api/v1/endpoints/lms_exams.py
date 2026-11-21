"""
LMS Examination & Assessment Endpoints
======================================
Implements question bank management, question authoring, exam configuration,
curriculum linking, student attempt lifecycle, answer persistence, and server-authoritative
timing with strict zero answer-leakage guarantees.
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.rbac import (
    PermissionEnum,
    RoleEnum,
    get_current_user,
    has_permission,
    require_permission,
)
from app.db.base import utc_now
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.course import Course
from app.models.curriculum import Lesson, Module
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.examination import (
    AttemptStatus,
    Exam,
    ExamAttempt,
    ExamQuestion,
    ExamStatus,
    Question,
    QuestionBank,
    QuestionOption,
    QuestionType,
    StudentAnswer,
)
from app.models.user import User
from app.schemas.examination import (
    ExamAttemptDetailStudent,
    ExamAttemptStartResponse,
    ExamCreate,
    ExamQuestionAdd,
    ExamQuestionReadAdmin,
    ExamQuestionReadStudent,
    ExamQuestionReorderRequest,
    ExamReadAdmin,
    ExamReadStudent,
    ExamSubmitResponse,
    ExamUpdate,
    QuestionBankCreate,
    QuestionBankRead,
    QuestionBankUpdate,
    QuestionCreate,
    QuestionOptionCreate,
    QuestionOptionReadAdmin,
    QuestionOptionReadStudent,
    QuestionReadAdmin,
    QuestionReadStudent,
    QuestionUpdate,
    StudentAnswerRead,
    StudentAnswerSaveRequest,
    StudentAttemptSummary,
    AttemptEvaluationDetail,
    AttemptEvaluationQueueItem,
    EvaluationFinalizeResponse,
    ManualGradeSubmitRequest,
    ManualGradeSubmitResponse,
    QuestionEvaluationDetail,
    QuestionEvaluationOption,
    StudentAnswerEvaluationDetail,
)

router = APIRouter(prefix="/lms", tags=["LMS Examinations & Assessments"])

# Grace period in seconds for network latency on student exam submissions
SUBMISSION_GRACE_PERIOD_SECONDS = 60


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Ensure datetime has timezone.utc tzinfo for safe offset comparison across SQLite and PostgreSQL."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


# ============================================================================
# Authorization Helpers
# ============================================================================

def _is_staff_admin_or_academic(user: User) -> bool:
    user_roles = {ur.role.name for ur in user.user_roles}
    return (
        RoleEnum.SUPER_ADMIN.value in user_roles
        or RoleEnum.ADMIN.value in user_roles
        or RoleEnum.ACADEMIC_MANAGER.value in user_roles
    )


async def _verify_teacher_course_authorization(user: User, course_id: str, db: AsyncSession) -> Course:
    """
    Ensure the user is authorized to manage exams/questions for this course.
    - Admins and Academic Managers have broad authorization.
    - Teachers can only manage exams/questions for courses where course.instructor_id == user.id.
    """
    course = await db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")

    if _is_staff_admin_or_academic(user):
        return course

    user_roles = {ur.role.name for ur in user.user_roles}
    if RoleEnum.TEACHER.value in user_roles:
        if course.instructor_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to manage examinations for this course.",
            )
        return course

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied.")


async def _verify_student_active_enrollment(user: User, course_id: str, db: AsyncSession) -> Enrollment:
    """Ensure student has an ACTIVE enrollment in the course."""
    stmt = select(Enrollment).where(
        Enrollment.user_id == user.id,
        Enrollment.course_id == course_id,
    )
    result = await db.execute(stmt)
    enrollment = result.scalar_one_or_none()
    if not enrollment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enrollment required to access examinations for this course.",
        )
    if enrollment.status != EnrollmentStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Active enrollment required (current status: '{enrollment.status}').",
        )
    return enrollment


def _validate_question_options(question_type: str, options: List[QuestionOptionCreate]) -> None:
    """Validate options matching question type requirements."""
    if question_type in (QuestionType.SHORT_ANSWER.value, QuestionType.ESSAY.value):
        return

    if not options or len(options) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Question type '{question_type}' requires at least 2 answer options.",
        )

    correct_count = sum(1 for opt in options if opt.is_correct)

    if question_type == QuestionType.SINGLE_CHOICE.value:
        if correct_count != 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="SINGLE_CHOICE question must have exactly one correct option marked.",
            )
    elif question_type == QuestionType.TRUE_FALSE.value:
        if len(options) != 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="TRUE_FALSE question must have exactly 2 options (True and False).",
            )
        if correct_count != 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="TRUE_FALSE question must have exactly one correct option marked.",
            )
    elif question_type == QuestionType.MULTIPLE_CHOICE.value:
        if correct_count < 1:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="MULTIPLE_CHOICE question must have at least one correct option marked.",
            )


# ============================================================================
# Question Bank Endpoints (Staff & Instructors)
# ============================================================================

@router.post(
    "/admin/question-banks",
    response_model=QuestionBankRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new question bank",
)
async def create_question_bank(
    payload: QuestionBankCreate,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    if payload.course_id:
        await _verify_teacher_course_authorization(current_user, payload.course_id, db)
    elif not _is_staff_admin_or_academic(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can create global question banks.",
        )

    bank = QuestionBank(
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        course_id=payload.course_id,
        created_by_user_id=current_user.id,
    )
    db.add(bank)
    await db.commit()
    await db.refresh(bank)
    return bank


@router.get(
    "/admin/question-banks",
    response_model=List[QuestionBankRead],
    summary="List authorized question banks",
)
async def list_question_banks(
    course_id: Optional[str] = Query(None),
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(QuestionBank, func.count(Question.id).label("q_count"))
        .outerjoin(Question, Question.question_bank_id == QuestionBank.id)
        .group_by(QuestionBank.id)
        .order_by(QuestionBank.created_at.desc())
    )

    if not _is_staff_admin_or_academic(current_user):
        # Teacher: only question banks belonging to courses they teach or created by them
        teacher_courses_stmt = select(Course.id).where(Course.instructor_id == current_user.id)
        tc_res = await db.execute(teacher_courses_stmt)
        allowed_course_ids = [c[0] for c in tc_res.all()]
        stmt = stmt.where(
            or_(
                QuestionBank.course_id.in_(allowed_course_ids),
                QuestionBank.created_by_user_id == current_user.id,
            )
        )

    if course_id:
        stmt = stmt.where(QuestionBank.course_id == course_id)

    res = await db.execute(stmt)
    banks_with_counts = []
    for bank, count in res.all():
        b_dict = {
            "id": bank.id,
            "title": bank.title,
            "description": bank.description,
            "course_id": bank.course_id,
            "created_by_user_id": bank.created_by_user_id,
            "status": bank.status,
            "questions_count": count or 0,
            "created_at": bank.created_at,
            "updated_at": bank.updated_at,
        }
        banks_with_counts.append(QuestionBankRead(**b_dict))
    return banks_with_counts


@router.get(
    "/admin/question-banks/{bank_id}",
    response_model=QuestionBankRead,
    summary="Get question bank details",
)
async def get_question_bank(
    bank_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    bank = await db.get(QuestionBank, bank_id)
    if not bank:
        raise HTTPException(status_code=404, detail="Question bank not found.")

    if bank.course_id:
        await _verify_teacher_course_authorization(current_user, bank.course_id, db)

    q_count_res = await db.execute(
        select(func.count(Question.id)).where(Question.question_bank_id == bank.id)
    )
    count = q_count_res.scalar() or 0

    return QuestionBankRead(
        id=bank.id,
        title=bank.title,
        description=bank.description,
        course_id=bank.course_id,
        created_by_user_id=bank.created_by_user_id,
        status=bank.status,
        questions_count=count,
        created_at=bank.created_at,
        updated_at=bank.updated_at,
    )


@router.put(
    "/admin/question-banks/{bank_id}",
    response_model=QuestionBankRead,
    summary="Update question bank",
)
async def update_question_bank(
    bank_id: str,
    payload: QuestionBankUpdate,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    bank = await db.get(QuestionBank, bank_id)
    if not bank:
        raise HTTPException(status_code=404, detail="Question bank not found.")

    if bank.course_id:
        await _verify_teacher_course_authorization(current_user, bank.course_id, db)
    elif not _is_staff_admin_or_academic(current_user):
        raise HTTPException(status_code=403, detail="Permission denied.")

    if payload.title is not None:
        bank.title = payload.title.strip()
    if payload.description is not None:
        bank.description = payload.description.strip()
    if payload.status is not None:
        bank.status = payload.status.strip().upper()

    await db.commit()
    await db.refresh(bank)
    return bank


@router.delete(
    "/admin/question-banks/{bank_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete question bank",
)
async def delete_question_bank(
    bank_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    bank = await db.get(QuestionBank, bank_id)
    if not bank:
        raise HTTPException(status_code=404, detail="Question bank not found.")

    if bank.course_id:
        await _verify_teacher_course_authorization(current_user, bank.course_id, db)
    elif not _is_staff_admin_or_academic(current_user):
        raise HTTPException(status_code=403, detail="Permission denied.")

    await db.delete(bank)
    await db.commit()


# ============================================================================
# Question Management Endpoints (Staff & Instructors)
# ============================================================================

@router.post(
    "/admin/question-banks/{bank_id}/questions",
    response_model=QuestionReadAdmin,
    status_code=status.HTTP_201_CREATED,
    summary="Create a question in a question bank",
)
async def create_question(
    bank_id: str,
    payload: QuestionCreate,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    bank = await db.get(QuestionBank, bank_id)
    if not bank:
        raise HTTPException(status_code=404, detail="Question bank not found.")

    if bank.course_id:
        await _verify_teacher_course_authorization(current_user, bank.course_id, db)

    _validate_question_options(payload.question_type, payload.options)

    question = Question(
        question_bank_id=bank.id,
        question_text=payload.question_text.strip(),
        question_type=payload.question_type,
        difficulty=payload.difficulty,
        explanation=payload.explanation.strip() if payload.explanation else None,
        default_marks=payload.default_marks,
        created_by_user_id=current_user.id,
    )
    db.add(question)
    await db.flush()

    for idx, opt in enumerate(payload.options):
        option = QuestionOption(
            question_id=question.id,
            option_text=opt.option_text.strip(),
            is_correct=opt.is_correct,
            display_order=opt.display_order if opt.display_order else idx,
        )
        db.add(option)

    await db.commit()
    await db.refresh(question)
    return question


@router.get(
    "/admin/question-banks/{bank_id}/questions",
    response_model=List[QuestionReadAdmin],
    summary="List questions in a question bank",
)
async def list_questions(
    bank_id: str,
    difficulty: Optional[str] = Query(None),
    question_type: Optional[str] = Query(None),
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    bank = await db.get(QuestionBank, bank_id)
    if not bank:
        raise HTTPException(status_code=404, detail="Question bank not found.")

    if bank.course_id:
        await _verify_teacher_course_authorization(current_user, bank.course_id, db)

    stmt = (
        select(Question)
        .options(selectinload(Question.options))
        .where(Question.question_bank_id == bank_id)
        .order_by(Question.created_at.asc())
    )

    if difficulty:
        stmt = stmt.where(Question.difficulty == difficulty.upper().strip())
    if question_type:
        stmt = stmt.where(Question.question_type == question_type.upper().strip())

    res = await db.execute(stmt)
    return res.scalars().all()


@router.get(
    "/admin/questions/{question_id}",
    response_model=QuestionReadAdmin,
    summary="Get question details with answer keys (Staff only)",
)
async def get_question(
    question_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Question)
        .options(selectinload(Question.options), selectinload(Question.question_bank))
        .where(Question.id == question_id)
    )
    res = await db.execute(stmt)
    question = res.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    if question.question_bank and question.question_bank.course_id:
        await _verify_teacher_course_authorization(current_user, question.question_bank.course_id, db)

    return question


@router.put(
    "/admin/questions/{question_id}",
    response_model=QuestionReadAdmin,
    summary="Update question and its options",
)
async def update_question(
    question_id: str,
    payload: QuestionUpdate,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Question)
        .options(selectinload(Question.options), selectinload(Question.question_bank))
        .where(Question.id == question_id)
    )
    res = await db.execute(stmt)
    question = res.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    if question.question_bank and question.question_bank.course_id:
        await _verify_teacher_course_authorization(current_user, question.question_bank.course_id, db)

    if payload.question_text is not None:
        question.question_text = payload.question_text.strip()
    if payload.question_type is not None:
        question.question_type = payload.question_type
    if payload.difficulty is not None:
        question.difficulty = payload.difficulty
    if payload.explanation is not None:
        question.explanation = payload.explanation.strip() if payload.explanation else None
    if payload.default_marks is not None:
        question.default_marks = payload.default_marks
    if payload.status is not None:
        question.status = payload.status

    if payload.options is not None:
        _validate_question_options(question.question_type, payload.options)
        # Delete old options and insert new
        for opt in question.options:
            await db.delete(opt)
        await db.flush()

        for idx, opt in enumerate(payload.options):
            new_opt = QuestionOption(
                question_id=question.id,
                option_text=opt.option_text.strip(),
                is_correct=opt.is_correct,
                display_order=opt.display_order if opt.display_order else idx,
            )
            db.add(new_opt)

    await db.commit()
    await db.refresh(question)
    return question


@router.delete(
    "/admin/questions/{question_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a question",
)
async def delete_question(
    question_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.QUESTION_BANK_MANAGE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Question)
        .options(selectinload(Question.question_bank))
        .where(Question.id == question_id)
    )
    res = await db.execute(stmt)
    question = res.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    if question.question_bank and question.question_bank.course_id:
        await _verify_teacher_course_authorization(current_user, question.question_bank.course_id, db)

    await db.delete(question)
    await db.commit()


# ============================================================================
# Exam Configuration & Management Endpoints (Staff & Instructors)
# ============================================================================

@router.post(
    "/admin/exams",
    response_model=ExamReadAdmin,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new examination",
)
async def create_exam(
    payload: ExamCreate,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_CREATE)),
    db: AsyncSession = Depends(get_db),
):
    course = await _verify_teacher_course_authorization(current_user, payload.course_id, db)

    if payload.module_id:
        mod = await db.get(Module, payload.module_id)
        if not mod or mod.course_id != course.id:
            raise HTTPException(status_code=422, detail="Module does not belong to specified course.")

    if payload.lesson_id:
        les = await db.get(Lesson, payload.lesson_id)
        if not les or (payload.module_id and les.module_id != payload.module_id):
            raise HTTPException(status_code=422, detail="Lesson does not belong to specified module/course.")

    if payload.start_at and payload.end_at and payload.start_at >= payload.end_at:
        raise HTTPException(status_code=422, detail="start_at must be before end_at.")

    exam = Exam(
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
        course_id=course.id,
        module_id=payload.module_id,
        lesson_id=payload.lesson_id,
        duration_minutes=payload.duration_minutes,
        total_marks=payload.total_marks,
        passing_percentage=payload.passing_percentage,
        attempt_limit=payload.attempt_limit,
        start_at=payload.start_at,
        end_at=payload.end_at,
        shuffle_questions=payload.shuffle_questions,
        shuffle_options=payload.shuffle_options,
        status=ExamStatus.DRAFT.value,
        created_by_user_id=current_user.id,
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return exam


@router.get(
    "/admin/exams",
    response_model=List[ExamReadAdmin],
    summary="List examinations with counts and status",
)
async def list_exams_admin(
    course_id: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_READ)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Exam, func.count(ExamQuestion.id).label("q_count"))
        .outerjoin(ExamQuestion, ExamQuestion.exam_id == Exam.id)
        .group_by(Exam.id)
        .order_by(Exam.created_at.desc())
    )

    if not _is_staff_admin_or_academic(current_user):
        teacher_courses_stmt = select(Course.id).where(Course.instructor_id == current_user.id)
        tc_res = await db.execute(teacher_courses_stmt)
        allowed_course_ids = [c[0] for c in tc_res.all()]
        stmt = stmt.where(Exam.course_id.in_(allowed_course_ids))

    if course_id:
        stmt = stmt.where(Exam.course_id == course_id)
    if status_filter:
        stmt = stmt.where(Exam.status == status_filter.upper().strip())

    res = await db.execute(stmt)
    results = []
    for exam, count in res.all():
        e_dict = {
            "id": exam.id,
            "title": exam.title,
            "description": exam.description,
            "course_id": exam.course_id,
            "module_id": exam.module_id,
            "lesson_id": exam.lesson_id,
            "duration_minutes": exam.duration_minutes,
            "total_marks": exam.total_marks,
            "passing_percentage": exam.passing_percentage,
            "attempt_limit": exam.attempt_limit,
            "start_at": exam.start_at,
            "end_at": exam.end_at,
            "shuffle_questions": exam.shuffle_questions,
            "shuffle_options": exam.shuffle_options,
            "status": exam.status,
            "created_by_user_id": exam.created_by_user_id,
            "questions_count": count or 0,
            "exam_questions": [],
            "created_at": exam.created_at,
            "updated_at": exam.updated_at,
        }
        results.append(ExamReadAdmin(**e_dict))
    return results


@router.get(
    "/admin/exams/{exam_id}",
    response_model=ExamReadAdmin,
    summary="Get examination details with full questions and answers (Staff only)",
)
async def get_exam_admin(
    exam_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_READ)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Exam)
        .options(
            selectinload(Exam.exam_questions)
            .selectinload(ExamQuestion.question)
            .selectinload(Question.options)
        )
        .where(Exam.id == exam_id)
    )
    res = await db.execute(stmt)
    exam = res.scalar_one_or_none()
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    exam_q_reads = []
    for eq in exam.exam_questions:
        q = eq.question
        opts = [
            QuestionOptionReadAdmin(
                id=o.id,
                question_id=o.question_id,
                option_text=o.option_text,
                is_correct=o.is_correct,
                display_order=o.display_order,
            )
            for o in q.options
        ]
        q_read = QuestionReadAdmin(
            id=q.id,
            question_bank_id=q.question_bank_id,
            question_text=q.question_text,
            question_type=q.question_type,
            difficulty=q.difficulty,
            explanation=q.explanation,
            default_marks=q.default_marks,
            status=q.status,
            options=opts,
            created_by_user_id=q.created_by_user_id,
            created_at=q.created_at,
            updated_at=q.updated_at,
        )
        exam_q_reads.append(
            ExamQuestionReadAdmin(
                id=eq.id,
                exam_id=eq.exam_id,
                question_id=eq.question_id,
                marks=eq.marks,
                display_order=eq.display_order,
                question=q_read,
            )
        )

    return ExamReadAdmin(
        id=exam.id,
        title=exam.title,
        description=exam.description,
        course_id=exam.course_id,
        module_id=exam.module_id,
        lesson_id=exam.lesson_id,
        duration_minutes=exam.duration_minutes,
        total_marks=exam.total_marks,
        passing_percentage=exam.passing_percentage,
        attempt_limit=exam.attempt_limit,
        start_at=exam.start_at,
        end_at=exam.end_at,
        shuffle_questions=exam.shuffle_questions,
        shuffle_options=exam.shuffle_options,
        status=exam.status,
        created_by_user_id=exam.created_by_user_id,
        questions_count=len(exam.exam_questions),
        exam_questions=exam_q_reads,
        created_at=exam.created_at,
        updated_at=exam.updated_at,
    )


@router.put(
    "/admin/exams/{exam_id}",
    response_model=ExamReadAdmin,
    summary="Update exam configuration",
)
async def update_exam_admin(
    exam_id: str,
    payload: ExamUpdate,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_UPDATE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    # Check if student attempts exist; if so, forbid destructive configuration changes
    attempts_check = await db.execute(
        select(func.count(ExamAttempt.id)).where(ExamAttempt.exam_id == exam.id)
    )
    if (attempts_check.scalar() or 0) > 0:
        if payload.total_marks is not None and payload.total_marks != exam.total_marks:
            raise HTTPException(
                status_code=400,
                detail="Cannot alter total marks: student attempts already exist for this examination.",
            )

    if payload.title is not None:
        exam.title = payload.title.strip()
    if payload.description is not None:
        exam.description = payload.description.strip()
    if payload.module_id is not None:
        exam.module_id = payload.module_id
    if payload.lesson_id is not None:
        exam.lesson_id = payload.lesson_id
    if payload.duration_minutes is not None:
        exam.duration_minutes = payload.duration_minutes
    if payload.total_marks is not None:
        exam.total_marks = payload.total_marks
    if payload.passing_percentage is not None:
        exam.passing_percentage = payload.passing_percentage
    if payload.attempt_limit is not None:
        exam.attempt_limit = payload.attempt_limit
    if payload.start_at is not None:
        exam.start_at = payload.start_at
    if payload.end_at is not None:
        exam.end_at = payload.end_at
    if payload.shuffle_questions is not None:
        exam.shuffle_questions = payload.shuffle_questions
    if payload.shuffle_options is not None:
        exam.shuffle_options = payload.shuffle_options
    if payload.status is not None:
        exam.status = payload.status

    await db.commit()
    await db.refresh(exam)
    return exam


@router.delete(
    "/admin/exams/{exam_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an examination",
)
async def delete_exam_admin(
    exam_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_DELETE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    attempts_check = await db.execute(
        select(func.count(ExamAttempt.id)).where(ExamAttempt.exam_id == exam.id)
    )
    if (attempts_check.scalar() or 0) > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete examination with existing student attempts. Archive the exam instead.",
        )

    await db.delete(exam)
    await db.commit()


# ============================================================================
# Exam Question Attachment & Reordering
# ============================================================================

@router.post(
    "/admin/exams/{exam_id}/questions",
    response_model=ExamQuestionReadAdmin,
    status_code=status.HTTP_201_CREATED,
    summary="Attach a question to an examination with marks",
)
async def add_question_to_exam(
    exam_id: str,
    payload: ExamQuestionAdd,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_UPDATE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    # Question existence
    question = await db.get(Question, payload.question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    # Check duplicate
    dup = await db.execute(
        select(ExamQuestion).where(
            ExamQuestion.exam_id == exam_id,
            ExamQuestion.question_id == payload.question_id,
        )
    )
    if dup.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="This question is already attached to this examination.")

    # Auto display order if not specified
    display_order = payload.display_order
    if display_order == 0:
        max_order_res = await db.execute(
            select(func.max(ExamQuestion.display_order)).where(ExamQuestion.exam_id == exam_id)
        )
        max_order = max_order_res.scalar()
        display_order = (max_order + 1) if max_order is not None else 1

    eq = ExamQuestion(
        exam_id=exam.id,
        question_id=question.id,
        marks=payload.marks,
        display_order=display_order,
    )
    db.add(eq)
    await db.commit()
    await db.refresh(eq)

    # Return with question options loaded
    full_eq = await db.execute(
        select(ExamQuestion)
        .options(
            selectinload(ExamQuestion.question).selectinload(Question.options)
        )
        .where(ExamQuestion.id == eq.id)
    )
    loaded_eq = full_eq.scalar_one()

    q_read = QuestionReadAdmin(
        id=question.id,
        question_bank_id=question.question_bank_id,
        question_text=question.question_text,
        question_type=question.question_type,
        difficulty=question.difficulty,
        explanation=question.explanation,
        default_marks=question.default_marks,
        status=question.status,
        options=[
            QuestionOptionReadAdmin(
                id=o.id,
                question_id=o.question_id,
                option_text=o.option_text,
                is_correct=o.is_correct,
                display_order=o.display_order,
            )
            for o in loaded_eq.question.options
        ],
        created_by_user_id=question.created_by_user_id,
        created_at=question.created_at,
        updated_at=question.updated_at,
    )

    return ExamQuestionReadAdmin(
        id=loaded_eq.id,
        exam_id=loaded_eq.exam_id,
        question_id=loaded_eq.question_id,
        marks=loaded_eq.marks,
        display_order=loaded_eq.display_order,
        question=q_read,
    )


@router.delete(
    "/admin/exams/{exam_id}/questions/{question_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a question from an examination",
)
async def remove_question_from_exam(
    exam_id: str,
    question_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_UPDATE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    stmt = select(ExamQuestion).where(
        ExamQuestion.exam_id == exam_id,
        ExamQuestion.question_id == question_id,
    )
    res = await db.execute(stmt)
    eq = res.scalar_one_or_none()
    if not eq:
        raise HTTPException(status_code=404, detail="Question is not attached to this exam.")

    await db.delete(eq)
    await db.commit()


@router.put(
    "/admin/exams/{exam_id}/questions/reorder",
    status_code=status.HTTP_200_OK,
    summary="Reorder questions and update marks within an examination",
)
async def reorder_exam_questions(
    exam_id: str,
    payload: ExamQuestionReorderRequest,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_UPDATE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    for item in payload.items:
        res = await db.execute(
            select(ExamQuestion).where(
                ExamQuestion.exam_id == exam_id,
                ExamQuestion.question_id == item.question_id,
            )
        )
        eq = res.scalar_one_or_none()
        if eq:
            eq.display_order = item.display_order
            if item.marks is not None:
                eq.marks = item.marks

    await db.commit()
    return {"message": "Questions reordered successfully."}


# ============================================================================
# Exam Lifecycle Actions (Publish, Unpublish, Archive)
# ============================================================================

@router.post(
    "/admin/exams/{exam_id}/publish",
    response_model=ExamReadAdmin,
    summary="Publish an examination",
)
async def publish_exam(
    exam_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_PUBLISH)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    # Must contain at least one question
    q_count_res = await db.execute(
        select(func.count(ExamQuestion.id)).where(ExamQuestion.exam_id == exam.id)
    )
    if (q_count_res.scalar() or 0) == 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot publish an empty examination. Please attach at least one question.",
        )

    exam.status = ExamStatus.PUBLISHED.value
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="EXAM_PUBLISHED",
            resource_type="exam",
            resource_id=exam.id,
            payload=json.dumps({"course_id": exam.course_id, "title": exam.title}),
        )
    )
    await db.commit()
    await db.refresh(exam)
    return exam


@router.post(
    "/admin/exams/{exam_id}/unpublish",
    response_model=ExamReadAdmin,
    summary="Unpublish an examination",
)
async def unpublish_exam(
    exam_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_PUBLISH)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    exam.status = ExamStatus.UNPUBLISHED.value
    await db.commit()
    await db.refresh(exam)
    return exam


@router.post(
    "/admin/exams/{exam_id}/archive",
    response_model=ExamReadAdmin,
    summary="Archive an examination",
)
async def archive_exam(
    exam_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_DELETE)),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found.")

    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    exam.status = ExamStatus.ARCHIVED.value
    await db.commit()
    await db.refresh(exam)
    return exam


# ============================================================================
# Student Examination Discovery & Taking Endpoints
# ============================================================================

@router.get(
    "/student/courses/{course_id}/exams",
    response_model=List[ExamReadStudent],
    summary="List published examinations for an actively enrolled student",
)
async def list_course_exams_student(
    course_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_student_active_enrollment(current_user, course_id, db)

    stmt = (
        select(Exam, func.count(ExamQuestion.id).label("q_count"))
        .outerjoin(ExamQuestion, ExamQuestion.exam_id == Exam.id)
        .where(
            Exam.course_id == course_id,
            Exam.status == ExamStatus.PUBLISHED.value,
        )
        .group_by(Exam.id)
        .order_by(Exam.created_at.asc())
    )
    res = await db.execute(stmt)

    exams_list = []
    for exam, count in res.all():
        exams_list.append(
            ExamReadStudent(
                id=exam.id,
                title=exam.title,
                description=exam.description,
                course_id=exam.course_id,
                module_id=exam.module_id,
                lesson_id=exam.lesson_id,
                duration_minutes=exam.duration_minutes,
                total_marks=exam.total_marks,
                passing_percentage=exam.passing_percentage,
                attempt_limit=exam.attempt_limit,
                start_at=exam.start_at,
                end_at=exam.end_at,
                questions_count=count or 0,
                created_at=exam.created_at,
            )
        )
    return exams_list


@router.get(
    "/student/exams/{exam_id}",
    response_model=ExamReadStudent,
    summary="Get pre-flight examination metadata for student",
)
async def get_exam_student(
    exam_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam or exam.status != ExamStatus.PUBLISHED.value:
        raise HTTPException(status_code=404, detail="Examination not found or not published.")

    await _verify_student_active_enrollment(current_user, exam.course_id, db)

    q_count_res = await db.execute(
        select(func.count(ExamQuestion.id)).where(ExamQuestion.exam_id == exam.id)
    )
    count = q_count_res.scalar() or 0

    return ExamReadStudent(
        id=exam.id,
        title=exam.title,
        description=exam.description,
        course_id=exam.course_id,
        module_id=exam.module_id,
        lesson_id=exam.lesson_id,
        duration_minutes=exam.duration_minutes,
        total_marks=exam.total_marks,
        passing_percentage=exam.passing_percentage,
        attempt_limit=exam.attempt_limit,
        start_at=exam.start_at,
        end_at=exam.end_at,
        questions_count=count,
        created_at=exam.created_at,
    )


@router.post(
    "/student/exams/{exam_id}/attempts",
    response_model=ExamAttemptStartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Start a new examination attempt (Server-authoritative timer)",
)
async def start_exam_attempt(
    exam_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    exam = await db.get(Exam, exam_id)
    if not exam or exam.status != ExamStatus.PUBLISHED.value:
        raise HTTPException(status_code=404, detail="Examination not found or not published.")

    await _verify_student_active_enrollment(current_user, exam.course_id, db)

    now = utc_now()

    # Schedule window check
    if exam.start_at and now < ensure_utc(exam.start_at):
        raise HTTPException(status_code=400, detail="This examination has not started yet.")
    if exam.end_at and now > ensure_utc(exam.end_at):
        raise HTTPException(status_code=400, detail="This examination has closed.")

    # Check existing attempts
    stmt = (
        select(ExamAttempt)
        .where(
            ExamAttempt.exam_id == exam_id,
            ExamAttempt.student_id == current_user.id,
        )
        .order_by(ExamAttempt.attempt_number.desc())
    )
    res = await db.execute(stmt)
    existing_attempts = res.scalars().all()

    # Check for active attempt
    has_expired_updates = False
    for att in existing_attempts:
        if att.status == AttemptStatus.IN_PROGRESS.value:
            # Check if expired
            if now > ensure_utc(att.expires_at):
                att.status = AttemptStatus.EXPIRED.value
                has_expired_updates = True
            else:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An examination attempt is already in progress. Please continue your active attempt.",
                )

    # If an active attempt was marked expired, commit it immediately so that
    # subsequent checks (such as attempt limit) never roll back the expiration transition.
    if has_expired_updates:
        await db.commit()

    # Check attempt limit
    if exam.attempt_limit > 0 and len(existing_attempts) >= exam.attempt_limit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum attempt limit ({exam.attempt_limit}) reached for this examination.",
        )

    # Verify questions exist
    q_count_res = await db.execute(
        select(func.count(ExamQuestion.id)).where(ExamQuestion.exam_id == exam.id)
    )
    q_count = q_count_res.scalar() or 0
    if q_count == 0:
        raise HTTPException(status_code=400, detail="Examination has no questions configured.")

    next_attempt_number = len(existing_attempts) + 1
    expires_at = now + timedelta(minutes=exam.duration_minutes)

    attempt = ExamAttempt(
        exam_id=exam.id,
        student_id=current_user.id,
        attempt_number=next_attempt_number,
        status=AttemptStatus.IN_PROGRESS.value,
        started_at=now,
        expires_at=expires_at,
        total_marks=exam.total_marks,
    )
    db.add(attempt)

    try:
        await db.flush()
        db.add(
            AuditLog(
                user_id=current_user.id,
                action="EXAM_ATTEMPT_STARTED",
                resource_type="exam_attempt",
                resource_id=attempt.id,
                payload=json.dumps({
                    "exam_id": exam.id,
                    "attempt_number": next_attempt_number,
                    "duration_minutes": exam.duration_minutes,
                }),
            )
        )
        await db.commit()
        await db.refresh(attempt)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An examination attempt is already in progress or a conflicting attempt was started. Please continue your active attempt.",
        )

    return ExamAttemptStartResponse(
        id=attempt.id,
        exam_id=attempt.exam_id,
        attempt_number=attempt.attempt_number,
        status=attempt.status,
        started_at=attempt.started_at,
        expires_at=attempt.expires_at,
        duration_minutes=exam.duration_minutes,
        total_marks=attempt.total_marks,
        questions_count=q_count,
    )


@router.get(
    "/student/exams/{exam_id}/active-attempt",
    response_model=Optional[ExamAttemptStartResponse],
    summary="Get current active attempt for an examination",
)
async def get_active_exam_attempt(
    exam_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = utc_now()
    stmt = (
        select(ExamAttempt)
        .where(
            ExamAttempt.exam_id == exam_id,
            ExamAttempt.student_id == current_user.id,
            ExamAttempt.status == AttemptStatus.IN_PROGRESS.value,
        )
    )
    res = await db.execute(stmt)
    attempt = res.scalar_one_or_none()
    if not attempt:
        return None

    if now > ensure_utc(attempt.expires_at):
        attempt.status = AttemptStatus.EXPIRED.value
        await db.commit()
        return None

    exam = await db.get(Exam, attempt.exam_id)
    q_count_res = await db.execute(
        select(func.count(ExamQuestion.id)).where(ExamQuestion.exam_id == exam_id)
    )
    q_count = q_count_res.scalar() or 0

    return ExamAttemptStartResponse(
        id=attempt.id,
        exam_id=attempt.exam_id,
        attempt_number=attempt.attempt_number,
        status=attempt.status,
        started_at=attempt.started_at,
        expires_at=attempt.expires_at,
        duration_minutes=exam.duration_minutes if exam else 30,
        total_marks=attempt.total_marks,
        questions_count=q_count,
    )


@router.get(
    "/student/attempts/{attempt_id}",
    response_model=ExamAttemptDetailStudent,
    summary="Get examination attempt questions and saved answers (Zero answer-leakage)",
)
async def get_attempt_detail_student(
    attempt_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .options(
            selectinload(ExamAttempt.exam)
            .selectinload(Exam.exam_questions)
            .selectinload(ExamQuestion.question)
            .selectinload(Question.options),
            selectinload(ExamAttempt.answers),
        )
        .where(ExamAttempt.id == attempt_id)
    )
    res = await db.execute(stmt)
    attempt = res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    # IDOR Protection
    if attempt.student_id != current_user.id:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    now = utc_now()

    # Auto-expire if time ran out
    if attempt.status == AttemptStatus.IN_PROGRESS.value and now > (ensure_utc(attempt.expires_at) + timedelta(seconds=SUBMISSION_GRACE_PERIOD_SECONDS)):
        attempt.status = AttemptStatus.EXPIRED.value
        await db.commit()
        await db.refresh(attempt)

    exam = attempt.exam

    # Build safe student-facing questions (ZERO is_correct or explanation)
    student_questions = []
    for eq in exam.exam_questions:
        q = eq.question
        opts = [
            QuestionOptionReadStudent(
                id=o.id,
                question_id=o.question_id,
                option_text=o.option_text,
                display_order=o.display_order,
            )
            for o in q.options
        ]
        q_read = QuestionReadStudent(
            id=q.id,
            question_text=q.question_text,
            question_type=q.question_type,
            default_marks=q.default_marks,
            options=opts,
        )
        student_questions.append(
            ExamQuestionReadStudent(
                id=eq.id,
                exam_id=eq.exam_id,
                question_id=eq.question_id,
                marks=eq.marks,
                display_order=eq.display_order,
                question=q_read,
            )
        )

    saved_answers = [
        StudentAnswerRead(
            id=a.id,
            attempt_id=a.attempt_id,
            exam_question_id=a.exam_question_id,
            selected_option_ids=json.loads(a.selected_option_ids) if a.selected_option_ids else None,
            answer_text=a.answer_text,
            saved_at=a.saved_at,
        )
        for a in attempt.answers
    ]

    exam_read_student = ExamReadStudent(
        id=exam.id,
        title=exam.title,
        description=exam.description,
        course_id=exam.course_id,
        module_id=exam.module_id,
        lesson_id=exam.lesson_id,
        duration_minutes=exam.duration_minutes,
        total_marks=exam.total_marks,
        passing_percentage=exam.passing_percentage,
        attempt_limit=exam.attempt_limit,
        start_at=exam.start_at,
        end_at=exam.end_at,
        questions_count=len(student_questions),
        created_at=exam.created_at,
    )

    return ExamAttemptDetailStudent(
        id=attempt.id,
        exam_id=attempt.exam_id,
        attempt_number=attempt.attempt_number,
        status=attempt.status,
        started_at=attempt.started_at,
        expires_at=attempt.expires_at,
        duration_minutes=exam.duration_minutes,
        total_marks=attempt.total_marks,
        exam=exam_read_student,
        questions=student_questions,
        saved_answers=saved_answers,
    )


@router.post(
    "/student/attempts/{attempt_id}/answers",
    response_model=StudentAnswerRead,
    summary="Save or update an answer draft during an active examination attempt",
)
async def save_student_answer(
    attempt_id: str,
    payload: StudentAnswerSaveRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    attempt = await db.get(ExamAttempt, attempt_id)
    if not attempt or attempt.student_id != current_user.id:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    if attempt.status != AttemptStatus.IN_PROGRESS.value:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot save answer: attempt is not in progress (status: '{attempt.status}').",
        )

    now = utc_now()
    if now > (ensure_utc(attempt.expires_at) + timedelta(seconds=SUBMISSION_GRACE_PERIOD_SECONDS)):
        attempt.status = AttemptStatus.EXPIRED.value
        await db.commit()
        raise HTTPException(
            status_code=400,
            detail="Cannot save answer: examination time has expired.",
        )

    # Verify exam question belongs to this exam
    eq_stmt = select(ExamQuestion).where(
        ExamQuestion.id == payload.exam_question_id,
        ExamQuestion.exam_id == attempt.exam_id,
    )
    eq_res = await db.execute(eq_stmt)
    eq = eq_res.scalar_one_or_none()
    if not eq:
        raise HTTPException(status_code=400, detail="Invalid exam question reference.")

    # Find existing answer or create new
    ans_stmt = select(StudentAnswer).where(
        StudentAnswer.attempt_id == attempt.id,
        StudentAnswer.exam_question_id == eq.id,
    )
    ans_res = await db.execute(ans_stmt)
    answer = ans_res.scalar_one_or_none()

    clean_selected = (
        json.dumps(payload.selected_option_ids)
        if payload.selected_option_ids is not None
        else None
    )
    clean_text = payload.answer_text.strip() if payload.answer_text else None

    if answer:
        answer.selected_option_ids = clean_selected
        answer.answer_text = clean_text
        answer.saved_at = now
    else:
        answer = StudentAnswer(
            attempt_id=attempt.id,
            exam_question_id=eq.id,
            selected_option_ids=clean_selected,
            answer_text=clean_text,
            saved_at=now,
        )
        db.add(answer)

    await db.commit()
    await db.refresh(answer)

    return StudentAnswerRead(
        id=answer.id,
        attempt_id=answer.attempt_id,
        exam_question_id=answer.exam_question_id,
        selected_option_ids=payload.selected_option_ids,
        answer_text=answer.answer_text,
        saved_at=answer.saved_at,
    )


@router.post(
    "/student/attempts/{attempt_id}/submit",
    response_model=ExamSubmitResponse,
    summary="Submit examination attempt (Locks attempt and preserves answers)",
)
async def submit_exam_attempt(
    attempt_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    attempt = await db.get(ExamAttempt, attempt_id)
    if not attempt or attempt.student_id != current_user.id:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    # Idempotent return if already submitted
    if attempt.status in (AttemptStatus.SUBMITTED.value, AttemptStatus.EVALUATED.value):
        return ExamSubmitResponse(
            id=attempt.id,
            exam_id=attempt.exam_id,
            attempt_number=attempt.attempt_number,
            status=attempt.status,
            submitted_at=attempt.submitted_at or attempt.updated_at,
            total_marks=attempt.total_marks,
            message="Examination attempt was already submitted.",
        )

    if attempt.status != AttemptStatus.IN_PROGRESS.value:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot submit attempt with status '{attempt.status}'.",
        )

    now = utc_now()
    # Check if late beyond grace period
    if now > (ensure_utc(attempt.expires_at) + timedelta(seconds=SUBMISSION_GRACE_PERIOD_SECONDS)):
        attempt.status = AttemptStatus.EXPIRED.value
        attempt.submitted_at = now
        await auto_grade_attempt(attempt, db)
        await db.commit()
        return ExamSubmitResponse(
            id=attempt.id,
            exam_id=attempt.exam_id,
            attempt_number=attempt.attempt_number,
            status=attempt.status,
            submitted_at=now,
            total_marks=attempt.total_marks,
            message="Time expired. Examination marked as expired.",
        )

    attempt.submitted_at = now
    await auto_grade_attempt(attempt, db)

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="EXAM_ATTEMPT_SUBMITTED",
            resource_type="exam_attempt",
            resource_id=attempt.id,
            payload=json.dumps({
                "exam_id": attempt.exam_id,
                "attempt_number": attempt.attempt_number,
                "submitted_at": now.isoformat(),
                "status": attempt.status,
                "obtained_marks": attempt.obtained_marks,
            }),
        )
    )

    await db.commit()
    await db.refresh(attempt)

    return ExamSubmitResponse(
        id=attempt.id,
        exam_id=attempt.exam_id,
        attempt_number=attempt.attempt_number,
        status=attempt.status,
        submitted_at=attempt.submitted_at,
        total_marks=attempt.total_marks,
        message="Examination submitted successfully.",
    )


async def auto_grade_attempt(attempt: ExamAttempt, db: AsyncSession) -> None:
    """
    Auto-grades all objective questions for an exam attempt.
    Creates missing StudentAnswer rows for unattempted questions.
    If all questions are objective, marks the attempt as EVALUATED and computes score/pass status.
    """
    now = utc_now()
    eq_stmt = (
        select(ExamQuestion)
        .options(
            selectinload(ExamQuestion.question).selectinload(Question.options)
        )
        .where(ExamQuestion.exam_id == attempt.exam_id)
        .order_by(ExamQuestion.display_order.asc())
    )
    eq_res = await db.execute(eq_stmt)
    exam_questions = eq_res.scalars().all()

    ans_stmt = select(StudentAnswer).where(StudentAnswer.attempt_id == attempt.id)
    ans_res = await db.execute(ans_stmt)
    existing_answers = {ans.exam_question_id: ans for ans in ans_res.scalars().all()}

    exam = await db.get(Exam, attempt.exam_id)
    all_answers = []

    for eq in exam_questions:
        q = eq.question
        ans = existing_answers.get(eq.id)
        if not ans:
            ans = StudentAnswer(
                attempt_id=attempt.id,
                exam_question_id=eq.id,
                selected_option_ids=None,
                answer_text=None,
                saved_at=now,
                is_graded=False,
            )
            db.add(ans)

        q_type = q.question_type.upper() if q.question_type else ""
        if q_type in (QuestionType.SINGLE_CHOICE.value, QuestionType.TRUE_FALSE.value):
            correct_opts = [o.id for o in q.options if o.is_correct]
            selected = []
            if ans.selected_option_ids:
                try:
                    parsed = json.loads(ans.selected_option_ids) if isinstance(ans.selected_option_ids, str) else ans.selected_option_ids
                    if isinstance(parsed, list):
                        selected = parsed
                    elif parsed is not None:
                        selected = [parsed]
                except Exception:
                    selected = [ans.selected_option_ids]

            if len(selected) == 1 and len(correct_opts) == 1 and str(selected[0]) == str(correct_opts[0]):
                ans.awarded_marks = float(eq.marks)
            else:
                ans.awarded_marks = 0.0
            ans.is_graded = True
            ans.evaluated_at = now
        elif q_type == QuestionType.MULTIPLE_CHOICE.value:
            correct_opts_set = {str(o.id) for o in q.options if o.is_correct}
            selected = []
            if ans.selected_option_ids:
                try:
                    parsed = json.loads(ans.selected_option_ids) if isinstance(ans.selected_option_ids, str) else ans.selected_option_ids
                    if isinstance(parsed, list):
                        selected = parsed
                    elif parsed is not None:
                        selected = [parsed]
                except Exception:
                    selected = [ans.selected_option_ids]
            selected_set = {str(s) for s in selected}
            if len(correct_opts_set) > 0 and selected_set == correct_opts_set:
                ans.awarded_marks = float(eq.marks)
            else:
                ans.awarded_marks = 0.0
            ans.is_graded = True
            ans.evaluated_at = now
        else:
            # Descriptive questions (SHORT_ANSWER, ESSAY)
            if not ans.is_graded:
                ans.is_graded = False
                ans.awarded_marks = None

        all_answers.append(ans)

    all_graded = len(all_answers) > 0 and all(a.is_graded for a in all_answers)
    if all_graded:
        attempt.obtained_marks = float(round(sum(a.awarded_marks or 0.0 for a in all_answers), 2))
        attempt.percentage = (
            float(round((attempt.obtained_marks / attempt.total_marks * 100.0), 2))
            if attempt.total_marks > 0
            else 0.0
        )
        attempt.is_passed = attempt.percentage >= (exam.passing_percentage if exam else 0.0)
        attempt.status = AttemptStatus.EVALUATED.value
        attempt.evaluated_at = now
    else:
        if attempt.status != AttemptStatus.EXPIRED.value:
            attempt.status = AttemptStatus.SUBMITTED.value
        attempt.obtained_marks = float(round(sum(a.awarded_marks or 0.0 for a in all_answers if a.is_graded and a.awarded_marks is not None), 2))
        attempt.percentage = (
            float(round((attempt.obtained_marks / attempt.total_marks * 100.0), 2))
            if attempt.total_marks > 0
            else 0.0
        )
        attempt.is_passed = None


@router.get(
    "/student/exams/{exam_id}/attempts",
    response_model=List[StudentAttemptSummary],
    summary="List student's historical attempts for an examination",
)
async def list_student_exam_attempts(
    exam_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .where(
            ExamAttempt.exam_id == exam_id,
            ExamAttempt.student_id == current_user.id,
        )
        .order_by(ExamAttempt.attempt_number.asc())
    )
    res = await db.execute(stmt)
    return res.scalars().all()


# ============================================================================
# Teacher Evaluation & Grading Endpoints
# ============================================================================

def _get_course_title(course: Optional[Course]) -> Optional[str]:
    if not course:
        return None
    if getattr(course, "translations", None) and len(course.translations) > 0:
        return course.translations[0].title
    return getattr(course, "slug", "Course")


@router.get(
    "/admin/attempts/evaluation-queue",
    response_model=List[AttemptEvaluationQueueItem],
    summary="Get queue of examination attempts for evaluation and grading",
)
async def get_evaluation_queue(
    course_id: Optional[str] = Query(None),
    exam_id: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_GRADE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .options(
            selectinload(ExamAttempt.exam).selectinload(Exam.course),
            selectinload(ExamAttempt.exam).selectinload(Exam.exam_questions),
            selectinload(ExamAttempt.student),
            selectinload(ExamAttempt.answers),
        )
        .join(Exam, Exam.id == ExamAttempt.exam_id)
        .order_by(ExamAttempt.submitted_at.desc().nullslast(), ExamAttempt.started_at.desc())
    )

    if not _is_staff_admin_or_academic(current_user):
        teacher_courses_stmt = select(Course.id).where(Course.instructor_id == current_user.id)
        tc_res = await db.execute(teacher_courses_stmt)
        allowed_course_ids = [c[0] for c in tc_res.all()]
        stmt = stmt.where(Exam.course_id.in_(allowed_course_ids))

    if course_id:
        stmt = stmt.where(Exam.course_id == course_id)
    if exam_id:
        stmt = stmt.where(ExamAttempt.exam_id == exam_id)
    if status_filter:
        stmt = stmt.where(ExamAttempt.status == status_filter.upper().strip())
    else:
        # Default: show SUBMITTED, EVALUATED, and EXPIRED
        stmt = stmt.where(ExamAttempt.status.in_([
            AttemptStatus.SUBMITTED.value,
            AttemptStatus.EVALUATED.value,
            AttemptStatus.EXPIRED.value,
        ]))

    res = await db.execute(stmt)
    attempts = res.scalars().all()

    items = []
    for att in attempts:
        exam = att.exam
        student = att.student
        course = exam.course if exam else None

        # Calculate pending manual count
        answers_by_eq = {ans.exam_question_id: ans for ans in att.answers}
        pending_count = 0
        if exam and exam.exam_questions:
            for eq in exam.exam_questions:
                ans = answers_by_eq.get(eq.id)
                if not ans or not ans.is_graded:
                    pending_count += 1

        items.append(
            AttemptEvaluationQueueItem(
                id=att.id,
                exam_id=att.exam_id,
                exam_title=exam.title if exam else "Unknown Exam",
                course_id=exam.course_id if exam else "",
                course_title=_get_course_title(course),
                student_id=att.student_id,
                student_name=student.full_name if student else "Unknown Student",
                student_email=student.email if student else None,
                attempt_number=att.attempt_number,
                status=att.status,
                started_at=att.started_at,
                submitted_at=att.submitted_at,
                evaluated_at=att.evaluated_at,
                total_marks=att.total_marks,
                obtained_marks=att.obtained_marks,
                percentage=att.percentage,
                is_passed=att.is_passed,
                total_questions=len(exam.exam_questions) if exam and exam.exam_questions else 0,
                pending_manual_grading_count=pending_count,
            )
        )

    return items


@router.get(
    "/admin/attempts/{attempt_id}/evaluation",
    response_model=AttemptEvaluationDetail,
    summary="Get full attempt details with questions, student answers, and grading rubrics for teacher evaluation",
)
async def get_attempt_evaluation(
    attempt_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_GRADE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .options(
            selectinload(ExamAttempt.exam).selectinload(Exam.course),
            selectinload(ExamAttempt.exam)
            .selectinload(Exam.exam_questions)
            .selectinload(ExamQuestion.question)
            .selectinload(Question.options),
            selectinload(ExamAttempt.student),
            selectinload(ExamAttempt.answers),
        )
        .where(ExamAttempt.id == attempt_id)
    )
    res = await db.execute(stmt)
    attempt = res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    exam = attempt.exam
    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    student = attempt.student
    course = exam.course if exam else None

    answers_by_eq = {ans.exam_question_id: ans for ans in attempt.answers}
    question_details = []
    pending_count = 0

    for eq in exam.exam_questions:
        q = eq.question
        ans = answers_by_eq.get(eq.id)

        ans_detail = None
        if ans:
            selected_opts = None
            if ans.selected_option_ids:
                try:
                    selected_opts = json.loads(ans.selected_option_ids) if isinstance(ans.selected_option_ids, str) else ans.selected_option_ids
                    if not isinstance(selected_opts, list):
                        selected_opts = [str(selected_opts)]
                except Exception:
                    selected_opts = [ans.selected_option_ids]

            ans_detail = StudentAnswerEvaluationDetail(
                id=ans.id,
                selected_option_ids=selected_opts,
                answer_text=ans.answer_text,
                saved_at=ans.saved_at,
                is_graded=ans.is_graded,
                awarded_marks=ans.awarded_marks,
                teacher_feedback=ans.teacher_feedback,
                evaluated_at=ans.evaluated_at,
            )
            if not ans.is_graded:
                pending_count += 1
        else:
            pending_count += 1

        opts = [
            QuestionEvaluationOption(
                id=o.id,
                option_text=o.option_text,
                is_correct=o.is_correct,
                display_order=o.display_order,
            )
            for o in q.options
        ]

        question_details.append(
            QuestionEvaluationDetail(
                exam_question_id=eq.id,
                question_id=q.id,
                question_text=q.question_text,
                question_type=q.question_type,
                max_marks=eq.marks,
                display_order=eq.display_order,
                explanation=q.explanation,
                options=opts,
                student_answer=ans_detail,
            )
        )

    return AttemptEvaluationDetail(
        id=attempt.id,
        exam_id=attempt.exam_id,
        exam_title=exam.title,
        course_id=exam.course_id,
        course_title=_get_course_title(course),
        student_id=attempt.student_id,
        student_name=student.full_name if student else "Unknown Student",
        student_email=student.email if student else None,
        attempt_number=attempt.attempt_number,
        status=attempt.status,
        started_at=attempt.started_at,
        submitted_at=attempt.submitted_at,
        evaluated_at=attempt.evaluated_at,
        duration_minutes=exam.duration_minutes,
        total_marks=attempt.total_marks,
        obtained_marks=attempt.obtained_marks,
        percentage=attempt.percentage,
        is_passed=attempt.is_passed,
        passing_percentage=exam.passing_percentage,
        pending_manual_grading_count=pending_count,
        questions=question_details,
    )


@router.post(
    "/admin/attempts/{attempt_id}/answers/{exam_question_id}/grade",
    response_model=ManualGradeSubmitResponse,
    summary="Award marks and provide teacher feedback for a specific question answer",
)
async def grade_student_answer(
    attempt_id: str,
    exam_question_id: str,
    payload: ManualGradeSubmitRequest,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_GRADE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .options(
            selectinload(ExamAttempt.exam).selectinload(Exam.exam_questions),
            selectinload(ExamAttempt.answers),
        )
        .where(ExamAttempt.id == attempt_id)
    )
    res = await db.execute(stmt)
    attempt = res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    if attempt.status == AttemptStatus.IN_PROGRESS.value:
        raise HTTPException(status_code=400, detail="Cannot grade an attempt that is still in progress.")

    exam = attempt.exam
    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    # Locate exam question
    eq = next((q for q in exam.exam_questions if q.id == exam_question_id), None)
    if not eq:
        raise HTTPException(status_code=404, detail="Exam question not found in this examination.")

    # Validate awarded_marks bounds
    if payload.awarded_marks < 0.0 or payload.awarded_marks > eq.marks:
        raise HTTPException(
            status_code=422,
            detail=f"Awarded marks must be between 0 and {eq.marks}.",
        )

    now = utc_now()
    ans = next((a for a in attempt.answers if a.exam_question_id == eq.id), None)
    if not ans:
        ans = StudentAnswer(
            attempt_id=attempt.id,
            exam_question_id=eq.id,
            selected_option_ids=None,
            answer_text=None,
            saved_at=now,
        )
        db.add(ans)
        attempt.answers.append(ans)

    ans.awarded_marks = float(payload.awarded_marks)
    ans.teacher_feedback = payload.teacher_feedback.strip() if payload.teacher_feedback else None
    ans.is_graded = True
    ans.evaluated_at = now

    # Update running obtained marks
    current_obtained = sum(a.awarded_marks or 0.0 for a in attempt.answers if a.is_graded and a.awarded_marks is not None)
    attempt.obtained_marks = float(round(current_obtained, 2))

    # Count pending
    pending_count = 0
    ans_by_eq = {a.exam_question_id: a for a in attempt.answers}
    for q_item in exam.exam_questions:
        a = ans_by_eq.get(q_item.id)
        if not a or not a.is_graded:
            pending_count += 1

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="EXAM_QUESTION_MANUALLY_GRADED",
            resource_type="student_answer",
            resource_id=ans.id,
            payload=json.dumps({
                "attempt_id": attempt.id,
                "exam_question_id": eq.id,
                "awarded_marks": ans.awarded_marks,
                "max_marks": eq.marks,
            }),
        )
    )

    await db.commit()
    await db.refresh(ans)

    return ManualGradeSubmitResponse(
        exam_question_id=eq.id,
        awarded_marks=ans.awarded_marks,
        teacher_feedback=ans.teacher_feedback,
        is_graded=ans.is_graded,
        evaluated_at=ans.evaluated_at,
        current_obtained_marks=attempt.obtained_marks or 0.0,
        pending_manual_grading_count=pending_count,
    )


@router.post(
    "/admin/attempts/{attempt_id}/finalize-evaluation",
    response_model=EvaluationFinalizeResponse,
    summary="Finalize evaluation for an examination attempt, computing final score, percentage, and pass/fail status",
)
async def finalize_attempt_evaluation(
    attempt_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.EXAMS_GRADE)),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(ExamAttempt)
        .options(
            selectinload(ExamAttempt.exam).selectinload(Exam.exam_questions),
            selectinload(ExamAttempt.answers),
        )
        .where(ExamAttempt.id == attempt_id)
    )
    res = await db.execute(stmt)
    attempt = res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found.")

    if attempt.status == AttemptStatus.IN_PROGRESS.value:
        raise HTTPException(status_code=400, detail="Cannot finalize an attempt that is still in progress.")

    exam = attempt.exam
    await _verify_teacher_course_authorization(current_user, exam.course_id, db)

    ans_by_eq = {a.exam_question_id: a for a in attempt.answers}
    ungraded_count = 0
    for eq in exam.exam_questions:
        a = ans_by_eq.get(eq.id)
        if not a or not a.is_graded:
            ungraded_count += 1

    if ungraded_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot finalize evaluation: there are {ungraded_count} question(s) still ungraded.",
        )

    now = utc_now()
    total_obtained = sum(a.awarded_marks or 0.0 for a in attempt.answers)
    attempt.obtained_marks = float(round(total_obtained, 2))
    attempt.percentage = (
        float(round((attempt.obtained_marks / attempt.total_marks * 100.0), 2))
        if attempt.total_marks > 0
        else 0.0
    )
    attempt.is_passed = attempt.percentage >= exam.passing_percentage
    attempt.status = AttemptStatus.EVALUATED.value
    attempt.evaluated_at = now

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="EXAM_EVALUATION_FINALIZED",
            resource_type="exam_attempt",
            resource_id=attempt.id,
            payload=json.dumps({
                "exam_id": attempt.exam_id,
                "student_id": attempt.student_id,
                "obtained_marks": attempt.obtained_marks,
                "total_marks": attempt.total_marks,
                "percentage": attempt.percentage,
                "is_passed": attempt.is_passed,
                "evaluated_at": now.isoformat(),
            }),
        )
    )

    await db.commit()
    await db.refresh(attempt)

    return EvaluationFinalizeResponse(
        id=attempt.id,
        status=attempt.status,
        obtained_marks=attempt.obtained_marks,
        total_marks=attempt.total_marks,
        percentage=attempt.percentage,
        is_passed=attempt.is_passed,
        evaluated_at=attempt.evaluated_at,
        message="Examination attempt evaluation successfully finalized.",
    )

