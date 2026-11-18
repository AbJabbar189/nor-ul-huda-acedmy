"""
Automated LMS Engine Verification Suite
========================================
Tests all 12 key LMS security and access control scenarios:

 1. Anonymous Protected Lesson Block
 2. Unenrolled Student Block
 3. Pending Payment Gating
 4. Expired Enrollment Access Revocation
 5. Lifetime Access Exemption (expires_at is NULL)
 6. Sequential Lesson Lock (SEQUENTIAL course requires completing previous lesson)
 7. Flexible Access Unlocking (FLEXIBLE course allows accessing later lesson)
 8. Free Preview Public Access (is_free_preview = True accessible anonymously)
 9. Unpublished Course Concealment (DRAFT course hidden from students -> 404)
10. Protected Resource Download Gating (requires active enrollment)
11. Malicious File Upload Rejection (.exe / .sh blocked -> 422)
12. Teacher Cross-Course Isolation (Teacher cannot edit unassigned course)
"""
import io
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.course import Course, CourseCategory
from app.models.curriculum import Lesson, LessonProgress, LessonResource, Module
from app.models.enrollment import Enrollment
from app.models.user import Role, User, UserRole
from app.services.auth_service import AuthService


# ──────────────────────────────────────────────────────────────────────────────
# Test Fixtures & Helpers
# ──────────────────────────────────────────────────────────────────────────────

async def _create_test_user(
    db: AsyncSession,
    email: str,
    role_enum: RoleEnum,
    full_name: str = "Test User",
) -> tuple[User, str]:
    """Create a user with role and return (user, access_token)."""
    user = User(
        email=email,
        full_name=full_name,
        password_hash=hash_password("Password123!"),
        is_active=True,
    )
    db.add(user)
    await db.flush()

    role = await AuthService.get_or_create_role(db, role_enum)
    user_role = UserRole(user_id=user.id, role_id=role.id)
    db.add(user_role)
    await db.flush()
    await db.refresh(user, attribute_names=["user_roles"])

    token = create_access_token(subject=user.id, role=role_enum.value)
    return user, token


async def _create_test_course_hierarchy(
    db: AsyncSession,
    slug: str,
    status: str = "PUBLISHED",
    unlock_mode: str = "FLEXIBLE",
    instructor_id: str | None = None,
) -> tuple[Course, Module, Lesson, Lesson]:
    """
    Creates a course with 1 module and 2 lessons (Lesson 1 and Lesson 2).
    Lesson 1 order=0, Lesson 2 order=1.
    """
    course = Course(
        slug=slug,
        status=status,
        unlock_mode=unlock_mode,
        is_published=(status == "PUBLISHED"),
        is_draft=(status == "DRAFT"),
        instructor_id=instructor_id,
        level="Foundational",
    )
    db.add(course)
    await db.flush()

    module = Module(
        course_id=course.id,
        order_index=0,
        title_ur="ماڈیول اول",
        title_ar="الوحدة الأولى",
        title_en="Module One",
    )
    db.add(module)
    await db.flush()

    l1 = Lesson(
        module_id=module.id,
        order_index=0,
        title_ur="سبق ۱",
        title_ar="الدرس الأول",
        title_en="Lesson 1",
        lesson_type="VIDEO",
        is_free_preview=False,
        is_published=True,
        video_provider="mock",
        video_id="video-mock-1",
    )
    l2 = Lesson(
        module_id=module.id,
        order_index=1,
        title_ur="سبق ۲",
        title_ar="الدرس الثاني",
        title_en="Lesson 2",
        lesson_type="VIDEO",
        is_free_preview=False,
        is_published=True,
        video_provider="mock",
        video_id="video-mock-2",
    )
    db.add_all([l1, l2])
    await db.flush()
    return course, module, l1, l2


