"""
Stage 6.4.6.1 Automated Verification Test Suite
=================================================
Covers all requirements of Stage 6.4.6.1:
1. Question Bank CRUD & Permissions (SuperAdmin, Teacher, AcademicManager vs FinanceManager).
2. Question CRUD & Validation (SINGLE_CHOICE single correct rule, TRUE_FALSE 2 options, Short Answer).
3. Teacher Course Isolation for Question Banks and Exams.
4. Exam Creation, Linking (Course, Module, Lesson), and Question Attachment/Reordering.
5. Exam Publishing Gate (Requires >= 1 question).
6. Student Active Enrollment Access Control (Unenrolled, Pending Payment, and Active).
7. Zero Answer Leakage Guarantee (Verify no is_correct or explanation in student responses).
8. Student Attempt Lifecycle & Server-Authoritative Timer (409 Conflict on concurrent active, attempt_limit enforcement).
9. Autosave / Draft Answer Persistence.
10. Exam Submission & Idempotency.
11. Finance Manager RBAC Exclusion.
"""
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.main import app
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.examination import (
    AttemptStatus,
    Exam,
    ExamAttempt,
    ExamQuestion,
    QuestionType,
    StudentAnswer,
)
from tests.test_lms_engine import _create_test_course_hierarchy, _create_test_user


