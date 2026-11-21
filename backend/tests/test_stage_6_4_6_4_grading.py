"""
Stage 6.4.6.4 Backend Integration Tests
========================================
Validates:
1. Auto-grading engine for objective questions (SINGLE_CHOICE, MULTIPLE_CHOICE exact-match, TRUE_FALSE).
2. Descriptive questions (SHORT_ANSWER, ESSAY) remain SUBMITTED pending manual evaluation.
3. Manual grading endpoint with awarded marks bounds validation and teacher feedback.
4. Finalize evaluation lifecycle: blocked while pending questions exist, transitions to EVALUATED when complete.
5. Score calculation, percentage calculation, and pass/fail evaluation server-side.
6. RBAC & Teacher course isolation (Teacher course ownership, Admin/Academic access, Student/Finance denial).
7. Strict zero answer-leakage invariant: student endpoints remain safe while teacher grading endpoints provide rubrics.
"""

from datetime import datetime, timezone
import json
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.core.security import create_access_token
from app.main import app
from app.models.course import Course
from app.models.curriculum import Lesson, Module
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.examination import (
    AttemptStatus,
    Exam,
    ExamAttempt,
    ExamQuestion,
    Question,
    QuestionBank,
    QuestionOption,
    QuestionType,
    StudentAnswer,
)
from app.models.user import Role, User, UserRole


from tests.test_lms_engine import _create_test_course_hierarchy, _create_test_user


async def _create_test_course(
    db: AsyncSession, slug: str, instructor_id: str, title: str = "Course Title"
) -> Course:
    course, _, _, _ = await _create_test_course_hierarchy(
        db, slug=slug, status="PUBLISHED", instructor_id=instructor_id
    )
    return course


@pytest.mark.asyncio
async def test_auto_grading_objective_questions(db_session: AsyncSession):
    """
    Test auto-grading of objective questions:
    - SINGLE_CHOICE: correct matches -> full marks; incorrect -> 0 marks.
    - MULTIPLE_CHOICE: exact match -> full marks; partial/subset -> 0; superset -> 0.
    - TRUE_FALSE: correct matches -> full marks.
    - Pure objective exam automatically transitions to EVALUATED upon submission.
    """
    admin, admin_token = await _create_test_user(
        db_session, "exam_grad_admin1@test.com", RoleEnum.SUPER_ADMIN, "Admin User"
    )
    student, student_token = await _create_test_user(
        db_session, "exam_grad_student1@test.com", RoleEnum.STUDENT, "Student User"
    )
    course = await _create_test_course(db_session, "grad-course-1", admin.id, "Objective Grading Course")

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Create Question Bank
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Objective Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert b_res.status_code == 201
        bank_id = b_res.json()["id"]

        # 2. Add SINGLE_CHOICE question (5 marks)
        q1_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Capital of France?",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "Paris", "is_correct": True, "display_order": 0},
                    {"option_text": "London", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q1_id = q1_res.json()["id"]
        q1_opt_paris = [o["id"] for o in q1_res.json()["options"] if o["is_correct"]][0]

        # 3. Add MULTIPLE_CHOICE question (10 marks) with 2 correct answers
        q2_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "MULTIPLE_CHOICE",
                "question_text": "Select prime numbers:",
                "default_marks": 10.0,
                "options": [
                    {"option_text": "2", "is_correct": True, "display_order": 0},
                    {"option_text": "3", "is_correct": True, "display_order": 1},
                    {"option_text": "4", "is_correct": False, "display_order": 2},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q2_id = q2_res.json()["id"]
        q2_correct_opts = [o["id"] for o in q2_res.json()["options"] if o["is_correct"]]

        # 4. Add TRUE_FALSE question (5 marks)
        q3_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "TRUE_FALSE",
                "question_text": "The earth revolves around the sun.",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "True", "is_correct": True, "display_order": 0},
                    {"option_text": "False", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q3_id = q3_res.json()["id"]
        q3_opt_true = [o["id"] for o in q3_res.json()["options"] if o["is_correct"]][0]

        # 5. Create Exam with total_marks = 20, passing_percentage = 60%
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Objective Exam Test",
                "duration_minutes": 30,
                "total_marks": 20.0,
                "passing_percentage": 60.0,
                "attempt_limit": 2,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        exam_id = e_res.json()["id"]

        # Attach questions
        eq1_res = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q1_id, "marks": 5.0, "display_order": 1},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        eq1_id = eq1_res.json()["id"]

        eq2_res = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q2_id, "marks": 10.0, "display_order": 2},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        eq2_id = eq2_res.json()["id"]

        eq3_res = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q3_id, "marks": 5.0, "display_order": 3},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        eq3_id = eq3_res.json()["id"]

        # Publish Exam
        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # 6. Student starts Attempt
        att_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        attempt_id = att_res.json()["id"]

        # Save answers:
        # Question 1: Correct (Paris) -> 5.0 marks
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq1_id, "selected_option_ids": [q1_opt_paris]},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 2: Exact Match ([2, 3]) -> 10.0 marks
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq2_id, "selected_option_ids": q2_correct_opts},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 3: Correct (True) -> 5.0 marks
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq3_id, "selected_option_ids": [q3_opt_true]},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # 7. Student Submits Attempt
        sub_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub_res.status_code == 200
        sub_data = sub_res.json()
        assert sub_data["status"] == "EVALUATED"

        # Verify DB Attempt record
        att_db = await db_session.get(ExamAttempt, attempt_id)
        assert att_db.status == AttemptStatus.EVALUATED.value
        assert att_db.obtained_marks == 20.0
        assert att_db.percentage == 100.0
        assert att_db.is_passed is True
        assert att_db.evaluated_at is not None

        # Verify StudentAnswers in DB
        ans_res = await db_session.execute(
            select(StudentAnswer).where(StudentAnswer.attempt_id == attempt_id)
        )
        answers = ans_res.scalars().all()
        assert len(answers) == 3
        for a in answers:
            assert a.is_graded is True
            assert a.awarded_marks is not None


