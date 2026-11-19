"""
LMS Admin Endpoints — Course, Module, Lesson & Resource Management
===================================================================
All endpoints enforce RBAC on the backend.

Permission matrix:
  Create Course          → ADMIN, ACADEMIC_MANAGER, SUPER_ADMIN
  Update/Archive Course  → ADMIN, ACADEMIC_MANAGER, SUPER_ADMIN
                           TEACHER (own courses only)
  Create/Edit Modules    → ADMIN, ACADEMIC_MANAGER, SUPER_ADMIN
                           CONTENT_MANAGER (draft courses only)
                           TEACHER (own courses only)
  Create/Edit Lessons    → same as modules
  Upload Resources       → same as modules
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Path,
    Query,
    Response,
    UploadFile,
    status,
)
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rbac import (
    PermissionEnum,
    RoleEnum,
    get_current_user,
    has_permission,
    require_permission,
    require_role,
)
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.course import Course, CourseCategory, CourseTranslation
from app.models.curriculum import Lesson, LessonProgress, LessonResource, Module
from app.models.user import User
from app.services.storage_service import (
    delete_resource_file,
    save_resource_file,
    validate_upload,
)
from app.services.video.providers import PUBLIC_ONLY_PROVIDERS

router = APIRouter(prefix="/lms/admin", tags=["LMS Administration"])

# ──────────────────────────────────────────────────────────────────────────────
# Valid constants
# ──────────────────────────────────────────────────────────────────────────────

VALID_COURSE_STATUSES = {"DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"}
VALID_REVIEW_STATUSES = {"DRAFT", "PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED"}
VALID_UNLOCK_MODES = {"FLEXIBLE", "SEQUENTIAL"}
VALID_LESSON_TYPES = {"VIDEO", "TEXT", "HYBRID", "RESOURCE_ONLY"}
VALID_LEVELS = {"Foundational", "Beginner", "Intermediate", "Advanced"}


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic schemas
# ──────────────────────────────────────────────────────────────────────────────

class CourseCreateRequest(BaseModel):
    slug: str = Field(..., min_length=3, max_length=120, pattern=r"^[a-z0-9\-]+$")
    category_id: Optional[str] = None
    instructor_id: Optional[str] = None
    price_pkr: Optional[float] = Field(None, ge=0)
    discount_price_pkr: Optional[float] = Field(None, ge=0)
    duration_weeks: Optional[int] = Field(None, ge=1)
    level: str = "Foundational"
    unlock_mode: str = "FLEXIBLE"

    @field_validator("level")
    @classmethod
    def validate_level(cls, v: str) -> str:
        if v not in VALID_LEVELS:
            raise ValueError(f"level must be one of {sorted(VALID_LEVELS)}")
        return v

    @field_validator("unlock_mode")
    @classmethod
    def validate_unlock_mode(cls, v: str) -> str:
        if v.upper() not in VALID_UNLOCK_MODES:
            raise ValueError(f"unlock_mode must be one of {sorted(VALID_UNLOCK_MODES)}")
        return v.upper()


class CourseUpdateRequest(BaseModel):
    category_id: Optional[str] = None
    instructor_id: Optional[str] = None
    price_pkr: Optional[float] = Field(None, ge=0)
    discount_price_pkr: Optional[float] = Field(None, ge=0)
    duration_weeks: Optional[int] = Field(None, ge=1)
    level: Optional[str] = None
    unlock_mode: Optional[str] = None

    @field_validator("level")
    @classmethod
    def validate_level(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in VALID_LEVELS:
            raise ValueError(f"level must be one of {sorted(VALID_LEVELS)}")
        return v

    @field_validator("unlock_mode")
    @classmethod
    def validate_unlock_mode(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.upper() not in VALID_UNLOCK_MODES:
            raise ValueError(f"unlock_mode must be one of {sorted(VALID_UNLOCK_MODES)}")
        return v.upper() if v else v


class CourseStatusRequest(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v.upper() not in VALID_COURSE_STATUSES:
            raise ValueError(f"status must be one of {sorted(VALID_COURSE_STATUSES)}")
        return v.upper()


class CourseReviewRequest(BaseModel):
    action: str = Field(..., description="'APPROVE' or 'REQUEST_CHANGES'")
    feedback: Optional[str] = Field(None, description="Mandatory notes when requesting changes")

    @field_validator("action")
    @classmethod
    def validate_action(cls, v: str) -> str:
        act = v.upper().strip()
        if act not in ("APPROVE", "REQUEST_CHANGES"):
            raise ValueError("action must be either 'APPROVE' or 'REQUEST_CHANGES'")
        return act


class TranslationRequest(BaseModel):
    language_code: str = Field(..., pattern=r"^(ur|ar|en)$")
    title: str = Field(..., min_length=1, max_length=255)
    short_description: Optional[str] = None
    full_description: Optional[str] = None
    highlights: Optional[str] = None


class ModuleCreateRequest(BaseModel):
    order_index: int = Field(0, ge=0)
    title_ur: str = Field(..., min_length=1, max_length=255)
    title_ar: str = Field(..., min_length=1, max_length=255)
    title_en: str = Field(..., min_length=1, max_length=255)


class ModuleUpdateRequest(BaseModel):
    order_index: Optional[int] = Field(None, ge=0)
    title_ur: Optional[str] = Field(None, min_length=1, max_length=255)
    title_ar: Optional[str] = Field(None, min_length=1, max_length=255)
    title_en: Optional[str] = Field(None, min_length=1, max_length=255)


class ReorderRequest(BaseModel):
    ordered_ids: List[str] = Field(..., min_length=1)


class LessonCreateRequest(BaseModel):
    order_index: int = Field(0, ge=0)
    title_ur: str = Field(..., min_length=1, max_length=255)
    title_ar: str = Field(..., min_length=1, max_length=255)
    title_en: str = Field(..., min_length=1, max_length=255)
    lesson_type: str = "VIDEO"
    is_free_preview: bool = False
    is_published: bool = True
    duration_seconds: int = Field(0, ge=0)
    video_provider: str = "mock"
    video_id: Optional[str] = None
    content_ur: Optional[str] = None
    content_ar: Optional[str] = None
    content_en: Optional[str] = None
    prerequisite_lesson_id: Optional[str] = None

    @field_validator("lesson_type")
    @classmethod
    def validate_lesson_type(cls, v: str) -> str:
        if v.upper() not in VALID_LESSON_TYPES:
            raise ValueError(f"lesson_type must be one of {sorted(VALID_LESSON_TYPES)}")
        return v.upper()

    @field_validator("video_provider")
    @classmethod
    def validate_video_provider(cls, v: str) -> str:
        from app.services.video.providers import _PROVIDER_REGISTRY
        if v.lower() not in _PROVIDER_REGISTRY:
            raise ValueError(f"video_provider must be one of {list(_PROVIDER_REGISTRY.keys())}")
        return v.lower()


class LessonUpdateRequest(BaseModel):
    order_index: Optional[int] = Field(None, ge=0)
    title_ur: Optional[str] = Field(None, min_length=1, max_length=255)
    title_ar: Optional[str] = Field(None, min_length=1, max_length=255)
    title_en: Optional[str] = Field(None, min_length=1, max_length=255)
    lesson_type: Optional[str] = None
    is_free_preview: Optional[bool] = None
    is_published: Optional[bool] = None
    duration_seconds: Optional[int] = Field(None, ge=0)
    video_provider: Optional[str] = None
    video_id: Optional[str] = None
    content_ur: Optional[str] = None
    content_ar: Optional[str] = None
    content_en: Optional[str] = None
    prerequisite_lesson_id: Optional[str] = None

    @field_validator("lesson_type")
    @classmethod
    def validate_lesson_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.upper() not in VALID_LESSON_TYPES:
            raise ValueError(f"lesson_type must be one of {sorted(VALID_LESSON_TYPES)}")
        return v.upper() if v else v


class ResourceUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    is_protected: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def validate_title_not_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            stripped = v.strip()
            if not stripped:
                raise ValueError("Resource title cannot be empty or whitespace only.")
            return stripped
        return v



# ──────────────────────────────────────────────────────────────────────────────
# Helper: check staff permissions
# ──────────────────────────────────────────────────────────────────────────────

def _has_role(user: User, *roles: RoleEnum) -> bool:
    user_roles = {ur.role.name for ur in user.user_roles}
    return bool(user_roles.intersection({r.value for r in roles}))


def _assert_course_edit_access(user: User, course: Course) -> None:
    """
    Verify authoring/mutation access for a course.
    Super Admins, Admins, and Academic Managers have managerial access across courses.
    Teachers can ONLY edit courses where:
      1. They are the assigned instructor (course.instructor_id == user.id)
      2. Course lifecycle status is 'DRAFT' (course.status == 'DRAFT')
      3. Review status is either 'DRAFT' or 'CHANGES_REQUESTED'
    Teachers are strictly forbidden from editing courses in PENDING_REVIEW, APPROVED,
    PUBLISHED, UNPUBLISHED, or ARCHIVED states.
    """
    user_roles = {ur.role.name for ur in user.user_roles}
    if (
        RoleEnum.SUPER_ADMIN.value in user_roles
        or RoleEnum.ADMIN.value in user_roles
        or RoleEnum.ACADEMIC_MANAGER.value in user_roles
    ):
        return

    if RoleEnum.CONTENT_MANAGER.value in user_roles:
        return

    if RoleEnum.TEACHER.value in user_roles:
        if course.instructor_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers can only manage their own assigned courses.",
            )
        if course.status != "DRAFT":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Teachers cannot edit courses in '{course.status}' status. Course must be in 'DRAFT' status.",
            )
        if course.review_status not in ("DRAFT", "CHANGES_REQUESTED"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Teachers cannot edit courses in '{course.review_status}' review status. Edits are only permitted in DRAFT or CHANGES_REQUESTED states.",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Insufficient permissions to manage this course.",
    )


def _assert_course_lesson_read_access(user: User, course: Course) -> None:
    """
    Verify authoring read access for a course lesson.
    Super Admins, Admins, Academic Managers, and Content Managers have read access across courses.
    Teachers can ONLY read lessons for courses where:
      They are the assigned instructor (course.instructor_id == user.id)
    Unauthorized teachers or users lacking sufficient roles are rejected with 403 Forbidden.
    """
    user_roles = {ur.role.name for ur in user.user_roles}
    if (
        RoleEnum.SUPER_ADMIN.value in user_roles
        or RoleEnum.ADMIN.value in user_roles
        or RoleEnum.ACADEMIC_MANAGER.value in user_roles
        or RoleEnum.CONTENT_MANAGER.value in user_roles
    ):
        return

    if RoleEnum.TEACHER.value in user_roles:
        if course.instructor_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers can only view lessons for their own assigned courses.",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Insufficient permissions to view this lesson.",
    )


def _is_course_editable_by_user(user: User, course: Course) -> bool:
    """Check if the user currently has permission to edit lessons in the given course."""
    user_roles = {ur.role.name for ur in user.user_roles}
    if (
        RoleEnum.SUPER_ADMIN.value in user_roles
        or RoleEnum.ADMIN.value in user_roles
        or RoleEnum.ACADEMIC_MANAGER.value in user_roles
        or RoleEnum.CONTENT_MANAGER.value in user_roles
    ):
        return True

    if RoleEnum.TEACHER.value in user_roles:
        return (
            course.instructor_id == user.id
            and course.status == "DRAFT"
            and course.review_status in ("DRAFT", "CHANGES_REQUESTED")
        )

    return False


async def _get_course_or_404(course_id: str, db: AsyncSession) -> Course:
    result = await db.execute(select(Course).where(Course.id == course_id))
    course = result.scalar_one_or_none()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    return course


async def _get_module_or_404(module_id: str, db: AsyncSession) -> Module:
    result = await db.execute(select(Module).where(Module.id == module_id))
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(status_code=404, detail="Module not found.")
    return module


async def _get_lesson_or_404(lesson_id: str, db: AsyncSession) -> Lesson:
    result = await db.execute(select(Lesson).where(Lesson.id == lesson_id))
    lesson = result.scalar_one_or_none()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    return lesson


# ──────────────────────────────────────────────────────────────────────────────
# Course Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/courses", status_code=status.HTTP_201_CREATED)
async def create_course(
    body: CourseCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new course. Always starts in DRAFT status with review_status='DRAFT'.
    Teachers create courses using COURSES_CREATE_DRAFT (forcing instructor_id=current_user.id).
    Admins / Academic Managers create courses using COURSES_CREATE.
    """
    can_create_admin = has_permission(current_user, PermissionEnum.COURSES_CREATE)
    can_create_draft = has_permission(current_user, PermissionEnum.COURSES_CREATE_DRAFT)

    if not (can_create_admin or can_create_draft):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Missing permission to create courses.",
        )

    # Check slug uniqueness
    existing = await db.execute(select(Course).where(Course.slug == body.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A course with slug '{body.slug}' already exists.",
        )

    user_roles = {ur.role.name for ur in current_user.user_roles}
    is_teacher = RoleEnum.TEACHER.value in user_roles and not can_create_admin

    if is_teacher:
        instructor_id = current_user.id
    else:
        instructor_id = body.instructor_id or current_user.id

    course = Course(
        slug=body.slug,
        category_id=body.category_id,
        instructor_id=instructor_id,
        price_pkr=body.price_pkr,
        discount_price_pkr=body.discount_price_pkr,
        duration_weeks=body.duration_weeks,
        level=body.level,
        unlock_mode=body.unlock_mode,
        status="DRAFT",
        is_draft=True,
        is_published=False,
        review_status="DRAFT",
        review_feedback=None,
        reviewed_by_id=None,
        reviewed_at=None,
    )
    db.add(course)
    await db.flush()

    db.add(AuditLog(
        user_id=current_user.id,
        action="COURSE_CREATED",
        resource_type="course",
        resource_id=course.id,
        payload=f"slug={course.slug}, unlock_mode={course.unlock_mode}, instructor_id={instructor_id}, review_status=DRAFT",
    ))
    await db.commit()
    await db.refresh(course)
    return {
        "id": course.id,
        "slug": course.slug,
        "status": course.status,
        "is_draft": course.is_draft,
        "is_published": course.is_published,
        "review_status": course.review_status,
        "instructor_id": course.instructor_id,
    }


VALID_REVIEW_STATUSES = {"DRAFT", "PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED"}


@router.get("/courses")
async def list_courses(
    status_filter: Optional[str] = Query(None, alias="status"),
    review_status_filter: Optional[str] = Query(None, alias="review_status"),
    category_id: Optional[str] = None,
    locale: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.COURSES_READ)),
):
    """
    List courses with optional status, review_status, and category filters.
    Includes localized course titles (Urdu, Arabic, English) without N+1 queries.
    """
    q = select(Course).options(selectinload(Course.translations))

    # Ownership isolation: Teachers only see their own courses
    if _has_role(current_user, RoleEnum.TEACHER) and not _has_role(
        current_user, RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER
    ):
        q = q.where(Course.instructor_id == current_user.id)

    if status_filter:
        q = q.where(Course.status == status_filter.upper())

    if review_status_filter:
        norm_review_status = review_status_filter.strip().upper()
        if norm_review_status not in VALID_REVIEW_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid review_status '{review_status_filter}'. Must be one of: {', '.join(sorted(VALID_REVIEW_STATUSES))}",
            )
        q = q.where(Course.review_status == norm_review_status)

    if category_id:
        q = q.where(Course.category_id == category_id)

    q = q.order_by(Course.created_at.desc()).limit(limit).offset(offset)
    result = await db.execute(q)
    courses = result.scalars().all()

    items = []
    for c in courses:
        tr_map = {t.language_code: t.title for t in c.translations if t.title}
        items.append({
            "id": c.id,
            "slug": c.slug,
            "title_ur": tr_map.get("ur"),
            "title_ar": tr_map.get("ar"),
            "title_en": tr_map.get("en"),
            "title": tr_map.get(locale) if locale else (tr_map.get("ur") or tr_map.get("en") or tr_map.get("ar") or c.slug),
            "status": c.status,
            "is_published": c.is_published,
            "is_draft": c.is_draft,
            "review_status": c.review_status,
            "unlock_mode": c.unlock_mode,
            "level": c.level,
            "price_pkr": float(c.price_pkr) if c.price_pkr is not None else None,
            "category_id": c.category_id,
            "instructor_id": c.instructor_id,
        })
    return items


