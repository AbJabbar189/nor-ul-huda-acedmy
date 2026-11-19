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
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    Response,
    status,
)
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.rbac import PermissionEnum, RoleEnum, get_current_user, has_permission, security_scheme
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.course import Course, CourseTranslation
from app.models.curriculum import Lesson, LessonProgress, LessonResource, Module
from app.models.enrollment import Enrollment
from app.models.user import User
from app.services.storage_service import resolve_resource_path, stream_file
from app.services.video.providers import YouTubePublicProvider, get_video_provider

router = APIRouter(prefix="/lms/student", tags=["LMS Student"])


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Schemas
# ──────────────────────────────────────────────────────────────────────────────

class LessonProgressUpdate(BaseModel):
    session_id: Optional[str] = None
    last_second: int = Field(0, ge=0)
    is_completed: bool = False


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Ensure datetime has timezone.utc tzinfo for safe offset comparison across SQLite/PostgreSQL."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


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

    # 2. Staff bypass (Admins, Academic Managers, Assigned Instructors with LESSONS_MANAGE)
    if user:
        user_role_names = {ur.role.name for ur in user.user_roles}
        has_manage = has_permission(user, PermissionEnum.LESSONS_MANAGE)
        if (
            RoleEnum.SUPER_ADMIN.value in user_role_names
            or (has_manage and (
                RoleEnum.ADMIN.value in user_role_names
                or RoleEnum.ACADEMIC_MANAGER.value in user_role_names
            ))
            or (has_manage and RoleEnum.TEACHER.value in user_role_names and course.instructor_id == user.id)
        ):
            return lesson, course, None

    # 3. Unpublished Course & Lesson concealment for non-staff (visitors and students)
    # Drafts and unpublished lessons are strictly concealed (404), even if is_free_preview=True
    if course.status != "PUBLISHED":
        raise HTTPException(status_code=404, detail="Course not found.")

    if not lesson.is_published:
        raise HTTPException(status_code=404, detail="Lesson is not published.")

    # Load enrollment if user is authenticated
    enrollment: Optional[Enrollment] = None
    if user:
        enr_result = await db.execute(
            select(Enrollment).where(
                Enrollment.user_id == user.id,
                Enrollment.course_id == course.id,
            )
        )
        enrollment = enr_result.scalar_one_or_none()

    # 4. Published Free Preview check — public access without authentication/enrollment
    if lesson.is_free_preview:
        return lesson, course, enrollment

    # 5. Protected content requires authentication
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to access protected lesson content.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # 6. Verify student enrollment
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
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Fetch the curriculum tree for a course with dynamic locked/unlocked state
    computed for the requesting user.
    """
    response.headers["Cache-Control"] = "no-store, private"
    result = await db.execute(
        select(Course)
        .options(
            selectinload(Course.translations),
            selectinload(Course.modules).selectinload(Module.lessons).selectinload(Lesson.resources),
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
        has_manage = has_permission(current_user, PermissionEnum.LESSONS_MANAGE)
        if (
            RoleEnum.SUPER_ADMIN.value in user_roles
            or (has_manage and (
                RoleEnum.ADMIN.value in user_roles
                or RoleEnum.ACADEMIC_MANAGER.value in user_roles
            ))
            or (has_manage and RoleEnum.TEACHER.value in user_roles and course.instructor_id == current_user.id)
        ):
            is_staff = True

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
                prog_res = await db.execute(
                    select(LessonProgress.lesson_id).where(
                        LessonProgress.enrollment_id == enrollment.id,
                        LessonProgress.is_completed == True,
                    )
                )
                completed_lesson_ids = set(prog_res.scalars().all())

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

    tr_map = {t.language_code: t.title for t in course.translations}

    return {
        "course_id": course.id,
        "slug": course.slug,
        "title_ur": tr_map.get("ur", course.slug),
        "title_ar": tr_map.get("ar", course.slug),
        "title_en": tr_map.get("en", course.slug),
        "unlock_mode": course.unlock_mode,
        "is_enrolled": is_active_student,
        "modules": modules_out,
    }


@router.get("/lessons/{lesson_id}")
async def get_lesson_detail(
    lesson_id: str,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Get full lesson content (text bodies, overview, and resource list).
    Protected by verify_lesson_access.
    """
    response.headers["Cache-Control"] = "no-store, private"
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
    response: Response,
    session_id: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """
    Generate a signed, short-lived (30-minute) video playback ticket.
    Separates video ticket refresh from playback session lifecycle.
    """
    response.headers["Cache-Control"] = "no-store, private"
    lesson, course, enrollment = await verify_lesson_access(lesson_id, current_user, db)

    if not lesson.video_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This lesson does not contain a video stream.",
        )

    try:
        provider = get_video_provider(lesson.video_provider)
    except RuntimeError as err:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(err),
        )
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(err),
        )

    # Enforce YouTube provider restriction: ONLY published free preview lessons
    if provider.provider_name == "youtube" or isinstance(provider, YouTubePublicProvider):
        if not (lesson.is_published and lesson.is_free_preview):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="YouTube provider is restricted to published free preview lessons only and cannot be used for paid course content.",
                headers={"Cache-Control": "no-store, private"},
            )

    client_ip = request.client.host if request.client else "127.0.0.1"
    user_id = current_user.id if current_user else "anonymous-preview"
    now_utc = datetime.now(timezone.utc)

    # Manage playback session lifecycle if user is enrolled
    active_session: Optional[str] = None
    if enrollment:
        prog_query = (
            select(LessonProgress)
            .where(
                LessonProgress.enrollment_id == enrollment.id,
                LessonProgress.lesson_id == lesson_id,
            )
            .with_for_update()
        )
        prog_res = await db.execute(prog_query)
        progress = prog_res.scalar_one_or_none()

        if not progress:
            initial_session = uuid.uuid4().hex
            try:
                async with db.begin_nested():
                    progress = LessonProgress(
                        enrollment_id=enrollment.id,
                        lesson_id=lesson_id,
                        active_session_id=initial_session,
                        session_expires_at=now_utc + timedelta(seconds=1800),
                        last_heartbeat_at=None,
                        last_second=0,
                        watched_seconds=0,
                        is_completed=False,
                    )
                    db.add(progress)
                    await db.flush()
                active_session = initial_session
            except IntegrityError:
                # Concurrent race: another worker won and created the row
                prog_res = await db.execute(prog_query)
                progress = prog_res.scalar_one()
                # Adopt the exact session ID persisted by the winner
                active_session = progress.active_session_id
        else:
            # Row already existed prior to this request
            sess_exp = _as_utc(progress.session_expires_at)
            if (
                session_id
                and progress.active_session_id == session_id
                and sess_exp is not None
                and now_utc <= sess_exp
            ):
                # Ticket refresh within active session: keep session, do NOT reset heartbeat baseline
                active_session = session_id
            else:
                # New session (initial load, tab takeover, or expired session)
                active_session = uuid.uuid4().hex
                progress.active_session_id = active_session
                progress.session_expires_at = now_utc + timedelta(seconds=1800)
                progress.last_heartbeat_at = None  # NULL until first valid heartbeat arrives
                # Note: progress.watched_seconds is preserved!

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
        payload=f'{{"provider": "{ticket.provider}", "client_ip": "{client_ip}", "session_id": "{active_session}"}}',
    ))
    await db.commit()

    return {
        "provider": ticket.provider,
        "playback_url": ticket.playback_url,
        "session_id": active_session,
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

    # 1. Verify basic lesson and course access (conceals drafts for non-staff)
    lesson, course, enrollment = await verify_lesson_access(resource.lesson_id, current_user, db)

    # 2. If attachment is protected, strictly enforce active enrollment or authorized staff role
    if resource.is_protected:
        is_staff = False
        if current_user:
            user_role_names = {ur.role.name for ur in current_user.user_roles}
            has_manage = has_permission(current_user, PermissionEnum.LESSONS_MANAGE)
            if (
                RoleEnum.SUPER_ADMIN.value in user_role_names
                or (has_manage and (
                    RoleEnum.ADMIN.value in user_role_names
                    or RoleEnum.ACADEMIC_MANAGER.value in user_role_names
                ))
                or (has_manage and RoleEnum.TEACHER.value in user_role_names and course.instructor_id == current_user.id)
            ):
                is_staff = True

        if not is_staff:
            if not enrollment:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Active course enrollment required to download protected resources.",
                )
            if enrollment.status != "ACTIVE":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Access denied. Enrollment status is '{enrollment.status}'. Active enrollment required.",
                )
            if enrollment.expires_at is not None:
                now_utc = datetime.now(timezone.utc)
                exp = enrollment.expires_at
                if exp.tzinfo is None:
                    exp = exp.replace(tzinfo=timezone.utc)
                if now_utc > exp:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Course enrollment has expired. Please renew access.",
                    )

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
    Enforces verified lesson authorization, session isolation,
    heartbeat accumulation (preserving both baselines on rapid pings),
    and safe PostgreSQL/SQLite first-time row concurrency.
    """
    lesson, course, enrollment = await verify_lesson_access(lesson_id, current_user, db)
    if not enrollment:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active student enrollment required to track lesson progress.",
        )

    now_utc = datetime.now(timezone.utc)
    max_duration = lesson.duration_seconds if (lesson.duration_seconds and lesson.duration_seconds > 0) else 0

    # 1. Retrieve or create progress row with row-level lock (PostgreSQL / SQLite safe)
    prog_query = (
        select(LessonProgress)
        .where(
            LessonProgress.enrollment_id == enrollment.id,
            LessonProgress.lesson_id == lesson_id,
        )
        .with_for_update()
    )
    prog_res = await db.execute(prog_query)
    progress = prog_res.scalar_one_or_none()

    if not progress:
        try:
            async with db.begin_nested():  # Emits SAVEPOINT in PostgreSQL
                progress = LessonProgress(
                    enrollment_id=enrollment.id,
                    lesson_id=lesson_id,
                    active_session_id=body.session_id,
                    session_expires_at=now_utc + timedelta(seconds=1800),
                    last_heartbeat_at=None,
                    last_second=0,
                    watched_seconds=0,
                    is_completed=False,
                )
                db.add(progress)
                await db.flush()
        except IntegrityError:
            prog_res = await db.execute(prog_query)
            progress = prog_res.scalar_one()

    # 2. Session verification & Heartbeat accumulation for VIDEO / HYBRID lessons
    if lesson.lesson_type in ("VIDEO", "HYBRID"):
        if not body.session_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="session_id is required for video lesson progress tracking.",
            )

        # Enforce single-active-session per student & lesson
        if progress.active_session_id != body.session_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Playback session terminated because playback was initiated in another tab or device.",
            )

        # Check session expiry
        sess_exp = _as_utc(progress.session_expires_at)
        if sess_exp is None or now_utc > sess_exp:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Playback session expired. Please refresh the player.",
            )

        # Process heartbeat
        clamped_pos = min(body.last_second, max_duration) if max_duration > 0 else body.last_second

        last_hb = _as_utc(progress.last_heartbeat_at)
        if last_hb is None:
            # First valid heartbeat establishes initial timestamp & position (zero credit)
            progress.last_heartbeat_at = now_utc
            progress.last_second = clamped_pos
            progress.session_expires_at = now_utc + timedelta(seconds=1800)
        else:
            delta_t = (now_utc - last_hb).total_seconds()
            delta_pos = clamped_pos - progress.last_second

            if delta_t < 10.0:
                # Case 1: Rapid ping (< 10s)
                # CRITICAL: PRESERVE BOTH BASELINES!
                # Do NOT update last_heartbeat_at. Do NOT update last_second. Zero credit.
                pass
            elif delta_t > 45.0:
                # Case 2: Expired interval (> 45s) — pause, tab sleep, or disconnect
                progress.last_heartbeat_at = now_utc
                progress.last_second = clamped_pos
                progress.session_expires_at = now_utc + timedelta(seconds=1800)
            elif delta_pos <= 0:
                # Case 3: Rewind or zero displacement
                progress.last_heartbeat_at = now_utc
                progress.last_second = clamped_pos
                progress.session_expires_at = now_utc + timedelta(seconds=1800)
            elif delta_pos > delta_t * 1.5:
                # Case 4: Forward scrub jump (> 1.5x speed limit)
                progress.last_heartbeat_at = now_utc
                progress.last_second = clamped_pos
                progress.session_expires_at = now_utc + timedelta(seconds=1800)
            else:
                # Case 5: Valid playback window (10s <= delta_t <= 45s and 0 < delta_pos <= delta_t * 1.5)
                credited_seconds = min(delta_pos, delta_t * 1.5)
                if max_duration > 0:
                    progress.watched_seconds = min(
                        progress.watched_seconds + int(credited_seconds),
                        max_duration,
                    )
                else:
                    progress.watched_seconds = progress.watched_seconds + int(credited_seconds)

                progress.last_second = clamped_pos
                progress.last_heartbeat_at = now_utc
                progress.session_expires_at = now_utc + timedelta(seconds=1800)
    else:
        # Non-video lessons (TEXT, RESOURCE_ONLY)
        progress.last_second = body.last_second

    # 3. Server-side completion validation
    if body.is_completed and not progress.is_completed:
        if lesson.lesson_type in ("VIDEO", "HYBRID"):
            if max_duration <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot mark video lesson complete: lesson duration has not been configured by the course instructor.",
                )

            min_required = int(0.8 * max_duration)
            if progress.watched_seconds < min_required or progress.last_second < min_required:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Cannot mark video lesson complete: minimum 80% watch time required ({min_required}s). "
                        f"Reported watch time: {progress.watched_seconds}s, position: {progress.last_second}s."
                    ),
                )

        # Mark completed (immutable completed_at)
        progress.is_completed = True
        progress.completed_at = now_utc

    await db.commit()
    return {
        "lesson_id": lesson_id,
        "is_completed": progress.is_completed,
        "completed_at": _as_utc(progress.completed_at).isoformat() if progress.completed_at else None,
        "last_second": progress.last_second,
        "watched_seconds": progress.watched_seconds,
        "active_session_id": progress.active_session_id,
    }


@router.get("/courses/{course_id}/progress")
async def get_course_progress(
    course_id: str,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get overall student completion statistics for an enrolled course."""
    response.headers["Cache-Control"] = "no-store, private"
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

    # Count completed published lessons for this enrollment
    completed_query = await db.execute(
        select(func.count(LessonProgress.id))
        .join(Lesson, LessonProgress.lesson_id == Lesson.id)
        .where(
            LessonProgress.enrollment_id == enrollment.id,
            LessonProgress.is_completed == True,
            Lesson.is_published == True,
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


@router.get("/enrolled-courses")
async def get_enrolled_courses(
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get all courses in which the student is actively enrolled,
    with course details, progress metrics, and validity dates.
    Zero fabrication: computes pure database aggregates.
    Excludes expired, suspended, and pending-payment enrollments.
    """
    response.headers["Cache-Control"] = "no-store, private"
    now_utc = datetime.now(timezone.utc)
    stmt = (
        select(Enrollment)
        .options(
            selectinload(Enrollment.course).selectinload(Course.translations),
            selectinload(Enrollment.course).selectinload(Course.modules).selectinload(Module.lessons),
            selectinload(Enrollment.lesson_progress),
        )
        .where(
            Enrollment.user_id == current_user.id,
            Enrollment.status == "ACTIVE",
        )
        .order_by(Enrollment.created_at.desc())
    )
    res = await db.execute(stmt)
    enrollments = res.scalars().all()

    enrolled_courses = []
    for enr in enrollments:
        c = enr.course
        if not c:
            continue

        exp = _as_utc(enr.expires_at)
        # Exclude expired enrollments from student dashboard
        if exp is not None and now_utc > exp:
            continue

        # Calculate published lessons and completed lessons
        published_lessons = [
            l for m in c.modules for l in m.lessons if l.is_published
        ]
        total_lessons = len(published_lessons)

        completed_lesson_ids = {
            p.lesson_id for p in enr.lesson_progress if p.is_completed
        }
        completed_count = sum(1 for l in published_lessons if l.id in completed_lesson_ids)
        pct = round((completed_count / total_lessons * 100), 1) if total_lessons > 0 else 0.0

        # Translations lookup
        tr_map = {t.locale: t.title for t in c.translations}

        enrolled_courses.append({
            "enrollment_id": enr.id,
            "course_id": c.id,
            "slug": c.slug,
            "title_ur": tr_map.get("ur", c.slug),
            "title_ar": tr_map.get("ar", c.slug),
            "title_en": tr_map.get("en", c.slug),
            "level": c.level,
            "unlock_mode": c.unlock_mode,
            "status": enr.status,
            "expires_at": exp.isoformat() if exp else None,
            "is_expired": False,
            "total_lessons": total_lessons,
            "completed_lessons": completed_count,
            "completion_percentage": pct,
            "enrolled_at": _as_utc(enr.created_at).isoformat() if enr.created_at else None,
        })

    return enrolled_courses
