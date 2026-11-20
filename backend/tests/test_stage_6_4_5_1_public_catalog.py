"""
Stage 6.4.5.1: Backend Public Course Catalog & Detail API Tests
================================================================
Comprehensive verification for public course discovery endpoints:
  - GET /api/v1/lms/courses
  - GET /api/v1/lms/courses/{slug}

Tests verify:
  1. Strict publication visibility (only status='PUBLISHED' & is_published=True).
  2. Complete exclusion of DRAFT, PENDING_REVIEW, CHANGES_REQUESTED, APPROVED (unbaked),
     UNPUBLISHED, and ARCHIVED courses.
  3. Safe pagination with boundary validation.
  4. Case-insensitive search by title and slug.
  5. Category and level filtering.
  6. Zero sensitive data leakage (no review feedback, hashes, audit logs, video credentials).
  7. Deterministic module and lesson ordering with unpublished lesson concealment.
  8. Trilingual metadata resolution and prioritized fallback logic.
  9. Non-disclosure 404 behavior for private/non-existent courses.
"""
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import RoleEnum
from app.main import app
from app.models.course import Course, CourseCategory, CourseTranslation
from app.models.curriculum import Lesson, Module
from tests.test_lms_engine import _create_test_course_hierarchy, _create_test_user


@pytest.mark.asyncio
async def test_public_catalog_returns_published_courses(db_session: AsyncSession):
    """Verify public catalog returns published courses with correct public fields and counts."""
    # 1. Create a published course with category and instructor
    instructor, _ = await _create_test_user(
        db_session, "inst_pub@test.com", RoleEnum.TEACHER, full_name="Shaykh Abdullah"
    )

    cat = CourseCategory(
        slug="arabic-language",
        title_ur="عربی زبان",
        title_ar="اللغة العربية",
        title_en="Arabic Language",
    )
    db_session.add(cat)
    await db_session.flush()

    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "published-catalog-course", status="PUBLISHED", instructor_id=instructor.id
    )
    course.category_id = cat.id
    course.price_pkr = 7500.00
    course.discount_price_pkr = 5000.00
    course.duration_weeks = 12
    course.level = "Foundational"

    # Set Lesson 1 as free preview, Lesson 2 as protected
    l1.is_free_preview = True
    l1.is_published = True
    l2.is_free_preview = False
    l2.is_published = True

    # Add translations
    t_ur = CourseTranslation(
        course_id=course.id,
        language_code="ur",
        title="عربی بول چال",
        short_description="ابتدائی تعارف",
    )
    t_en = CourseTranslation(
        course_id=course.id,
        language_code="en",
        title="Spoken Arabic",
        short_description="Basic Arabic dialogue",
    )
    db_session.add_all([t_ur, t_en])
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Request unauthenticated with default locale (ur)
        res = await client.get("/api/v1/lms/courses?locale=ur")
        assert res.status_code == 200
        data = res.json()

        assert "items" in data
        assert data["total"] >= 1
        assert data["page"] == 1
        assert data["page_size"] == 12

        item = next((c for c in data["items"] if c["slug"] == "published-catalog-course"), None)
        assert item is not None
        assert item["id"] == course.id
        assert item["title"] == "عربی بول چال"
        assert item["title_ur"] == "عربی بول چال"
        assert item["title_en"] == "Spoken Arabic"
        assert item["short_description"] == "ابتدائی تعارف"
        assert item["category"]["slug"] == "arabic-language"
        assert item["category"]["title"] == "عربی زبان"
        assert item["instructor_name"] == "Shaykh Abdullah"
        assert item["level"] == "Foundational"
        assert item["price_pkr"] == 7500.00
        assert item["discount_price_pkr"] == 5000.00
        assert item["currency"] == "PKR"
        assert item["duration_weeks"] == 12
        assert item["modules_count"] == 1
        assert item["lessons_count"] == 2
        assert item["has_free_preview"] is True
        assert "ur" in item["available_locales"]
        assert "en" in item["available_locales"]