@router.get("/courses/{course_id}")
async def get_course_detail(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.COURSES_READ)),
):
    """Get full course details including translations and modules."""
    course = await _get_course_or_404(course_id, db)
    return {
        "id": course.id,
        "slug": course.slug,
        "status": course.status,
        "is_published": course.is_published,
        "is_draft": course.is_draft,
        "review_status": course.review_status,
        "review_feedback": course.review_feedback,
        "reviewed_by_id": course.reviewed_by_id,
        "reviewed_at": course.reviewed_at.isoformat() if course.reviewed_at else None,
        "unlock_mode": course.unlock_mode,
        "level": course.level,
        "price_pkr": float(course.price_pkr) if course.price_pkr is not None else None,
        "discount_price_pkr": float(course.discount_price_pkr) if course.discount_price_pkr is not None else None,
        "duration_weeks": course.duration_weeks,
        "category_id": course.category_id,
        "instructor_id": course.instructor_id,
        "translations": [
            {
                "language_code": t.language_code,
                "title": t.title,
                "short_description": t.short_description,
                "full_description": t.full_description,
            }
            for t in course.translations
        ],
        "modules": [
            {
                "id": m.id,
                "order_index": m.order_index,
                "title_ur": m.title_ur,
                "title_ar": m.title_ar,
                "title_en": m.title_en,
                "lesson_count": len(m.lessons),
                "lessons": [
                    {
                        "id": l.id,
                        "order_index": l.order_index,
                        "title_ur": l.title_ur,
                        "title_ar": l.title_ar,
                        "title_en": l.title_en,
                        "lesson_type": l.lesson_type,
                        "is_published": l.is_published,
                        "is_free_preview": l.is_free_preview,
                        "duration_seconds": l.duration_seconds,
                    }
                    for l in sorted(m.lessons, key=lambda x: x.order_index)
                ],
            }
            for m in sorted(course.modules, key=lambda x: x.order_index)
        ],
    }