# ──────────────────────────────────────────────────────────────────────────────
# 1. Anonymous Protected Lesson Block
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_anonymous_protected_lesson_block(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "anon-blocked-course"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Request video ticket without Authorization header
        res = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
        assert res.status_code == 401
        assert "Authentication required" in res.json()["detail"]


# ──────────────────────────────────────────────────────────────────────────────
# 2. Unenrolled Student Block
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_unenrolled_student_block(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "unenrolled-blocked-course"
    )
    student, token = await _create_test_user(
        db_session, "unenrolled@test.com", RoleEnum.STUDENT
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 403
        assert "Enrollment required" in res.json()["detail"]


# ──────────────────────────────────────────────────────────────────────────────
# 3. Pending Payment Gating
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_pending_payment_gating(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "pending-payment-course"
    )
    student, token = await _create_test_user(
        db_session, "pendingpay@test.com", RoleEnum.STUDENT
    )

    # Create enrollment with status = PENDING_PAYMENT
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="PENDING_PAYMENT",
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 403
        assert "PENDING_PAYMENT" in res.json()["detail"]


# ──────────────────────────────────────────────────────────────────────────────
# 4. Expired Enrollment Access Revocation
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_expired_enrollment_access_revocation(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "expired-course"
    )
    student, token = await _create_test_user(
        db_session, "expired@test.com", RoleEnum.STUDENT
    )

    # Expired 2 days ago
    expired_time = datetime.now(timezone.utc) - timedelta(days=2)
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=expired_time,
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 403
        assert "expired" in res.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 5. Lifetime Access Exemption (expires_at is NULL)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_lifetime_access_exemption(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "lifetime-course"
    )
    student, token = await _create_test_user(
        db_session, "lifetime@test.com", RoleEnum.STUDENT
    )

    # Active with NULL expires_at (lifetime)
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=None,
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()
        assert data["provider"] == "mock"
        assert "token=" in data["playback_url"]
        assert data["expires_at"] > 0


# ──────────────────────────────────────────────────────────────────────────────
# 6. Sequential Lesson Lock
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_sequential_lesson_lock(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "sequential-course", unlock_mode="SEQUENTIAL"
    )
    student, token = await _create_test_user(
        db_session, "seqstudent@test.com", RoleEnum.STUDENT
    )

    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=None,
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # Lesson 1 should be accessible
        res1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res1.status_code == 200

        # Lesson 2 should be locked before completing Lesson 1
        res2 = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}/video-ticket",
            headers=headers,
        )
        assert res2.status_code == 403
        assert "complete the previous lesson" in res2.json()["detail"].lower()

        # Complete Lesson 1
        prog_res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 300, "is_completed": True},
            headers=headers,
        )
        assert prog_res.status_code == 200

        # Now Lesson 2 should be unlocked
        res2_after = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}/video-ticket",
            headers=headers,
        )
        assert res2_after.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 7. Flexible Access Unlocking
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_flexible_access_unlocking(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "flexible-course", unlock_mode="FLEXIBLE"
    )
    student, token = await _create_test_user(
        db_session, "flexstudent@test.com", RoleEnum.STUDENT
    )

    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=None,
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        # In FLEXIBLE mode, Lesson 2 is accessible immediately without Lesson 1 complete
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 8. Free Preview Public Access
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_free_preview_public_access(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "free-preview-course"
    )
    # Mark Lesson 1 as free preview
    l1.is_free_preview = True
    l1.video_provider = "youtube"
    l1.video_id = "sample_youtube_id"
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Anonymous user (no auth header) can access
        res = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
        assert res.status_code == 200
        data = res.json()
        assert data["provider"] == "youtube"
        assert "youtube.com/embed/sample_youtube_id" in data["playback_url"]


# ──────────────────────────────────────────────────────────────────────────────
# 9. Unpublished Course Concealment
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_unpublished_course_concealment(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "draft-hidden-course", status="DRAFT"
    )
    student, token = await _create_test_user(
        db_session, "draftstudent@test.com", RoleEnum.STUDENT
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        # Attempting to fetch curriculum of DRAFT course returns 404
        res = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/curriculum",
            headers=headers,
        )
        assert res.status_code == 404
        assert "Course not found" in res.json()["detail"]