@pytest.mark.asyncio
async def test_public_catalog_excludes_non_published_courses(db_session: AsyncSession):
    """Verify that DRAFT, PENDING_REVIEW, CHANGES_REQUESTED, APPROVED (unbaked), UNPUBLISHED, and ARCHIVED never appear."""
    slug_prefix = "lifecycle-gating"

    # 1. Draft
    c_draft, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-draft", status="DRAFT", review_status="DRAFT"
    )
    # 2. Pending Review
    c_pend, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-pending", status="DRAFT", review_status="PENDING_REVIEW"
    )
    # 3. Changes Requested
    c_cr, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-cr", status="DRAFT", review_status="CHANGES_REQUESTED"
    )
    # 4. Approved but unpublished (status remains DRAFT)
    c_appr, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-approved", status="DRAFT", review_status="APPROVED"
    )
    # 5. Unpublished
    c_unpub, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-unpub", status="UNPUBLISHED", review_status="APPROVED"
    )
    # 6. Archived
    c_arch, _, _, _ = await _create_test_course_hierarchy(
        db_session, f"{slug_prefix}-arch", status="ARCHIVED", review_status="APPROVED"
    )

    # Add translations to all
    for c in [c_draft, c_pend, c_cr, c_appr, c_unpub, c_arch]:
        db_session.add(CourseTranslation(course_id=c.id, language_code="en", title=f"Title {c.slug}"))
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/lms/courses?page_size=50")
        assert res.status_code == 200
        items = res.json()["items"]
        returned_slugs = {item["slug"] for item in items}

        assert f"{slug_prefix}-draft" not in returned_slugs
        assert f"{slug_prefix}-pending" not in returned_slugs
        assert f"{slug_prefix}-cr" not in returned_slugs
        assert f"{slug_prefix}-approved" not in returned_slugs
        assert f"{slug_prefix}-unpub" not in returned_slugs
        assert f"{slug_prefix}-arch" not in returned_slugs


@pytest.mark.asyncio
async def test_public_catalog_pagination(db_session: AsyncSession):
    """Verify pagination mechanics, limits, total items, and page calculations."""
    base_slug = "page-test"
    created_slugs = []

    for i in range(5):
        slug = f"{base_slug}-{i}"
        c, _, _, _ = await _create_test_course_hierarchy(db_session, slug, status="PUBLISHED")
        db_session.add(CourseTranslation(course_id=c.id, language_code="en", title=f"Course {i}"))
        created_slugs.append(slug)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Page 1 with page_size=2
        res1 = await client.get("/api/v1/lms/courses?page=1&page_size=2")
        assert res1.status_code == 200
        data1 = res1.json()
        assert len(data1["items"]) == 2
        assert data1["page"] == 1
        assert data1["page_size"] == 2
        assert data1["total"] >= 5
        assert data1["total_pages"] >= 3

        # Page 2 with page_size=2
        res2 = await client.get("/api/v1/lms/courses?page=2&page_size=2")
        assert res2.status_code == 200
        data2 = res2.json()
        assert len(data2["items"]) == 2
        assert data2["page"] == 2

        # Verify no overlap between page 1 and page 2
        p1_ids = {item["id"] for item in data1["items"]}
        p2_ids = {item["id"] for item in data2["items"]}
        assert p1_ids.isdisjoint(p2_ids)

        # Large page number out of range
        res_large = await client.get("/api/v1/lms/courses?page=9999&page_size=10")
        assert res_large.status_code == 200
        assert res_large.json()["items"] == []