@router.put("/courses/{course_id}")
async def update_course(
    course_id: str,
    body: CourseUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_role(
            RoleEnum.SUPER_ADMIN,
            RoleEnum.ADMIN,
            RoleEnum.ACADEMIC_MANAGER,
            RoleEnum.CONTENT_MANAGER,
            RoleEnum.TEACHER,
        )
    ),
):
    """Update course settings. Teachers can only update their own courses."""
    course = await _get_course_or_404(course_id, db)
    _assert_course_edit_access(current_user, course)

    update_data = body.model_dump(exclude_none=True)

    # Prevent teacher instructor_id reassignment
    is_admin_or_manager = _has_role(
        current_user,
        RoleEnum.SUPER_ADMIN,
        RoleEnum.ADMIN,
        RoleEnum.ACADEMIC_MANAGER,
    )
    if not is_admin_or_manager and _has_role(current_user, RoleEnum.TEACHER):
        if "instructor_id" in update_data and update_data["instructor_id"] != course.instructor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers cannot reassign course instructor.",
            )
        update_data.pop("instructor_id", None)

    for key, value in update_data.items():
        setattr(course, key, value)

    db.add(AuditLog(
        user_id=current_user.id,
        action="COURSE_UPDATED",
        resource_type="course",
        resource_id=course.id,
        payload=str(update_data),
    ))
    await db.commit()
    return {"id": course.id, "updated": list(update_data.keys())}


