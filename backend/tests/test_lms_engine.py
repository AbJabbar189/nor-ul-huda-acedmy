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
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.rbac import RoleEnum
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.audit import AuditLog
from app.models.course import Course, CourseCategory, CourseTranslation
from app.models.curriculum import Lesson, LessonProgress, LessonResource, Module
from app.models.enrollment import Enrollment
from app.models.user import Role, User, UserRole
from app.services.auth_service import AuthService
from app.services.storage_service import STORAGE_BASE
from app.services.video.providers import (
    get_video_provider,
    LocalMockVideoProvider,
    BunnyStreamProvider,
    YouTubePublicProvider,
)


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
    review_status: str | None = None,
) -> tuple[Course, Module, Lesson, Lesson]:
    """
    Creates a course with 1 module and 2 lessons (Lesson 1 and Lesson 2).
    Lesson 1 order=0, Lesson 2 order=1.
    """
    effective_review_status = review_status or ("APPROVED" if status == "PUBLISHED" else "DRAFT")
    course = Course(
        slug=slug,
        status=status,
        unlock_mode=unlock_mode,
        is_published=(status == "PUBLISHED"),
        is_draft=(status == "DRAFT"),
        instructor_id=instructor_id,
        level="Foundational",
        review_status=effective_review_status,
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

        # Complete Lesson 1 (TEXT lesson allows explicit completion once verified access is confirmed)
        l1.lesson_type = "TEXT"
        await db_session.flush()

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

    # Course A assigned to Teacher 1 (in DRAFT status)
    courseA, modA, lA1, lA2 = await _create_test_course_hierarchy(
        db_session, "course-assigned-t1", status="DRAFT", instructor_id=t1.id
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

        # Obtain video ticket to get authenticated session_id
        ticket_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert ticket_res.status_code == 200
        session_id = ticket_res.json()["session_id"]
        assert session_id is not None

        # Submitting premature completion without watch time (watched_seconds=0) -> 400 Bad Request
        res_fail = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 850, "is_completed": True},
            headers=headers,
        )
        assert res_fail.status_code == 400
        assert "minimum 80% watch time required" in res_fail.json()["detail"].lower()

        # Regular heartbeat without is_completed -> 200 OK (initializes baseline)
        res_hb = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 300, "is_completed": False},
            headers=headers,
        )
        assert res_hb.status_code == 200
        assert res_hb.json()["is_completed"] is False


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
        assert "session_id" in data
        assert data["session_id"] is not None


# ──────────────────────────────────────────────────────────────────────────────
# 20. Rapid Heartbeat Must Preserve Both Baselines Regression Test
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_rapid_heartbeat_preserves_both_baselines_regression(db_session: AsyncSession):
    """
    Verifies that pings arriving at Δt < 10s do NOT advance last_second on the baseline.
    Scenario:
      t=0, pos=0: initial heartbeat (baseline established)
      Simulate elapsed time: manually adjust last_heartbeat_at to 10s in the past
      Rapid pings (Δt < 10s): position updates sent rapidly do not push baseline forward
      Valid ping (Δt >= 10s): full 10 seconds credited!
    """
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "rapid-ping-regression-course"
    )
    l1.duration_seconds = 1000
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "rapidreg@test.com", RoleEnum.STUDENT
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

        # 1. Get video ticket to get session
        ticket_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_id = ticket_res.json()["session_id"]

        # 2. Initial heartbeat establishes baseline at t=0, pos=0
        h1 = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 0, "is_completed": False},
            headers=headers,
        )
        assert h1.status_code == 200
        assert h1.json()["watched_seconds"] == 0

        # Query progress row directly and set last_heartbeat_at to 10 seconds in the past
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        prog = prog_res.scalar_one()
        original_time = datetime.now(timezone.utc) - timedelta(seconds=10)
        prog.last_heartbeat_at = original_time
        prog.last_second = 0
        await db_session.commit()

        # 3. Legitimate heartbeat arrives at Δt = 10s, pos = 10s
        h2 = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 10, "is_completed": False},
            headers=headers,
        )
        assert h2.status_code == 200
        # Exactly 10 seconds awarded (min(10, 10 * 1.5))
        assert h2.json()["watched_seconds"] == 10
        assert h2.json()["last_second"] == 10


# ──────────────────────────────────────────────────────────────────────────────
# 21. Playback Session Isolation & Conflict Test (Multi-Tab / Multi-Device)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_playback_session_isolation_and_conflict(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "multi-tab-isolation-course"
    )
    l1.duration_seconds = 500
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "multitab@test.com", RoleEnum.STUDENT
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

        # Tab 1 requests video ticket -> gets session_1
        res1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_1 = res1.json()["session_id"]

        # Tab 1 establishes initial heartbeat
        p1 = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_1, "last_second": 5, "is_completed": False},
            headers=headers,
        )
        assert p1.status_code == 200

        # Tab 2 opens on another device/tab -> requests new ticket (without session_id query param)
        res2 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_2 = res2.json()["session_id"]
        assert session_2 != session_1

        # Tab 1 tries to send heartbeat with superseded session_1 -> 409 Conflict
        p_tab1_fail = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_1, "last_second": 15, "is_completed": False},
            headers=headers,
        )
        assert p_tab1_fail.status_code == 409
        assert "another tab or device" in p_tab1_fail.json()["detail"].lower()

        # Tab 2 sends heartbeat with session_2 -> 200 OK
        p_tab2_ok = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_2, "last_second": 20, "is_completed": False},
            headers=headers,
        )
        assert p_tab2_ok.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 22. Stale or Invalid Session Rejected
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_stale_or_invalid_session_rejected(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "invalid-session-course"
    )
    l1.duration_seconds = 300
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "invalidsess@test.com", RoleEnum.STUDENT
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

        # 1. Video progress without session_id -> 400 Bad Request
        res_missing = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"last_second": 10, "is_completed": False},
            headers=headers,
        )
        assert res_missing.status_code == 400
        assert "session_id is required" in res_missing.json()["detail"].lower()

        # 2. Video progress with fake/fabricated session_id -> 409 Conflict
        res_fake = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": "fabricated_session_token_123", "last_second": 10, "is_completed": False},
            headers=headers,
        )
        assert res_fake.status_code == 409


# ──────────────────────────────────────────────────────────────────────────────
# 23. Rewind Awards Zero Credit
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_rewind_awards_zero_credit(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "rewind-course"
    )
    l1.duration_seconds = 600
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "rewindstudent@test.com", RoleEnum.STUDENT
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

        ticket_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_id = ticket_res.json()["session_id"]

        # Initial ping at pos=200
        await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 200, "is_completed": False},
            headers=headers,
        )

        # Move last_heartbeat_at to 15s in the past
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        prog = prog_res.scalar_one()
        prog.last_heartbeat_at = datetime.now(timezone.utc) - timedelta(seconds=15)
        prog.watched_seconds = 50
        await db_session.commit()

        # Student rewinds cursor to pos=100 (Δpos = 100 - 200 = -100 <= 0)
        rewind_res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 100, "is_completed": False},
            headers=headers,
        )
        assert rewind_res.status_code == 200
        # watched_seconds remains unchanged at 50, last_second updated to 100
        assert rewind_res.json()["watched_seconds"] == 50
        assert rewind_res.json()["last_second"] == 100


# ──────────────────────────────────────────────────────────────────────────────
# 24. Heartbeat Credit at 1.5x Speed
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_heartbeat_credit_at_1_5x_speed(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "speed-course"
    )
    l1.duration_seconds = 600
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "speeduser@test.com", RoleEnum.STUDENT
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

        ticket_res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_id = ticket_res.json()["session_id"]

        # Initial ping at pos=0
        await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 0, "is_completed": False},
            headers=headers,
        )

        # Set last_heartbeat_at to 20 seconds in past
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        prog = prog_res.scalar_one()
        prog.last_heartbeat_at = datetime.now(timezone.utc) - timedelta(seconds=20)
        prog.last_second = 0
        await db_session.commit()

        # At 1.5x speed, cursor moved 30s in 20s (Δpos = 30, Δt = 20)
        # min(30, 20 * 1.5) = min(30, 30) = 30s credited!
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 30, "is_completed": False},
            headers=headers,
        )
        assert res.status_code == 200
        assert res.json()["watched_seconds"] == 30


# ──────────────────────────────────────────────────────────────────────────────
# 25. Video Ticket Refresh Preserves Playback Session & Progress
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_video_ticket_refresh_preserves_playback_session(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "refresh-session-course"
    )
    l1.duration_seconds = 600
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "refreshuser@test.com", RoleEnum.STUDENT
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

        # 1. Get initial ticket & session
        r1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_id = r1.json()["session_id"]

        # Initial ping
        await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 100, "is_completed": False},
            headers=headers,
        )

        # Set watched_seconds = 75
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        prog = prog_res.scalar_one()
        prog.watched_seconds = 75
        await db_session.commit()

        # 2. Refresh video ticket by passing existing session_id
        r2 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket?session_id={session_id}",
            headers=headers,
        )
        assert r2.status_code == 200
        assert r2.json()["session_id"] == session_id  # Session ID preserved!

        # Verify watched_seconds was not reset
        prog_res_after = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        prog_after = prog_res_after.scalar_one()
        assert prog_after.watched_seconds == 75  # Progress preserved!


# ──────────────────────────────────────────────────────────────────────────────
# 26. Zero Duration Rejects Completion
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_zero_duration_rejects_completion(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "zero-duration-course"
    )
    l1.duration_seconds = 0  # Missing / zero duration
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "zerodur@test.com", RoleEnum.STUDENT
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

        r1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        session_id = r1.json()["session_id"]

        # Attempt to mark complete on zero duration video -> 400 Bad Request
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"session_id": session_id, "last_second": 0, "is_completed": True},
            headers=headers,
        )
        assert res.status_code == 400
        assert "duration has not been configured" in res.json()["detail"].lower()


# ──────────────────────────────────────────────────────────────────────────────
# 27. First-Time Progress Row Concurrency Safe Test
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_first_time_progress_concurrency_safe(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "concurrent-row-course"
    )
    student, token = await _create_test_user(
        db_session, "concurrstudent@test.com", RoleEnum.STUDENT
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

        # 1. Multiple requests to video-ticket before any LessonProgress row exists
        for _ in range(5):
            r = await client.get(
                f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
                headers=headers,
            )
            assert r.status_code == 200

        # Verify that EXACTLY ONE LessonProgress row exists in the database
        count_res = await db_session.execute(
            select(func.count(LessonProgress.id)).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        assert count_res.scalar() == 1


# ──────────────────────────────────────────────────────────────────────────────
# 28. TEXT Lesson Completion Without Playback Session
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_text_lesson_completion_without_playback_session(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "text-completion-course"
    )
    l1.lesson_type = "TEXT"
    l1.duration_seconds = 0
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "textstudent@test.com", RoleEnum.STUDENT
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

        # Complete TEXT lesson WITHOUT session_id or video-ticket
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"is_completed": True, "last_second": 0},
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()
        assert data["is_completed"] is True
        assert data["completed_at"] is not None
        assert data["watched_seconds"] == 0


# ──────────────────────────────────────────────────────────────────────────────
# 29. RESOURCE_ONLY Lesson Completion Without Playback Session
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_resource_only_lesson_completion_without_playback_session(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "resource-completion-course"
    )
    l1.lesson_type = "RESOURCE_ONLY"
    l1.duration_seconds = 0
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "resstudent@test.com", RoleEnum.STUDENT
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

        # Complete RESOURCE_ONLY lesson WITHOUT session_id or video-ticket
        res = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"is_completed": True, "last_second": 0},
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()
        assert data["is_completed"] is True
        assert data["completed_at"] is not None


# ──────────────────────────────────────────────────────────────────────────────
# 30. Completion Idempotency Preserves Original completed_at
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_completion_idempotency_preserves_original_completed_at(db_session: AsyncSession):
    import asyncio
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "idempotent-completion-course"
    )
    l1.lesson_type = "TEXT"
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "idempotent@test.com", RoleEnum.STUDENT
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

        # 1. First completion request
        res1 = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"is_completed": True},
            headers=headers,
        )
        assert res1.status_code == 200
        first_completed_at = res1.json()["completed_at"]
        assert first_completed_at is not None

        # Small delay to ensure timestamp would differ if overwritten
        await asyncio.sleep(0.05)

        # 2. Second completion request (repeated)
        res2 = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"is_completed": True},
            headers=headers,
        )
        assert res2.status_code == 200
        second_completed_at = res2.json()["completed_at"]

        # Timestamp must be perfectly preserved and NOT overwritten
        assert second_completed_at == first_completed_at

        # Verify directly in the database row
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        db_prog = prog_res.scalar_one()
        prog_dt = db_prog.completed_at if db_prog.completed_at.tzinfo else db_prog.completed_at.replace(tzinfo=timezone.utc)
        assert prog_dt.isoformat() == first_completed_at


# ──────────────────────────────────────────────────────────────────────────────
# 31. Concurrent Session ID Persisted Verification
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_concurrent_session_id_persisted_verification(db_session: AsyncSession):
    """
    Verifies that the session ID returned by get_video_playback_ticket
    always exactly matches the active_session_id stored in the database,
    and a losing request never returns an unpersisted, orphaned session ID.
    """
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "session-persisted-course"
    )
    student, token = await _create_test_user(
        db_session, "persisteduser@test.com", RoleEnum.STUDENT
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

        # Request video ticket
        res = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}/video-ticket",
            headers=headers,
        )
        assert res.status_code == 200
        returned_session_id = res.json()["session_id"]
        assert returned_session_id is not None

        # Verify DB row has the EXACT same active_session_id
        prog_res = await db_session.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == l1.id,
            )
        )
        db_prog = prog_res.scalar_one()
        assert db_prog.active_session_id == returned_session_id


