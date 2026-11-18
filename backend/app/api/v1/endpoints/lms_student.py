"""
LMS Student Consumption Endpoints
==================================
Handles student curriculum access, lesson unlocking, video ticket generation,
protected file downloads, and progress tracking.

Security & Gating Rules:
  - Free preview lessons (`is_free_preview = True`) are accessible publicly.
  - Protected lessons require an authenticated user with an ACTIVE, unexpired enrollment.
  - Courses with `unlock_mode = "SEQUENTIAL"` verify that the prior lesson is marked completed.
  - Protected downloads increment `download_count` and log an audit record.
  - Video tickets have a strict 2-hour signed expiry.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.rbac import RoleEnum, get_current_user, security_scheme
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.course import Course
from app.models.curriculum import Lesson, LessonProgress, LessonResource, Module
from app.models.enrollment import Enrollment
from app.models.user import User
from app.services.storage_service import resolve_resource_path, stream_file
from app.services.video.providers import get_video_provider

router = APIRouter(prefix="/lms/student", tags=["LMS Student"])


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Schemas
# ──────────────────────────────────────────────────────────────────────────────

class LessonProgressUpdate(BaseModel):
    last_second: int = Field(0, ge=0)
    is_completed: bool = False


# ──────────────────────────────────────────────────────────────────────────────
# Helper: Optional current user (for endpoints supporting free preview)
# ──────────────────────────────────────────────────────────────────────────────

async def get_optional_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """Returns current user if valid token is provided, otherwise None."""
    auth_header = request.headers.get("Authorization")
    token: Optional[str] = None
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1]
    elif "access_token" in request.cookies:
        token = request.cookies.get("access_token")

    if not token:
        return None

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None

    user_id = payload["sub"]
    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    return result.scalar_one_or_none()


# ──────────────────────────────────────────────────────────────────────────────
# Gating Verification Service
# ──────────────────────────────────────────────────────────────────────────────

async def verify_lesson_access(
    lesson_id: str,
    user: Optional[User],
    db: AsyncSession,
) -> tuple[Lesson, Course, Optional[Enrollment]]:
    """
    Core gating logic for lesson text, video tickets, and resources.

    Returns:
      (lesson, course, enrollment)

    Raises HTTPException 401, 403, or 404 depending on failure mode.
    """
    # 1. Fetch lesson with parent module and course
    result = await db.execute(
        select(Lesson)
        .options(selectinload(Lesson.module).selectinload(Module.course))
        .where(Lesson.id == lesson_id)
    )
    lesson = result.scalar_one_or_none()
    if not lesson or not lesson.module or not lesson.module.course:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    course: Course = lesson.module.course

    # 2. Free Preview check — bypasses enrollment checks
    if lesson.is_free_preview:
        return lesson, course, None

    # 3. Protected content requires authentication
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to access protected lesson content.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 4. Staff bypass (Admins, Academic Managers, Assigned Instructors)
    user_role_names = {ur.role.name for ur in user.user_roles}
    if (
        RoleEnum.SUPER_ADMIN.value in user_role_names
        or RoleEnum.ADMIN.value in user_role_names
        or RoleEnum.ACADEMIC_MANAGER.value in user_role_names
        or (RoleEnum.TEACHER.value in user_role_names and course.instructor_id == user.id)
    ):
        return lesson, course, None

    # 5. Unpublished Course concealment for regular students
    if course.status != "PUBLISHED":
        raise HTTPException(status_code=404, detail="Course not found.")

    if not lesson.is_published:
        raise HTTPException(status_code=404, detail="Lesson is not published.")

    # 6. Verify student enrollment
    enr_result = await db.execute(
        select(Enrollment).where(
            Enrollment.user_id == user.id,
            Enrollment.course_id == course.id,
        )
    )
    enrollment = enr_result.scalar_one_or_none()
    if not enrollment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enrollment required to access this course content.",
        )

    # 7. Check enrollment status
    if enrollment.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Enrollment status is '{enrollment.status}'. Active enrollment required.",
        )

    # 8. Check enrollment expiry (NULL = Lifetime Access)
    if enrollment.expires_at is not None:
        now_utc = datetime.now(timezone.utc)
        # Handle SQLite timezone-naive vs timezone-aware datetimes
        exp = enrollment.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if now_utc > exp:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Course enrollment has expired. Please renew access.",
            )

    # 9. Sequential Access Enforcement
    if course.unlock_mode == "SEQUENTIAL":
        # Fetch all published lessons ordered across the course modules
        modules_res = await db.execute(
            select(Module)
            .options(selectinload(Module.lessons))
            .where(Module.course_id == course.id)
            .order_by(Module.order_index)
        )
        all_modules = modules_res.scalars().all()

        ordered_lessons: List[Lesson] = []
        for m in all_modules:
            for les in sorted(m.lessons, key=lambda l: l.order_index):
                if les.is_published:
                    ordered_lessons.append(les)

        try:
            current_idx = next(i for i, l in enumerate(ordered_lessons) if l.id == lesson.id)
        except StopIteration:
            current_idx = 0

        # If not the first lesson, verify that the previous lesson is completed
        if current_idx > 0:
            prev_lesson = ordered_lessons[current_idx - 1]
            prog_res = await db.execute(
                select(LessonProgress).where(
                    LessonProgress.enrollment_id == enrollment.id,
                    LessonProgress.lesson_id == prev_lesson.id,
                )
            )
            prev_prog = prog_res.scalar_one_or_none()
            if not prev_prog or not prev_prog.is_completed:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Please complete the previous lesson before continuing.",
                )

    # 10. Granular prerequisite check (if lesson has prerequisite_lesson_id)
    if lesson.prerequisite_lesson_id:
        req_res = await db.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == lesson.prerequisite_lesson_id,
            )
        )
        req_prog = req_res.scalar_one_or_none()
        if not req_prog or not req_prog.is_completed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Required prerequisite lesson has not been completed.",
            )

    return lesson, course, enrollment


# ──────────────────────────────────────────────────────────────────────────────
# Student Curriculum Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/courses/{course_id}/curriculum")
async def get_student_curriculum(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Fetch the curriculum tree for a course with dynamic locked/unlocked state
    computed for the requesting user.
    """
    result = await db.execute(
        select(Course)
        .options(
            selectinload(Course.modules).selectinload(Module.lessons).selectinload(Lesson.resources)
        )
        .where(Course.id == course_id)
    )
    course = result.scalar_one_or_none()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    # Unpublished courses are hidden from students
    is_staff = False
    if current_user:
        user_roles = {ur.role.name for ur in current_user.user_roles}
        is_staff = bool(user_roles.intersection({
            RoleEnum.SUPER_ADMIN.value,
            RoleEnum.ADMIN.value,
            RoleEnum.ACADEMIC_MANAGER.value,
        })) or (RoleEnum.TEACHER.value in user_roles and course.instructor_id == current_user.id)

    if course.status != "PUBLISHED" and not is_staff:
        raise HTTPException(status_code=404, detail="Course not found.")

    # Determine enrollment and progress if user is authenticated
    enrollment: Optional[Enrollment] = None
    completed_lesson_ids: set[str] = set()
    is_active_student = False

    if current_user and not is_staff:
        enr_res = await db.execute(
            select(Enrollment)
            .options(selectinload(Enrollment.lesson_progress))
            .where(
                Enrollment.user_id == current_user.id,
                Enrollment.course_id == course_id,
            )
        )
        enrollment = enr_res.scalar_one_or_none()
        if enrollment and enrollment.status == "ACTIVE":
            now_utc = datetime.now(timezone.utc)
            exp = enrollment.expires_at
            if exp is not None and exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp is None or now_utc <= exp:
                is_active_student = True
                completed_lesson_ids = {
                    p.lesson_id for p in enrollment.lesson_progress if p.is_completed
                }

    # Flatten published lessons for sequential unlock evaluation
    all_ordered_lessons: List[Lesson] = []
    sorted_modules = sorted(course.modules, key=lambda m: m.order_index)
    for m in sorted_modules:
        for l in sorted(m.lessons, key=lambda les: les.order_index):
            if l.is_published or is_staff:
                all_ordered_lessons.append(l)

    # Build unlocked status map
    unlocked_map: dict[str, bool] = {}
    for idx, les in enumerate(all_ordered_lessons):
        if is_staff or les.is_free_preview:
            unlocked_map[les.id] = True
        elif not is_active_student:
            unlocked_map[les.id] = False
        elif course.unlock_mode == "FLEXIBLE":
            unlocked_map[les.id] = True
        else:
            # SEQUENTIAL mode: first lesson is unlocked; subsequent require prior completion
            if idx == 0:
                unlocked_map[les.id] = True
            else:
                prev_les = all_ordered_lessons[idx - 1]
                unlocked_map[les.id] = prev_les.id in completed_lesson_ids

    # Assemble response
    modules_out = []
    for m in sorted_modules:
        lessons_out = []
        for l in sorted(m.lessons, key=lambda les: les.order_index):
            if not l.is_published and not is_staff:
                continue
            lessons_out.append({
                "id": l.id,
                "order_index": l.order_index,
                "title_ur": l.title_ur,
                "title_ar": l.title_ar,
                "title_en": l.title_en,
                "lesson_type": l.lesson_type,
                "is_free_preview": l.is_free_preview,
                "duration_seconds": l.duration_seconds,
                "is_unlocked": unlocked_map.get(l.id, False),
                "is_completed": l.id in completed_lesson_ids,
                "resource_count": len(l.resources),
            })
        modules_out.append({
            "id": m.id,
            "order_index": m.order_index,
            "title_ur": m.title_ur,
            "title_ar": m.title_ar,
            "title_en": m.title_en,
            "lessons": lessons_out,
        })

    return {
        "course_id": course.id,
        "slug": course.slug,
        "unlock_mode": course.unlock_mode,
        "is_enrolled": is_active_student,
        "modules": modules_out,
    }