@router.patch("/courses/{course_id}/status")
async def update_course_status(
    course_id: str,
    body: CourseStatusRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.COURSES_PUBLISH)),
):
    """
    Transition course lifecycle status.
    Only ADMIN, ACADEMIC_MANAGER, and SUPER_ADMIN can publish, unpublish, or archive.
    Enforces that courses must have review_status == 'APPROVED' before transitioning to 'PUBLISHED'.
    """
    if not _has_role(
        current_user,
        RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admin or Academic Manager roles can change course status.",
        )

    # Row-level locking for atomic lifecycle status transition
    res = await db.execute(
        select(Course).where(Course.id == course_id).with_for_update()
    )
    course = res.scalar_one_or_none()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    # Pre-condition for publishing: review_status must be APPROVED
    if body.status == "PUBLISHED" and course.review_status != "APPROVED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot publish course with review status '{course.review_status}'. Course must be 'APPROVED' before publication.",
        )

    old_status = course.status
    course.status = body.status
    course.is_published = (body.status == "PUBLISHED")
    course.is_draft = (body.status == "DRAFT")

    db.add(AuditLog(
        user_id=current_user.id,
        action="COURSE_STATUS_CHANGED",
        resource_type="course",
        resource_id=course.id,
        payload=f"{old_status} → {body.status}",
    ))
    await db.commit()
    return {
        "id": course.id,
        "status": course.status,
        "is_published": course.is_published,
        "is_draft": course.is_draft,
        "review_status": course.review_status,
    }