# ──────────────────────────────────────────────────────────────────────────────
# 10. Protected Resource Download Gating
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_protected_resource_download_gating(db_session: AsyncSession, tmp_path):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "resource-gated-course"
    )
    student, token = await _create_test_user(
        db_session, "resstudent@test.com", RoleEnum.STUDENT
    )

    # Attach protected resource
    resource = LessonResource(
        lesson_id=l1.id,
        title="Protected Handout.pdf",
        file_path=f"{course.id}/dummy_file.pdf",
        file_type="application/pdf",
        file_size_bytes=1024,
        is_protected=True,
    )
    db_session.add(resource)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # Unenrolled student attempt -> 403
        res = await client.get(
            f"/api/v1/lms/student/resources/{resource.id}/download",
            headers=headers,
        )
        assert res.status_code == 403
        assert "Enrollment required" in res.json()["detail"]


# ──────────────────────────────────────────────────────────────────────────────
# 11. Malicious File Upload Rejection
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_malicious_file_upload_rejection(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "upload-test-course"
    )
    admin, token = await _create_test_user(
        db_session, "adminupload@test.com", RoleEnum.ADMIN
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # Upload dangerous executable
        fake_exe = io.BytesIO(b"MZ\x90\x00malicious binary content")
        files = {"file": ("malicious_payload.exe", fake_exe, "application/octet-stream")}
        params = {"title": "Malware Handout"}

        res = await client.post(
            f"/api/v1/lms/admin/lessons/{l1.id}/resources",
            params=params,
            files=files,
            headers=headers,
        )
        assert res.status_code == 422
        assert "not permitted" in res.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 12. Teacher Cross-Course Isolation
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_cross_course_isolation(db_session: AsyncSession):
    # Teacher 1 and Teacher 2
    t1, token1 = await _create_test_user(
        db_session, "teacher1@test.com", RoleEnum.TEACHER
    )
    t2, token2 = await _create_test_user(
        db_session, "teacher2@test.com", RoleEnum.TEACHER
    )

    # Course A assigned to Teacher 1
    courseA, modA, lA1, lA2 = await _create_test_course_hierarchy(
        db_session, "course-assigned-t1", instructor_id=t1.id
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Teacher 2 attempts to edit Course A -> 403
        headers2 = {"Authorization": f"Bearer {token2}"}
        res = await client.put(
            f"/api/v1/lms/admin/courses/{courseA.id}",
            json={"level": "Intermediate"},
            headers=headers2,
        )
        assert res.status_code == 403
        assert "own assigned courses" in res.json()["detail"].lower()

        # Teacher 1 CAN edit their own course -> 200
        headers1 = {"Authorization": f"Bearer {token1}"}
        res_ok = await client.put(
            f"/api/v1/lms/admin/courses/{courseA.id}",
            json={"level": "Intermediate"},
            headers=headers1,
        )
        assert res_ok.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 13. Locked Lesson Progress Completion Rejected (Sequential Protection)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_locked_lesson_progress_completion_rejected(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "seq-prog-locked-course", unlock_mode="SEQUENTIAL"
    )
    student, token = await _create_test_user(
        db_session, "seqhacker@test.com", RoleEnum.STUDENT
    )

    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        # Student attempts to mark Lesson 2 complete directly without doing Lesson 1 -> 403
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l2.id}/progress",
            json={"last_second": 300, "is_completed": True},
            headers=headers,
        )
        assert res.status_code == 403
        assert "complete the previous lesson" in res.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 14. Unpublished Lesson Progress Rejected
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_unpublished_lesson_progress_rejected(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "unpub-prog-course"
    )
    # Create draft unpublished lesson
    l_draft = Lesson(
        module_id=module.id,
        order_index=2,
        title_ur="ڈرافٹ سبق",
        title_ar="درس مسودة",
        title_en="Draft Lesson",
        is_published=False,
    )
    db_session.add(l_draft)
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "draftprog@test.com", RoleEnum.STUDENT
    )
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        # Progress on unpublished lesson -> 404
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l_draft.id}/progress",
            json={"last_second": 100, "is_completed": True},
            headers=headers,
        )
        assert res.status_code == 404