@pytest.mark.asyncio
async def test_public_catalog_pagination_boundary_validation():
    """Verify invalid pagination query values are rejected with 422."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Page 0 (invalid, must be >= 1)
        r0 = await client.get("/api/v1/lms/courses?page=0")
        assert r0.status_code == 422

        # Page negative
        rn = await client.get("/api/v1/lms/courses?page=-5")
        assert rn.status_code == 422

        # Page size 0
        rs0 = await client.get("/api/v1/lms/courses?page_size=0")
        assert rs0.status_code == 422

        # Page size exceeding maximum (max 50)
        rs_max = await client.get("/api/v1/lms/courses?page_size=51")
        assert rs_max.status_code == 422


@pytest.mark.asyncio
async def test_public_catalog_search_and_filters(db_session: AsyncSession):
    """Verify search by title/slug and filtering by category/level."""
    cat_fiqh = CourseCategory(slug="fiqh", title_ur="فقہ", title_ar="الفقه", title_en="Jurisprudence")
    db_session.add(cat_fiqh)
    await db_session.flush()

    c1, _, _, _ = await _create_test_course_hierarchy(db_session, "fiqh-foundations", status="PUBLISHED")
    c1.category_id = cat_fiqh.id
    c1.level = "Intermediate"
    db_session.add(CourseTranslation(course_id=c1.id, language_code="ur", title="اصول الفقہ المیسر"))
    db_session.add(CourseTranslation(course_id=c1.id, language_code="en", title="Simplified Fiqh Principles"))

    c2, _, _, _ = await _create_test_course_hierarchy(db_session, "advanced-nahw", status="PUBLISHED")
    c2.level = "Advanced"
    db_session.add(CourseTranslation(course_id=c2.id, language_code="en", title="Advanced Arabic Grammar"))
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Search by Urdu title substring
        res_ur = await client.get("/api/v1/lms/courses?search=اصول")
        assert res_ur.status_code == 200
        slugs_ur = [c["slug"] for c in res_ur.json()["items"]]
        assert "fiqh-foundations" in slugs_ur
        assert "advanced-nahw" not in slugs_ur

        # 2. Search by slug substring
        res_slug = await client.get("/api/v1/lms/courses?search=nahw")
        assert res_slug.status_code == 200
        slugs_nahw = [c["slug"] for c in res_slug.json()["items"]]
        assert "advanced-nahw" in slugs_nahw
        assert "fiqh-foundations" not in slugs_nahw

        # 3. Filter by category slug
        res_cat = await client.get("/api/v1/lms/courses?category_slug=fiqh")
        assert res_cat.status_code == 200
        slugs_cat = [c["slug"] for c in res_cat.json()["items"]]
        assert "fiqh-foundations" in slugs_cat
        assert "advanced-nahw" not in slugs_cat

        # 4. Filter by level
        res_lvl = await client.get("/api/v1/lms/courses?level=Advanced")
        assert res_lvl.status_code == 200
        slugs_lvl = [c["slug"] for c in res_lvl.json()["items"]]
        assert "advanced-nahw" in slugs_lvl
        assert "fiqh-foundations" not in slugs_lvl


@pytest.mark.asyncio
async def test_public_catalog_no_sensitive_data_exposure(db_session: AsyncSession):
    """Verify internal review, reviewer identifiers, audit data, and passwords do not leak."""
    admin_user, _ = await _create_test_user(
        db_session, "reviewer_leak@test.com", RoleEnum.SUPER_ADMIN, full_name="Private Reviewer"
    )
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "privacy-audit-course", status="PUBLISHED", review_status="APPROVED"
    )
    course.reviewed_by_id = admin_user.id
    course.review_feedback = "Confidential Reviewer Feedback - MUST NOT LEAK"
    db_session.add(CourseTranslation(course_id=course.id, language_code="en", title="Privacy Course"))
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/lms/courses?search=privacy-audit-course")
        assert res.status_code == 200
        items = res.json()["items"]
        assert len(items) == 1
        item = items[0]

        # Assert no sensitive fields exist in serialized JSON
        forbidden_keys = {
            "review_status",
            "review_feedback",
            "reviewed_by_id",
            "reviewed_at",
            "is_draft",
            "password_hash",
            "email",
            "phone_number",
            "video_id",
            "video_provider",
            "audit_logs",
        }
        for k in forbidden_keys:
            assert k not in item, f"Sensitive key '{k}' was leaked in public course list item!"


# ──────────────────────────────────────────────────────────────────────────────
# Public Course Detail Endpoint Tests
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_public_course_detail_published_success(db_session: AsyncSession):
    """Verify public course detail returns full metadata, highlights, and curriculum outline."""
    instructor, _ = await _create_test_user(
        db_session, "shaykh_detail@test.com", RoleEnum.TEACHER, full_name="Ustadha Fatima"
    )
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "detail-published-course", status="PUBLISHED", instructor_id=instructor.id
    )
    course.price_pkr = 4500.00
    course.duration_weeks = 8

    # Free preview and protected
    l1.is_free_preview = True
    l1.is_published = True
    l1.duration_seconds = 600
    l2.is_free_preview = False
    l2.is_published = True
    l2.duration_seconds = 1200

    t_en = CourseTranslation(
        course_id=course.id,
        language_code="en",
        title="Nahw Mastery",
        short_description="Master Arabic syntax",
        full_description="In-depth study of Arabic sentences.",
        highlights='["Sentence structures", "I\'rab drills", "Quranic examples"]',
    )
    db_session.add(t_en)
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/lms/courses/detail-published-course?locale=en")
        assert res.status_code == 200
        data = res.json()

        assert data["slug"] == "detail-published-course"
        assert data["title"] == "Nahw Mastery"
        assert data["short_description"] == "Master Arabic syntax"
        assert data["full_description"] == "In-depth study of Arabic sentences."
        assert data["instructor_name"] == "Ustadha Fatima"
        assert data["price_pkr"] == 4500.00
        assert data["currency"] == "PKR"
        assert data["duration_weeks"] == 8
        assert data["total_modules"] == 1
        assert data["total_lessons"] == 2
        assert data["has_free_preview"] is True
        assert len(data["highlights"]) == 3
        assert "I'rab drills" in data["highlights"]

        # Curriculum outline
        assert len(data["modules"]) == 1
        mod = data["modules"][0]
        assert mod["title"] == "Module One"
        assert len(mod["lessons"]) == 2

        les1 = mod["lessons"][0]
        assert les1["order_index"] == 0
        assert les1["title"] == "Lesson 1"
        assert les1["is_free_preview"] is True
        assert les1["duration_seconds"] == 600
        assert les1["lesson_type"] == "VIDEO"

        les2 = mod["lessons"][1]
        assert les2["order_index"] == 1
        assert les2["title"] == "Lesson 2"
        assert les2["is_free_preview"] is False
        assert les2["duration_seconds"] == 1200


@pytest.mark.asyncio
async def test_public_course_detail_404_for_non_published_courses(db_session: AsyncSession):
    """Verify that all non-published courses return 404 uniformly with 'Course not found'."""
    slug_base = "detail-gating"

    await _create_test_course_hierarchy(db_session, f"{slug_base}-draft", status="DRAFT")
    await _create_test_course_hierarchy(db_session, f"{slug_base}-pending", status="DRAFT", review_status="PENDING_REVIEW")
    await _create_test_course_hierarchy(db_session, f"{slug_base}-cr", status="DRAFT", review_status="CHANGES_REQUESTED")
    await _create_test_course_hierarchy(db_session, f"{slug_base}-appr", status="DRAFT", review_status="APPROVED")
    await _create_test_course_hierarchy(db_session, f"{slug_base}-unpub", status="UNPUBLISHED")
    await _create_test_course_hierarchy(db_session, f"{slug_base}-arch", status="ARCHIVED")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        for suffix in ["draft", "pending", "cr", "appr", "unpub", "arch", "nonexistent-slug"]:
            res = await client.get(f"/api/v1/lms/courses/{slug_base}-{suffix}")
            assert res.status_code == 404
            assert res.json()["detail"] == "Course not found"


@pytest.mark.asyncio
async def test_public_course_detail_curriculum_ordering_and_published_lessons_only(db_session: AsyncSession):
    """Verify unpublished lessons are concealed from public outline and deterministic ordering is preserved."""
    course, module, l1, l2 = await _create_test_course_hierarchy(
        db_session, "ordering-and-concealment", status="PUBLISHED"
    )
    # Lesson 1 published, Lesson 2 UNPUBLISHED
    l1.is_published = True
    l1.order_index = 0
    l2.is_published = False
    l2.order_index = 1

    # Add a 3rd published lesson
    l3 = Lesson(
        module_id=module.id,
        order_index=2,
        title_ur="تیسرا سبق",
        title_ar="الدرس الثالث",
        title_en="Lesson 3",
        lesson_type="TEXT",
        is_published=True,
    )
    db_session.add(l3)
    db_session.add(CourseTranslation(course_id=course.id, language_code="en", title="Concealment Course"))
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/lms/courses/ordering-and-concealment?locale=en")
        assert res.status_code == 200
        data = res.json()

        # Total lessons count should ONLY reflect published lessons (2, not 3)
        assert data["total_lessons"] == 2
        lessons = data["modules"][0]["lessons"]
        assert len(lessons) == 2

        # Verify Lesson 2 (unpublished) is absent
        returned_lesson_ids = [l["id"] for l in lessons]
        assert l1.id in returned_lesson_ids
        assert l3.id in returned_lesson_ids
        assert l2.id not in returned_lesson_ids

        # Verify ordering is deterministic (order_index 0 then 2)
        assert lessons[0]["order_index"] == 0
        assert lessons[1]["order_index"] == 2


@pytest.mark.asyncio
async def test_public_course_detail_protected_content_concealment(db_session: AsyncSession):
    """Verify lesson bodies, video tickets/credentials, and private resources are never returned in public outline."""
    course, module, l1, _ = await _create_test_course_hierarchy(
        db_session, "no-content-leak", status="PUBLISHED"
    )
    l1.is_published = True
    l1.content_en = "SECRET_LESSON_CONTENT_BODY_SHOULD_NEVER_LEAK"
    l1.video_id = "PRIVATE_BUNNY_VIDEO_ID_XYZ"
    l1.video_provider = "bunny"
    db_session.add(CourseTranslation(course_id=course.id, language_code="en", title="No Leak Course"))
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/lms/courses/no-content-leak")
        assert res.status_code == 200
        raw_text = res.text

        assert "SECRET_LESSON_CONTENT_BODY_SHOULD_NEVER_LEAK" not in raw_text
        assert "PRIVATE_BUNNY_VIDEO_ID_XYZ" not in raw_text
        assert "bunny" not in raw_text

        lesson = res.json()["modules"][0]["lessons"][0]
        assert "content_en" not in lesson
        assert "content_ur" not in lesson
        assert "content_ar" not in lesson
        assert "video_id" not in lesson
        assert "video_provider" not in lesson
        assert "resources" not in lesson


@pytest.mark.asyncio
async def test_public_course_detail_localization_fallback(db_session: AsyncSession):
    """Verify localization fallback chain: preferred -> ur -> en -> ar."""
    course, _, _, _ = await _create_test_course_hierarchy(
        db_session, "loc-fallback-course", status="PUBLISHED"
    )
    # Only Urdu and Arabic translations exist (no English)
    db_session.add(
        CourseTranslation(
            course_id=course.id,
            language_code="ur",
            title="اردو عنوان",
            short_description="اردو مختصر",
        )
    )
    db_session.add(
        CourseTranslation(
            course_id=course.id,
            language_code="ar",
            title="عنوان عربي",
            short_description="وصف قصير",
        )
    )
    await db_session.flush()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Request Urdu -> gets Urdu
        r_ur = await client.get("/api/v1/lms/courses/loc-fallback-course?locale=ur")
        assert r_ur.status_code == 200
        assert r_ur.json()["title"] == "اردو عنوان"
        assert r_ur.json()["short_description"] == "اردو مختصر"

        # 2. Request Arabic -> gets Arabic
        r_ar = await client.get("/api/v1/lms/courses/loc-fallback-course?locale=ar")
        assert r_ar.status_code == 200
        assert r_ar.json()["title"] == "عنوان عربي"

        # 3. Request English (missing) -> falls back to Urdu
        r_en = await client.get("/api/v1/lms/courses/loc-fallback-course?locale=en")
        assert r_en.status_code == 200
        assert r_en.json()["title"] == "اردو عنوان"