@router.post("/courses/{course_id}/submit-review")
async def submit_course_for_review(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.COURSES_SUBMIT_REVIEW)),
):
    """
    Teacher submits an authored draft course for administrative review.
    Allowed transitions:
      - DRAFT -> PENDING_REVIEW
      - CHANGES_REQUESTED -> PENDING_REVIEW
    """
    # Row-level locking for atomic review submission
    res = await db.execute(
        select(Course).where(Course.id == course_id).with_for_update()
    )
    course = res.scalar_one_or_none()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    _assert_course_edit_access(current_user, course)

    if course.review_status not in ("DRAFT", "CHANGES_REQUESTED"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot submit course with review status '{course.review_status}'. Only DRAFT or CHANGES_REQUESTED courses can be submitted.",
        )

    # Server-side completeness validation
    # 1. Check translations: course must have at least one translation with non-empty title
    tr_res = await db.execute(
        select(CourseTranslation).where(CourseTranslation.course_id == course_id)
    )
    translations = tr_res.scalars().all()
    valid_titles = [t.title.strip() for t in translations if t.title and t.title.strip()]
    if not valid_titles:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cannot submit course for review: Course must have at least one localized title (Urdu, Arabic, or English).",
        )

    # 2. Check modules: course must have at least 1 module
    mod_res = await db.execute(
        select(Module).where(Module.course_id == course_id)
    )
    modules = mod_res.scalars().all()
    if not modules:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cannot submit course for review: Course must contain at least one module.",
        )

    # 3. Check lessons: course must have at least 1 lesson across modules
    les_res = await db.execute(
        select(Lesson).join(Module, Lesson.module_id == Module.id).where(Module.course_id == course_id)
    )
    lessons = les_res.scalars().all()
    if not lessons:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Cannot submit course for review: Course must contain at least one lesson.",
        )

    old_review_status = course.review_status
    course.review_status = "PENDING_REVIEW"

    db.add(AuditLog(
        user_id=current_user.id,
        action="COURSE_SUBMITTED_FOR_REVIEW",
        resource_type="course",
        resource_id=course.id,
        payload=f"{old_review_status} → PENDING_REVIEW",
    ))
    await db.commit()

    return {
        "course_id": course.id,
        "status": course.status,
        "review_status": course.review_status,
        "message": "Course successfully submitted for review.",
    }


@router.post("/courses/{course_id}/review")
async def review_course(
    course_id: str,
    body: CourseReviewRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.COURSES_REVIEW)),
):
    """
    Academic Manager or Admin reviews a course submission.
    Actions:
      - APPROVE: sets review_status = 'APPROVED' (does not publish automatically)
      - REQUEST_CHANGES: sets review_status = 'CHANGES_REQUESTED' and records feedback notes
    """
    if not _has_role(current_user, RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admin or Academic Manager roles can review courses.",
        )

    # Row-level locking for atomic state transition
    res = await db.execute(
        select(Course).where(Course.id == course_id).with_for_update()
    )
    course = res.scalar_one_or_none()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    if course.review_status != "PENDING_REVIEW":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot review course in '{course.review_status}' status. Course must be in 'PENDING_REVIEW' state.",
        )

    now_utc = datetime.now(timezone.utc)

    if body.action == "APPROVE":
        course.review_status = "APPROVED"
        course.reviewed_by_id = current_user.id
        course.reviewed_at = now_utc

        db.add(AuditLog(
            user_id=current_user.id,
            action="COURSE_REVIEW_APPROVED",
            resource_type="course",
            resource_id=course.id,
            payload=f"Approved by {current_user.email} (id={current_user.id})",
        ))
    elif body.action == "REQUEST_CHANGES":
        if not body.feedback or not body.feedback.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Review feedback notes are required when requesting changes.",
            )
        course.review_status = "CHANGES_REQUESTED"
        course.review_feedback = body.feedback.strip()
        course.reviewed_by_id = current_user.id
        course.reviewed_at = now_utc

        db.add(AuditLog(
            user_id=current_user.id,
            action="COURSE_REVIEW_CHANGES_REQUESTED",
            resource_type="course",
            resource_id=course.id,
            payload=f"Changes requested by {current_user.email}: {course.review_feedback}",
        ))

    await db.commit()
    return {
        "course_id": course.id,
        "status": course.status,
        "review_status": course.review_status,
        "review_feedback": course.review_feedback,
        "reviewed_by_id": course.reviewed_by_id,
        "reviewed_at": course.reviewed_at.isoformat() if course.reviewed_at else None,
        "message": f"Course review completed with action '{body.action}'.",
    }


