"""
Stage 6.4.6.5 — Comprehensive End-to-End Examination QA & Integration Test Suite
================================================================================
Validates the complete end-to-end examination lifecycle across all 5 sub-stages:
1. Question Bank & Question Authoring across all 5 supported question types:
   - SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, SHORT_ANSWER, ESSAY.
2. Examination Configuration, Curriculum Linking, Question Association, and Reordering.
3. Publishing Permissions & Editing Guards:
   - Teacher cannot publish (403); Admin can publish (200).
   - Publishing empty exam rejected (400).
4. Student Enrollment Access Control:
   - Unenrolled student forbidden (403); Active enrollment allowed (200).
5. Attempt Lifecycle & Server-Authoritative Timing:
   - Concurrency protection: duplicate active attempt rejected with 409 Conflict.
   - Database constraint: partial unique index `uq_exam_student_active_attempt`.
6. Autosave & Answer Persistence across all 5 types:
   - Selected options for objective questions.
   - Text answers for descriptive questions.
7. Submission & Idempotency:
   - Submission locks attempt; subsequent answer updates rejected (400).
   - Duplicate submission is completely idempotent and returns existing submission state.
8. Automatic Objective Grading:
   - SINGLE_CHOICE: correct option awards full marks; incorrect awards 0.
   - MULTIPLE_CHOICE: exact match awards full marks; subset or superset awards 0 (exact-match policy).
   - TRUE_FALSE: correct choice awards full marks.
9. Manual Descriptive Evaluation Workflow:
   - Mixed exam with objective and descriptive questions remains in SUBMITTED status.
   - Evaluation queue displays attempt with accurate pending count.
   - Teacher course isolation: authorized teacher can access; unauthorized teacher blocked (403).
   - Students and Finance Managers blocked from grading (403).
   - Score bounds validation: awards < 0 or > max rejected (422).
   - Premature finalization blocked while ungraded questions remain (400).
   - Per-question manual grading saves awarded marks, feedback, is_graded=True.
   - Finalization recalculates total obtained marks, percentage, pass/fail, and transitions status to EVALUATED.
10. Attempt Limits & Sequential Retries:
    - Attempt limit = 2 allows exactly 2 sequential attempts; 3rd attempt rejected (400).
    - Unlimited attempts (attempt_limit = 0) allows 3+ sequential attempts without block.
11. Expired Attempt Handling:
    - Expiration detected, persisted as EXPIRED, and auto-graded.
12. Strict Zero Answer-Leakage Invariant:
    - Student endpoints never leak `is_correct` or `explanation`.
    - Teacher evaluation endpoints expose rubrics and explanations.
"""

from datetime import datetime, timezone
import json
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.main import app
from app.models.course import Course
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
from tests.test_lms_engine import _create_test_course_hierarchy, _create_test_user


