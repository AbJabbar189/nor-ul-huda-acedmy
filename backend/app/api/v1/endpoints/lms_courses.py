"""
Public Course Catalog & Detail Endpoints (Stage 6.4.5.1)
=========================================================
Secure public endpoints that connect the existing Admin course publishing lifecycle
with the student-facing catalog and discovery interfaces.

Visibility Rules:
  - Only courses with status == 'PUBLISHED' and is_published == True are accessible.
  - Courses in DRAFT, PENDING_REVIEW, CHANGES_REQUESTED, APPROVED (unpublished),
    UNPUBLISHED, or ARCHIVED states are strictly excluded from catalog and return 404
    on the detail endpoint with no indication of private existence.
  - Detail curriculum outline only includes published lessons (is_published == True).
  - Protected lesson content (body text), video credentials, and private resources
    are strictly excluded from public responses.
"""
from __future__ import annotations

import json
import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import get_db
from app.models.course import Course, CourseCategory, CourseTranslation
from app.models.curriculum import Lesson, Module
from app.models.user import User
from app.schemas.course import (
    CategoryPublic,
    CourseDetailPublic,
    CourseListItemPublic,
    CourseListResponse,
    LessonOutlinePublic,
    ModuleOutlinePublic,
)

router = APIRouter(prefix="/lms/courses", tags=["LMS Public Courses"])


def _resolve_course_translation(
    translations: List[CourseTranslation],
    preferred_locale: Optional[str] = "ur",
) -> tuple[str, Optional[str], Optional[str], List[str], dict[str, str]]:
    """
    Resolves course title, short description, full description, and highlights
    using prioritized fallback: preferred_locale -> ur -> en -> ar.
    Returns (title, short_desc, full_desc, highlights_list, tr_map).
    """
    tr_map: dict[str, CourseTranslation] = {t.language_code: t for t in translations}

    fallback_chain = []
    if preferred_locale:
        fallback_chain.append(preferred_locale.lower())
    for loc in ["ur", "en", "ar"]:
        if loc not in fallback_chain:
            fallback_chain.append(loc)

    resolved_title = ""
    resolved_short_desc = None
    resolved_full_desc = None
    resolved_highlights_raw = None

    for loc in fallback_chain:
        tr = tr_map.get(loc)
        if tr:
            if not resolved_title and tr.title and tr.title.strip():
                resolved_title = tr.title.strip()
            if not resolved_short_desc and tr.short_description and tr.short_description.strip():
                resolved_short_desc = tr.short_description.strip()
            if not resolved_full_desc and tr.full_description and tr.full_description.strip():
                resolved_full_desc = tr.full_description.strip()
            if not resolved_highlights_raw and tr.highlights and tr.highlights.strip():
                resolved_highlights_raw = tr.highlights.strip()

    highlights_list: List[str] = []
    if resolved_highlights_raw:
        try:
            parsed = json.loads(resolved_highlights_raw)
            if isinstance(parsed, list):
                highlights_list = [str(item).strip() for item in parsed if str(item).strip()]
            else:
                highlights_list = [str(parsed).strip()]
        except Exception:
            highlights_list = [
                line.strip() for line in resolved_highlights_raw.splitlines() if line.strip()
            ]

    titles_by_lang = {
        lang: t.title.strip() for lang, t in tr_map.items() if t.title and t.title.strip()
    }
    return resolved_title, resolved_short_desc, resolved_full_desc, highlights_list, titles_by_lang


def _resolve_curriculum_title(
    title_ur: str, title_ar: str, title_en: str, preferred_locale: Optional[str] = "ur"
) -> str:
    """Resolves curriculum module or lesson title based on preferred locale with fallback."""
    loc = (preferred_locale or "ur").lower()
    if loc == "ur" and title_ur and title_ur.strip():
        return title_ur.strip()
    if loc == "ar" and title_ar and title_ar.strip():
        return title_ar.strip()
    if loc == "en" and title_en and title_en.strip():
        return title_en.strip()
    return (title_ur or title_en or title_ar or "").strip()


def _resolve_category_title(
    category: CourseCategory, preferred_locale: Optional[str] = "ur"
) -> str:
    """Resolves category title based on preferred locale with fallback."""
    loc = (preferred_locale or "ur").lower()
    if loc == "ur" and category.title_ur:
        return category.title_ur.strip()
    if loc == "ar" and category.title_ar:
        return category.title_ar.strip()
    if loc == "en" and category.title_en:
        return category.title_en.strip()
    return (category.title_ur or category.title_en or category.title_ar or "").strip()