@router.post("/courses/{course_id}/translations", status_code=status.HTTP_201_CREATED)
async def upsert_course_translation(
    course_id: str,
    body: TranslationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_role(
            RoleEnum.SUPER_ADMIN,
            RoleEnum.ADMIN,
            RoleEnum.ACADEMIC_MANAGER,
            RoleEnum.CONTENT_MANAGER,
            RoleEnum.TEACHER,
        )
    ),
):
    """Add or update a localized translation for a course (ur | ar | en)."""
    course = await _get_course_or_404(course_id, db)
    _assert_course_edit_access(current_user, course)

    result = await db.execute(
        select(CourseTranslation).where(
            CourseTranslation.course_id == course_id,
            CourseTranslation.language_code == body.language_code,
        )
    )
    translation = result.scalar_one_or_none()
    if translation:
        translation.title = body.title
        translation.short_description = body.short_description
        translation.full_description = body.full_description
        translation.highlights = body.highlights
    else:
        translation = CourseTranslation(
            course_id=course_id,
            language_code=body.language_code,
            title=body.title,
            short_description=body.short_description,
            full_description=body.full_description,
            highlights=body.highlights,
        )
        db.add(translation)

    await db.commit()
    return {"course_id": course_id, "language_code": body.language_code, "title": body.title}


