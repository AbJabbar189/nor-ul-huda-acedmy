import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.models.inquiry import Inquiry
from app.models.course import Course
from app.models.user import User
from app.models.audit import AuditLog
from app.core.rbac import RoleEnum
from app.core.rate_limit import inquiry_rate_limiter
from tests.test_lms_engine import _create_test_user, _create_test_course_hierarchy


@pytest.mark.asyncio
async def test_stage_6_4_7_inquiry_full_lifecycle(db_session: AsyncSession):
    """
    Comprehensive test for Stage 6.4.7 Inquiry and Marketing Lead Management:
    1. Public submission with course interest.
    2. Role-based security (student forbidden, academic manager & admin allowed).
    3. Stats endpoint validation.
    4. Search & filtering.
    5. Detail retrieval.
    6. Status transition & administrative notes persistence.
    7. Staff assignment.
    8. Audit log generation.
    """
    admin, admin_token = await _create_test_user(
        db_session, "mktg_admin@test.com", RoleEnum.SUPER_ADMIN, "Marketing Admin"
    )
    manager, manager_token = await _create_test_user(
        db_session, "mktg_mgr@test.com", RoleEnum.ACADEMIC_MANAGER, "Academic Manager"
    )
    student, student_token = await _create_test_user(
        db_session, "mktg_student@test.com", RoleEnum.STUDENT, "Prospective Student"
    )

    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, slug="mktg-arabic-course", status="PUBLISHED"
    )

    inquiry_rate_limiter.requests.clear()
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Public submission (No auth needed)
        payload = {
            "full_name": "Hamza Ali",
            "email": "hamza.ali@example.org",
            "phone_number": "+923009876543",
            "inquiry_type": "ADMISSIONS_INTEREST",
            "course_id": course.id,
            "subject": "Inquiry regarding schedule and timings",
            "message": "Assalamu Alaikum, is this course suitable for beginners with no prior Arabic background?",
            "locale": "ur",
        }
        res = await client.post("/api/v1/inquiries", json=payload)
        assert res.status_code == 201
        created = res.json()
        inquiry_id = created["id"]
        assert created["full_name"] == "Hamza Ali"
        assert created["email"] == "hamza.ali@example.org"
        assert created["status"] == "PENDING"
        assert created["course_id"] == course.id

        # 2. RBAC: Student should be rejected (403 Forbidden)
        student_res = await client.get(
            "/api/v1/inquiries",
            headers={"Authorization": f"Bearer {student_token}"},
        )
        assert student_res.status_code == 403

        # Unauthenticated rejected (401 Unauthorized)
        unauth_res = await client.get("/api/v1/inquiries")
        assert unauth_res.status_code == 401

        # 3. RBAC: Academic Manager is allowed
        mgr_res = await client.get(
            "/api/v1/inquiries",
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert mgr_res.status_code == 200
        items = mgr_res.json()
        assert any(item["id"] == inquiry_id for item in items)

        # 4. Stats endpoint
        stats_res = await client.get(
            "/api/v1/inquiries/stats",
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert stats_res.status_code == 200
        stats = stats_res.json()
        assert stats["total"] >= 1
        assert stats["pending"] >= 1

        # 5. Search filtering by name & phone
        search_res = await client.get(
            "/api/v1/inquiries",
            params={"search": "Hamza"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert search_res.status_code == 200
        search_items = search_res.json()
        assert len(search_items) >= 1
        assert search_items[0]["id"] == inquiry_id

        # Search with non-matching query
        no_match_res = await client.get(
            "/api/v1/inquiries",
            params={"search": "NonExistentNameXYZ123"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert no_match_res.status_code == 200
        assert len(no_match_res.json()) == 0

        # 6. Detailed inquiry fetch
        detail_res = await client.get(
            f"/api/v1/inquiries/{inquiry_id}",
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert detail_res.status_code == 200
        detail = detail_res.json()
        assert detail["id"] == inquiry_id
        assert detail["message"] == payload["message"]
        assert detail["course_slug"] == "mktg-arabic-course"

        # 7. Update status to CONTACTED with follow-up admin notes
        patch_payload = {
            "status": "CONTACTED",
            "admin_notes": "Spoke with prospective student via WhatsApp on +923009876543. Recommended beginner Nahw track.",
            "assigned_to_id": manager.id,
        }
        patch_res = await client.patch(
            f"/api/v1/inquiries/{inquiry_id}",
            json=patch_payload,
            headers={"Authorization": f"Bearer {manager_token}"},
        )
        assert patch_res.status_code == 200
        patched = patch_res.json()
        assert patched["status"] == "CONTACTED"
        assert patched["admin_notes"] == patch_payload["admin_notes"]
        assert patched["assigned_to_id"] == manager.id

        # 8. Transition status to IN_PROGRESS, then RESOLVED
        progress_res = await client.patch(
            f"/api/v1/inquiries/{inquiry_id}",
            json={"status": "IN_PROGRESS"},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert progress_res.status_code == 200
        assert progress_res.json()["status"] == "IN_PROGRESS"

        resolved_res = await client.patch(
            f"/api/v1/inquiries/{inquiry_id}",
            json={
                "status": "RESOLVED",
                "admin_notes": "Student registered and enrolled successfully.",
            },
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert resolved_res.status_code == 200
        assert resolved_res.json()["status"] == "RESOLVED"

        # 9. Verify AuditLog entry exists
        stmt = (
            select(AuditLog)
            .where(AuditLog.resource_id == inquiry_id)
            .order_by(AuditLog.created_at.desc())
        )
        audit_result = await db_session.execute(stmt)
        audits = audit_result.scalars().all()
        assert len(audits) >= 2
        assert any(a.action == "INQUIRY_SUBMITTED" for a in audits)
        assert any(a.action == "INQUIRY_UPDATED" for a in audits)


@pytest.mark.asyncio
async def test_stage_6_4_7_public_course_discovery_and_visibility(
    db_session: AsyncSession,
):
    """
    Verify public marketing catalog and detail endpoints:
    - Published courses are returned without authentication.
    - Draft/Unpublished courses are strictly concealed.
    """
    teacher, _ = await _create_test_user(
        db_session, "mktg_pub_teacher@test.com", RoleEnum.TEACHER, "Marketing Teacher"
    )
    published_course, _, _, _ = await _create_test_course_hierarchy(
        db_session, slug="mktg-published-course", status="PUBLISHED", instructor_id=teacher.id
    )
    draft_course, _, _, _ = await _create_test_course_hierarchy(
        db_session, slug="mktg-draft-course", status="DRAFT", instructor_id=teacher.id
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Public listing returns published course
        res = await client.get("/api/v1/lms/courses?locale=ur")
        assert res.status_code == 200
        data = res.json()
        assert "items" in data
        assert any(item["slug"] == "mktg-published-course" for item in data["items"])
        # Conceals draft course from public catalog
        assert not any(item["slug"] == "mktg-draft-course" for item in data["items"])

        # 2. Public detail for published course
        detail_res = await client.get(f"/api/v1/lms/courses/{published_course.slug}?locale=ur")
        assert detail_res.status_code == 200
        detail = detail_res.json()
        assert detail["slug"] == "mktg-published-course"
        assert "modules" in detail

        # 3. Draft course returns 404 to unauthenticated public visitors
        draft_res = await client.get(f"/api/v1/lms/courses/{draft_course.slug}?locale=ur")
        assert draft_res.status_code == 404

        # Non-existent course returns 404
        missing_res = await client.get("/api/v1/lms/courses/completely-fictional-course?locale=ur")
        assert missing_res.status_code == 404