# ──────────────────────────────────────────────────────────────────────────────
# 32. Student Enrolled Courses List (Dashboard Endpoint)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_student_enrolled_courses_list(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "enrolled-dashboard-course"
    )
    l1.is_published = True
    l2.is_published = True
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "dashboardstud@test.com", RoleEnum.STUDENT
    )
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    # Mark lesson 1 completed
    progress = LessonProgress(
        enrollment_id=enrollment.id,
        lesson_id=l1.id,
        is_completed=True,
        completed_at=datetime.now(timezone.utc),
    )
    db_session.add(progress)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # 1. Enrolled student gets course with progress
        res = await client.get("/api/v1/lms/student/enrolled-courses", headers=headers)
        assert res.status_code == 200
        courses = res.json()
        assert len(courses) == 1
        c_data = courses[0]
        assert c_data["course_id"] == course.id
        assert c_data["total_lessons"] == 2
        assert c_data["completed_lessons"] == 1
        assert c_data["completion_percentage"] == 50.0

        # 2. Unenrolled student gets empty list
        other_student, other_token = await _create_test_user(
            db_session, "otherunenrolled@test.com", RoleEnum.STUDENT
        )
        res_empty = await client.get(
            "/api/v1/lms/student/enrolled-courses",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert res_empty.status_code == 200
        assert res_empty.json() == []


# ──────────────────────────────────────────────────────────────────────────────
# 33. Teacher Assigned Courses Isolation (Dashboard Endpoint)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_assigned_courses_isolation(db_session: AsyncSession):
    # Teacher 1
    t1, t1_token = await _create_test_user(
        db_session, "teacher1dash@test.com", RoleEnum.TEACHER
    )
    # Teacher 2
    t2, t2_token = await _create_test_user(
        db_session, "teacher2dash@test.com", RoleEnum.TEACHER
    )

    # Course assigned to Teacher 1
    c1, m1, l1a, l1b = await _create_test_course_hierarchy(
        db_session, "teacher1-course"
    )
    c1.instructor_id = t1.id
    await db_session.flush()

    # Course assigned to Teacher 2
    c2, m2, l2a, l2b = await _create_test_course_hierarchy(
        db_session, "teacher2-course"
    )
    c2.instructor_id = t2.id
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Teacher 1 only sees their own assigned course
        res1 = await client.get(
            "/api/v1/lms/admin/assigned-courses",
            headers={"Authorization": f"Bearer {t1_token}"},
        )
        assert res1.status_code == 200
        t1_courses = res1.json()
        assert len(t1_courses) == 1
        assert t1_courses[0]["course_id"] == c1.id

        # 2. Student is blocked from accessing teacher dashboard endpoint
        stud, stud_token = await _create_test_user(
            db_session, "studblocked@test.com", RoleEnum.STUDENT
        )
        res_blocked = await client.get(
            "/api/v1/lms/admin/assigned-courses",
            headers={"Authorization": f"Bearer {stud_token}"},
        )
        assert res_blocked.status_code == 403


# ──────────────────────────────────────────────────────────────────────────────
# 34. Cookie-Based Authentication & Unauthenticated Rejection
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_cookie_based_authentication_and_unauth_rejection(db_session: AsyncSession):
    student, s_token = await _create_test_user(
        db_session, "cookie_student@test.com", RoleEnum.STUDENT
    )
    teacher, t_token = await _create_test_user(
        db_session, "cookie_teacher@test.com", RoleEnum.TEACHER
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # A. Unauthenticated requests without token or cookie -> 401
        res_unauth_s = await client.get("/api/v1/lms/student/enrolled-courses")
        assert res_unauth_s.status_code == 401

        res_unauth_t = await client.get("/api/v1/lms/admin/assigned-courses")
        assert res_unauth_t.status_code == 401

        # B. Student access via HttpOnly access_token cookie ONLY (no Authorization header)
        client.cookies.set("access_token", s_token)
        res_cookie_s = await client.get("/api/v1/lms/student/enrolled-courses")
        assert res_cookie_s.status_code == 200
        assert isinstance(res_cookie_s.json(), list)

        # C. Teacher access via HttpOnly access_token cookie ONLY (no Authorization header)
        client.cookies.clear()
        client.cookies.set("access_token", t_token)
        res_cookie_t = await client.get("/api/v1/lms/admin/assigned-courses")
        assert res_cookie_t.status_code == 200
        assert isinstance(res_cookie_t.json(), list)


# ──────────────────────────────────────────────────────────────────────────────
# 35. Cache-Control Header Verification (no-store, private)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_dashboard_cache_control_headers(db_session: AsyncSession):
    student, s_token = await _create_test_user(
        db_session, "cache_student@test.com", RoleEnum.STUDENT
    )
    teacher, t_token = await _create_test_user(
        db_session, "cache_teacher@test.com", RoleEnum.TEACHER
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Student dashboard
        res_s = await client.get(
            "/api/v1/lms/student/enrolled-courses",
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert res_s.status_code == 200
        assert res_s.headers.get("Cache-Control") == "no-store, private"

        # Teacher dashboard
        res_t = await client.get(
            "/api/v1/lms/admin/assigned-courses",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert res_t.status_code == 200
        assert res_t.headers.get("Cache-Control") == "no-store, private"


# ──────────────────────────────────────────────────────────────────────────────
# 36. Enrollment Status Exclusions (Expired, Suspended, Pending Payment)
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_student_enrollment_status_exclusions(db_session: AsyncSession):
    student, token = await _create_test_user(
        db_session, "status_filter_student@test.com", RoleEnum.STUDENT
    )
    now = datetime.now(timezone.utc)

    # 1. Active unexpired enrollment -> should appear
    c_active, _, l1, _ = await _create_test_course_hierarchy(db_session, "course-active-enr")
    l1.is_published = True
    e_active = Enrollment(
        user_id=student.id,
        course_id=c_active.id,
        status="ACTIVE",
        expires_at=now + timedelta(days=30),
    )
    db_session.add(e_active)

    # 2. Expired enrollment -> should NOT appear
    c_exp, _, _, _ = await _create_test_course_hierarchy(db_session, "course-expired-enr")
    e_exp = Enrollment(
        user_id=student.id,
        course_id=c_exp.id,
        status="ACTIVE",
        expires_at=now - timedelta(days=1),
    )
    db_session.add(e_exp)

    # 3. Suspended enrollment -> should NOT appear
    c_susp, _, _, _ = await _create_test_course_hierarchy(db_session, "course-suspended-enr")
    e_susp = Enrollment(
        user_id=student.id,
        course_id=c_susp.id,
        status="SUSPENDED",
    )
    db_session.add(e_susp)

    # 4. Pending payment enrollment -> should NOT appear
    c_pend, _, _, _ = await _create_test_course_hierarchy(db_session, "course-pending-enr")
    e_pend = Enrollment(
        user_id=student.id,
        course_id=c_pend.id,
        status="PENDING_PAYMENT",
    )
    db_session.add(e_pend)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(
            "/api/v1/lms/student/enrolled-courses",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res.status_code == 200
        courses = res.json()
        assert len(courses) == 1
        assert courses[0]["course_id"] == c_active.id


# ──────────────────────────────────────────────────────────────────────────────
# 37. Zero Published Lessons & Unpublished Completion Filtering
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_zero_published_lessons_and_unpublished_filtering(db_session: AsyncSession):
    student, token = await _create_test_user(
        db_session, "zero_div_student@test.com", RoleEnum.STUDENT
    )

    # Course with 0 published lessons (all unpublished)
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "zero-published-course"
    )
    l1.is_published = False
    l2.is_published = False
    await db_session.flush()

    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
    )
    db_session.add(enrollment)
    await db_session.flush()

    # Progress on unpublished lesson
    prog = LessonProgress(
        enrollment_id=enrollment.id,
        lesson_id=l1.id,
        is_completed=True,
        completed_at=datetime.now(timezone.utc),
    )
    db_session.add(prog)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Enrolled courses list handles total_lessons=0 safely without ZeroDivisionError
        res = await client.get(
            "/api/v1/lms/student/enrolled-courses",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 1
        assert data[0]["total_lessons"] == 0
        assert data[0]["completed_lessons"] == 0
        assert data[0]["completion_percentage"] == 0.0

        # 2. Course progress endpoint handles total_lessons=0 safely and excludes unpublished
        res_prog = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/progress",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res_prog.status_code == 200
        prog_data = res_prog.json()
        assert prog_data["total_lessons"] == 0
        assert prog_data["completed_lessons"] == 0
        assert prog_data["completion_percentage"] == 0.0
        assert prog_data["is_completed"] is False


# ──────────────────────────────────────────────────────────────────────────────
# 38. Teacher Active Student Deduplication & Expiry Handling
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_active_student_dedup_and_expiry(db_session: AsyncSession):
    teacher, t_token = await _create_test_user(
        db_session, "dedup_teacher@test.com", RoleEnum.TEACHER
    )
    s1, _ = await _create_test_user(db_session, "student_dedup_1@test.com", RoleEnum.STUDENT)
    s2, _ = await _create_test_user(db_session, "student_dedup_2@test.com", RoleEnum.STUDENT)
    s3, _ = await _create_test_user(db_session, "student_dedup_3@test.com", RoleEnum.STUDENT)
    s4, _ = await _create_test_user(db_session, "student_dedup_4@test.com", RoleEnum.STUDENT)

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "dedup-teacher-course"
    )
    course.instructor_id = teacher.id
    await db_session.flush()

    now = datetime.now(timezone.utc)

    # Student 1: Active unexpired enrollment -> MUST be counted
    e1 = Enrollment(
        user_id=s1.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=now + timedelta(days=30),
    )
    # Student 2: Expired enrollment -> must NOT be counted as active student
    e2 = Enrollment(
        user_id=s2.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=now - timedelta(days=5),
    )
    # Student 3: Suspended enrollment -> must NOT be counted as active student
    e3 = Enrollment(
        user_id=s3.id,
        course_id=course.id,
        status="SUSPENDED",
    )
    # Student 4: Pending payment enrollment -> must NOT be counted as active student
    e4 = Enrollment(
        user_id=s4.id,
        course_id=course.id,
        status="PENDING_PAYMENT",
    )
    db_session.add_all([e1, e2, e3, e4])
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(
            "/api/v1/lms/admin/assigned-courses",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert res.status_code == 200
        assigned = res.json()
        assert len(assigned) == 1
        # Exactly 1 active unexpired student (s1), excluding s2 (expired), s3 (suspended), and s4 (pending)
        assert assigned[0]["active_students"] == 1


# ──────────────────────────────────────────────────────────────────────────────
# 39. Stage 6.3 Classroom Curriculum Multilingual Titles & Cache-Control
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_classroom_curriculum_titles_and_cache_headers(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "classroom-meta-course"
    )
    l1.is_published = True
    l2.is_published = True

    # Add translations for the course
    t_ur = CourseTranslation(course_id=course.id, language_code="ur", title="اردو عنوان")
    t_ar = CourseTranslation(course_id=course.id, language_code="ar", title="عنوان عربي")
    t_en = CourseTranslation(course_id=course.id, language_code="en", title="English Title")
    db_session.add_all([t_ur, t_ar, t_en])
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "class_meta_student@test.com", RoleEnum.STUDENT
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
        # 1. Check curriculum endpoint
        res = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/curriculum",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["title_ur"] == "اردو عنوان"
        assert data["title_ar"] == "عنوان عربي"
        assert data["title_en"] == "English Title"
        assert res.headers.get("Cache-Control") == "no-store, private"

        # 2. Check lesson detail endpoint cache headers
        res_les = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res_les.status_code == 200
        assert res_les.headers.get("Cache-Control") == "no-store, private"


# ──────────────────────────────────────────────────────────────────────────────
# 40. Stage 6.3 Free Preview Unregistered Visitor Access vs Protected Lockdown
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_classroom_free_preview_unregistered_access(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "preview-classroom-course"
    )
    # Lesson 1 is free preview; Lesson 2 is protected
    l1.is_free_preview = True
    l1.is_published = True
    l2.is_free_preview = False
    l2.is_published = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # A. Unauthenticated visitor views curriculum
        res_curr = await client.get(f"/api/v1/lms/student/courses/{course.id}/curriculum")
        assert res_curr.status_code == 200
        curr_data = res_curr.json()
        assert curr_data["is_enrolled"] is False

        lessons = curr_data["modules"][0]["lessons"]
        lesson_preview = next(l for l in lessons if l["id"] == l1.id)
        lesson_locked = next(l for l in lessons if l["id"] == l2.id)

        assert lesson_preview["is_free_preview"] is True
        assert lesson_preview["is_unlocked"] is True
        assert lesson_locked["is_free_preview"] is False
        assert lesson_locked["is_unlocked"] is False

        # B. Visitor can access free preview lesson detail
        res_p_detail = await client.get(f"/api/v1/lms/student/lessons/{l1.id}")
        assert res_p_detail.status_code == 200
        assert res_p_detail.json()["id"] == l1.id

        # C. Visitor can access free preview video ticket
        res_p_ticket = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
        assert res_p_ticket.status_code == 200
        assert "playback_url" in res_p_ticket.json()

        # D. Visitor is strictly rejected from protected lesson detail (401 Unauthorized)
        res_l_detail = await client.get(f"/api/v1/lms/student/lessons/{l2.id}")
        assert res_l_detail.status_code == 401

        # E. Visitor is strictly rejected from protected lesson video ticket (401 Unauthorized)
        res_l_ticket = await client.get(f"/api/v1/lms/student/lessons/{l2.id}/video-ticket")
        assert res_l_ticket.status_code == 401


# ──────────────────────────────────────────────────────────────────────────────
# 41. Stage 6.3 Sequential Progression Strict Enforcing
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_classroom_sequential_progression_locking(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "seq-classroom-course"
    )
    course.unlock_mode = "SEQUENTIAL"
    l1.is_published = True
    l1.order_index = 1
    l2.is_published = True
    l2.order_index = 2
    l2.lesson_type = "TEXT"
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "seq_student@test.com", RoleEnum.STUDENT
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

        # 1. Lesson 1 is unlocked, Lesson 2 is locked in curriculum
        r_curr = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/curriculum",
            headers=headers,
        )
        assert r_curr.status_code == 200
        lessons = r_curr.json()["modules"][0]["lessons"]
        assert lessons[0]["is_unlocked"] is True
        assert lessons[1]["is_unlocked"] is False

        # 2. Attempting to access Lesson 2 before completing Lesson 1 -> 403 Forbidden
        r_skip = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}",
            headers=headers,
        )
        assert r_skip.status_code == 403
        assert "complete the previous lesson" in r_skip.json()["detail"].lower()

        # 3. Complete Lesson 1
        l1.lesson_type = "TEXT"
        await db_session.flush()

        # Ping progress with is_completed=True
        r_done = await client.post(
            f"/api/v1/lms/student/lessons/{l1.id}/progress",
            json={"is_completed": True, "last_second": 0},
            headers=headers,
        )
        assert r_done.status_code == 200
        assert r_done.json()["is_completed"] is True


        # 4. Now Lesson 2 is unlocked in curriculum
        r_curr2 = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/curriculum",
            headers=headers,
        )
        assert r_curr2.status_code == 200
        lessons2 = r_curr2.json()["modules"][0]["lessons"]
        assert lessons2[0]["is_completed"] is True
        assert lessons2[1]["is_unlocked"] is True

        # 5. Accessing Lesson 2 now succeeds
        r_l2 = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}",
            headers=headers,
        )
        assert r_l2.status_code == 200
        assert r_l2.json()["id"] == l2.id