# ──────────────────────────────────────────────────────────────────────────────
# 15. Server-Side Video Completion Validation (80% Playback Threshold)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_video_completion_threshold_validation(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "duration-validation-course"
    )
    # Set duration to 1,000 seconds (80% = 800s)
    l1.duration_seconds = 1000
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "threshold@test.com", RoleEnum.STUDENT
    )
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # Submitting premature completion (300s / 1000s = 30%) -> 400 Bad Request
        res_fail = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 300, "is_completed": True},
            headers=headers,
        )
        assert res_fail.status_code == 400
        assert "minimum 80% playback required" in res_fail.json()["detail"].lower()

        # Regular heartbeat without is_completed -> 200 OK
        res_hb = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 300, "is_completed": False},
            headers=headers,
        )
        assert res_hb.status_code == 200
        assert res_hb.json()["is_completed"] is False

        # Submitting >= 80% playback (850s / 1000s = 85%) -> 200 OK & completed
        res_ok = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 850, "is_completed": True},
            headers=headers,
        )
        assert res_ok.status_code == 200
        assert res_ok.json()["is_completed"] is True


# ──────────────────────────────────────────────────────────────────────────────
# 16. Unauthorized Student Progress Update Rejected
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_unauthorized_student_progress_rejected(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "unauth-prog-course"
    )
    student, token = await _create_test_user(
        db_session, "unauthenr@test.com", RoleEnum.STUDENT
    )
    # Student has NO enrollment

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 50, "is_completed": False},
            headers=headers,
        )
        assert res.status_code == 403
        assert "enrollment required" in res.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 17. Batch Reorder Modules Validation
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_batch_reorder_modules_validation(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "reorder-val-course"
    )
    admin, token = await _create_test_user(
        db_session, "adminreorder@test.com", RoleEnum.ADMIN
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # 1. Foreign / Non-existent module ID in reorder list -> 400
        res_foreign = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/modules/reorder",
            json={"ordered_ids": [module.id, "non-existent-module-id"]},
            headers=headers,
        )
        assert res_foreign.status_code == 400
        assert "invalid module ids" in res_foreign.json()["detail"].lower()

        # 2. Duplicate module ID in reorder list -> 400
        res_dup = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/modules/reorder",
            json={"ordered_ids": [module.id, module.id]},
            headers=headers,
        )
        assert res_dup.status_code == 400
        assert "duplicate" in res_dup.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 18. Batch Reorder Lessons Validation
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_batch_reorder_lessons_validation(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "reorder-les-course"
    )
    admin, token = await _create_test_user(
        db_session, "adminlesreorder@test.com", RoleEnum.ADMIN
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # 1. Foreign lesson ID in module reorder list -> 400
        res_foreign = await client.patch(
            f"/api/v1/lms/admin/modules/{module.id}/lessons/reorder",
            json={"ordered_ids": [l1.id, "fake-lesson-id"]},
            headers=headers,
        )
        assert res_foreign.status_code == 400
        assert "invalid lesson ids" in res_foreign.json()["detail"].lower()

        # 2. Duplicate lesson ID -> 400
        res_dup = await client.patch(
            f"/api/v1/lms/admin/modules/{module.id}/lessons/reorder",
            json={"ordered_ids": [l1.id, l1.id]},
            headers=headers,
        )
        assert res_dup.status_code == 400
        assert "duplicate" in res_dup.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 19. Video Ticket Expiry Window Verification (30 Minutes / 1800s)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_video_ticket_expiry_30_minutes(db_session: AsyncSession):
    import time
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "ticket-expiry-course"
    )
    student, token = await _create_test_user(
        db_session, "ticketexp@test.com", RoleEnum.STUDENT
    )
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()
        now = int(time.time())
        # Expected expiry: approximately now + 1800 seconds (allow 10s test execution delta)
        assert abs((data["expires_at"] - now) - 1800) < 10