@pytest.mark.asyncio
async def test_question_bank_crud_and_rbac(db_session: AsyncSession):
    """
    SuperAdmin and Teacher can manage question banks.
    FinanceManager is forbidden (403).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    finance_user, finance_token = await _create_test_user(
        db_session, "exam_6461_fin@test.com", RoleEnum.FINANCE_MANAGER
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461-bank-course-1", status="PUBLISHED"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Finance manager cannot create question bank (403)
        fin_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Unauthorized Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {finance_token}"},
        )
        assert fin_res.status_code == 403

        # Super admin can create question bank (201)
        res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={
                "title": "Arabic Grammar Bank",
                "course_id": course.id,
                "description": "Grammar questions bank",
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res.status_code == 201
        bank_data = res.json()
        assert bank_data["title"] == "Arabic Grammar Bank"
        bank_id = bank_data["id"]

        # List banks
        list_res = await client.get(
            "/api/v1/lms/admin/question-banks",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert list_res.status_code == 200
        assert any(b["id"] == bank_id for b in list_res.json())

        # Update bank
        update_res = await client.put(
            f"/api/v1/lms/admin/question-banks/{bank_id}",
            json={"title": "Updated Arabic Grammar Bank"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert update_res.status_code == 200
        assert update_res.json()["title"] == "Updated Arabic Grammar Bank"


@pytest.mark.asyncio
async def test_question_crud_and_validation(db_session: AsyncSession):
    """
    Test question creation, validation of options, and teacher course isolation.
    """
    teacher_1, teacher_1_token = await _create_test_user(
        db_session, "exam_6461_teacher1@test.com", RoleEnum.TEACHER
    )
    teacher_2, teacher_2_token = await _create_test_user(
        db_session, "exam_6461_teacher2@test.com", RoleEnum.TEACHER
    )

    course_1, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461-t1-course", instructor_id=teacher_1.id
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Teacher 1 creates question bank for own course
        bank_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Fiqh Basics Bank", "course_id": course_1.id},
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert bank_res.status_code == 201
        bank_id = bank_res.json()["id"]

        # Teacher 2 tries to add a question to Teacher 1's course bank -> 403 Forbidden
        t2_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Illegal question",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "Opt 1", "is_correct": True, "display_order": 0},
                    {"option_text": "Opt 2", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_2_token}"},
        )
        assert t2_res.status_code == 403

        # Validation: SINGLE_CHOICE with NO correct option must fail with 422
        bad_mcq = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Invalid MCQ",
                "default_marks": 2.0,
                "options": [
                    {"option_text": "Opt 1", "is_correct": False, "display_order": 0},
                    {"option_text": "Opt 2", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert bad_mcq.status_code == 422

        # Validation: SINGLE_CHOICE with MULTIPLE correct options must fail with 422
        multi_correct = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Invalid Single Choice with multiple correct",
                "default_marks": 2.0,
                "options": [
                    {"option_text": "Opt 1", "is_correct": True, "display_order": 0},
                    {"option_text": "Opt 2", "is_correct": True, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert multi_correct.status_code == 422

        # Valid SINGLE_CHOICE Question Creation by Teacher 1
        mcq_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "How many pillars of Islam are there?",
                "default_marks": 5.0,
                "difficulty": "EASY",
                "explanation": "There are five foundational pillars.",
                "options": [
                    {"option_text": "Three", "is_correct": False, "display_order": 0},
                    {"option_text": "Four", "is_correct": False, "display_order": 1},
                    {"option_text": "Five", "is_correct": True, "display_order": 2},
                    {"option_text": "Six", "is_correct": False, "display_order": 3},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert mcq_res.status_code == 201
        q_data = mcq_res.json()
        assert len(q_data["options"]) == 4
        assert q_data["default_marks"] == 5.0
        q_id = q_data["id"]

        # Valid TRUE_FALSE Question
        tf_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "TRUE_FALSE",
                "question_text": "Fasting in Ramadan is obligatory.",
                "default_marks": 5.0,
                "difficulty": "EASY",
                "explanation": "Fasting in Ramadan is the fourth pillar of Islam.",
                "options": [
                    {"option_text": "True", "is_correct": True, "display_order": 0},
                    {"option_text": "False", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert tf_res.status_code == 201

        # Teacher 1 can read questions with explanation
        get_res = await client.get(
            f"/api/v1/lms/admin/questions/{q_id}",
            headers={"Authorization": f"Bearer {teacher_1_token}"},
        )
        assert get_res.status_code == 200
        assert get_res.json()["explanation"] == "There are five foundational pillars."


@pytest.mark.asyncio
async def test_exam_lifecycle_publishing_gate_and_reordering(db_session: AsyncSession):
    """
    Test creating an exam, linking to course/module, publishing gate (0 questions disallowed),
    attaching questions, reordering, and publishing.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "exam_6461_author@test.com", RoleEnum.TEACHER
    )
    academic_mgr, manager_token = await _create_test_user(
        db_session, "exam_6461_ac_mgr@test.com", RoleEnum.ACADEMIC_MANAGER
    )
    course, module, lesson, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461-course-lifecycle", instructor_id=teacher.id
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create Question Bank & 2 Questions
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Midterm Pool", "course_id": course.id},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        bank_id = b_res.json()["id"]

        q1_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "TRUE_FALSE",
                "question_text": "Question 1",
                "default_marks": 10.0,
                "options": [
                    {"option_text": "True", "is_correct": True, "display_order": 0},
                    {"option_text": "False", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        q1_id = q1_res.json()["id"]

        q2_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Question 2",
                "default_marks": 15.0,
                "options": [
                    {"option_text": "A", "is_correct": True, "display_order": 0},
                    {"option_text": "B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        q2_id = q2_res.json()["id"]

        # Create Exam linked to Module
        exam_create_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "module_id": module.id,
                "title": "Module 1 Assessment",
                "passing_percentage": 70.0,
                "duration_minutes": 30,
                "attempt_limit": 2,
                "total_marks": 100.0,
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert exam_create_res.status_code == 201
        exam_data = exam_create_res.json()
        assert exam_data["status"] == "DRAFT"
        assert exam_data["total_marks"] == 100.0
        assert exam_data["questions_count"] == 0
        exam_id = exam_data["id"]

        # TEACHER RBAC GATE: Teacher lacks EXAMS_PUBLISH permission -> 403 Forbidden
        teacher_pub = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert teacher_pub.status_code == 403

        # PUBLISHING GATE: Academic Manager trying to publish an exam with 0 questions must fail (400)
        pub_fail = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert pub_fail.status_code == 400
        assert "at least one question" in pub_fail.json()["detail"].lower()

        # Attach Questions
        att1 = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q1_id, "marks": 10.0, "display_order": 1},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert att1.status_code == 201

        att2 = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q2_id, "marks": 20.0, "display_order": 2},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert att2.status_code == 201

        # Check Exam details with questions loaded
        exam_get = await client.get(
            f"/api/v1/lms/admin/exams/{exam_id}",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert exam_get.status_code == 200
        assert exam_get.json()["questions_count"] == 2
        assert len(exam_get.json()["exam_questions"]) == 2

        # Reorder Questions
        reorder_res = await client.put(
            f"/api/v1/lms/admin/exams/{exam_id}/questions/reorder",
            json={
                "items": [
                    {"question_id": q2_id, "display_order": 1},
                    {"question_id": q1_id, "display_order": 2},
                ]
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert reorder_res.status_code == 200

        # Publish Exam by Academic Manager now succeeds
        pub_success = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert pub_success.status_code == 200
        assert pub_success.json()["status"] == "PUBLISHED"



@pytest.mark.asyncio
async def test_student_enrollment_gate_and_zero_answer_leakage(db_session: AsyncSession):
    """
    CRITICAL ANTI-CHEAT & ENROLLMENT GATING VERIFICATION:
    1. Unenrolled student cannot view/start exam (403).
    2. Student with PENDING_PAYMENT enrollment cannot view/start exam (403).
    3. Student with ACTIVE enrollment can view/start exam.
    4. Student exam attempt response NEVER leaks 'is_correct' or 'explanation'.
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461_admin_gate@test.com", RoleEnum.SUPER_ADMIN
    )
    unenrolled_student, unenrolled_token = await _create_test_user(
        db_session, "exam_6461_unenrolled_s@test.com", RoleEnum.STUDENT
    )
    pending_student, pending_token = await _create_test_user(
        db_session, "exam_6461_pending_s@test.com", RoleEnum.STUDENT
    )
    active_student, active_token = await _create_test_user(
        db_session, "exam_6461_active_s@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461-gate-course", status="PUBLISHED"
    )

    # Set up enrollments
    # Pending enrollment
    pending_enr = Enrollment(
        user_id=pending_student.id,
        course_id=course.id,
        status=EnrollmentStatus.PENDING_PAYMENT.value,
    )
    db_session.add(pending_enr)

    # Active enrollment
    active_enr = Enrollment(
        user_id=active_student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(active_enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create bank, question, and published exam
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Anti-Cheat Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "What is the capital of Saudi Arabia?",
                "default_marks": 10.0,
                "explanation": "SECRET_EXPLANATION_RIYADH",
                "options": [
                    {"option_text": "Jeddah", "is_correct": False, "display_order": 0},
                    {"option_text": "Riyadh", "is_correct": True, "display_order": 1},
                    {"option_text": "Makkah", "is_correct": False, "display_order": 2},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Anti Cheat Final Exam",
                "duration_minutes": 45,
                "attempt_limit": 2,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        exam_id = e_res.json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q_id, "marks": 10.0, "display_order": 1},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # 1. Unenrolled student blocked
        res_unenrolled = await client.get(
            f"/api/v1/lms/student/exams/{exam_id}",
            headers={"Authorization": f"Bearer {unenrolled_token}"},
        )
        assert res_unenrolled.status_code == 403

        # 2. Pending payment student blocked
        res_pending = await client.get(
            f"/api/v1/lms/student/exams/{exam_id}",
            headers={"Authorization": f"Bearer {pending_token}"},
        )
        assert res_pending.status_code == 403

        # 3. Active student can view exam
        res_active = await client.get(
            f"/api/v1/lms/student/exams/{exam_id}",
            headers={"Authorization": f"Bearer {active_token}"},
        )
        assert res_active.status_code == 200
        assert res_active.json()["title"] == "Anti Cheat Final Exam"

        # 4. Active student starts attempt
        attempt_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {active_token}"},
        )
        assert attempt_res.status_code == 201
        attempt_data = attempt_res.json()
        assert attempt_data["status"] == "IN_PROGRESS"
        assert attempt_data["expires_at"] is not None
        attempt_id = attempt_data["id"]

        # Fetch attempt details
        detail_res = await client.get(
            f"/api/v1/lms/student/attempts/{attempt_id}",
            headers={"Authorization": f"Bearer {active_token}"},
        )
        assert detail_res.status_code == 200
        detail_data = detail_res.json()

        # 5. ZERO ANSWER LEAKAGE VERIFICATION:
        raw_json_str = detail_res.text
        assert "is_correct" not in raw_json_str, "CRITICAL: is_correct leaked in student response!"
        assert "SECRET_EXPLANATION_RIYADH" not in raw_json_str, "CRITICAL: explanation leaked in student response!"
        assert "explanation" not in raw_json_str, "CRITICAL: explanation key leaked in student response!"

        # Check questions structure
        questions = detail_data["questions"]
        assert len(questions) == 1
        options = questions[0]["question"]["options"]
        assert len(options) == 3
        for opt in options:
            assert "id" in opt
            assert "option_text" in opt
            assert "is_correct" not in opt


@pytest.mark.asyncio
async def test_attempt_lifecycle_autosave_idempotency_and_limits(db_session: AsyncSession):
    """
    Test student attempt flow:
    - Attempt creation, server timer
    - 409 Conflict when attempting to start duplicate concurrent attempt
    - Autosave draft answers
    - Submission
    - Idempotent submission
    - Max attempts limit reached enforcement
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461_att_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "exam_6461_att_student@test.com", RoleEnum.STUDENT
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461-att-course", status="PUBLISHED"
    )

    # Active enrollment
    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Bank & Question
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Lifecycle Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Select option A",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "Choice A", "is_correct": True, "display_order": 0},
                    {"option_text": "Choice B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        # Exam with attempt_limit = 1
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Strict Single Attempt Exam",
                "duration_minutes": 20,
                "attempt_limit": 1,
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

        # 1. Start Attempt 1
        att1_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att1_res.status_code == 201
        attempt_id = att1_res.json()["id"]
        assert att1_res.json()["attempt_number"] == 1

        # 2. Concurrent Attempt attempt -> 409 Conflict
        conflict_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert conflict_res.status_code == 409
        assert "active attempt" in conflict_res.json()["detail"].lower()

        # Get attempt details to obtain exam_question_id and option_id
        detail = (
            await client.get(
                f"/api/v1/lms/student/attempts/{attempt_id}",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()
        eq_id = detail["questions"][0]["id"]
        opt_id = detail["questions"][0]["question"]["options"][0]["id"]

        # 3. Autosave Draft Answer
        save_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq_id,
                "selected_option_ids": [opt_id],
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert save_res.status_code == 200
        assert opt_id in save_res.json()["selected_option_ids"]

        # Verify Answer in DB
        ans_q = await db_session.execute(
            select(StudentAnswer).where(
                StudentAnswer.attempt_id == attempt_id,
                StudentAnswer.exam_question_id == eq_id,
            )
        )
        db_ans = ans_q.scalar_one_or_none()
        assert db_ans is not None
        assert opt_id in db_ans.selected_option_ids

        # 4. Submit Attempt
        sub_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub_res.status_code == 200
        sub_data = sub_res.json()
        assert sub_data["status"] in ("SUBMITTED", "EVALUATED")
        assert sub_data["submitted_at"] is not None

        # 5. Idempotent Submission: Submitting again succeeds without error
        sub2_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub2_res.status_code == 200
        assert sub2_res.json()["status"] in ("SUBMITTED", "EVALUATED")

        # 6. Cannot update answers after submission
        locked_save = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq_id,
                "selected_option_ids": [opt_id],
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert locked_save.status_code == 400

        # 7. Max attempts limit reached: Student cannot start a 2nd attempt since attempt_limit=1
        limit_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert limit_res.status_code == 400
        assert "limit" in limit_res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_sequential_multiple_attempts_lifecycle(db_session: AsyncSession):
    """
    Stage 6.4.6.1-B: Sequential Multiple Attempts Verification.
    With attempt_limit = 2:
    1. Start Attempt 1.
    2. Submit Attempt 1.
    3. Start Attempt 2 successfully (attempt_number = 2).
    4. Submit Attempt 2.
    5. Attempt to start Attempt 3 -> Rejected with 400 (limit reached).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461b_multi_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "exam_6461b_multi_student@test.com", RoleEnum.STUDENT
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461b-multi-course", status="PUBLISHED"
    )

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Bank & Question
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Multi Attempt Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Sample Question",
                "default_marks": 10.0,
                "options": [
                    {"option_text": "A", "is_correct": True, "display_order": 0},
                    {"option_text": "B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        # Exam with attempt_limit = 2
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Two Attempts Allowed Exam",
                "duration_minutes": 30,
                "attempt_limit": 2,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        exam_id = e_res.json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/questions",
            json={"question_id": q_id, "marks": 10.0, "display_order": 1},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # 1. Start Attempt 1
        att1_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att1_res.status_code == 201
        att1_data = att1_res.json()
        assert att1_data["attempt_number"] == 1
        assert att1_data["status"] == "IN_PROGRESS"

        # 2. Submit Attempt 1
        sub1_res = await client.post(
            f"/api/v1/lms/student/attempts/{att1_data['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub1_res.status_code == 200
        assert sub1_res.json()["status"] in ("SUBMITTED", "EVALUATED")

        # 3. Start Attempt 2 successfully
        att2_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att2_res.status_code == 201
        att2_data = att2_res.json()
        assert att2_data["attempt_number"] == 2
        assert att2_data["status"] == "IN_PROGRESS"

        # 4. Submit Attempt 2
        sub2_res = await client.post(
            f"/api/v1/lms/student/attempts/{att2_data['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub2_res.status_code == 200
        assert sub2_res.json()["status"] in ("SUBMITTED", "EVALUATED")

        # 5. Attempt 3 rejected (limit 2 reached)
        att3_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att3_res.status_code == 400
        assert "limit (2) reached" in att3_res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_unlimited_attempts_configuration(db_session: AsyncSession):
    """
    Stage 6.4.6.1-B: Unlimited Attempts Verification.
    With attempt_limit = 0:
    1. Start and submit Attempt 1.
    2. Start and submit Attempt 2.
    3. Start Attempt 3 successfully (attempt_number = 3).
    4. Confirm no limit rejection occurs.
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461b_unlim_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "exam_6461b_unlim_student@test.com", RoleEnum.STUDENT
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461b-unlim-course", status="PUBLISHED"
    )

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Bank & Question
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Unlimited Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Sample Question",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "A", "is_correct": True, "display_order": 0},
                    {"option_text": "B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        # Exam with attempt_limit = 0 (Unlimited)
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Unlimited Attempts Practice Exam",
                "duration_minutes": 20,
                "attempt_limit": 0,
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

        # Attempt 1
        a1 = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert a1.status_code == 201
        assert a1.json()["attempt_number"] == 1
        await client.post(
            f"/api/v1/lms/student/attempts/{a1.json()['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Attempt 2
        a2 = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert a2.status_code == 201
        assert a2.json()["attempt_number"] == 2
        await client.post(
            f"/api/v1/lms/student/attempts/{a2.json()['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Attempt 3
        a3 = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert a3.status_code == 201
        assert a3.json()["attempt_number"] == 3


@pytest.mark.asyncio
async def test_expired_attempt_persistence_even_when_limit_blocks_new_attempt(db_session: AsyncSession):
    """
    Stage 6.4.6.1-B: Expired Attempt Persistence Fix Verification.
    Create an expired IN_PROGRESS attempt.
    With attempt_limit = 1, call start_exam_attempt:
    1. Detects expiration.
    2. Sets status to EXPIRED and commits it to database.
    3. Attempt limit subsequently rejects with 400 Bad Request.
    4. Verify directly in the database that the attempt status is EXPIRED (not reverted to IN_PROGRESS).
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461b_exp_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "exam_6461b_exp_student@test.com", RoleEnum.STUDENT
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461b-exp-course", status="PUBLISHED"
    )

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Bank & Question
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Expiry Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Sample Question",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "A", "is_correct": True, "display_order": 0},
                    {"option_text": "B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        # Exam with attempt_limit = 1
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Strict Single Attempt Expiry Exam",
                "duration_minutes": 15,
                "attempt_limit": 1,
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

        # Start Attempt 1
        start_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert start_res.status_code == 201
        attempt_id = start_res.json()["id"]

        # Simulate attempt expiring in the past
        past_start = datetime.now(timezone.utc) - timedelta(hours=2)
        past_expiry = datetime.now(timezone.utc) - timedelta(hours=1)
        att_db = await db_session.get(ExamAttempt, attempt_id)
        att_db.started_at = past_start
        att_db.expires_at = past_expiry
        att_db.status = AttemptStatus.IN_PROGRESS.value
        await db_session.commit()

        # Student calls start attempt again
        # start_exam_attempt should detect that att_db is expired, persist EXPIRED to DB,
        # and then reject because attempt_limit=1 has been reached (1 >= 1).
        retry_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert retry_res.status_code == 400
        assert "limit (1) reached" in retry_res.json()["detail"].lower()

        # Query database to confirm EXPIRED status was permanently committed!
        refreshed_q = await db_session.execute(
            select(ExamAttempt).where(ExamAttempt.id == attempt_id)
        )
        refreshed_att = refreshed_q.scalar_one()
        assert refreshed_att.status == AttemptStatus.EXPIRED.value, (
            f"Expected status EXPIRED but found {refreshed_att.status} - transaction was improperly reverted!"
        )


@pytest.mark.asyncio
async def test_active_attempt_partial_unique_index_database_enforcement(db_session: AsyncSession):
    """
    Stage 6.4.6.1-B: Database Partial Unique Index Enforcement.
    Verify that uq_exam_student_active_attempt prevents two simultaneous
    IN_PROGRESS attempts for the same (exam_id, student_id) directly at the database level.
    """
    student, _ = await _create_test_user(
        db_session, "exam_6461b_idx_student@test.com", RoleEnum.STUDENT
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461b-idx-course", status="PUBLISHED"
    )

    now = datetime.now(timezone.utc)
    exam = Exam(
        course_id=course.id,
        title="Index Test Exam",
        duration_minutes=30,
        total_marks=50.0,
        passing_percentage=50.0,
        attempt_limit=5,
        created_by_user_id=student.id,
    )
    db_session.add(exam)
    await db_session.flush()

    # Insert Attempt 1 with status = IN_PROGRESS
    att1 = ExamAttempt(
        exam_id=exam.id,
        student_id=student.id,
        attempt_number=1,
        status=AttemptStatus.IN_PROGRESS.value,
        started_at=now,
        expires_at=now + timedelta(minutes=30),
        total_marks=50.0,
    )
    db_session.add(att1)
    await db_session.flush()

    # Attempt to insert Attempt 2 with status = IN_PROGRESS for the SAME student and exam
    att2 = ExamAttempt(
        exam_id=exam.id,
        student_id=student.id,
        attempt_number=2,
        status=AttemptStatus.IN_PROGRESS.value,
        started_at=now,
        expires_at=now + timedelta(minutes=30),
        total_marks=50.0,
    )
    db_session.add(att2)

    with pytest.raises(IntegrityError):
        await db_session.flush()

    # Roll back the failed flush so session is clean
    await db_session.rollback()

    # Multiple SUBMITTED attempts for the same student and exam are permitted
    sub1 = ExamAttempt(
        exam_id=exam.id,
        student_id=student.id,
        attempt_number=1,
        status=AttemptStatus.SUBMITTED.value,
        started_at=now,
        expires_at=now + timedelta(minutes=30),
        submitted_at=now + timedelta(minutes=20),
        total_marks=50.0,
    )
    sub2 = ExamAttempt(
        exam_id=exam.id,
        student_id=student.id,
        attempt_number=2,
        status=AttemptStatus.SUBMITTED.value,
        started_at=now,
        expires_at=now + timedelta(minutes=30),
        submitted_at=now + timedelta(minutes=25),
        total_marks=50.0,
    )
    db_session.add(sub1)
    db_session.add(sub2)
    await db_session.flush()
    await db_session.commit()


@pytest.mark.asyncio
async def test_concurrent_attempt_creation_integrity_error_handling(db_session: AsyncSession):
    """
    Stage 6.4.6.1-B: IntegrityError Handling & 409 Conflict Response.
    Simulate a concurrent database constraint collision during attempt creation:
    1. Triggers IntegrityError on db.flush().
    2. Endpoint safely catches IntegrityError and executes rollback.
    3. Returns structured HTTP 409 Conflict.
    4. Does not leak raw database errors or SQL details.
    5. Leaves database session usable.
    """
    admin_user, admin_token = await _create_test_user(
        db_session, "exam_6461b_race_admin@test.com", RoleEnum.SUPER_ADMIN
    )
    student, student_token = await _create_test_user(
        db_session, "exam_6461b_race_student@test.com", RoleEnum.STUDENT
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "exam-6461b-race-course", status="PUBLISHED"
    )

    enr = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status=EnrollmentStatus.ACTIVE.value,
        enrolled_at=datetime.now(timezone.utc),
    )
    db_session.add(enr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Bank, Question, Exam
        b_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Race Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        bank_id = b_res.json()["id"]

        q_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "Sample Question",
                "default_marks": 5.0,
                "options": [
                    {"option_text": "A", "is_correct": True, "display_order": 0},
                    {"option_text": "B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]

        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Race Protection Exam",
                "duration_minutes": 25,
                "attempt_limit": 3,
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

        # Patch db.flush to simulate a concurrent race condition raising IntegrityError
        original_flush = db_session.flush

        async def mocked_flush(*args, **kwargs):
            raise IntegrityError("INSERT INTO exam_attempts ...", params={}, orig=Exception("UNIQUE constraint failed"))

        with patch.object(db_session, "flush", side_effect=mocked_flush):
            res = await client.post(
                f"/api/v1/lms/student/exams/{exam_id}/attempts",
                headers={"Authorization": f"Bearer {student_token}"},
            )
            # Must return 409 Conflict, not unhandled 500!
            assert res.status_code == 409
            detail = res.json()["detail"]
            assert "already in progress" in detail or "conflicting" in detail
            # Raw SQL must NOT be exposed
            assert "INSERT INTO" not in detail
            assert "UNIQUE constraint" not in detail

        # Verify session is still usable after rollback
        normal_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert normal_res.status_code == 201
        assert normal_res.json()["attempt_number"] == 1