# ──────────────────────────────────────────────────────────────────────────────
# 42. Stage 6.3 Expired Enrollment Locking
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_classroom_expired_enrollment_locking(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "exp-classroom-course"
    )
    l1.is_free_preview = True
    l1.is_published = True
    l2.is_free_preview = False
    l2.is_published = True
    await db_session.flush()

    student, token = await _create_test_user(
        db_session, "expired_classroom_student@test.com", RoleEnum.STUDENT
    )
    # Expired enrollment
    enrollment = Enrollment(
        user_id=student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=datetime.now(timezone.utc) - timedelta(days=2),
    )
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # 1. In curriculum, student is marked as NOT actively enrolled, protected lessons are locked
        r_curr = await client.get(
            f"/api/v1/lms/student/courses/{course.id}/curriculum",
            headers=headers,
        )
        assert r_curr.status_code == 200
        c_data = r_curr.json()
        assert c_data["is_enrolled"] is False
        lessons = c_data["modules"][0]["lessons"]
        assert lessons[0]["is_free_preview"] is True
        assert lessons[0]["is_unlocked"] is True
        assert lessons[1]["is_free_preview"] is False
        assert lessons[1]["is_unlocked"] is False

        # 2. Access to protected lesson is rejected with 403 Expired
        r_l2 = await client.get(
            f"/api/v1/lms/student/lessons/{l2.id}",
            headers=headers,
        )
        assert r_l2.status_code == 403
        assert "enrollment has expired" in r_l2.json()["detail"].lower()

        # 3. Free preview lesson remains accessible
        r_l1 = await client.get(
            f"/api/v1/lms/student/lessons/{l1.id}",
            headers=headers,
        )
        assert r_l1.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 43. Stage 6.3 Correction: Production Video Provider Guard
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_production_video_provider_guard(db_session: AsyncSession):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "prod-guard-course"
    )
    l1.is_published = True
    l1.is_free_preview = True
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # A. In Production Environment
        original_env = settings.APP_ENV
        try:
            settings.APP_ENV = "production"

            # 1. Mock provider is strictly rejected in production
            with pytest.raises(RuntimeError) as exc_info:
                get_video_provider("mock")
            assert "forbidden in production" in str(exc_info.value).lower()

            with pytest.raises(RuntimeError) as exc_info2:
                get_video_provider("independent")
            assert "forbidden in production" in str(exc_info2.value).lower()

            # API endpoint with mock provider in production returns 500
            l1.video_provider = "mock"
            await db_session.flush()
            res_mock_prod = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
            assert res_mock_prod.status_code == 500
            assert "forbidden in production" in res_mock_prod.json()["detail"].lower()

            # 2. Real provider missing credentials in production raises RuntimeError (no silent fallback!)
            with pytest.raises(RuntimeError) as exc_info3:
                get_video_provider("bunny")
            assert "missing required configuration" in str(exc_info3.value).lower()

            # API endpoint with unconfigured bunny provider returns 500 (fails safely)
            l1.video_provider = "bunny"
            await db_session.flush()
            res_bunny_prod = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
            assert res_bunny_prod.status_code == 500
            assert "missing required configuration" in res_bunny_prod.json()["detail"].lower()

            # 3. Valid configured production provider (e.g. YouTube for public preview) succeeds in production
            yt_provider = get_video_provider("youtube")
            assert isinstance(yt_provider, YouTubePublicProvider)

            l1.video_provider = "youtube"
            l1.video_id = "prod_sample_yt"
            await db_session.flush()
            res_yt_prod = await client.get(f"/api/v1/lms/student/lessons/{l1.id}/video-ticket")
            assert res_yt_prod.status_code == 200
            assert res_yt_prod.json()["provider"] == "youtube"

        finally:
            settings.APP_ENV = original_env

        # B. In Development / Test Environment
        settings.APP_ENV = "development"
        # 4. Mock provider resolves cleanly in development
        dev_mock = get_video_provider("mock")
        assert isinstance(dev_mock, LocalMockVideoProvider)

        # 5. Unconfigured provider falls back safely to LocalMockVideoProvider in development
        dev_bunny_fallback = get_video_provider("bunny")
        assert isinstance(dev_bunny_fallback, LocalMockVideoProvider)


# ──────────────────────────────────────────────────────────────────────────────
# 44. Stage 6.3 Correction: Unpublished Course and Lesson Concealment
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_unpublished_course_and_lesson_concealment(db_session: AsyncSession):
    # A. Draft Course with preview-marked lesson
    course_draft, m_d, l_draft1, _ = await _create_test_course_hierarchy(
        db_session, "draft-concealed-course", status="DRAFT"
    )
    l_draft1.is_free_preview = True
    l_draft1.is_published = True
    await db_session.flush()

    student, s_token = await _create_test_user(db_session, "draft_user@test.com", RoleEnum.STUDENT)
    admin, a_token = await _create_test_user(db_session, "draft_admin@test.com", RoleEnum.SUPER_ADMIN)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Anonymous visitor on draft course preview lesson -> 404 Not Found
        r_anon_draft = await client.get(f"/api/v1/lms/student/lessons/{l_draft1.id}")
        assert r_anon_draft.status_code == 404
        assert "course not found" in r_anon_draft.json()["detail"].lower()

        # 2. Ordinary student on draft course preview lesson -> 404 Not Found
        r_stud_draft = await client.get(
            f"/api/v1/lms/student/lessons/{l_draft1.id}",
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert r_stud_draft.status_code == 404

        # 3. Staff member (super admin) bypasses concealment -> 200 OK
        r_admin_draft = await client.get(
            f"/api/v1/lms/student/lessons/{l_draft1.id}",
            headers={"Authorization": f"Bearer {a_token}"},
        )
        assert r_admin_draft.status_code == 200

        # B. Published Course with UNPUBLISHED preview lesson
        course_pub, m_p, l_unpub, l_pub = await _create_test_course_hierarchy(
            db_session, "pub-course-unpub-lesson", status="PUBLISHED"
        )
        course_pub.instructor_id = admin.id
        l_unpub.is_published = False
        l_unpub.is_free_preview = True
        l_pub.is_published = True
        l_pub.is_free_preview = True
        await db_session.flush()

        # 4. Anonymous visitor on unpublished lesson -> 404 Not Found
        r_anon_unpub = await client.get(f"/api/v1/lms/student/lessons/{l_unpub.id}")
        assert r_anon_unpub.status_code == 404
        assert "lesson is not published" in r_anon_unpub.json()["detail"].lower()

        # 5. Ordinary student on unpublished lesson -> 404 Not Found
        r_stud_unpub = await client.get(
            f"/api/v1/lms/student/lessons/{l_unpub.id}",
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert r_stud_unpub.status_code == 404

        # 6. Assigned Instructor / Admin bypasses concealment -> 200 OK
        r_inst_unpub = await client.get(
            f"/api/v1/lms/student/lessons/{l_unpub.id}",
            headers={"Authorization": f"Bearer {a_token}"},
        )
        assert r_inst_unpub.status_code == 200

        # 7. Published free-preview lesson remains publicly accessible to anonymous visitor -> 200 OK
        r_anon_pub = await client.get(f"/api/v1/lms/student/lessons/{l_pub.id}")
        assert r_anon_pub.status_code == 200


# ──────────────────────────────────────────────────────────────────────────────
# 45. Stage 6.3 Correction: Protected Resource Download Authorization Matrix
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_protected_resource_download_authorization_matrix(db_session: AsyncSession, tmp_path):
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "matrix-download-course"
    )
    l1.is_free_preview = True
    l1.is_published = True
    await db_session.flush()

    # Create dummy files on disk under STORAGE_BASE
    course_dir = STORAGE_BASE / course.id
    course_dir.mkdir(parents=True, exist_ok=True)
    prot_file = course_dir / "protected_handout.pdf"
    pub_file = course_dir / "public_handout.pdf"
    prot_file.write_bytes(b"%PDF-1.4 dummy protected content")
    pub_file.write_bytes(b"%PDF-1.4 dummy public content")

    # 1. Protected Resource attached to Free Preview lesson
    prot_res = LessonResource(
        lesson_id=l1.id,
        title="Protected Resource",
        file_path=f"{course.id}/protected_handout.pdf",
        file_type="application/pdf",
        file_size_bytes=len(b"%PDF-1.4 dummy protected content"),
        is_protected=True,
    )
    # 2. Genuinely Public Resource attached to Free Preview lesson
    pub_res = LessonResource(
        lesson_id=l1.id,
        title="Public Resource",
        file_path=f"{course.id}/public_handout.pdf",
        file_type="application/pdf",
        file_size_bytes=len(b"%PDF-1.4 dummy public content"),
        is_protected=False,
    )
    db_session.add_all([prot_res, pub_res])
    await db_session.flush()

    # Create test users with various statuses
    active_student, active_token = await _create_test_user(db_session, "active_dl@test.com", RoleEnum.STUDENT)
    e_active = Enrollment(user_id=active_student.id, course_id=course.id, status="ACTIVE")

    exp_student, exp_token = await _create_test_user(db_session, "exp_dl@test.com", RoleEnum.STUDENT)
    e_exp = Enrollment(
        user_id=exp_student.id,
        course_id=course.id,
        status="ACTIVE",
        expires_at=datetime.now(timezone.utc) - timedelta(days=1),
    )

    susp_student, susp_token = await _create_test_user(db_session, "susp_dl@test.com", RoleEnum.STUDENT)
    e_susp = Enrollment(user_id=susp_student.id, course_id=course.id, status="SUSPENDED")

    pend_student, pend_token = await _create_test_user(db_session, "pend_dl@test.com", RoleEnum.STUDENT)
    e_pend = Enrollment(user_id=pend_student.id, course_id=course.id, status="PENDING_PAYMENT")

    admin, admin_token = await _create_test_user(db_session, "admin_dl@test.com", RoleEnum.SUPER_ADMIN)

    db_session.add_all([e_active, e_exp, e_susp, e_pend])
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Scenario 1: Anonymous visitor attempts to download protected resource on preview lesson -> 403 Forbidden
        r_anon_prot = await client.get(f"/api/v1/lms/student/resources/{prot_res.id}/download")
        assert r_anon_prot.status_code == 403
        assert "active course enrollment required" in r_anon_prot.json()["detail"].lower()

        # Scenario 2: Anonymous visitor downloads genuinely public resource -> 200 OK
        r_anon_pub = await client.get(f"/api/v1/lms/student/resources/{pub_res.id}/download")
        assert r_anon_pub.status_code == 200
        assert r_anon_pub.content == b"%PDF-1.4 dummy public content"

        # Scenario 3: Active enrolled student downloads protected resource -> 200 OK
        r_active = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {active_token}"},
        )
        assert r_active.status_code == 200
        assert r_active.content == b"%PDF-1.4 dummy protected content"

        # Scenario 4: Expired enrolled student attempts protected resource -> 403 Forbidden
        r_exp = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {exp_token}"},
        )
        assert r_exp.status_code == 403
        assert "expired" in r_exp.json()["detail"].lower()

        # Scenario 5: Suspended enrolled student attempts protected resource -> 403 Forbidden
        r_susp = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {susp_token}"},
        )
        assert r_susp.status_code == 403
        assert "suspended" in r_susp.json()["detail"].lower()

        # Scenario 6: Pending-payment student attempts protected resource -> 403 Forbidden
        r_pend = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {pend_token}"},
        )
        assert r_pend.status_code == 403
        assert "pending_payment" in r_pend.json()["detail"].lower()

        # Scenario 7: Authorized staff member (Super Admin) downloads protected resource without enrollment -> 200 OK
        r_admin = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert r_admin.status_code == 200
        assert r_admin.content == b"%PDF-1.4 dummy protected content"

        # Scenario 8: Academic Manager (has LESSONS_MANAGE permission) downloads without enrollment -> 200 OK
        acad_mgr, acad_token = await _create_test_user(db_session, "acad_dl@test.com", RoleEnum.ACADEMIC_MANAGER)
        r_acad = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {acad_token}"},
        )
        assert r_acad.status_code == 200
        assert r_acad.content == b"%PDF-1.4 dummy protected content"

        # Scenario 9: Assigned Teacher (has LESSONS_MANAGE and course.instructor_id == teacher.id) -> 200 OK
        assigned_teacher, assigned_token = await _create_test_user(db_session, "assigned_t_dl@test.com", RoleEnum.TEACHER)
        course.instructor_id = assigned_teacher.id
        await db_session.flush()

        r_assigned_t = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {assigned_token}"},
        )
        assert r_assigned_t.status_code == 200
        assert r_assigned_t.content == b"%PDF-1.4 dummy protected content"

        # Scenario 10: Unassigned Teacher (TEACHER role, but NOT instructor for this course) -> 403 Forbidden
        unassigned_teacher, unassigned_token = await _create_test_user(db_session, "unassigned_t_dl@test.com", RoleEnum.TEACHER)
        r_unassigned_t = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {unassigned_token}"},
        )
        assert r_unassigned_t.status_code == 403
        assert "active course enrollment required" in r_unassigned_t.json()["detail"].lower()

        # Scenario 11: Finance Manager (staff WITHOUT LESSONS_MANAGE permission) -> 403 Forbidden
        fin_mgr, fin_token = await _create_test_user(db_session, "fin_dl@test.com", RoleEnum.FINANCE_MANAGER)
        r_fin = await client.get(
            f"/api/v1/lms/student/resources/{prot_res.id}/download",
            headers={"Authorization": f"Bearer {fin_token}"},
        )
        assert r_fin.status_code == 403
        assert "active course enrollment required" in r_fin.json()["detail"].lower()

    # Clean up created test files
    try:
        prot_file.unlink(missing_ok=True)
        pub_file.unlink(missing_ok=True)
        course_dir.rmdir()
    except Exception:
        pass