@router.get(
    "",
    response_model=CourseListResponse,
    summary="Public Course Catalog Listing",
)
async def list_public_courses(
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(12, ge=1, le=50, description="Items per page (max 50)"),
    search: Optional[str] = Query(None, max_length=100, description="Search by title or slug"),
    category_slug: Optional[str] = Query(None, max_length=100, description="Filter by category slug"),
    level: Optional[str] = Query(None, max_length=50, description="Filter by course level"),
    locale: Optional[str] = Query("ur", pattern=r"^(ur|ar|en)$", description="Preferred locale"),
    db: AsyncSession = Depends(get_db),
) -> CourseListResponse:
    """
    Publicly browsable course catalog.
    Enforces strict publication visibility at the query level:
      - Only returns courses with status == 'PUBLISHED' and is_published == True.
      - Eagerly loads translations, categories, and modules to eliminate N+1 queries.
      - Never exposes internal review metadata, audit records, or private credentials.
    """
    # Base filter: Strict publication gate
    filters = [
        Course.status == "PUBLISHED",
        Course.is_published == True,
    ]

    # Optional search across course slug or translated titles
    if search and search.strip():
        term = f"%{search.strip()}%"
        matching_course_ids = select(CourseTranslation.course_id).where(
            CourseTranslation.title.ilike(term)
        )
        filters.append(
            or_(
                Course.slug.ilike(term),
                Course.id.in_(matching_course_ids),
            )
        )

    # Optional category filter
    if category_slug and category_slug.strip():
        matching_cat_ids = select(CourseCategory.id).where(
            CourseCategory.slug == category_slug.strip()
        )
        filters.append(Course.category_id.in_(matching_cat_ids))

    # Optional level filter
    if level and level.strip():
        filters.append(Course.level.ilike(level.strip()))

    # Total count query for pagination
    count_stmt = select(func.count(Course.id)).where(*filters)
    count_res = await db.execute(count_stmt)
    total_items = count_res.scalar() or 0

    total_pages = math.ceil(total_items / page_size) if total_items > 0 else 0
    offset = (page - 1) * page_size

    # Items query with eager loads
    stmt = (
        select(Course, User.full_name.label("instructor_name"))
        .outerjoin(User, Course.instructor_id == User.id)
        .options(
            selectinload(Course.translations),
            selectinload(Course.category),
            selectinload(Course.modules).selectinload(Module.lessons),
        )
        .where(*filters)
        .order_by(Course.created_at.desc(), Course.id.asc())
        .offset(offset)
        .limit(page_size)
    )

    result = await db.execute(stmt)
    rows = result.all()

    items: List[CourseListItemPublic] = []
    for row in rows:
        course: Course = row[0]
        instructor_name: Optional[str] = row[1]

        (
            title,
            short_desc,
            _,
            _,
            titles_by_lang,
        ) = _resolve_course_translation(course.translations, locale)

        category_public = None
        if course.category:
            cat_title = _resolve_category_title(course.category, locale)
            category_public = CategoryPublic(
                id=course.category.id,
                slug=course.category.slug,
                title_ur=course.category.title_ur,
                title_ar=course.category.title_ar,
                title_en=course.category.title_en,
                title=cat_title,
            )

        # Calculate module, published lesson counts, and free preview flag
        modules_count = len(course.modules)
        published_lessons = [
            l for m in course.modules for l in m.lessons if l.is_published
        ]
        lessons_count = len(published_lessons)
        has_free_preview = any(l.is_free_preview for l in published_lessons)

        items.append(
            CourseListItemPublic(
                id=course.id,
                slug=course.slug,
                title=title or course.slug,
                title_ur=titles_by_lang.get("ur"),
                title_ar=titles_by_lang.get("ar"),
                title_en=titles_by_lang.get("en"),
                short_description=short_desc,
                category=category_public,
                level=course.level,
                duration_weeks=course.duration_weeks,
                price_pkr=float(course.price_pkr) if course.price_pkr is not None else None,
                discount_price_pkr=(
                    float(course.discount_price_pkr)
                    if course.discount_price_pkr is not None
                    else None
                ),
                currency="PKR",
                instructor_name=instructor_name,
                modules_count=modules_count,
                lessons_count=lessons_count,
                has_free_preview=has_free_preview,
                unlock_mode=course.unlock_mode,
                available_locales=sorted(list(titles_by_lang.keys())),
                created_at=course.created_at,
            )
        )

    return CourseListResponse(
        items=items,
        total=total_items,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/{slug}",
    response_model=CourseDetailPublic,
    summary="Public Course Detail & Curriculum Outline",
)
async def get_public_course_detail(
    slug: str,
    locale: Optional[str] = Query("ur", pattern=r"^(ur|ar|en)$", description="Preferred locale"),
    db: AsyncSession = Depends(get_db),
) -> CourseDetailPublic:
    """
    Public course detail and curriculum structure.
    Visibility Rules:
      - Strictly requires status == 'PUBLISHED' and is_published == True.
      - Returns 404 Not Found for non-published, archived, draft, or nonexistent courses.
      - Does not reveal whether an unpublished course with this slug exists.
      - Curriculum outline only includes published lessons.
      - Does NOT expose lesson content body, private video credentials, or resources.
    """
    stmt = (
        select(Course, User.full_name.label("instructor_name"))
        .outerjoin(User, Course.instructor_id == User.id)
        .options(
            selectinload(Course.translations),
            selectinload(Course.category),
            selectinload(Course.modules).selectinload(Module.lessons),
        )
        .where(
            Course.slug == slug.strip().lower(),
            Course.status == "PUBLISHED",
            Course.is_published == True,
        )
    )

    result = await db.execute(stmt)
    row = result.first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )

    course: Course = row[0]
    instructor_name: Optional[str] = row[1]

    (
        title,
        short_desc,
        full_desc,
        highlights,
        titles_by_lang,
    ) = _resolve_course_translation(course.translations, locale)

    category_public = None
    if course.category:
        cat_title = _resolve_category_title(course.category, locale)
        category_public = CategoryPublic(
            id=course.category.id,
            slug=course.category.slug,
            title_ur=course.category.title_ur,
            title_ar=course.category.title_ar,
            title_en=course.category.title_en,
            title=cat_title,
        )

    # Build deterministic curriculum outline with only published lessons
    modules_outline: List[ModuleOutlinePublic] = []
    total_published_lessons = 0
    has_free_preview = False

    # Sort modules deterministically by order_index
    sorted_modules = sorted(course.modules, key=lambda m: m.order_index)

    for m in sorted_modules:
        m_title = _resolve_curriculum_title(m.title_ur, m.title_ar, m.title_en, locale)
        # Filter and sort published lessons only
        published_lessons = [l for l in m.lessons if l.is_published]
        sorted_lessons = sorted(published_lessons, key=lambda l: l.order_index)

        lessons_outline: List[LessonOutlinePublic] = []
        for l in sorted_lessons:
            total_published_lessons += 1
            if l.is_free_preview:
                has_free_preview = True

            l_title = _resolve_curriculum_title(l.title_ur, l.title_ar, l.title_en, locale)
            lessons_outline.append(
                LessonOutlinePublic(
                    id=l.id,
                    order_index=l.order_index,
                    title=l_title or l.title_en or l.title_ur,
                    title_ur=l.title_ur,
                    title_ar=l.title_ar,
                    title_en=l.title_en,
                    lesson_type=l.lesson_type,
                    duration_seconds=l.duration_seconds,
                    is_free_preview=l.is_free_preview,
                )
            )

        modules_outline.append(
            ModuleOutlinePublic(
                id=m.id,
                order_index=m.order_index,
                title=m_title or m.title_en or m.title_ur,
                title_ur=m.title_ur,
                title_ar=m.title_ar,
                title_en=m.title_en,
                lessons=lessons_outline,
            )
        )

    return CourseDetailPublic(
        id=course.id,
        slug=course.slug,
        title=title or course.slug,
        title_ur=titles_by_lang.get("ur"),
        title_ar=titles_by_lang.get("ar"),
        title_en=titles_by_lang.get("en"),
        short_description=short_desc,
        full_description=full_desc,
        highlights=highlights,
        category=category_public,
        level=course.level,
        duration_weeks=course.duration_weeks,
        price_pkr=float(course.price_pkr) if course.price_pkr is not None else None,
        discount_price_pkr=(
            float(course.discount_price_pkr)
            if course.discount_price_pkr is not None
            else None
        ),
        currency="PKR",
        instructor_name=instructor_name,
        unlock_mode=course.unlock_mode,
        total_modules=len(modules_outline),
        total_lessons=total_published_lessons,
        has_free_preview=has_free_preview,
        available_locales=sorted(list(titles_by_lang.keys())),
        created_at=course.created_at,
        modules=modules_outline,
    )