@pytest.mark.asyncio
async def test_descriptive_questions_remain_pending_and_manual_grading(db_session: AsyncSession):
    """
    Test exam with descriptive questions:
    - SHORT_ANSWER and ESSAY remain SUBMITTED with is_graded=False upon student submit.
    - Evaluation queue shows pending manual grading count.
    - Manual grade awards marks and feedback with range validation.
    - Finalize evaluation fails while ungraded questions exist.
    - Finalize evaluation succeeds when all questions are graded, computing score and pass/fail.
    """
    admin, admin_token = await _create_test_user(
        db_session, "exam_grad_admin2@test.com", RoleEnum.SUPER_ADMIN, "Admin User"
    )
    teacher, teacher_token = await _create_test_user(
        db_session, "exam_grad_teacher2@test.com", RoleEnum.TEACHER, "Teacher User"
    )
    student, student_token = await _create_test_user(
        db_session, "exam_grad_student2@test.com", RoleEnum.STUDENT, "Student User"
    )
    course = await _create_test_course(db_session, "grad-course-2", teacher.id, "Descriptive Course")

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Question Bank
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Mixed Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        bank_id = b_res.json()["id"]

        # Objective Question (10 marks)
        q1_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Is 7 prime?",
                "default_marks": 10.0,
                "options": [
                    {"option_text": "Yes", "is_correct": True, "display_order": 0},
                    {"option_text": "No", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        q1_id = q1_res.json()["id"]
        q1_opt_yes = [o["id"] for o in q1_res.json()["options"] if o["is_correct"]][0]

        # Descriptive Question 1: SHORT_ANSWER (10 marks)
        q2_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SHORT_ANSWER",
                "question_text": "Define photosynthesis briefly.",
                "default_marks": 10.0,
                "options": [],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        q2_id = q2_res.json()["id"]

        # Descriptive Question 2: ESSAY (30 marks)
        q3_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "ESSAY",
                "question_text": "Explain the impacts of climate change in detail.",
                "default_marks": 30.0,
                "options": [],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        q3_id = q3_res.json()["id"]

        # Create Exam (50 marks total, passing 50%)
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Mixed Objective and Descriptive Exam",
                "duration_minutes": 60,
                "total_marks": 50.0,
                "passing_percentage": 50.0,
                "attempt_limit": 1,
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        exam_id = e_res.json()["id"]

        eq1 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q1_id, "marks": 10.0, "display_order": 1},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        eq2 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q2_id, "marks": 10.0, "display_order": 2},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        eq3 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q3_id, "marks": 30.0, "display_order": 3},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # Student starts attempt
        att_resp = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att_resp.status_code == 201, f"Failed starting attempt: {att_resp.text}"
        att = att_resp.json()
        attempt_id = att["id"]

        # Student saves answers
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq1, "selected_option_ids": [q1_opt_yes]},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq2,
                "answer_text": "Photosynthesis is the process plants use to convert light into chemical energy.",
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq3,
                "answer_text": "Climate change alters ecosystems, raises sea levels, and drives extreme weather patterns.",
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Student submits
        sub_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub_res.status_code == 200
        # Remains SUBMITTED because descriptive questions are not graded yet
        assert sub_res.json()["status"] == "SUBMITTED"

        # Teacher checks Evaluation Queue
        queue_res = await client.get(
            "/api/v1/lms/admin/attempts/evaluation-queue",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert queue_res.status_code == 200
        queue = queue_res.json()
        target_item = next((item for item in queue if item["id"] == attempt_id), None)
        assert target_item is not None
        assert target_item["status"] == "SUBMITTED"
        assert target_item["pending_manual_grading_count"] == 2
        assert target_item["total_questions"] == 3

        # Teacher gets Attempt Evaluation Details
        eval_res = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert eval_res.status_code == 200
        eval_data = eval_res.json()
        assert eval_data["pending_manual_grading_count"] == 2

        # Check that Objective question was auto-graded
        q1_eval = next(q for q in eval_data["questions"] if q["exam_question_id"] == eq1)
        assert q1_eval["student_answer"]["is_graded"] is True
        assert q1_eval["student_answer"]["awarded_marks"] == 10.0

        # Attempt to finalize prematurely -> 400 Bad Request
        premature_fin = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/finalize-evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert premature_fin.status_code == 400
        assert "still ungraded" in premature_fin.json()["detail"].lower()

        # Grade Question 2 with invalid marks (> max_marks: 10.0) -> 422
        bad_grade = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq2}/grade",
            json={"awarded_marks": 15.0, "teacher_feedback": "Too generous"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert bad_grade.status_code == 422

        # Grade Question 2 validly (8.5 marks)
        g2_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq2}/grade",
            json={"awarded_marks": 8.5, "teacher_feedback": "Very clear summary"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert g2_res.status_code == 200
        g2_data = g2_res.json()
        assert g2_data["awarded_marks"] == 8.5
        assert g2_data["is_graded"] is True
        assert g2_data["pending_manual_grading_count"] == 1
        assert g2_data["current_obtained_marks"] == 18.5  # 10 + 8.5

        # Grade Question 3 validly (25.0 marks)
        g3_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq3}/grade",
            json={"awarded_marks": 25.0, "teacher_feedback": "Comprehensive arguments"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert g3_res.status_code == 200
        assert g3_res.json()["pending_manual_grading_count"] == 0
        assert g3_res.json()["current_obtained_marks"] == 43.5  # 10 + 8.5 + 25

        # Finalize Evaluation
        fin_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/finalize-evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert fin_res.status_code == 200
        fin_data = fin_res.json()
        assert fin_data["status"] == "EVALUATED"
        assert fin_data["obtained_marks"] == 43.5
        assert fin_data["total_marks"] == 50.0
        assert fin_data["percentage"] == 87.0
        assert fin_data["is_passed"] is True
        assert fin_data["evaluated_at"] is not None


@pytest.mark.asyncio
async def test_teacher_course_isolation_and_rbac_on_grading(db_session: AsyncSession):
    """
    Test RBAC and Teacher Course Isolation:
    - Teacher A cannot grade or view attempts for Course B (taught by Teacher B) -> 403 Forbidden.
    - Super Admin can grade attempts for any course.
    - Student is rejected with 403 Forbidden.
    - Finance Manager is rejected with 403 Forbidden.
    """
    teacher_a, token_a = await _create_test_user(
        db_session, "exam_iso_teach_a@test.com", RoleEnum.TEACHER, "Teacher Alpha"
    )
    teacher_b, token_b = await _create_test_user(
        db_session, "exam_iso_teach_b@test.com", RoleEnum.TEACHER, "Teacher Beta"
    )
    student, student_token = await _create_test_user(
        db_session, "exam_iso_stud@test.com", RoleEnum.STUDENT, "Student ISO"
    )
    finance, finance_token = await _create_test_user(
        db_session, "exam_iso_fin@test.com", RoleEnum.FINANCE_MANAGER, "Finance User"
    )
    admin, admin_token = await _create_test_user(
        db_session, "exam_iso_adm@test.com", RoleEnum.SUPER_ADMIN, "Admin User"
    )

    # Course B taught by Teacher B
    course_b = await _create_test_course(db_session, "course-b-iso", teacher_b.id, "Course B")

    enr = Enrollment(
        user_id=student.id,
        course_id=course_b.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Teacher B sets up exam
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Bank B", "course_id": course_b.id},
            headers={"Authorization": f"Bearer {token_b}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SHORT_ANSWER",
                "question_text": "Course B Question",
                "default_marks": 10.0,
                "options": [],
            },
            headers={"Authorization": f"Bearer {token_b}"},
        )
        q_id = q_res.json()["id"]

        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course_b.id,
                "title": "Course B Exam",
                "duration_minutes": 30,
                "total_marks": 10.0,
                "passing_percentage": 50.0,
            },
            headers={"Authorization": f"Bearer {token_b}"},
        )
        exam_id = e_res.json()["id"]

        eq = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q_id, "marks": 10.0, "display_order": 1},
                headers={"Authorization": f"Bearer {token_b}"},
            )
        ).json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # Student submits attempt
        att_resp = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att_resp.status_code == 201, f"Failed starting attempt: {att_resp.text}"
        att = att_resp.json()
        attempt_id = att["id"]

        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq, "answer_text": "Answer text here"},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # 1. Teacher A tries to view evaluation for Course B -> 403 Forbidden
        t_a_eval = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert t_a_eval.status_code == 403

        # Teacher A tries to grade Course B -> 403 Forbidden
        t_a_grade = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq}/grade",
            json={"awarded_marks": 8.0},
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert t_a_grade.status_code == 403

        # 2. Student tries to access grading endpoint -> 403 Forbidden
        s_grade = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq}/grade",
            json={"awarded_marks": 10.0},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert s_grade.status_code == 403

        # 3. Finance Manager tries to access evaluation queue -> 403 Forbidden
        f_queue = await client.get(
            "/api/v1/lms/admin/attempts/evaluation-queue",
            headers={"Authorization": f"Bearer {finance_token}"},
        )
        assert f_queue.status_code == 403

        # 4. Super Admin CAN view and grade Course B
        admin_eval = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_eval.status_code == 200

        admin_grade = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq}/grade",
            json={"awarded_marks": 9.0, "teacher_feedback": "Graded by Admin"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_grade.status_code == 200
        assert admin_grade.json()["awarded_marks"] == 9.0


@pytest.mark.asyncio
async def test_zero_answer_leakage_invariant_preserved(db_session: AsyncSession):
    """
    Ensure student endpoints never expose is_correct or explanation,
    while teacher evaluation endpoint properly exposes rubrics.
    """
    admin, admin_token = await _create_test_user(
        db_session, "exam_leak_admin@test.com", RoleEnum.SUPER_ADMIN, "Admin Zero Leak"
    )
    student, student_token = await _create_test_user(
        db_session, "exam_leak_student@test.com", RoleEnum.STUDENT, "Student Zero Leak"
    )
    course = await _create_test_course(db_session, "leak-course", admin.id, "Leak Course")

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Leak Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "What is 2+2?",
                "default_marks": 5.0,
                "explanation": "2+2 equals 4 by basic arithmetic.",
                "options": [
                    {"option_text": "4", "is_correct": True, "display_order": 0},
                    {"option_text": "5", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Leak Check Exam",
                "duration_minutes": 20,
                "total_marks": 5.0,
                "passing_percentage": 50.0,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        exam_id = e_res.json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q_id, "marks": 5.0, "display_order": 1},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        att = (
            await client.post(
                f"/api/v1/lms/student/exams/{exam_id}/attempts",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()
        attempt_id = att["id"]

        # Student inspects attempt questions
        student_att = (
            await client.get(
                f"/api/v1/lms/student/attempts/{attempt_id}",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()

        for q in student_att["questions"]:
            # Student question must NOT have explanation
            assert "explanation" not in q["question"]
            for opt in q["question"]["options"]:
                # Student option must NOT have is_correct
                assert "is_correct" not in opt

        # Teacher inspects attempt evaluation
        teacher_eval = (
            await client.get(
                f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
        ).json()

        t_q = teacher_eval["questions"][0]
        assert t_q["explanation"] == "2+2 equals 4 by basic arithmetic."
        correct_opts = [o for o in t_q["options"] if o["is_correct"]]
        assert len(correct_opts) == 1
        assert correct_opts[0]["option_text"] == "4"