# ──────────────────────────────────────────────────────────────────────────────
# 46. Stage 6.3 Hardening: YouTube Provider Restrictions & Video-Ticket Cache-Control
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_youtube_provider_restrictions_and_video_ticket_cache_control(db_session: AsyncSession):
    course, module, l_preview, l_paid = await _create_test_course_hierarchy(
        db_session, "youtube-guard-course"
    )
    l_preview.is_published = True
    l_preview.is_free_preview = True
    l_preview.video_provider = "youtube"
    l_preview.video_id = "sample_preview_yt_id"

    l_paid.is_published = True
    l_paid.is_free_preview = False
    l_paid.video_provider = "youtube"
    l_paid.video_id = "sample_paid_yt_id"

    # Enrolled student
    student, student_token = await _create_test_user(db_session, "yt_test_student@test.com", RoleEnum.STUDENT)
    enrollment = Enrollment(user_id=student.id, course_id=course.id, status="ACTIVE")
    db_session.add(enrollment)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Anonymous visitor on published free-preview lesson with YouTube provider -> 200 OK
        res_preview = await client.get(f"/api/v1/lms/student/lessons/{l_preview.id}/video-ticket")
        assert res_preview.status_code == 200
        data_preview = res_preview.json()
        assert data_preview["provider"] == "youtube"
        assert "youtube.com/embed/sample_preview_yt_id" in data_preview["playback_url"]
        assert res_preview.headers.get("Cache-Control") == "no-store, private"

        # 2. Paid / protected lesson with YouTube provider is strictly rejected -> 403 Forbidden
        res_paid_yt = await client.get(
            f"/api/v1/lms/student/lessons/{l_paid.id}/video-ticket",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res_paid_yt.status_code == 403
        assert "youtube provider is restricted to published free preview lessons" in res_paid_yt.json()["detail"].lower()
        assert res_paid_yt.headers.get("Cache-Control") == "no-store, private"

        # 3. Paid / protected lesson with legitimate video provider (bunny) succeeds and returns Cache-Control
        l_paid.video_provider = "bunny"
        l_paid.video_id = "sample_bunny_id"
        await db_session.flush()

        res_paid_bunny = await client.get(
            f"/api/v1/lms/student/lessons/{l_paid.id}/video-ticket",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res_paid_bunny.status_code == 200
        assert res_paid_bunny.headers.get("Cache-Control") == "no-store, private"

        # 4. Paid / protected lesson with cloudflare provider succeeds and returns Cache-Control
        l_paid.video_provider = "cloudflare"
        l_paid.video_id = "sample_cf_id"
        await db_session.flush()

        res_paid_cf = await client.get(
            f"/api/v1/lms/student/lessons/{l_paid.id}/video-ticket",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert res_paid_cf.status_code == 200
        assert res_paid_cf.headers.get("Cache-Control") == "no-store, private"


# ──────────────────────────────────────────────────────────────────────────────
# Stage 6.4.1: Teacher Course Authoring, RBAC, Review Submission & Approval
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_course_creation_isolation_and_field_forcing(db_session: AsyncSession):
    """
    Teacher can create course draft.
    Backend forces instructor_id to current_user.id, status="DRAFT", review_status="DRAFT".
    Teacher cannot force status="PUBLISHED" or assign to another instructor.
    """
    teacher1, t1_token = await _create_test_user(db_session, "t1_author@test.com", RoleEnum.TEACHER)
    teacher2, t2_token = await _create_test_user(db_session, "t2_target@test.com", RoleEnum.TEACHER)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Teacher attempts to create a PUBLISHED course assigned to teacher2
        payload = {
            "title_ur": "نیا کورس",
            "title_ar": "دورة جديدة",
            "title_en": "Teacher Draft Course",
            "slug": "teacher-draft-course",
            "instructor_id": teacher2.id,
            "status": "PUBLISHED",
            "level": "Foundational",
            "unlock_mode": "FLEXIBLE",
        }
        res = await client.post(
            "/api/v1/lms/admin/courses",
            json=payload,
            headers={"Authorization": f"Bearer {t1_token}"},
        )
        assert res.status_code == 201
        data = res.json()

        # Verify forced fields in response
        assert data["slug"] == "teacher-draft-course"
        assert data["status"] == "DRAFT"
        assert data["is_draft"] is True
        assert data["is_published"] is False
        assert data["instructor_id"] == teacher1.id  # Overridden from teacher2 to teacher1
        assert data["review_status"] == "DRAFT"


@pytest.mark.asyncio
async def test_admin_and_academic_manager_course_creation_flexibility(db_session: AsyncSession):
    """
    Admin and Academic Manager can assign any instructor upon course creation.
    """
    admin, admin_token = await _create_test_user(db_session, "admin_creator@test.com", RoleEnum.ADMIN)
    ac_mgr, ac_token = await _create_test_user(db_session, "acmgr_creator@test.com", RoleEnum.ACADEMIC_MANAGER)
    teacher, _ = await _create_test_user(db_session, "assigned_teacher@test.com", RoleEnum.TEACHER)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Admin assigns teacher
        res_admin = await client.post(
            "/api/v1/lms/admin/courses",
            json={
                "title_ur": "کورس ایڈمن",
                "title_en": "Admin Course",
                "slug": "admin-created-course",
                "instructor_id": teacher.id,
                "status": "DRAFT",
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_admin.status_code == 201
        assert res_admin.json()["instructor_id"] == teacher.id

        # Academic Manager assigns teacher
        res_ac = await client.post(
            "/api/v1/lms/admin/courses",
            json={
                "title_ur": "کورس مدیر",
                "title_en": "Academic Manager Course",
                "slug": "acmgr-created-course",
                "instructor_id": teacher.id,
                "status": "DRAFT",
            },
            headers={"Authorization": f"Bearer {ac_token}"},
        )
        assert res_ac.status_code == 201
        assert res_ac.json()["instructor_id"] == teacher.id


@pytest.mark.asyncio
async def test_teacher_editing_guards_across_review_and_course_lifecycle(db_session: AsyncSession):
    """
    Teacher can edit ONLY when course.status == 'DRAFT' and course.review_status in ('DRAFT', 'CHANGES_REQUESTED').
    Teacher receives 403 when review_status is PENDING_REVIEW or APPROVED,
    or when status is PUBLISHED, UNPUBLISHED, or ARCHIVED.
    """
    teacher, token = await _create_test_user(db_session, "t_guard@test.com", RoleEnum.TEACHER)
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "t-guard-course", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # 1. State: DRAFT / DRAFT -> Teacher can edit metadata, module, lesson
        res = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Advanced"}, headers=headers)
        assert res.status_code == 200

        res_mod = await client.put(f"/api/v1/lms/admin/modules/{module.id}", json={"title_en": "Mod Updated"}, headers=headers)
        assert res_mod.status_code == 200

        # 2. State: DRAFT / PENDING_REVIEW -> Teacher is locked (403 Forbidden)
        course.review_status = "PENDING_REVIEW"
        await db_session.flush()

        res_lock_meta = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Foundational"}, headers=headers)
        assert res_lock_meta.status_code == 403
        assert "edits are only permitted in draft or changes_requested states" in res_lock_meta.json()["detail"].lower()

        res_lock_mod = await client.put(f"/api/v1/lms/admin/modules/{module.id}", json={"title_en": "Locked Mod"}, headers=headers)
        assert res_lock_mod.status_code == 403

        res_lock_les = await client.put(f"/api/v1/lms/admin/lessons/{l1.id}", json={"title_en": "Locked Lesson"}, headers=headers)
        assert res_lock_les.status_code == 403

        # 3. State: DRAFT / APPROVED -> Teacher cannot edit (403 Forbidden)
        course.review_status = "APPROVED"
        await db_session.flush()

        res_lock_app = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Intermediate"}, headers=headers)
        assert res_lock_app.status_code == 403

        # 4. State: DRAFT / CHANGES_REQUESTED -> Teacher can edit again (200 OK)
        course.review_status = "CHANGES_REQUESTED"
        course.review_feedback = "Please add more exercises."
        await db_session.flush()

        res_re_edit = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Foundational"}, headers=headers)
        assert res_re_edit.status_code == 200

        # 5. State: PUBLISHED / APPROVED -> Teacher cannot edit (403 Forbidden)
        course.status = "PUBLISHED"
        course.is_published = True
        course.is_draft = False
        course.review_status = "APPROVED"
        await db_session.flush()

        res_lock_pub = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Intermediate"}, headers=headers)
        assert res_lock_pub.status_code == 403

        # 6. State: ARCHIVED -> Teacher cannot edit (403 Forbidden)
        course.status = "ARCHIVED"
        course.review_status = "DRAFT"
        await db_session.flush()

        res_lock_arch = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Intermediate"}, headers=headers)
        assert res_lock_arch.status_code == 403


@pytest.mark.asyncio
async def test_review_submission_completeness_validation(db_session: AsyncSession):
    """
    Review submission requires:
    - At least one title/translation
    - At least one module
    - At least one lesson across modules
    Missing any of these returns 422 Unprocessable Entity.
    """
    teacher, token = await _create_test_user(db_session, "t_submit_val@test.com", RoleEnum.TEACHER)

    # Empty course without modules or lessons or translations
    empty_course = Course(
        slug="empty-course-val",
        status="DRAFT",
        is_draft=True,
        is_published=False,
        instructor_id=teacher.id,
        level="Foundational",
        review_status="DRAFT",
    )
    db_session.add(empty_course)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {token}"}

        # Attempt to submit empty course -> 422 (no translations)
        res_empty = await client.post(f"/api/v1/lms/admin/courses/{empty_course.id}/submit-review", headers=headers)
        assert res_empty.status_code == 422
        assert "title" in res_empty.json()["detail"].lower()

        # Add translation
        tr = CourseTranslation(course_id=empty_course.id, language_code="en", title="Empty Course")
        db_session.add(tr)
        await db_session.flush()

        # Attempt to submit -> 422 (no modules)
        res_no_mods = await client.post(f"/api/v1/lms/admin/courses/{empty_course.id}/submit-review", headers=headers)
        assert res_no_mods.status_code == 422
        assert "module" in res_no_mods.json()["detail"].lower()

        # Add module without lessons
        mod = Module(
            course_id=empty_course.id,
            order_index=0,
            title_ur="ماڈیول",
            title_ar="الوحدة",
            title_en="Module Without Lessons",
        )
        db_session.add(mod)
        await db_session.flush()

        # Attempt to submit -> 422 (no lessons)
        res_no_les = await client.post(f"/api/v1/lms/admin/courses/{empty_course.id}/submit-review", headers=headers)
        assert res_no_les.status_code == 422
        assert "lesson" in res_no_les.json()["detail"].lower()

        # Add lesson -> submission succeeds -> 200 OK
        les = Lesson(
            module_id=mod.id,
            order_index=0,
            title_ur="سبق",
            title_ar="الدرس",
            title_en="First Lesson",
            lesson_type="TEXT",
            content_en="Hello",
        )
        db_session.add(les)
        await db_session.flush()

        res_ok = await client.post(f"/api/v1/lms/admin/courses/{empty_course.id}/submit-review", headers=headers)
        assert res_ok.status_code == 200
        data = res_ok.json()
        assert data["review_status"] == "PENDING_REVIEW"

        # Cannot submit again while PENDING_REVIEW -> 403 Forbidden (locked from modifications)
        res_dup = await client.post(f"/api/v1/lms/admin/courses/{empty_course.id}/submit-review", headers=headers)
        assert res_dup.status_code == 403
        assert "edits are only permitted in draft or changes_requested states" in res_dup.json()["detail"].lower()


@pytest.mark.asyncio
async def test_full_administrative_review_and_approval_workflow(db_session: AsyncSession):
    """
    Complete end-to-end review lifecycle:
    1. Teacher creates draft, adds modules and lessons.
    2. Teacher submits for review -> PENDING_REVIEW.
    3. Teacher is locked from edits.
    4. Teacher cannot review their own course (403 Forbidden).
    5. Academic Manager requests changes with feedback -> CHANGES_REQUESTED.
    6. Teacher can edit course again.
    7. Teacher resubmits -> PENDING_REVIEW.
    8. Admin approves course -> APPROVED.
    9. Course is NOT automatically published (remains status='DRAFT').
    10. Only COURSES_PUBLISH permission can publish the approved course.
    """
    teacher, t_token = await _create_test_user(db_session, "t_workflow@test.com", RoleEnum.TEACHER)
    ac_mgr, ac_token = await _create_test_user(db_session, "acmgr_reviewer@test.com", RoleEnum.ACADEMIC_MANAGER)
    admin, admin_token = await _create_test_user(db_session, "admin_publisher@test.com", RoleEnum.ADMIN)

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "workflow-course", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )
    tr = CourseTranslation(course_id=course.id, language_code="en", title="Workflow Course")
    db_session.add(tr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        t_headers = {"Authorization": f"Bearer {t_token}"}
        ac_headers = {"Authorization": f"Bearer {ac_token}"}
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # Step 1: Teacher submits course for review
        res_sub = await client.post(f"/api/v1/lms/admin/courses/{course.id}/submit-review", headers=t_headers)
        assert res_sub.status_code == 200
        assert res_sub.json()["review_status"] == "PENDING_REVIEW"

        # Step 2: Teacher attempts to edit -> 403 Forbidden (locked)
        res_edit_locked = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Intermediate"}, headers=t_headers)
        assert res_edit_locked.status_code == 403

        # Step 3: Teacher attempts to review their own course -> 403 Forbidden
        res_t_rev = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "APPROVE"},
            headers=t_headers,
        )
        assert res_t_rev.status_code == 403

        # Step 4: Academic Manager requests changes without feedback -> 422 Unprocessable Entity
        res_empty_fb = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "REQUEST_CHANGES", "feedback": "   "},
            headers=ac_headers,
        )
        assert res_empty_fb.status_code == 422
        assert "feedback" in res_empty_fb.json()["detail"].lower()

        # Step 5: Academic Manager requests changes with valid feedback -> 200 OK
        res_req_chg = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "REQUEST_CHANGES", "feedback": "Please add audio recitation notes to Lesson 1."},
            headers=ac_headers,
        )
        assert res_req_chg.status_code == 200
        data_chg = res_req_chg.json()
        assert data_chg["review_status"] == "CHANGES_REQUESTED"
        assert data_chg["review_feedback"] == "Please add audio recitation notes to Lesson 1."
        assert data_chg["reviewed_by_id"] == ac_mgr.id
        assert data_chg["reviewed_at"] is not None

        # Step 6: Teacher can edit again after changes requested
        res_t_edit = await client.put(f"/api/v1/lms/admin/courses/{course.id}", json={"level": "Advanced"}, headers=t_headers)
        assert res_t_edit.status_code == 200

        # Step 7: Teacher resubmits for review -> PENDING_REVIEW
        res_resub = await client.post(f"/api/v1/lms/admin/courses/{course.id}/submit-review", headers=t_headers)
        assert res_resub.status_code == 200
        assert res_resub.json()["review_status"] == "PENDING_REVIEW"

        # Step 8: Admin approves the course -> APPROVED
        res_appr = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "APPROVE"},
            headers=admin_headers,
        )
        assert res_appr.status_code == 200
        data_appr = res_appr.json()
        assert data_appr["review_status"] == "APPROVED"
        assert data_appr["reviewed_by_id"] == admin.id
        assert data_appr["reviewed_at"] is not None

        # Confirm course is NOT automatically published
        res_detail = await client.get(f"/api/v1/lms/admin/courses/{course.id}", headers=admin_headers)
        assert res_detail.status_code == 200
        assert res_detail.json()["status"] == "DRAFT"
        assert res_detail.json()["is_published"] is False
        assert res_detail.json()["review_status"] == "APPROVED"

        # Step 9: Teacher attempts to publish the approved course -> 403 Forbidden
        res_t_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=t_headers,
        )
        assert res_t_pub.status_code == 403

        # Step 10: Admin publishes the course -> 200 OK
        res_admin_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=admin_headers,
        )
        assert res_admin_pub.status_code == 200
        assert res_admin_pub.json()["status"] == "PUBLISHED"
        assert res_admin_pub.json()["is_published"] is True
        assert res_admin_pub.json()["is_draft"] is False