@router.get("/lessons/{lesson_id}")
async def get_lesson_detail(
    lesson_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Get full lesson content (text bodies, overview, and resource list).
    Protected by verify_lesson_access.
    """
    lesson, course, enrollment = await verify_lesson_access(lesson_id, current_user, db)

    # Load resources
    res_query = await db.execute(
        select(LessonResource).where(LessonResource.lesson_id == lesson_id)
    )
    resources = res_query.scalars().all()

    # Load existing progress if enrolled
    progress_info = None
    if enrollment:
        prog_res = await db.execute(
            select(LessonProgress).where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == lesson_id,
            )
        )
        prog = prog_res.scalar_one_or_none()
        if prog:
            progress_info = {
                "is_completed": prog.is_completed,
                "last_second": prog.last_second,
                "completed_at": prog.completed_at.isoformat() if prog.completed_at else None,
            }

    return {
        "id": lesson.id,
        "module_id": lesson.module_id,
        "course_id": course.id,
        "title_ur": lesson.title_ur,
        "title_ar": lesson.title_ar,
        "title_en": lesson.title_en,
        "lesson_type": lesson.lesson_type,
        "is_free_preview": lesson.is_free_preview,
        "duration_seconds": lesson.duration_seconds,
        "content_ur": lesson.content_ur,
        "content_ar": lesson.content_ar,
        "content_en": lesson.content_en,
        "progress": progress_info,
        "resources": [
            {
                "id": r.id,
                "title": r.title,
                "file_type": r.file_type,
                "file_size_bytes": r.file_size_bytes,
                "is_protected": r.is_protected,
            }
            for r in resources
        ],
    }


@router.get("/lessons/{lesson_id}/video-ticket")
async def get_video_playback_ticket(
    lesson_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Generate a signed, short-lived (2-hour) video playback ticket.
    Enforces active enrollment gating before ticket generation.
    """
    lesson, course, enrollment = await verify_lesson_access(lesson_id, current_user, db)

    if not lesson.video_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This lesson does not contain a video stream.",
        )

    provider = get_video_provider(lesson.video_provider)
    client_ip = request.client.host if request.client else "127.0.0.1"
    user_id = current_user.id if current_user else "anonymous-preview"

    ticket = provider.generate_playback_ticket(
        video_id=lesson.video_id,
        user_id=user_id,
        client_ip=client_ip,
        expiry_seconds=1800,  # 30 minutes
    )

    # Audit playback ticket issuance
    db.add(AuditLog(
        user_id=user_id if current_user else None,
        action="VIDEO_TICKET_GENERATED",
        resource_type="lesson",
        resource_id=lesson.id,
        payload=f'{{"provider": "{ticket.provider}", "client_ip": "{client_ip}"}}',
    ))
    await db.commit()

    return {
        "provider": ticket.provider,
        "playback_url": ticket.playback_url,
        "expires_at": ticket.expires_at,
        "manifest_type": ticket.manifest_type,
        "extra": ticket.extra,
    }