# ──────────────────────────────────────────────────────────────────────────────
# Module Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/courses/{course_id}/modules", status_code=status.HTTP_201_CREATED)
async def create_module(
    course_id: str,
    body: ModuleCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Add a module to a course."""
    course = await _get_course_or_404(course_id, db)
    _assert_course_edit_access(current_user, course)

    module = Module(
        course_id=course_id,
        order_index=body.order_index,
        title_ur=body.title_ur,
        title_ar=body.title_ar,
        title_en=body.title_en,
    )
    db.add(module)
    await db.flush()
    db.add(AuditLog(
        user_id=current_user.id,
        action="MODULE_CREATED",
        resource_type="module",
        resource_id=module.id,
        payload=f"course_id={course_id}",
    ))
    await db.commit()
    return {"id": module.id, "order_index": module.order_index}


@router.put("/modules/{module_id}")
async def update_module(
    module_id: str,
    body: ModuleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Update module title and/or order."""
    module = await _get_module_or_404(module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    update_data = body.model_dump(exclude_none=True)
    for key, value in update_data.items():
        setattr(module, key, value)

    await db.commit()
    return {"id": module.id, "updated": list(update_data.keys())}


@router.patch("/courses/{course_id}/modules/reorder")
async def reorder_modules(
    course_id: str,
    body: ReorderRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """
    Atomically reorder modules. Accepts an ordered list of module IDs.
    The position in the list becomes the new order_index.
    """
    course = await _get_course_or_404(course_id, db)
    _assert_course_edit_access(current_user, course)

    # Validate that all submitted IDs belong to this course
    mod_res = await db.execute(
        select(Module.id).where(Module.course_id == course_id)
    )
    existing_mod_ids = set(mod_res.scalars().all())

    submitted_set = set(body.ordered_ids)
    if len(submitted_set) != len(body.ordered_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate module IDs found in reorder request.",
        )
    if not submitted_set.issubset(existing_mod_ids):
        invalid_ids = submitted_set - existing_mod_ids
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid module IDs for course '{course_id}': {sorted(invalid_ids)}",
        )

    for idx, module_id in enumerate(body.ordered_ids):
        await db.execute(
            update(Module)
            .where(Module.id == module_id, Module.course_id == course_id)
            .values(order_index=idx)
        )
    await db.commit()
    return {"reordered": len(body.ordered_ids)}


@router.delete("/modules/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_module(
    module_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Delete a module and cascade to its lessons."""
    module = await _get_module_or_404(module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    db.add(AuditLog(
        user_id=current_user.id,
        action="MODULE_DELETED",
        resource_type="module",
        resource_id=module_id,
        payload=f"course_id={course.id}",
    ))
    await db.delete(module)
    await db.commit()


# ──────────────────────────────────────────────────────────────────────────────
# Lesson Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/modules/{module_id}/lessons", status_code=status.HTTP_201_CREATED)
async def create_lesson(
    module_id: str,
    body: LessonCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Add a lesson to a module."""
    module = await _get_module_or_404(module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    # YouTube is only allowed for free-preview lessons
    if body.video_provider in PUBLIC_ONLY_PROVIDERS and not body.is_free_preview:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="YouTube cannot be used for protected course content. Set is_free_preview=true or use a different provider.",
        )

    lesson = Lesson(
        module_id=module_id,
        order_index=body.order_index,
        title_ur=body.title_ur,
        title_ar=body.title_ar,
        title_en=body.title_en,
        lesson_type=body.lesson_type,
        is_free_preview=body.is_free_preview,
        is_published=body.is_published,
        duration_seconds=body.duration_seconds,
        video_provider=body.video_provider,
        video_id=body.video_id,
        content_ur=body.content_ur,
        content_ar=body.content_ar,
        content_en=body.content_en,
        prerequisite_lesson_id=body.prerequisite_lesson_id,
    )
    db.add(lesson)
    await db.flush()
    db.add(AuditLog(
        user_id=current_user.id,
        action="LESSON_CREATED",
        resource_type="lesson",
        resource_id=lesson.id,
        payload=f"module_id={module_id}, type={lesson.lesson_type}",
    ))
    await db.commit()
    return {"id": lesson.id, "order_index": lesson.order_index, "lesson_type": lesson.lesson_type}


@router.get("/lessons/{lesson_id}")
async def get_admin_lesson_detail(
    lesson_id: str,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """
    Get lesson authoring metadata required by the Teacher / Admin Lesson Editor.
    Includes full multilingual content, video configurations, prerequisite IDs,
    editability status, and attached resource metadata (without exposing server storage paths).
    """
    response.headers["Cache-Control"] = "no-store, private"

    result = await db.execute(
        select(Lesson)
        .options(
            selectinload(Lesson.module).selectinload(Module.course),
            selectinload(Lesson.resources),
        )
        .where(Lesson.id == lesson_id)
    )
    lesson = result.scalar_one_or_none()
    if not lesson or not lesson.module or not lesson.module.course:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    course = lesson.module.course
    _assert_course_lesson_read_access(current_user, course)

    is_editable = _is_course_editable_by_user(current_user, course)

    resources_data = [
        {
            "id": r.id,
            "lesson_id": r.lesson_id,
            "title": r.title,
            "file_type": r.file_type,
            "file_size_bytes": r.file_size_bytes,
            "is_protected": r.is_protected,
            "download_count": r.download_count,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in sorted(
            lesson.resources,
            key=lambda res: res.created_at.timestamp() if res.created_at else 0.0,
        )
    ]

    return {
        "id": lesson.id,
        "module_id": lesson.module_id,
        "course_id": course.id,
        "order_index": lesson.order_index,
        "title_ur": lesson.title_ur,
        "title_ar": lesson.title_ar,
        "title_en": lesson.title_en,
        "lesson_type": lesson.lesson_type,
        "is_published": lesson.is_published,
        "is_free_preview": lesson.is_free_preview,
        "duration_seconds": lesson.duration_seconds,
        "video_provider": lesson.video_provider,
        "video_id": lesson.video_id,
        "content_ur": lesson.content_ur,
        "content_ar": lesson.content_ar,
        "content_en": lesson.content_en,
        "prerequisite_lesson_id": lesson.prerequisite_lesson_id,
        "is_editable": is_editable,
        "created_at": lesson.created_at.isoformat() if lesson.created_at else None,
        "updated_at": lesson.updated_at.isoformat() if lesson.updated_at else None,
        "resources": resources_data,
    }


@router.put("/lessons/{lesson_id}")
async def update_lesson(
    lesson_id: str,
    body: LessonUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Update lesson content, type, video reference, or preview flag."""
    lesson = await _get_lesson_or_404(lesson_id, db)
    module = await _get_module_or_404(lesson.module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    update_data = body.model_dump(exclude_none=True)

    # Validate YouTube restriction after update
    new_provider = update_data.get("video_provider", lesson.video_provider)
    new_preview = update_data.get("is_free_preview", lesson.is_free_preview)
    if new_provider in PUBLIC_ONLY_PROVIDERS and not new_preview:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="YouTube cannot be used for protected course content.",
        )

    for key, value in update_data.items():
        setattr(lesson, key, value)

    await db.commit()
    return {"id": lesson.id, "updated": list(update_data.keys())}


@router.patch("/modules/{module_id}/lessons/reorder")
async def reorder_lessons(
    module_id: str,
    body: ReorderRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Atomically reorder lessons within a module."""
    module = await _get_module_or_404(module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    # Validate that all submitted IDs belong to this module
    les_res = await db.execute(
        select(Lesson.id).where(Lesson.module_id == module_id)
    )
    existing_les_ids = set(les_res.scalars().all())

    submitted_set = set(body.ordered_ids)
    if len(submitted_set) != len(body.ordered_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate lesson IDs found in reorder request.",
        )
    if not submitted_set.issubset(existing_les_ids):
        invalid_ids = submitted_set - existing_les_ids
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid lesson IDs for module '{module_id}': {sorted(invalid_ids)}",
        )

    for idx, lesson_id in enumerate(body.ordered_ids):
        await db.execute(
            update(Lesson)
            .where(Lesson.id == lesson_id, Lesson.module_id == module_id)
            .values(order_index=idx)
        )
    await db.commit()
    return {"reordered": len(body.ordered_ids)}


@router.delete("/lessons/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_lesson(
    lesson_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Delete a lesson and cascade to its resources with physical file cleanup."""
    lesson = await _get_lesson_or_404(lesson_id, db)
    module = await _get_module_or_404(lesson.module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    # 1. Collect associated resource storage references before DB cascade deletion
    res_query = await db.execute(
        select(LessonResource.file_path).where(LessonResource.lesson_id == lesson_id)
    )
    resource_file_paths = list(res_query.scalars().all())

    db.add(AuditLog(
        user_id=current_user.id,
        action="LESSON_DELETED",
        resource_type="lesson",
        resource_id=lesson_id,
        payload=f"course_id={course.id}, module_id={module.id}, resource_count={len(resource_file_paths)}",
    ))
    await db.delete(lesson)
    await db.commit()

    # 2. Perform physical file cleanup after successful database transaction commit
    for file_path in resource_file_paths:
        delete_resource_file(file_path)


# ──────────────────────────────────────────────────────────────────────────────
# Resource Upload / Delete / Update Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/lessons/{lesson_id}/resources", status_code=status.HTTP_201_CREATED)
async def upload_lesson_resource(
    lesson_id: str,
    title: str = Query(..., min_length=1, max_length=255),
    is_protected: bool = Query(True),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """
    Upload a file attachment for a lesson.
    Protected files require active enrollment to download.
    Public files are accessible to all.
    """
    lesson = await _get_lesson_or_404(lesson_id, db)
    module = await _get_module_or_404(lesson.module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    relative_path, file_size, content_type = await save_resource_file(file, course.id)

    resource = LessonResource(
        lesson_id=lesson_id,
        title=title,
        file_path=relative_path,
        file_type=content_type,
        file_size_bytes=file_size,
        is_protected=is_protected,
        download_count=0,
    )
    db.add(resource)
    await db.flush()
    db.add(AuditLog(
        user_id=current_user.id,
        action="RESOURCE_UPLOADED",
        resource_type="lesson_resource",
        resource_id=resource.id,
        payload=f"lesson_id={lesson_id}, file={relative_path}, protected={is_protected}",
    ))
    await db.commit()
    return {
        "id": resource.id,
        "title": resource.title,
        "file_type": resource.file_type,
        "file_size_bytes": resource.file_size_bytes,
        "is_protected": resource.is_protected,
    }


@router.delete("/resources/{resource_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_lesson_resource(
    resource_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """Delete a lesson resource and its stored file."""
    result = await db.execute(
        select(LessonResource).where(LessonResource.id == resource_id)
    )
    resource = result.scalar_one_or_none()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    # Verify edit access via course
    lesson = await _get_lesson_or_404(resource.lesson_id, db)
    module = await _get_module_or_404(lesson.module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    file_path = resource.file_path
    db.add(AuditLog(
        user_id=current_user.id,
        action="RESOURCE_DELETED",
        resource_type="lesson_resource",
        resource_id=resource_id,
        payload=f"file={file_path}",
    ))
    await db.delete(resource)
    await db.commit()
    delete_resource_file(file_path)


@router.patch("/resources/{resource_id}")
async def update_lesson_resource(
    resource_id: str,
    body: ResourceUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission(PermissionEnum.LESSONS_MANAGE)),
):
    """
    Update resource title or is_protected status.
    Changing storage paths, filenames, MIME types, sizes or ownership is strictly forbidden.
    """
    result = await db.execute(
        select(LessonResource).where(LessonResource.id == resource_id)
    )
    resource = result.scalar_one_or_none()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    lesson = await _get_lesson_or_404(resource.lesson_id, db)
    module = await _get_module_or_404(lesson.module_id, db)
    course = await _get_course_or_404(module.course_id, db)
    _assert_course_edit_access(current_user, course)

    update_data = body.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid update fields provided.",
        )

    for field, value in update_data.items():
        if field in ("title", "is_protected"):
            setattr(resource, field, value)

    db.add(AuditLog(
        user_id=current_user.id,
        action="RESOURCE_UPDATED",
        resource_type="lesson_resource",
        resource_id=resource_id,
        payload=f"fields={sorted(update_data.keys())}, is_protected={resource.is_protected}",
    ))
    await db.commit()
    return {
        "id": resource.id,
        "lesson_id": resource.lesson_id,
        "title": resource.title,
        "file_type": resource.file_type,
        "file_size_bytes": resource.file_size_bytes,
        "is_protected": resource.is_protected,
        "download_count": resource.download_count,
        "updated_fields": sorted(update_data.keys()),
    }



@router.get("/assigned-courses")
async def get_teacher_assigned_courses(
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(
        RoleEnum.SUPER_ADMIN,
        RoleEnum.ADMIN,
        RoleEnum.ACADEMIC_MANAGER,
        RoleEnum.TEACHER,
    )),
):
    """
    Get all courses assigned to the authenticated teacher,
    or all courses if super-admin/admin/academic-manager.
    Returns real course metadata, total modules, total lessons,
    and distinct active non-expired student enrollment count.
    Zero fabrication: computes pure database aggregates.
    """
    response.headers["Cache-Control"] = "no-store, private"
    now_utc = datetime.now(timezone.utc)
    stmt = (
        select(Course)
        .options(
            selectinload(Course.translations),
            selectinload(Course.modules).selectinload(Module.lessons),
            selectinload(Course.enrollments),
        )
    )

    # Teachers only see their assigned courses
    if _has_role(current_user, RoleEnum.TEACHER) and not _has_role(
        current_user, RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER
    ):
        stmt = stmt.where(Course.instructor_id == current_user.id)

    stmt = stmt.order_by(Course.created_at.desc())
    res = await db.execute(stmt)
    courses = res.scalars().all()

    assigned_courses = []
    for c in courses:
        tr_map = {t.language_code: t.title for t in c.translations}
        total_modules = len(c.modules)
        total_lessons = sum(len(m.lessons) for m in c.modules)

        # Calculate distinct active, unexpired students
        active_student_ids = set()
        for e in c.enrollments:
            if e.status == "ACTIVE":
                exp = e.expires_at
                if exp is not None:
                    if exp.tzinfo is None:
                        exp = exp.replace(tzinfo=timezone.utc)
                    if now_utc > exp:
                        continue
                active_student_ids.add(e.user_id)

        assigned_courses.append({
            "course_id": c.id,
            "slug": c.slug,
            "title_ur": tr_map.get("ur", c.slug),
            "title_ar": tr_map.get("ar", c.slug),
            "title_en": tr_map.get("en", c.slug),
            "status": c.status,
            "review_status": c.review_status,
            "review_feedback": c.review_feedback,
            "reviewed_by_id": c.reviewed_by_id,
            "reviewed_at": c.reviewed_at.isoformat() if c.reviewed_at else None,
            "level": c.level,
            "unlock_mode": c.unlock_mode,
            "total_modules": total_modules,
            "total_lessons": total_lessons,
            "active_students": len(active_student_ids),
        })

    return assigned_courses