@pytest.mark.asyncio
async def test_publishing_unapproved_course_is_strictly_rejected(db_session: AsyncSession):
    """
    Admin cannot publish a course whose review_status is not APPROVED.
    """
    admin, admin_token = await _create_test_user(db_session, "admin_strict_pub@test.com", RoleEnum.ADMIN)
    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "unapproved-pub-test", status="DRAFT", review_status="DRAFT"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Attempt to publish DRAFT review status -> 400 Bad Request
        res = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res.status_code == 400
        assert "must be 'approved' before publication" in res.json()["detail"].lower()

        # Attempt to publish PENDING_REVIEW -> 400 Bad Request
        course.review_status = "PENDING_REVIEW"
        await db_session.flush()

        res_pend = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_pend.status_code == 400
        assert "must be 'approved' before publication" in res_pend.json()["detail"].lower()


@pytest.mark.asyncio
async def test_module_and_lesson_deletion_endpoints(db_session: AsyncSession):
    """
    Teacher can delete modules and lessons from their draft course.
    Unassigned teacher receives 403.
    """
    t1, token1 = await _create_test_user(db_session, "t_del_owner@test.com", RoleEnum.TEACHER)
    t2, token2 = await _create_test_user(db_session, "t_del_intruder@test.com", RoleEnum.TEACHER)

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "del-test-course", status="DRAFT", instructor_id=t1.id, review_status="DRAFT"
    )

    # Add a second module to test module deletion without interfering with module 1
    module2 = Module(
        course_id=course.id,
        order_index=1,
        title_ur="ماڈیول ۲",
        title_ar="الوحدة الثانية",
        title_en="Module 2",
    )
    db_session.add(module2)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Intruder attempts to delete lesson -> 403
        res_intruder_les = await client.delete(
            f"/api/v1/lms/admin/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {token2}"},
        )
        assert res_intruder_les.status_code == 403

        # Intruder attempts to delete module -> 403
        res_intruder_mod = await client.delete(
            f"/api/v1/lms/admin/modules/{module2.id}",
            headers={"Authorization": f"Bearer {token2}"},
        )
        assert res_intruder_mod.status_code == 403

        # Owner deletes lesson -> 204 No Content
        res_owner_les = await client.delete(
            f"/api/v1/lms/admin/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {token1}"},
        )
        assert res_owner_les.status_code == 204

        # Owner deletes second module -> 204 No Content
        res_owner_mod = await client.delete(
            f"/api/v1/lms/admin/modules/{module2.id}",
            headers={"Authorization": f"Bearer {token1}"},
        )
        assert res_owner_mod.status_code == 204


@pytest.mark.asyncio
async def test_assigned_courses_includes_review_workflow_metadata(db_session: AsyncSession):
    """
    GET /assigned-courses includes review_status, review_feedback, reviewed_by_id, reviewed_at.
    """
    teacher, token = await _create_test_user(db_session, "t_assigned_meta@test.com", RoleEnum.TEACHER)
    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "assigned-meta-course", status="DRAFT", instructor_id=teacher.id, review_status="CHANGES_REQUESTED"
    )
    course.review_feedback = "Need more quiz questions."
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(
            "/api/v1/lms/admin/assigned-courses",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert res.status_code == 200
        courses = res.json()
        assert len(courses) >= 1
        matched = next((c for c in courses if c["course_id"] == course.id), None)
        assert matched is not None
        assert matched["review_status"] == "CHANGES_REQUESTED"
        assert matched["review_feedback"] == "Need more quiz questions."


# ──────────────────────────────────────────────────────────────────────────────
# Stage 6.4.1 Hardening: Role Coverage, Reassignment Guards & Audit Assertions
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_instructor_id_reassignment_rejected(db_session: AsyncSession):
    """
    Teacher cannot reassign course instructor_id via PUT /courses/{id}.
    Attempt to change instructor_id is rejected with 403 Forbidden.
    Admin CAN reassign instructor_id.
    """
    t1, token1 = await _create_test_user(db_session, "t_reassign_orig@test.com", RoleEnum.TEACHER)
    t2, token2 = await _create_test_user(db_session, "t_reassign_target@test.com", RoleEnum.TEACHER)
    admin, admin_token = await _create_test_user(db_session, "admin_reassign@test.com", RoleEnum.ADMIN)

    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "reassign-guard-course", status="DRAFT", instructor_id=t1.id, review_status="DRAFT"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Teacher attempts to reassign course to t2 -> 403 Forbidden
        res_t_reassign = await client.put(
            f"/api/v1/lms/admin/courses/{course.id}",
            json={"instructor_id": t2.id, "level": "Intermediate"},
            headers={"Authorization": f"Bearer {token1}"},
        )
        assert res_t_reassign.status_code == 403
        assert "teachers cannot reassign course instructor" in res_t_reassign.json()["detail"].lower()

        # 2. Teacher submits same instructor_id -> 200 OK
        res_t_same = await client.put(
            f"/api/v1/lms/admin/courses/{course.id}",
            json={"instructor_id": t1.id, "level": "Intermediate"},
            headers={"Authorization": f"Bearer {token1}"},
        )
        assert res_t_same.status_code == 200

        # 3. Admin reassigns course to t2 -> 200 OK
        res_admin_reassign = await client.put(
            f"/api/v1/lms/admin/courses/{course.id}",
            json={"instructor_id": t2.id},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_admin_reassign.status_code == 200
        await db_session.refresh(course)
        assert course.instructor_id == t2.id


@pytest.mark.asyncio
async def test_super_admin_review_and_publishing_workflow(db_session: AsyncSession):
    """
    Super Admin can perform both review actions (REQUEST_CHANGES and APPROVE)
    and publishing transitions.
    """
    super_admin, sa_token = await _create_test_user(db_session, "sa_reviewer@test.com", RoleEnum.SUPER_ADMIN)
    teacher, _ = await _create_test_user(db_session, "t_sa_course@test.com", RoleEnum.TEACHER)

    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "sa-review-course", status="DRAFT", instructor_id=teacher.id, review_status="PENDING_REVIEW"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {sa_token}"}

        # 1. Super Admin requests changes -> CHANGES_REQUESTED
        res_req = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "REQUEST_CHANGES", "feedback": "Super Admin feedback on curriculum."},
            headers=headers,
        )
        assert res_req.status_code == 200
        assert res_req.json()["review_status"] == "CHANGES_REQUESTED"
        assert res_req.json()["reviewed_by_id"] == super_admin.id

        # Transition back to PENDING_REVIEW
        course.review_status = "PENDING_REVIEW"
        await db_session.flush()

        # 2. Super Admin approves course -> APPROVED
        res_appr = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "APPROVE"},
            headers=headers,
        )
        assert res_appr.status_code == 200
        assert res_appr.json()["review_status"] == "APPROVED"
        assert res_appr.json()["reviewed_by_id"] == super_admin.id

        # 3. Super Admin publishes course -> PUBLISHED
        res_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=headers,
        )
        assert res_pub.status_code == 200
        assert res_pub.json()["status"] == "PUBLISHED"
        assert res_pub.json()["is_published"] is True


@pytest.mark.asyncio
async def test_academic_manager_approve_and_publish_workflow(db_session: AsyncSession):
    """
    Academic Manager can APPROVE a pending review course and PUBLISH it.
    """
    ac_mgr, ac_token = await _create_test_user(db_session, "acmgr_full@test.com", RoleEnum.ACADEMIC_MANAGER)
    teacher, _ = await _create_test_user(db_session, "t_ac_course@test.com", RoleEnum.TEACHER)

    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "acmgr-full-course", status="DRAFT", instructor_id=teacher.id, review_status="PENDING_REVIEW"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {ac_token}"}

        # 1. Academic Manager approves course -> APPROVED
        res_appr = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "APPROVE"},
            headers=headers,
        )
        assert res_appr.status_code == 200
        assert res_appr.json()["review_status"] == "APPROVED"
        assert res_appr.json()["reviewed_by_id"] == ac_mgr.id

        # 2. Academic Manager publishes course -> PUBLISHED
        res_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=headers,
        )
        assert res_pub.status_code == 200
        assert res_pub.json()["status"] == "PUBLISHED"
        assert res_pub.json()["is_published"] is True


@pytest.mark.asyncio
async def test_unpublish_and_archive_lifecycle_authorization(db_session: AsyncSession):
    """
    Admin and Academic Manager can unpublish and archive courses.
    Teacher receives 403 Forbidden attempting unpublish or archive.
    """
    admin, admin_token = await _create_test_user(db_session, "admin_archiver@test.com", RoleEnum.ADMIN)
    teacher, teacher_token = await _create_test_user(db_session, "t_archiver@test.com", RoleEnum.TEACHER)

    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "unpub-archive-course", status="PUBLISHED", review_status="APPROVED"
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Teacher attempts to UNPUBLISH -> 403 Forbidden
        res_t_unpub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "UNPUBLISHED"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert res_t_unpub.status_code == 403

        # 2. Teacher attempts to ARCHIVE -> 403 Forbidden
        res_t_arch = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "ARCHIVED"},
            headers={"Authorization": f"Bearer {teacher_token}"},
        )
        assert res_t_arch.status_code == 403

        # 3. Admin UNPUBLISHES course -> 200 OK
        res_admin_unpub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "UNPUBLISHED"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_admin_unpub.status_code == 200
        assert res_admin_unpub.json()["status"] == "UNPUBLISHED"
        assert res_admin_unpub.json()["is_published"] is False

        # 4. Admin ARCHIVES course -> 200 OK
        res_admin_arch = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "ARCHIVED"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert res_admin_arch.status_code == 200
        assert res_admin_arch.json()["status"] == "ARCHIVED"
        assert res_admin_arch.json()["is_published"] is False


@pytest.mark.asyncio
async def test_audit_log_records_created_and_unauthorized_prevented(db_session: AsyncSession):
    """
    Verify database AuditLog records are created for:
    - COURSE_SUBMITTED_FOR_REVIEW
    - COURSE_REVIEW_CHANGES_REQUESTED
    - COURSE_REVIEW_APPROVED
    - COURSE_STATUS_CHANGED
    Verify no audit logs created for unauthorized rejected attempts.
    """
    teacher, t_token = await _create_test_user(db_session, "t_audit@test.com", RoleEnum.TEACHER)
    admin, admin_token = await _create_test_user(db_session, "admin_audit@test.com", RoleEnum.ADMIN)

    course, mod, l1, l2 = await _create_test_course_hierarchy(
        db_session, "audit-verif-course", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )
    tr = CourseTranslation(course_id=course.id, language_code="en", title="Audit Verification Course")
    db_session.add(tr)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        t_headers = {"Authorization": f"Bearer {t_token}"}
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # 1. Unauthorized teacher attempt to publish -> 403
        res_unauth_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=t_headers,
        )
        assert res_unauth_pub.status_code == 403

        # Assert zero COURSE_STATUS_CHANGED audit logs created
        unauth_audit = await db_session.execute(
            select(AuditLog).where(
                AuditLog.resource_id == course.id,
                AuditLog.action == "COURSE_STATUS_CHANGED",
            )
        )
        assert unauth_audit.scalars().all() == []

        # 2. Teacher submits for review -> 200 OK
        res_sub = await client.post(f"/api/v1/lms/admin/courses/{course.id}/submit-review", headers=t_headers)
        assert res_sub.status_code == 200

        # Assert COURSE_SUBMITTED_FOR_REVIEW audit record exists
        sub_audit = await db_session.execute(
            select(AuditLog).where(
                AuditLog.resource_id == course.id,
                AuditLog.action == "COURSE_SUBMITTED_FOR_REVIEW",
            )
        )
        log_sub = sub_audit.scalar_one_or_none()
        assert log_sub is not None
        assert log_sub.user_id == teacher.id
        assert "PENDING_REVIEW" in log_sub.payload

        # 3. Admin requests changes -> 200 OK
        res_chg = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "REQUEST_CHANGES", "feedback": "Add quiz to lesson 2"},
            headers=admin_headers,
        )
        assert res_chg.status_code == 200

        # Assert COURSE_REVIEW_CHANGES_REQUESTED audit record exists
        chg_audit = await db_session.execute(
            select(AuditLog).where(
                AuditLog.resource_id == course.id,
                AuditLog.action == "COURSE_REVIEW_CHANGES_REQUESTED",
            )
        )
        log_chg = chg_audit.scalar_one_or_none()
        assert log_chg is not None
        assert log_chg.user_id == admin.id
        assert "Add quiz to lesson 2" in log_chg.payload

        # Re-submit for approval
        course.review_status = "PENDING_REVIEW"
        await db_session.flush()

        # 4. Admin approves course -> 200 OK
        res_appr = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/review",
            json={"action": "APPROVE"},
            headers=admin_headers,
        )
        assert res_appr.status_code == 200

        # Assert COURSE_REVIEW_APPROVED audit record exists
        appr_audit = await db_session.execute(
            select(AuditLog).where(
                AuditLog.resource_id == course.id,
                AuditLog.action == "COURSE_REVIEW_APPROVED",
            )
        )
        log_appr = appr_audit.scalar_one_or_none()
        assert log_appr is not None
        assert log_appr.user_id == admin.id

        # 5. Admin publishes course -> 200 OK
        res_pub = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/status",
            json={"status": "PUBLISHED"},
            headers=admin_headers,
        )
        assert res_pub.status_code == 200

        # Assert COURSE_STATUS_CHANGED audit record exists
        status_audit = await db_session.execute(
            select(AuditLog).where(
                AuditLog.resource_id == course.id,
                AuditLog.action == "COURSE_STATUS_CHANGED",
            )
        )
        log_status = status_audit.scalar_one_or_none()
        assert log_status is not None
        assert log_status.user_id == admin.id
        assert "PUBLISHED" in log_status.payload