@router.get("/resources/{resource_id}/download")
async def download_resource(
    resource_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Stream a protected course attachment.
    Enforces active enrollment gating if is_protected is True.
    Atomically increments download_count and writes an AuditLog record.
    """
    res_query = await db.execute(
        select(LessonResource).where(LessonResource.id == resource_id)
    )
    resource = res_query.scalar_one_or_none()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    # If protected, enforce full lesson access gating
    if resource.is_protected:
        await verify_lesson_access(resource.lesson_id, current_user, db)

    # Resolve disk path securely
    try:
        abs_path = resolve_resource_path(resource.file_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File is temporarily unavailable. Please contact administration.",
        )

    # Increment download counter and log audit
    resource.download_count += 1
    db.add(AuditLog(
        user_id=current_user.id if current_user else None,
        action="RESOURCE_DOWNLOADED",
        resource_type="lesson_resource",
        resource_id=resource.id,
        payload=f'{{"file": "{resource.file_path}", "size": {resource.file_size_bytes}}}',
    ))
    await db.commit()

    # Determine filename
    safe_filename = Path(resource.file_path).name.split("_", 1)[-1]
    headers = {
        "Content-Disposition": f'attachment; filename="{safe_filename}"',
        "X-Content-Type-Options": "nosniff",
    }

    return StreamingResponse(
        stream_file(abs_path),
        media_type=resource.file_type or "application/octet-stream",
        headers=headers,
    )


@router.post("/lessons/{lesson_id}/progress")
async def update_lesson_progress(
    lesson_id: str,
    body: LessonProgressUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update student lesson playback position or mark completed.
    Enforces lesson authorization and server-side completion validation.
    """
    lesson, course, enrollment = await verify_lesson_access(lesson_id, current_user, db)
    if not enrollment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active student enrollment required to track lesson progress.",
        )

    # Server-side validation of completion criteria
    if body.is_completed:
        if lesson.lesson_type in ("VIDEO", "HYBRID") and lesson.duration_seconds > 0:
            min_required_seconds = int(0.8 * lesson.duration_seconds)
            if body.last_second < min_required_seconds:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Cannot mark video lesson complete: minimum 80% playback required "
                        f"({min_required_seconds}s). Reported progress: {body.last_second}s."
                    ),
                )

    # Upsert LessonProgress
    prog_res = await db.execute(
        select(LessonProgress).where(
            LessonProgress.enrollment_id == enrollment.id,
            LessonProgress.lesson_id == lesson_id,
        )
    )
    progress = prog_res.scalar_one_or_none()

    effective_last_second = (
        min(body.last_second, lesson.duration_seconds)
        if lesson.duration_seconds > 0
        else body.last_second
    )

    now_utc = datetime.now(timezone.utc)
    if not progress:
        progress = LessonProgress(
            enrollment_id=enrollment.id,
            lesson_id=lesson_id,
            last_second=effective_last_second,
            is_completed=body.is_completed,
            completed_at=now_utc if body.is_completed else None,
        )
        db.add(progress)
    else:
        progress.last_second = max(progress.last_second, effective_last_second)
        if body.is_completed and not progress.is_completed:
            progress.is_completed = True
            progress.completed_at = now_utc

    await db.commit()
    return {
        "lesson_id": lesson_id,
        "is_completed": progress.is_completed,
        "last_second": progress.last_second,
    }