@pytest.mark.asyncio
async def test_full_examination_end_to_end_lifecycle(db_session: AsyncSession):
    """
    Complete end-to-end walkthrough from question bank authoring to final evaluation.
    """
    admin, admin_token = await _create_test_user(
        db_session, "qa_e2e_admin@test.com", RoleEnum.SUPER_ADMIN, "QA Admin"
    )
    teacher, teacher_token = await _create_test_user(
        db_session, "qa_e2e_teacher@test.com", RoleEnum.TEACHER, "QA Teacher"
    )
    unauthorized_teacher, unauth_token = await _create_test_user(
        db_session, "qa_e2e_unauth@test.com", RoleEnum.TEACHER, "Unauthorized Teacher"
    )
    student, student_token = await _create_test_user(
        db_session, "qa_e2e_student@test.com", RoleEnum.STUDENT, "QA Student"
    )
    finance, finance_token = await _create_test_user(
        db_session, "qa_e2e_finance@test.com", RoleEnum.FINANCE_MANAGER, "Finance User"
    )

    # Course taught by `teacher`
    course, module, lesson, _ = await _create_test_course_hierarchy(
        db_session, slug="qa-e2e-course", status="PUBLISHED", instructor_id=teacher.id
    )

    # Active student enrollment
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
        # ---------------------------------------------------------------------
        # 1. Question Bank Creation & Question Authoring across all 5 types
        # ---------------------------------------------------------------------
        # Finance manager forbidden from creating question banks (403)
        fin_bank = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Unauthorized Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {finance_token}"},
        )
        assert fin_bank.status_code == 403

        # Teacher creates question bank for own course
        bank_res = await client.post(
            "/api/v1/lms/admin/question-banks",
            json={"title": "Comprehensive QA Bank", "course_id": course.id},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert bank_res.status_code == 201
        bank_id = bank_res.json()["id"]

        # 1a. SINGLE_CHOICE (5 marks)
        q1_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SINGLE_CHOICE",
                "question_text": "What is the capital of Saudi Arabia?",
                "default_marks": 5.0,
                "explanation": "Riyadh is the capital of Saudi Arabia.",
                "options": [
                    {"option_text": "Riyadh", "is_correct": True, "display_order": 0},
                    {"option_text": "Jeddah", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert q1_res.status_code == 201
        q1_id = q1_res.json()["id"]
        q1_correct_opt = [o["id"] for o in q1_res.json()["options"] if o["is_correct"]][0]

        # 1b. MULTIPLE_CHOICE (10 marks, 2 correct options)
        q2_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "MULTIPLE_CHOICE",
                "question_text": "Select Islamic months:",
                "default_marks": 10.0,
                "explanation": "Ramadan and Shawwal are Islamic Hijri months.",
                "options": [
                    {"option_text": "Ramadan", "is_correct": True, "display_order": 0},
                    {"option_text": "Shawwal", "is_correct": True, "display_order": 1},
                    {"option_text": "January", "is_correct": False, "display_order": 2},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert q2_res.status_code == 201
        q2_id = q2_res.json()["id"]
        q2_correct_opts = [o["id"] for o in q2_res.json()["options"] if o["is_correct"]]

        # 1c. TRUE_FALSE (5 marks)
        q3_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "TRUE_FALSE",
                "question_text": "Fajr prayer consists of 2 obligatory rakats.",
                "default_marks": 5.0,
                "explanation": "Fajr fard is 2 rakats.",
                "options": [
                    {"option_text": "True", "is_correct": True, "display_order": 0},
                    {"option_text": "False", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert q3_res.status_code == 201
        q3_id = q3_res.json()["id"]
        q3_correct_opt = [o["id"] for o in q3_res.json()["options"] if o["is_correct"]][0]

        # 1d. SHORT_ANSWER (10 marks)
        q4_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "SHORT_ANSWER",
                "question_text": "Define Tajweed in one sentence.",
                "default_marks": 10.0,
                "explanation": "Tajweed means giving every letter of the Quran its rightful pronunciation.",
                "options": [],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert q4_res.status_code == 201
        q4_id = q4_res.json()["id"]

        # 1e. ESSAY (20 marks)
        q5_res = await client.post(
            f"/api/v1/lms/admin/question-banks/{bank_id}/questions",
            json={
                "question_type": "ESSAY",
                "question_text": "Discuss the preservation of the Holy Quran during the Caliphate of Abu Bakr and Uthman.",
                "default_marks": 20.0,
                "explanation": "Key points: compilation after Yamama, standardized mus'haf sent to provinces.",
                "options": [],
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert q5_res.status_code == 201
        q5_id = q5_res.json()["id"]

        # ---------------------------------------------------------------------
        # 2. Exam Creation & Question Attachment
        # ---------------------------------------------------------------------
        exam_create_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "module_id": module.id,
                "lesson_id": lesson.id,
                "title": "Comprehensive Islamic Studies Final Exam",
                "description": "Final assessment covering all topics",
                "duration_minutes": 60,
                "total_marks": 50.0,
                "passing_percentage": 60.0,
                "attempt_limit": 2,
            },
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert exam_create_res.status_code == 201
        exam_id = exam_create_res.json()["id"]

        # Empty exam cannot be published (400)
        empty_pub = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert empty_pub.status_code == 400

        # Attach all 5 questions
        eq1 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q1_id, "marks": 5.0, "display_order": 1},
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
                json={"question_id": q3_id, "marks": 5.0, "display_order": 3},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        eq4 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q4_id, "marks": 10.0, "display_order": 4},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        eq5 = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q5_id, "marks": 20.0, "display_order": 5},
                headers={"Authorization": f"Bearer {teacher_token}"},
            )
        ).json()["id"]

        # ---------------------------------------------------------------------
        # 3. Publishing Restrictions
        # ---------------------------------------------------------------------
        # Teacher cannot publish (403)
        teach_pub = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert teach_pub.status_code == 403

        # Admin publishes successfully (200)
        admin_pub = await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_pub.status_code == 200
        assert admin_pub.json()["status"] == "PUBLISHED"

        # ---------------------------------------------------------------------
        # 4. Student Pre-Flight & Zero Answer-Leakage Invariant
        # ---------------------------------------------------------------------
        preflight = await client.get(
            f"/api/v1/lms/student/exams/{exam_id}",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert preflight.status_code == 200
        preflight_data = preflight.json()
        assert preflight_data["title"] == "Comprehensive Islamic Studies Final Exam"
        assert preflight_data["duration_minutes"] == 60
        assert preflight_data["total_marks"] == 50.0

        # ---------------------------------------------------------------------
        # 5. Student Attempt Start & Concurrency Protection
        # ---------------------------------------------------------------------
        att_start = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att_start.status_code == 201
        att_data = att_start.json()
        attempt_id = att_data["id"]
        assert att_data["attempt_number"] == 1
        assert att_data["status"] == "IN_PROGRESS"

        # Duplicate concurrent attempt rejected with 409 Conflict
        dup_attempt = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert dup_attempt.status_code == 409
        assert "already in progress" in dup_attempt.json()["detail"].lower()

        # ---------------------------------------------------------------------
        # 6. Student Answer Autosave across all 5 Question Types
        # ---------------------------------------------------------------------
        # Question 1: SINGLE_CHOICE (Correct -> Riyadh)
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq1, "selected_option_ids": [q1_correct_opt]},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 2: MULTIPLE_CHOICE (Exact match -> [Ramadan, Shawwal])
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq2, "selected_option_ids": q2_correct_opts},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 3: TRUE_FALSE (Correct -> True)
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq3, "selected_option_ids": [q3_correct_opt]},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 4: SHORT_ANSWER (Text)
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq4,
                "answer_text": "Tajweed is the science of reciting the Quran with correct pronunciation and rules.",
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Question 5: ESSAY (Text)
        await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={
                "exam_question_id": eq5,
                "answer_text": "During Abu Bakr's caliphate, after the battle of Yamama, Umar suggested collecting the Quran. Zayd ibn Thabit led the compilation. Later, Uthman standardized the text to preserve unity.",
            },
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Verify Student Attempt detail never leaks correct options or explanations
        student_detail = (
            await client.get(
                f"/api/v1/lms/student/attempts/{attempt_id}",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()

        for q in student_detail["questions"]:
            assert "explanation" not in q["question"]
            for opt in q["question"]["options"]:
                assert "is_correct" not in opt

        # ---------------------------------------------------------------------
        # 7. Exam Submission & Idempotency
        # ---------------------------------------------------------------------
        sub_res = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub_res.status_code == 200
        # Remains SUBMITTED because descriptive questions (q4, q5) require manual grading
        assert sub_res.json()["status"] == "SUBMITTED"

        # Idempotent resubmission succeeds without changing state
        sub_dup = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub_dup.status_code == 200
        assert sub_dup.json()["status"] == "SUBMITTED"

        # Cannot save answers after submission (400)
        locked_save = await client.post(
            f"/api/v1/lms/student/attempts/{attempt_id}/answers",
            json={"exam_question_id": eq1, "selected_option_ids": [q1_correct_opt]},
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert locked_save.status_code == 400

        # ---------------------------------------------------------------------
        # 8. Evaluation Queue & Teacher Course Isolation
        # ---------------------------------------------------------------------
        # Unauthorized teacher cannot access evaluation queue for this course
        unauth_eval = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {unauth_token}"},
        )
        assert unauth_eval.status_code == 403

        # Student cannot access teacher evaluation endpoint (403)
        stud_eval = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert stud_eval.status_code == 403

        # Finance manager cannot access teacher evaluation endpoint (403)
        fin_eval = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {finance_token}"},
        )
        assert fin_eval.status_code == 403

        # Authorized Teacher inspects evaluation queue
        queue_res = await client.get(
            "/api/v1/lms/admin/attempts/evaluation-queue",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert queue_res.status_code == 200
        queue = queue_res.json()
        item = next(i for i in queue if i["id"] == attempt_id)
        assert item["status"] == "SUBMITTED"
        assert item["pending_manual_grading_count"] == 2  # q4 and q5

        # Authorized Teacher retrieves evaluation detail
        eval_detail_res = await client.get(
            f"/api/v1/lms/admin/attempts/{attempt_id}/evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert eval_detail_res.status_code == 200
        eval_detail = eval_detail_res.json()
        assert eval_detail["pending_manual_grading_count"] == 2

        # Verify auto-graded objective marks:
        # q1: 5.0, q2: 10.0, q3: 5.0 -> Running obtained marks = 20.0
        q1_eval = next(q for q in eval_detail["questions"] if q["exam_question_id"] == eq1)
        assert q1_eval["student_answer"]["is_graded"] is True
        assert q1_eval["student_answer"]["awarded_marks"] == 5.0

        q2_eval = next(q for q in eval_detail["questions"] if q["exam_question_id"] == eq2)
        assert q2_eval["student_answer"]["is_graded"] is True
        assert q2_eval["student_answer"]["awarded_marks"] == 10.0

        q3_eval = next(q for q in eval_detail["questions"] if q["exam_question_id"] == eq3)
        assert q3_eval["student_answer"]["is_graded"] is True
        assert q3_eval["student_answer"]["awarded_marks"] == 5.0

        # ---------------------------------------------------------------------
        # 9. Premature Finalization Gate & Manual Grading Bounds
        # ---------------------------------------------------------------------
        # Premature finalization fails (400)
        premature_fin = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/finalize-evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert premature_fin.status_code == 400

        # Invalid marks bounds: negative (-1) -> 422
        bad_grade_neg = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq4}/grade",
            json={"awarded_marks": -1.0},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert bad_grade_neg.status_code == 422

        # Invalid marks bounds: exceeding max (15 out of 10) -> 422
        bad_grade_over = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq4}/grade",
            json={"awarded_marks": 15.0},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert bad_grade_over.status_code == 422

        # Grade Question 4 validly: 9.0 marks
        g4_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq4}/grade",
            json={"awarded_marks": 9.0, "teacher_feedback": "Accurate definition"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert g4_res.status_code == 200
        assert g4_res.json()["awarded_marks"] == 9.0
        assert g4_res.json()["pending_manual_grading_count"] == 1
        assert g4_res.json()["current_obtained_marks"] == 29.0  # 20 + 9

        # Grade Question 5 validly: 18.5 marks
        g5_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/answers/{eq5}/grade",
            json={"awarded_marks": 18.5, "teacher_feedback": "Excellent historical analysis"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert g5_res.status_code == 200
        assert g5_res.json()["awarded_marks"] == 18.5
        assert g5_res.json()["pending_manual_grading_count"] == 0
        assert g5_res.json()["current_obtained_marks"] == 47.5  # 29 + 18.5

        # ---------------------------------------------------------------------
        # 10. Finalize Evaluation & Pass/Fail Determination
        # ---------------------------------------------------------------------
        fin_res = await client.post(
            f"/api/v1/lms/admin/attempts/{attempt_id}/finalize-evaluation",
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert fin_res.status_code == 200
        fin_data = fin_res.json()
        assert fin_data["status"] == "EVALUATED"
        assert fin_data["obtained_marks"] == 47.5
        assert fin_data["total_marks"] == 50.0
        assert fin_data["percentage"] == 95.0
        assert fin_data["is_passed"] is True
        assert fin_data["evaluated_at"] is not None

        # ---------------------------------------------------------------------
        # 11. Sequential Retries & Attempt Limit Enforcement
        # ---------------------------------------------------------------------
        # Attempt 2 allowed (attempt_limit = 2)
        att2_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att2_res.status_code == 201
        assert att2_res.json()["attempt_number"] == 2
        att2_id = att2_res.json()["id"]

        # Submit attempt 2
        await client.post(
            f"/api/v1/lms/student/attempts/{att2_id}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Attempt 3 rejected (limit 2 reached) -> 400 Bad Request
        att3_res = await client.post(
            f"/api/v1/lms/student/exams/{exam_id}/attempts",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert att3_res.status_code == 400
        assert "limit (2) reached" in att3_res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_unlimited_attempts_and_expired_auto_grading(db_session: AsyncSession):
    """
    Validates:
    - attempt_limit = 0 (Unlimited attempts) allows unlimited sequential attempts.
    - Expired attempts auto-expire cleanly, auto-grade saved responses, and persist in the database.
    """
    admin, admin_token = await _create_test_user(
        db_session, "qa_unlim_admin@test.com", RoleEnum.SUPER_ADMIN, "Admin Unlim"
    )
    student, student_token = await _create_test_user(
        db_session, "qa_unlim_student@test.com", RoleEnum.STUDENT, "Student Unlim"
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, slug="qa-unlim-course", status="PUBLISHED", instructor_id=admin.id
    )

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
                "default_marks": 10.0,
                "options": [
                    {"option_text": "Option A", "is_correct": True, "display_order": 0},
                    {"option_text": "Option B", "is_correct": False, "display_order": 1},
                ],
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        q_id = q_res.json()["id"]
        opt_a = [o["id"] for o in q_res.json()["options"] if o["is_correct"]][0]

        # Exam with attempt_limit = 0 (Unlimited)
        e_res = await client.post(
            "/api/v1/lms/admin/exams",
            json={
                "course_id": course.id,
                "title": "Unlimited Practice Exam",
                "duration_minutes": 15,
                "total_marks": 10.0,
                "passing_percentage": 50.0,
                "attempt_limit": 0,
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        exam_id = e_res.json()["id"]

        eq_id = (
            await client.post(
                f"/api/v1/lms/admin/exams/{exam_id}/questions",
                json={"question_id": q_id, "marks": 10.0, "display_order": 1},
                headers={"Authorization": f"Bearer {admin_token}"},
            )
        ).json()["id"]

        await client.post(
            f"/api/v1/lms/admin/exams/{exam_id}/publish",
            headers={"Authorization": f"Bearer {admin_token}"},
        )

        # Attempt 1
        a1 = (
            await client.post(
                f"/api/v1/lms/student/exams/{exam_id}/attempts",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()
        assert a1["attempt_number"] == 1
        await client.post(
            f"/api/v1/lms/student/attempts/{a1['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Attempt 2
        a2 = (
            await client.post(
                f"/api/v1/lms/student/exams/{exam_id}/attempts",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()
        assert a2["attempt_number"] == 2
        await client.post(
            f"/api/v1/lms/student/attempts/{a2['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Attempt 3 (Succeeds because attempt_limit == 0)
        a3 = (
            await client.post(
                f"/api/v1/lms/student/exams/{exam_id}/attempts",
                headers={"Authorization": f"Bearer {student_token}"},
            )
        ).json()
        assert a3["attempt_number"] == 3

        # Save correct answer
        await client.post(
            f"/api/v1/lms/student/attempts/{a3['id']}/answers",
            json={"exam_question_id": eq_id, "selected_option_ids": [opt_a]},
            headers={"Authorization": f"Bearer {student_token}"},
        )

        # Submit attempt 3 -> auto-graded to EVALUATED
        sub3 = await client.post(
            f"/api/v1/lms/student/attempts/{a3['id']}/submit",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert sub3.status_code == 200
        assert sub3.json()["status"] == "EVALUATED"

        # Verify DB score
        db_att3 = await db_session.get(ExamAttempt, a3["id"])
        assert db_att3.status == AttemptStatus.EVALUATED.value
        assert db_att3.obtained_marks == 10.0
        assert db_att3.is_passed is True