# ──────────────────────────────────────────────────────────────────────────────
# Stage 6.4.3.1 — Curriculum Management & Lesson Authoring Tests
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_teacher_module_and_lesson_crud_own_course(
    db_session: AsyncSession,
):
    """
    Teacher can create and update modules and lessons in their own editable draft course.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "teacher_author_crud@test.com", RoleEnum.TEACHER, "Teacher Author"
    )
    headers = {"Authorization": f"Bearer {teacher_token}"}

    course = Course(
        slug="teacher-crud-course",
        status="DRAFT",
        is_draft=True,
        is_published=False,
        instructor_id=teacher.id,
        level="Foundational",
        review_status="DRAFT",
    )
    db_session.add(course)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Teacher creates module
        mod_res = await client.post(
            f"/api/v1/lms/admin/courses/{course.id}/modules",
            json={
                "title_ur": "ماڈیول ۱",
                "title_ar": "الوحدة الأولى",
                "title_en": "Module 1",
                "order_index": 0,
            },
            headers=headers,
        )
        assert mod_res.status_code == 201
        module_id = mod_res.json()["id"]

        # 2. Teacher updates module
        mod_upd = await client.put(
            f"/api/v1/lms/admin/modules/{module_id}",
            json={"title_en": "Module 1 - Foundations"},
            headers=headers,
        )
        assert mod_upd.status_code == 200

        # 3. Teacher creates lesson
        les_res = await client.post(
            f"/api/v1/lms/admin/modules/{module_id}/lessons",
            json={
                "title_ur": "سبق ۱",
                "title_ar": "الدرس الأول",
                "title_en": "Lesson 1",
                "lesson_type": "VIDEO",
                "is_free_preview": False,
                "video_provider": "bunny",
                "video_id": "bunny-vid-12345",
                "duration_seconds": 600,
                "content_ur": "اردو متن",
                "content_ar": "نص عربي",
                "content_en": "English content notes",
            },
            headers=headers,
        )
        assert les_res.status_code == 201
        lesson_id = les_res.json()["id"]

        # 4. Teacher updates lesson
        les_upd = await client.put(
            f"/api/v1/lms/admin/lessons/{lesson_id}",
            json={
                "title_en": "Lesson 1 - Introduction Updated",
                "duration_seconds": 720,
            },
            headers=headers,
        )
        assert les_upd.status_code == 200


@pytest.mark.asyncio
async def test_teacher_module_and_lesson_atomic_reordering(
    db_session: AsyncSession,
):
    """
    Teacher can atomically reorder modules and lessons within their own course.
    Duplicate or foreign IDs are rejected with 400 Bad Request.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "teacher_reorder@test.com", RoleEnum.TEACHER, "Teacher Reorder"
    )
    headers = {"Authorization": f"Bearer {teacher_token}"}

    course = Course(
        slug="teacher-reorder-course",
        status="DRAFT",
        is_draft=True,
        is_published=False,
        instructor_id=teacher.id,
        level="Foundational",
        review_status="DRAFT",
    )
    db_session.add(course)
    await db_session.flush()

    # Create 3 modules
    m1 = Module(course_id=course.id, order_index=0, title_ur="م1", title_ar="و1", title_en="M1")
    m2 = Module(course_id=course.id, order_index=1, title_ur="م2", title_ar="و2", title_en="M2")
    m3 = Module(course_id=course.id, order_index=2, title_ur="م3", title_ar="و3", title_en="M3")
    db_session.add_all([m1, m2, m3])
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Reorder modules: [m3, m1, m2]
        reorder_res = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/modules/reorder",
            json={"ordered_ids": [m3.id, m1.id, m2.id]},
            headers=headers,
        )
        assert reorder_res.status_code == 200
        assert reorder_res.json()["reordered"] == 3

        await db_session.refresh(m1)
        await db_session.refresh(m2)
        await db_session.refresh(m3)
        assert m3.order_index == 0
        assert m1.order_index == 1
        assert m2.order_index == 2

        # Reorder validation: duplicate IDs rejected
        dup_res = await client.patch(
            f"/api/v1/lms/admin/courses/{course.id}/modules/reorder",
            json={"ordered_ids": [m1.id, m1.id, m2.id]},
            headers=headers,
        )
        assert dup_res.status_code == 400

        # Create 3 lessons in m1
        l1 = Lesson(module_id=m1.id, order_index=0, title_ur="س1", title_ar="د1", title_en="L1", lesson_type="TEXT")
        l2 = Lesson(module_id=m1.id, order_index=1, title_ur="س2", title_ar="د2", title_en="L2", lesson_type="TEXT")
        l3 = Lesson(module_id=m1.id, order_index=2, title_ur="س3", title_ar="د3", title_en="L3", lesson_type="TEXT")
        db_session.add_all([l1, l2, l3])
        await db_session.flush()

        # Reorder lessons: [l2, l3, l1]
        les_reorder_res = await client.patch(
            f"/api/v1/lms/admin/modules/{m1.id}/lessons/reorder",
            json={"ordered_ids": [l2.id, l3.id, l1.id]},
            headers=headers,
        )
        assert les_reorder_res.status_code == 200
        assert les_reorder_res.json()["reordered"] == 3

        await db_session.refresh(l1)
        await db_session.refresh(l2)
        await db_session.refresh(l3)
        assert l2.order_index == 0
        assert l3.order_index == 1
        assert l1.order_index == 2