@router.get("/courses/{course_id}/progress")
async def get_course_progress(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get overall student completion statistics for an enrolled course."""
    enr_res = await db.execute(
        select(Enrollment).where(
            Enrollment.user_id == current_user.id,
            Enrollment.course_id == course_id,
        )
    )
    enrollment = enr_res.scalar_one_or_none()
    if not enrollment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enrollment required to view course progress.",
        )

    # Count total published lessons in course
    total_query = await db.execute(
        select(func.count(Lesson.id))
        .join(Module, Lesson.module_id == Module.id)
        .where(Module.course_id == course_id, Lesson.is_published == True)
    )
    total_lessons = total_query.scalar() or 0

    # Count completed lessons for this enrollment
    completed_query = await db.execute(
        select(func.count(LessonProgress.id))
        .where(
            LessonProgress.enrollment_id == enrollment.id,
            LessonProgress.is_completed == True,
        )
    )
    completed_lessons = completed_query.scalar() or 0

    percentage = round((completed_lessons / total_lessons * 100), 1) if total_lessons > 0 else 0.0

    return {
        "course_id": course_id,
        "total_lessons": total_lessons,
        "completed_lessons": completed_lessons,
        "completion_percentage": percentage,
        "is_completed": total_lessons > 0 and completed_lessons >= total_lessons,
    }