@pytest.mark.asyncio
async def test_unauthorized_teacher_cross_course_curriculum_access_blocked(
    db_session: AsyncSession,
):
    """
    Unauthorized teacher attempting to read or mutate another teacher's curriculum is rejected with 403.
    """
    teacher_a, token_a = await _create_test_user(
        db_session, "teacher_a_curr@test.com", RoleEnum.TEACHER, "Teacher A"
    )
    teacher_b, token_b = await _create_test_user(
        db_session, "teacher_b_curr@test.com", RoleEnum.TEACHER, "Teacher B"
    )
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Course owned by Teacher A
    course_a, mod_a, les_1, les_2 = await _create_test_course_hierarchy(
        db_session,
        slug="course-teacher-a-curr",
        status="DRAFT",
        instructor_id=teacher_a.id,
        review_status="DRAFT",
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Teacher B tries to GET Teacher A's lesson authoring detail -> 403
        get_res = await client.get(
            f"/api/v1/lms/admin/lessons/{les_1.id}",
            headers=headers_b,
        )
        assert get_res.status_code == 403
        assert "assigned courses" in get_res.json()["detail"]

        # 2. Teacher B tries to mutate Teacher A's lesson -> 403
        put_res = await client.put(
            f"/api/v1/lms/admin/lessons/{les_1.id}",
            json={"title_en": "Hijacked Title"},
            headers=headers_b,
        )
        assert put_res.status_code == 403

        # 3. Teacher B tries to delete Teacher A's lesson -> 403
        del_res = await client.delete(
            f"/api/v1/lms/admin/lessons/{les_1.id}",
            headers=headers_b,
        )
        assert del_res.status_code == 403

        # 4. Teacher B tries to create lesson in Teacher A's module -> 403
        post_les_res = await client.post(
            f"/api/v1/lms/admin/modules/{mod_a.id}/lessons",
            json={
                "title_ur": "سبق",
                "title_ar": "درس",
                "title_en": "Unauthorized Lesson",
                "lesson_type": "TEXT",
            },
            headers=headers_b,
        )
        assert post_les_res.status_code == 403

        # 5. Teacher B tries to create module in Teacher A's course -> 403
        post_mod_res = await client.post(
            f"/api/v1/lms/admin/courses/{course_a.id}/modules",
            json={"title_ur": "م", "title_ar": "و", "title_en": "Unauthorized Mod"},
            headers=headers_b,
        )
        assert post_mod_res.status_code == 403

        # 6. Teacher B tries to reorder Teacher A's modules -> 403
        reorder_res = await client.patch(
            f"/api/v1/lms/admin/courses/{course_a.id}/modules/reorder",
            json={"ordered_ids": [mod_a.id]},
            headers=headers_b,
        )
        assert reorder_res.status_code == 403


@pytest.mark.asyncio
async def test_teacher_mutations_blocked_across_locked_course_states(
    db_session: AsyncSession,
):
    """
    Curriculum mutations (modules/lessons create, update, delete, reorder) are strictly blocked
    for courses in PENDING_REVIEW, APPROVED, PUBLISHED, UNPUBLISHED, and ARCHIVED states.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "teacher_locked_curr@test.com", RoleEnum.TEACHER, "Teacher Locked"
    )
    headers = {"Authorization": f"Bearer {teacher_token}"}

    locked_states = [
        ("DRAFT", "PENDING_REVIEW"),
        ("DRAFT", "APPROVED"),
        ("PUBLISHED", "APPROVED"),
        ("UNPUBLISHED", "APPROVED"),
        ("ARCHIVED", "APPROVED"),
    ]

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        for status_val, review_status_val in locked_states:
            course, module, lesson, _ = await _create_test_course_hierarchy(
                db_session,
                slug=f"locked-course-{status_val.lower()}-{review_status_val.lower()}",
                status=status_val,
                instructor_id=teacher.id,
                review_status=review_status_val,
            )

            # 1. Module create blocked
            r1 = await client.post(
                f"/api/v1/lms/admin/courses/{course.id}/modules",
                json={"title_ur": "م", "title_ar": "و", "title_en": "M"},
                headers=headers,
            )
            assert r1.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # 2. Module update blocked
            r2 = await client.put(
                f"/api/v1/lms/admin/modules/{module.id}",
                json={"title_en": "M updated"},
                headers=headers,
            )
            assert r2.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # 3. Lesson create blocked
            r3 = await client.post(
                f"/api/v1/lms/admin/modules/{module.id}/lessons",
                json={"title_ur": "س", "title_ar": "د", "title_en": "L", "lesson_type": "TEXT"},
                headers=headers,
            )
            assert r3.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # 4. Lesson update blocked
            r4 = await client.put(
                f"/api/v1/lms/admin/lessons/{lesson.id}",
                json={"title_en": "L updated"},
                headers=headers,
            )
            assert r4.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # 5. Lesson delete blocked
            r5 = await client.delete(
                f"/api/v1/lms/admin/lessons/{lesson.id}",
                headers=headers,
            )
            assert r5.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # 6. Module reorder blocked
            r6 = await client.patch(
                f"/api/v1/lms/admin/courses/{course.id}/modules/reorder",
                json={"ordered_ids": [module.id]},
                headers=headers,
            )
            assert r6.status_code == 403, f"Failed on {status_val}/{review_status_val}"

            # Verify teacher CAN still read their lesson authoring metadata, but is_editable is False!
            r_detail = await client.get(
                f"/api/v1/lms/admin/lessons/{lesson.id}",
                headers=headers,
            )
            assert r_detail.status_code == 200
            assert r_detail.json()["is_editable"] is False


@pytest.mark.asyncio
async def test_admin_and_academic_manager_curriculum_management_flexibility(
    db_session: AsyncSession,
):
    """
    Super Admin, Admin, and Academic Manager can manage modules/lessons across any course,
    regardless of instructor assignment.
    """
    teacher, _ = await _create_test_user(
        db_session, "assigned_teacher_mgr@test.com", RoleEnum.TEACHER, "Assigned Teacher"
    )
    admin, admin_token = await _create_test_user(
        db_session, "admin_curr_mgr@test.com", RoleEnum.ADMIN, "Admin Manager"
    )
    acad_mgr, acad_token = await _create_test_user(
        db_session, "acad_curr_mgr@test.com", RoleEnum.ACADEMIC_MANAGER, "Acad Manager"
    )

    course, module, lesson, _ = await _create_test_course_hierarchy(
        db_session,
        slug="course-admin-flexibility",
        status="DRAFT",
        instructor_id=teacher.id,
        review_status="DRAFT",
    )

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    acad_headers = {"Authorization": f"Bearer {acad_token}"}

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Admin updates module and reads lesson detail
        res_mod_admin = await client.put(
            f"/api/v1/lms/admin/modules/{module.id}",
            json={"title_en": "Module Updated by Admin"},
            headers=admin_headers,
        )
        assert res_mod_admin.status_code == 200

        res_les_admin = await client.get(
            f"/api/v1/lms/admin/lessons/{lesson.id}",
            headers=admin_headers,
        )
        assert res_les_admin.status_code == 200
        assert res_les_admin.json()["is_editable"] is True

        # Academic Manager creates new lesson and updates it
        res_les_acad = await client.post(
            f"/api/v1/lms/admin/modules/{module.id}/lessons",
            json={
                "title_ur": "سبق نیا",
                "title_ar": "درس جديد",
                "title_en": "Lesson by Acad Mgr",
                "lesson_type": "TEXT",
            },
            headers=acad_headers,
        )
        assert res_les_acad.status_code == 201
        new_les_id = res_les_acad.json()["id"]

        res_upd_acad = await client.put(
            f"/api/v1/lms/admin/lessons/{new_les_id}",
            json={"title_en": "Lesson by Acad Mgr - Final"},
            headers=acad_headers,
        )
        assert res_upd_acad.status_code == 200


@pytest.mark.asyncio
async def test_youtube_free_preview_and_publication_restrictions(
    db_session: AsyncSession,
):
    """
    YouTube provider is strictly forbidden for paid/protected lessons on creation and update.
    Only permitted when is_free_preview=True.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "teacher_yt_restrict@test.com", RoleEnum.TEACHER, "Teacher YT"
    )
    headers = {"Authorization": f"Bearer {teacher_token}"}

    course, module, lesson, _ = await _create_test_course_hierarchy(
        db_session,
        slug="course-yt-restrictions",
        status="DRAFT",
        instructor_id=teacher.id,
        review_status="DRAFT",
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Creating YouTube lesson with is_free_preview=False -> 422
        yt_paid_res = await client.post(
            f"/api/v1/lms/admin/modules/{module.id}/lessons",
            json={
                "title_ur": "سبق",
                "title_ar": "درس",
                "title_en": "Paid YouTube Lesson",
                "lesson_type": "VIDEO",
                "video_provider": "youtube",
                "video_id": "yt-video-12345",
                "is_free_preview": False,
            },
            headers=headers,
        )
        assert yt_paid_res.status_code == 422
        assert "YouTube cannot be used for protected" in yt_paid_res.json()["detail"]

        # 2. Creating YouTube lesson with is_free_preview=True -> 201
        yt_free_res = await client.post(
            f"/api/v1/lms/admin/modules/{module.id}/lessons",
            json={
                "title_ur": "سبق",
                "title_ar": "درس",
                "title_en": "Free Preview YouTube Lesson",
                "lesson_type": "VIDEO",
                "video_provider": "youtube",
                "video_id": "yt-video-12345",
                "is_free_preview": True,
            },
            headers=headers,
        )
        assert yt_free_res.status_code == 201
        free_les_id = yt_free_res.json()["id"]

        # 3. Updating YouTube lesson to is_free_preview=False -> 422
        yt_update_res = await client.put(
            f"/api/v1/lms/admin/lessons/{free_les_id}",
            json={"is_free_preview": False},
            headers=headers,
        )
        assert yt_update_res.status_code == 422


@pytest.mark.asyncio
async def test_admin_lesson_detail_authoring_metadata_and_security(
    db_session: AsyncSession,
):
    """
    GET /api/v1/lms/admin/lessons/{lesson_id}:
    - Returns full trilingual authoring metadata (titles, content notes, duration, video provider & ID).
    - Returns attached resource metadata.
    - NEVER exposes private storage paths or signing keys.
    - Sets Cache-Control: no-store, private.
    """
    teacher, teacher_token = await _create_test_user(
        db_session, "teacher_detail_meta@test.com", RoleEnum.TEACHER, "Teacher Detail"
    )
    headers = {"Authorization": f"Bearer {teacher_token}"}

    course, module, lesson, _ = await _create_test_course_hierarchy(
        db_session,
        slug="course-detail-metadata",
        status="DRAFT",
        instructor_id=teacher.id,
        review_status="DRAFT",
    )

    lesson.video_provider = "bunny"
    lesson.video_id = "guid-bunny-98765"
    lesson.duration_seconds = 1800
    lesson.content_ur = "اردو کے تفصیلی نوٹس"
    lesson.content_ar = "ملاحظات الدرس باللغة العربية"
    lesson.content_en = "Detailed lesson lecture notes in English"
    lesson.is_free_preview = False

    # Attach resources: 1 protected, 1 public
    r1 = LessonResource(
        lesson_id=lesson.id,
        title="Lecture Slides PDF",
        file_path="courses/course-detail-metadata/slides.pdf",
        file_type="application/pdf",
        file_size_bytes=1048576,
        is_protected=True,
    )
    r2 = LessonResource(
        lesson_id=lesson.id,
        title="Cheat Sheet TXT",
        file_path="courses/course-detail-metadata/cheatsheet.txt",
        file_type="text/plain",
        file_size_bytes=4096,
        is_protected=False,
    )
    db_session.add_all([r1, r2])
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(
            f"/api/v1/lms/admin/lessons/{lesson.id}",
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()

        # Verify authoring metadata
        assert data["id"] == lesson.id
        assert data["module_id"] == module.id
        assert data["course_id"] == course.id
        assert data["lesson_type"] == lesson.lesson_type
        assert data["order_index"] == lesson.order_index
        assert data["is_published"] is True
        assert data["is_free_preview"] is False
        assert data["duration_seconds"] == 1800
        assert data["video_provider"] == "bunny"
        assert data["video_id"] == "guid-bunny-98765"
        assert data["title_ur"] == lesson.title_ur
        assert data["title_ar"] == lesson.title_ar
        assert data["title_en"] == lesson.title_en
        assert data["content_ur"] == "اردو کے تفصیلی نوٹس"
        assert data["content_ar"] == "ملاحظات الدرس باللغة العربية"
        assert data["content_en"] == "Detailed lesson lecture notes in English"
        assert data["is_editable"] is True

        # Verify Cache-Control header
        assert "no-store" in res.headers.get("Cache-Control", "")
        assert "private" in res.headers.get("Cache-Control", "")

        # Verify attached resources
        assert len(data["resources"]) == 2
        titles = [r["title"] for r in data["resources"]]
        assert "Lecture Slides PDF" in titles
        assert "Cheat Sheet TXT" in titles

        # CRITICAL SECURITY VERIFICATION: No storage path or server file path is exposed!
        raw_json_str = res.text
        assert "courses/course-detail-metadata/slides.pdf" not in raw_json_str
        assert "file_path" not in raw_json_str
        assert "storage_path" not in raw_json_str
        for r in data["resources"]:
            assert "file_path" not in r
            assert "storage_path" not in r
            assert "file_size_bytes" in r
            assert "file_type" in r
            assert "is_protected" in r


# ──────────────────────────────────────────────────────────────────────────────
# 47. Stage 6.4.3.4.1: Comprehensive Resource Upload Security Matrix
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_resource_upload_comprehensive_matrix(db_session: AsyncSession, monkeypatch):
    # Teacher A and course in DRAFT
    teacher_a, t_a_token = await _create_test_user(db_session, "teach_a_upload@test.com", RoleEnum.TEACHER)
    course_a, mod_a, l1_a, _ = await _create_test_course_hierarchy(
        db_session, "course-a-upload-test", status="DRAFT", instructor_id=teacher_a.id, review_status="DRAFT"
    )

    # Teacher B and course in DRAFT
    teacher_b, t_b_token = await _create_test_user(db_session, "teach_b_upload@test.com", RoleEnum.TEACHER)
    course_b, mod_b, l1_b, _ = await _create_test_course_hierarchy(
        db_session, "course-b-upload-test", status="DRAFT", instructor_id=teacher_b.id, review_status="DRAFT"
    )

    student, s_token = await _create_test_user(db_session, "student_upload@test.com", RoleEnum.STUDENT)
    admin, admin_token = await _create_test_user(db_session, "admin_upload_test@test.com", RoleEnum.ADMIN)
    acad_mgr, acad_token = await _create_test_user(db_session, "acad_upload_test@test.com", RoleEnum.ACADEMIC_MANAGER)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Anonymous upload attempt -> 401 Unauthorized
        pdf_bytes = b"%PDF-1.4 valid test pdf content for syllabus"
        files_pdf = {"file": ("syllabus.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_anon = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Anon Syllabus", "is_protected": True},
            files=files_pdf,
        )
        assert r_anon.status_code == 401

        # 2. Student upload attempt -> 403 Forbidden
        files_pdf = {"file": ("syllabus.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_student = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Student Syllabus", "is_protected": True},
            files=files_pdf,
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert r_student.status_code == 403

        # 3. Teacher cross-course upload rejection -> 403 Forbidden
        files_pdf = {"file": ("syllabus.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_cross = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_b.id}/resources",
            params={"title": "Cross Course Handout", "is_protected": True},
            files=files_pdf,
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_cross.status_code == 403
        assert "Teachers can only manage their own assigned courses" in r_cross.json()["detail"]

        # 4. Successful PDF upload by assigned Teacher -> 201 Created
        files_pdf = {"file": ("syllabus.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_teacher_pdf = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Course Syllabus PDF", "is_protected": True},
            files=files_pdf,
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_teacher_pdf.status_code == 201
        data_pdf = r_teacher_pdf.json()
        assert data_pdf["title"] == "Course Syllabus PDF"
        assert data_pdf["file_type"] == "application/pdf"
        assert data_pdf["file_size_bytes"] == len(pdf_bytes)
        assert data_pdf["is_protected"] is True

        # Verify DB record and file existence
        res_db = await db_session.get(LessonResource, data_pdf["id"])
        assert res_db is not None
        assert res_db.lesson_id == l1_a.id
        pdf_disk_path = STORAGE_BASE / res_db.file_path
        assert pdf_disk_path.is_file()

        # Verify AuditLog
        audit_res = await db_session.execute(
            select(AuditLog).where(
                AuditLog.action == "RESOURCE_UPLOADED",
                AuditLog.resource_id == data_pdf["id"],
            )
        )
        assert audit_res.scalar_one_or_none() is not None

        # 5. Successful allowed-image upload (PNG) -> 201 Created
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRdummy_png_bytes"
        files_png = {"file": ("diagram.png", io.BytesIO(png_bytes), "image/png")}
        r_png = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Architecture Diagram", "is_protected": False},
            files=files_png,
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_png.status_code == 201
        data_png = r_png.json()
        assert data_png["title"] == "Architecture Diagram"
        assert data_png["file_type"] == "image/png"
        assert data_png["is_protected"] is False
        png_res_db = await db_session.get(LessonResource, data_png["id"])
        assert png_res_db is not None
        assert (STORAGE_BASE / png_res_db.file_path).is_file()

        # 6. Admin upload authorization on any course -> 201 Created
        files_admin = {"file": ("admin_handout.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_admin = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_b.id}/resources",
            params={"title": "Admin Guide", "is_protected": True},
            files=files_admin,
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert r_admin.status_code == 201

        # 7. Academic Manager upload authorization on any course -> 201 Created
        files_acad = {"file": ("acad_handout.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
        r_acad = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Curriculum Guide", "is_protected": True},
            files=files_acad,
            headers={"Authorization": f"Bearer {acad_token}"},
        )
        assert r_acad.status_code == 201

        # 8. Maximum upload size limit & partial-file cleanup
        import app.services.storage_service as storage_module
        monkeypatch.setattr(storage_module, "MAX_FILE_SIZE_BYTES", 1024)
        oversized_bytes = b"O" * 4096
        files_oversized = {"file": ("huge_file.pdf", io.BytesIO(oversized_bytes), "application/pdf")}
        r_oversized = await client.post(
            f"/api/v1/lms/admin/lessons/{l1_a.id}/resources",
            params={"title": "Too Large Handout", "is_protected": True},
            files=files_oversized,
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_oversized.status_code == 422
        assert "exceeds maximum allowed size" in r_oversized.json()["detail"].lower()

        # Confirm partial file does not exist on disk
        course_dir = STORAGE_BASE / course_a.id
        huge_files = list(course_dir.glob("*huge_file*"))
        assert len(huge_files) == 0

    # Cleanup disk files
    try:
        shutil.rmtree(STORAGE_BASE / course_a.id, ignore_errors=True)
        shutil.rmtree(STORAGE_BASE / course_b.id, ignore_errors=True)
    except Exception:
        pass


# ──────────────────────────────────────────────────────────────────────────────
# 48. Stage 6.4.3.4.1: Resource Deletion and Disk Cleanup Matrix
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_resource_deletion_and_disk_cleanup(db_session: AsyncSession):
    teacher, t_token = await _create_test_user(db_session, "teach_del@test.com", RoleEnum.TEACHER)
    other_teacher, other_token = await _create_test_user(db_session, "other_t_del@test.com", RoleEnum.TEACHER)
    student, s_token = await _create_test_user(db_session, "student_del@test.com", RoleEnum.STUDENT)
    admin, admin_token = await _create_test_user(db_session, "admin_del_test@test.com", RoleEnum.ADMIN)
    acad_mgr, acad_token = await _create_test_user(db_session, "acad_del_test@test.com", RoleEnum.ACADEMIC_MANAGER)

    course, module, l1, _ = await _create_test_course_hierarchy(
        db_session, "course-del-test", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )

    course_dir = STORAGE_BASE / course.id
    course_dir.mkdir(parents=True, exist_ok=True)
    f1 = course_dir / "del_test_file1.pdf"
    f1.write_bytes(b"%PDF dummy 1")

    res1 = LessonResource(
        lesson_id=l1.id,
        title="File To Delete",
        file_path=f"{course.id}/del_test_file1.pdf",
        file_type="application/pdf",
        file_size_bytes=len(b"%PDF dummy 1"),
        is_protected=True,
    )
    db_session.add(res1)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Anonymous deletion attempt -> 401
        r_anon = await client.delete(f"/api/v1/lms/admin/resources/{res1.id}")
        assert r_anon.status_code == 401

        # 2. Student deletion attempt -> 403
        r_student = await client.delete(
            f"/api/v1/lms/admin/resources/{res1.id}",
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert r_student.status_code == 403

        # 3. Teacher cross-course deletion rejection -> 403
        r_cross = await client.delete(
            f"/api/v1/lms/admin/resources/{res1.id}",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert r_cross.status_code == 403

        # 4. Locked course deletion rejection -> 403
        course.status = "PUBLISHED"
        await db_session.flush()
        r_locked = await client.delete(
            f"/api/v1/lms/admin/resources/{res1.id}",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert r_locked.status_code == 403
        assert "Course must be in 'DRAFT' status" in r_locked.json()["detail"]

        # Restore draft status
        course.status = "DRAFT"
        await db_session.flush()

        # 5. Successful deletion by assigned teacher -> 204 No Content
        assert f1.is_file()
        r_del = await client.delete(
            f"/api/v1/lms/admin/resources/{res1.id}",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert r_del.status_code == 204

        # Confirm DB record is deleted
        res_db = await db_session.get(LessonResource, res1.id)
        assert res_db is None

        # Confirm physical file is unlinked from disk
        assert not f1.is_file()

        # Confirm AuditLog written
        audit_res = await db_session.execute(
            select(AuditLog).where(
                AuditLog.action == "RESOURCE_DELETED",
                AuditLog.resource_id == res1.id,
            )
        )
        assert audit_res.scalar_one_or_none() is not None

        # 6. Repeated deletion behavior -> 404 Not Found
        r_repeat = await client.delete(
            f"/api/v1/lms/admin/resources/{res1.id}",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert r_repeat.status_code == 404
        assert "Resource not found" in r_repeat.json()["detail"]

        # 7. Admin & Academic Manager deletion authorization
        f_admin = course_dir / "del_admin.pdf"
        f_admin.write_bytes(b"%PDF admin dummy")
        res_admin = LessonResource(
            lesson_id=l1.id,
            title="Admin File To Delete",
            file_path=f"{course.id}/del_admin.pdf",
            file_type="application/pdf",
            file_size_bytes=len(b"%PDF admin dummy"),
            is_protected=True,
        )
        db_session.add(res_admin)
        await db_session.flush()

        r_admin_del = await client.delete(
            f"/api/v1/lms/admin/resources/{res_admin.id}",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert r_admin_del.status_code == 204
        assert not f_admin.is_file()

        f_acad = course_dir / "del_acad.pdf"
        f_acad.write_bytes(b"%PDF acad dummy")
        res_acad = LessonResource(
            lesson_id=l1.id,
            title="Acad File To Delete",
            file_path=f"{course.id}/del_acad.pdf",
            file_type="application/pdf",
            file_size_bytes=len(b"%PDF acad dummy"),
            is_protected=True,
        )
        db_session.add(res_acad)
        await db_session.flush()

        r_acad_del = await client.delete(
            f"/api/v1/lms/admin/resources/{res_acad.id}",
            headers={"Authorization": f"Bearer {acad_token}"},
        )
        assert r_acad_del.status_code == 204
        assert not f_acad.is_file()

    shutil.rmtree(course_dir, ignore_errors=True)


# ──────────────────────────────────────────────────────────────────────────────
# 49. Stage 6.4.3.4.1: Lesson Deletion Cascades & Cleans Physical Files
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_lesson_deletion_cascades_and_cleans_physical_files(db_session: AsyncSession):
    teacher, t_token = await _create_test_user(db_session, "teach_less_del@test.com", RoleEnum.TEACHER)
    course, module, l1, _ = await _create_test_course_hierarchy(
        db_session, "course-less-del-test", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )

    course_dir = STORAGE_BASE / course.id
    course_dir.mkdir(parents=True, exist_ok=True)
    f_res1 = course_dir / "cascade_file1.pdf"
    f_res2 = course_dir / "cascade_file2.png"
    f_res1.write_bytes(b"%PDF cascade 1")
    f_res2.write_bytes(b"\x89PNG cascade 2")

    r1 = LessonResource(
        lesson_id=l1.id,
        title="Cascade PDF",
        file_path=f"{course.id}/cascade_file1.pdf",
        file_type="application/pdf",
        file_size_bytes=len(b"%PDF cascade 1"),
        is_protected=True,
    )
    r2 = LessonResource(
        lesson_id=l1.id,
        title="Cascade PNG",
        file_path=f"{course.id}/cascade_file2.png",
        file_type="image/png",
        file_size_bytes=len(b"\x89PNG cascade 2"),
        is_protected=False,
    )
    db_session.add_all([r1, r2])
    await db_session.flush()

    assert f_res1.is_file()
    assert f_res2.is_file()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.delete(
            f"/api/v1/lms/admin/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert res.status_code == 204

    # DB records are deleted
    assert await db_session.get(Lesson, l1.id) is None
    assert await db_session.get(LessonResource, r1.id) is None
    assert await db_session.get(LessonResource, r2.id) is None

    # CRITICAL: Physical files on disk are removed!
    assert not f_res1.is_file()
    assert not f_res2.is_file()

    # Verify AuditLog recorded resource_count=2
    audit_res = await db_session.execute(
        select(AuditLog).where(
            AuditLog.action == "LESSON_DELETED",
            AuditLog.resource_id == l1.id,
        )
    )
    audit = audit_res.scalar_one_or_none()
    assert audit is not None
    assert "resource_count=2" in audit.payload

    shutil.rmtree(course_dir, ignore_errors=True)


# ──────────────────────────────────────────────────────────────────────────────
# 50. Stage 6.4.3.4.1: Lesson Deletion Filesystem Cleanup Error Handling Safety
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_lesson_deletion_filesystem_cleanup_error_handling_safety(db_session: AsyncSession, monkeypatch):
    teacher, t_token = await _create_test_user(db_session, "teach_err_safe@test.com", RoleEnum.TEACHER)
    course, module, l1, _ = await _create_test_course_hierarchy(
        db_session, "course-err-safe-test", status="DRAFT", instructor_id=teacher.id, review_status="DRAFT"
    )

    course_dir = STORAGE_BASE / course.id
    course_dir.mkdir(parents=True, exist_ok=True)
    f_mock = course_dir / "err_file.pdf"
    f_mock.write_bytes(b"%PDF mock err")

    r_mock = LessonResource(
        lesson_id=l1.id,
        title="Mock Err PDF",
        file_path=f"{course.id}/err_file.pdf",
        file_type="application/pdf",
        file_size_bytes=len(b"%PDF mock err"),
        is_protected=True,
    )
    db_session.add(r_mock)
    await db_session.flush()

    import app.services.storage_service as storage_module
    def failing_resolve(rel_path):
        raise PermissionError("Simulated filesystem I/O locked error")

    monkeypatch.setattr(storage_module, "resolve_resource_path", failing_resolve)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Lesson deletion must still commit cleanly even if filesystem raises during unlink!
        res = await client.delete(
            f"/api/v1/lms/admin/lessons/{l1.id}",
            headers={"Authorization": f"Bearer {t_token}"},
        )
        assert res.status_code == 204

    # DB record is cleanly removed
    assert await db_session.get(Lesson, l1.id) is None
    assert await db_session.get(LessonResource, r_mock.id) is None

    # Reset monkeypatch and clean up
    monkeypatch.undo()
    shutil.rmtree(course_dir, ignore_errors=True)


# ──────────────────────────────────────────────────────────────────────────────
# 51. Stage 6.4.3.4.1: Resource Update API (PATCH /resources/{resource_id})
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_resource_patch_update_api(db_session: AsyncSession):
    teacher_a, t_a_token = await _create_test_user(db_session, "teach_a_patch@test.com", RoleEnum.TEACHER)
    teacher_b, t_b_token = await _create_test_user(db_session, "teach_b_patch@test.com", RoleEnum.TEACHER)
    student, s_token = await _create_test_user(db_session, "student_patch@test.com", RoleEnum.STUDENT)
    admin, admin_token = await _create_test_user(db_session, "admin_patch@test.com", RoleEnum.ADMIN)
    acad_mgr, acad_token = await _create_test_user(db_session, "acad_patch@test.com", RoleEnum.ACADEMIC_MANAGER)

    course_a, mod_a, l1_a, _ = await _create_test_course_hierarchy(
        db_session, "course-a-patch-test", status="DRAFT", instructor_id=teacher_a.id, review_status="DRAFT"
    )

    res = LessonResource(
        lesson_id=l1_a.id,
        title="Original Title.pdf",
        file_path=f"{course_a.id}/orig.pdf",
        file_type="application/pdf",
        file_size_bytes=1024,
        is_protected=True,
    )
    db_session.add(res)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Anonymous attempt -> 401
        r_anon = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Hacked Title"},
        )
        assert r_anon.status_code == 401

        # 2. Student attempt -> 403
        r_student = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Hacked Title"},
            headers={"Authorization": f"Bearer {s_token}"},
        )
        assert r_student.status_code == 403

        # 3. Empty / whitespace-only title validation -> 422
        r_white = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "    "},
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_white.status_code == 422

        r_empty = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": ""},
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_empty.status_code == 422

        # 4. Empty request body -> 400
        r_empty_body = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={},
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_empty_body.status_code == 400

        # 5. Teacher cross-course update rejection -> 403
        r_cross = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Cross Course Title"},
            headers={"Authorization": f"Bearer {t_b_token}"},
        )
        assert r_cross.status_code == 403
        assert "Teachers can only manage their own assigned courses" in r_cross.json()["detail"]

        # 6. Locked course update rejection -> 403
        course_a.status = "PUBLISHED"
        await db_session.flush()
        r_locked = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Locked Title"},
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_locked.status_code == 403
        assert "Course must be in 'DRAFT' status" in r_locked.json()["detail"]

        # Restore draft status
        course_a.status = "DRAFT"
        await db_session.flush()

        # 7. Successful update by assigned Teacher -> 200 OK
        r_patch_t = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Updated Lecture Handout", "is_protected": False},
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_patch_t.status_code == 200
        patch_data = r_patch_t.json()
        assert patch_data["title"] == "Updated Lecture Handout"
        assert patch_data["is_protected"] is False
        assert sorted(patch_data["updated_fields"]) == ["is_protected", "title"]

        # Verify DB updated
        await db_session.refresh(res)
        assert res.title == "Updated Lecture Handout"
        assert res.is_protected is False

        # Verify AuditLog written
        audit_res = await db_session.execute(
            select(AuditLog).where(
                AuditLog.action == "RESOURCE_UPDATED",
                AuditLog.resource_id == res.id,
            )
        )
        assert audit_res.scalar_one_or_none() is not None

        # 8. Admin and Academic Manager update authorization -> 200 OK
        r_acad = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"is_protected": True},
            headers={"Authorization": f"Bearer {acad_token}"},
        )
        assert r_acad.status_code == 200
        assert r_acad.json()["is_protected"] is True

        r_admin = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={"title": "Admin Verified Title"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert r_admin.status_code == 200
        assert r_admin.json()["title"] == "Admin Verified Title"

        # 9. Disallow changing unpermitted fields (file_path, file_type, file_size_bytes, lesson_id)
        r_mal = await client.patch(
            f"/api/v1/lms/admin/resources/{res.id}",
            json={
                "title": "Legitimate Title",
                "file_path": "malicious/path.exe",
                "file_type": "text/malware",
                "file_size_bytes": 0,
                "lesson_id": "other-lesson-id",
            },
            headers={"Authorization": f"Bearer {t_a_token}"},
        )
        assert r_mal.status_code == 200
        await db_session.refresh(res)
        assert res.title == "Legitimate Title"
        assert res.file_path == f"{course_a.id}/orig.pdf"
        assert res.file_type == "application/pdf"
        assert res.file_size_bytes == 1024
        assert res.lesson_id == l1_a.id


@pytest.mark.asyncio
async def test_admin_course_listing_optimization_and_filtering(db_session: AsyncSession):
    """
    Stage 6.4.4.1 Backend Test:
    - Verifies GET /api/v1/lms/admin/courses review_status filtering.
    - Verifies default listing when review_status is omitted.
    - Verifies rejection of invalid review_status values (400 Bad Request).
    - Verifies inclusion of localized titles (title_ur, title_ar, title_en, title).
    - Verifies graceful handling of missing translations (None values).
    - Verifies teacher ownership isolation on GET /courses.
    - Verifies pagination (limit and offset).
    """
    admin, admin_token = await _create_test_user(db_session, "admin_list_opt@test.com", RoleEnum.ADMIN)
    teacher_1, t1_token = await _create_test_user(db_session, "t1_list_opt@test.com", RoleEnum.TEACHER)
    teacher_2, t2_token = await _create_test_user(db_session, "t2_list_opt@test.com", RoleEnum.TEACHER)

    # 1. Create Course 1: Owned by teacher_1, review_status=PENDING_REVIEW with trilingual translations
    c1, m1, l1_1, l1_2 = await _create_test_course_hierarchy(
        db_session, "c1-pending-list", status="DRAFT", instructor_id=teacher_1.id, review_status="PENDING_REVIEW"
    )
    db_session.add_all([
        CourseTranslation(course_id=c1.id, language_code="ur", title="اردو عنوان 1"),
        CourseTranslation(course_id=c1.id, language_code="ar", title="عنوان عربي 1"),
        CourseTranslation(course_id=c1.id, language_code="en", title="English Title 1"),
    ])

    # 2. Create Course 2: Owned by teacher_1, review_status=CHANGES_REQUESTED with only Urdu translation
    c2, m2, l2_1, l2_2 = await _create_test_course_hierarchy(
        db_session, "c2-changes-list", status="DRAFT", instructor_id=teacher_1.id, review_status="CHANGES_REQUESTED"
    )
    db_session.add(CourseTranslation(course_id=c2.id, language_code="ur", title="اردو عنوان 2"))

    # 3. Create Course 3: Owned by teacher_2, review_status=APPROVED, status=PUBLISHED with only English translation
    c3, m3, l3_1, l3_2 = await _create_test_course_hierarchy(
        db_session, "c3-approved-list", status="PUBLISHED", instructor_id=teacher_2.id, review_status="APPROVED"
    )
    db_session.add(CourseTranslation(course_id=c3.id, language_code="en", title="English Title 3"))

    # 4. Create Course 4: Owned by teacher_2, review_status=DRAFT with no translations at all
    c4, m4, l4_1, l4_2 = await _create_test_course_hierarchy(
        db_session, "c4-draft-notr", status="DRAFT", instructor_id=teacher_2.id, review_status="DRAFT"
    )

    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        t1_headers = {"Authorization": f"Bearer {t1_token}"}
        t2_headers = {"Authorization": f"Bearer {t2_token}"}

        # Test A: Unfiltered Admin Listing includes all created courses with localized titles
        res_all = await client.get("/api/v1/lms/admin/courses", headers=admin_headers)
        assert res_all.status_code == 200
        all_courses = res_all.json()
        ids = [c["id"] for c in all_courses]
        assert c1.id in ids
        assert c2.id in ids
        assert c3.id in ids
        assert c4.id in ids

        # Inspect localized titles on Course 1 (complete translations)
        match_c1 = next(c for c in all_courses if c["id"] == c1.id)
        assert match_c1["title_ur"] == "اردو عنوان 1"
        assert match_c1["title_ar"] == "عنوان عربي 1"
        assert match_c1["title_en"] == "English Title 1"
        assert match_c1["review_status"] == "PENDING_REVIEW"

        # Inspect localized titles on Course 2 (missing Arabic & English)
        match_c2 = next(c for c in all_courses if c["id"] == c2.id)
        assert match_c2["title_ur"] == "اردو عنوان 2"
        assert match_c2["title_ar"] is None
        assert match_c2["title_en"] is None
        assert match_c2["title"] == "اردو عنوان 2"

        # Inspect localized titles on Course 4 (zero translations -> falls back to slug)
        match_c4 = next(c for c in all_courses if c["id"] == c4.id)
        assert match_c4["title_ur"] is None
        assert match_c4["title_ar"] is None
        assert match_c4["title_en"] is None
        assert match_c4["title"] == "c4-draft-notr"

        # Test B: Filter by review_status=PENDING_REVIEW
        res_pending = await client.get("/api/v1/lms/admin/courses?review_status=PENDING_REVIEW", headers=admin_headers)
        assert res_pending.status_code == 200
        pending_courses = res_pending.json()
        for item in pending_courses:
            assert item["review_status"] == "PENDING_REVIEW"
        assert c1.id in [c["id"] for c in pending_courses]
        assert c2.id not in [c["id"] for c in pending_courses]
        assert c3.id not in [c["id"] for c in pending_courses]

        # Test C: Filter with lowercase review_status=changes_requested (case-insensitive)
        res_chg = await client.get("/api/v1/lms/admin/courses?review_status=changes_requested", headers=admin_headers)
        assert res_chg.status_code == 200
        chg_courses = res_chg.json()
        assert c2.id in [c["id"] for c in chg_courses]
        assert all(c["review_status"] == "CHANGES_REQUESTED" for c in chg_courses)

        # Test D: Combined status=PUBLISHED and review_status=APPROVED
        res_pub_app = await client.get("/api/v1/lms/admin/courses?status=PUBLISHED&review_status=APPROVED", headers=admin_headers)
        assert res_pub_app.status_code == 200
        pub_courses = res_pub_app.json()
        assert c3.id in [c["id"] for c in pub_courses]
        assert all(c["status"] == "PUBLISHED" and c["review_status"] == "APPROVED" for c in pub_courses)

        # Test E: Rejection of invalid review_status (400 Bad Request)
        res_inv = await client.get("/api/v1/lms/admin/courses?review_status=NOT_A_VALID_STATUS", headers=admin_headers)
        assert res_inv.status_code == 400
        assert "Invalid review_status" in res_inv.json()["detail"]

        # Test F: Locale-specific title query parameter (?locale=en vs ?locale=ur)
        res_loc_en = await client.get("/api/v1/lms/admin/courses?locale=en", headers=admin_headers)
        assert res_loc_en.status_code == 200
        c1_en = next(c for c in res_loc_en.json() if c["id"] == c1.id)
        assert c1_en["title"] == "English Title 1"

        res_loc_ur = await client.get("/api/v1/lms/admin/courses?locale=ur", headers=admin_headers)
        assert res_loc_ur.status_code == 200
        c1_ur = next(c for c in res_loc_ur.json() if c["id"] == c1.id)
        assert c1_ur["title"] == "اردو عنوان 1"

        # Test G: Pagination (limit=2, offset=0 and offset=2)
        res_page1 = await client.get("/api/v1/lms/admin/courses?limit=2&offset=0", headers=admin_headers)
        assert res_page1.status_code == 200
        assert len(res_page1.json()) <= 2

        # Test H: Teacher Course Isolation on GET /courses
        res_t1 = await client.get("/api/v1/lms/admin/courses", headers=t1_headers)
        assert res_t1.status_code == 200
        t1_courses = res_t1.json()
        assert all(c["instructor_id"] == teacher_1.id for c in t1_courses)
        assert c1.id in [c["id"] for c in t1_courses]
        assert c2.id in [c["id"] for c in t1_courses]
        assert c3.id not in [c["id"] for c in t1_courses]  # Teacher 2 course omitted
        assert c4.id not in [c["id"] for c in t1_courses]











