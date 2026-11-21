import logging
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select, desc, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.rate_limit import check_inquiry_rate_limit
from app.core.rbac import require_role, RoleEnum
from app.db.session import get_db
from app.models.inquiry import Inquiry
from app.models.audit import AuditLog
from app.models.user import User
from app.models.course import Course

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/inquiries", tags=["Inquiries & Pre-Registration"])


class InquiryCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    phone_number: Optional[str] = Field(None, max_length=30)
    inquiry_type: str = Field("GENERAL", max_length=50)
    course_id: Optional[str] = Field(None, max_length=36)
    subject: Optional[str] = Field(None, max_length=200)
    message: str = Field(..., min_length=5, max_length=3000)
    locale: str = Field("ur", max_length=10)
    website: Optional[str] = Field(None, description="Honeypot field for anti-spam bots")


class InquiryResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone_number: Optional[str] = None
    inquiry_type: str
    course_id: Optional[str] = None
    subject: Optional[str] = None
    message: str
    locale: str
    status: str
    admin_notes: Optional[str] = None
    assigned_to_id: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    course_title: Optional[str] = None
    course_slug: Optional[str] = None
    assigned_to_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class InquiryStatsResponse(BaseModel):
    total: int
    pending: int
    contacted: int
    in_progress: int
    resolved: int
    closed: int


class InquiryUpdateRequest(BaseModel):
    status: Optional[str] = Field(None, pattern="^(PENDING|CONTACTED|IN_PROGRESS|RESOLVED|CLOSED)$")
    admin_notes: Optional[str] = Field(None, max_length=5000)
    assigned_to_id: Optional[str] = Field(None, max_length=36)


def _serialize_inquiry(inquiry: Inquiry) -> InquiryResponse:
    from sqlalchemy import inspect as sa_inspect
    state = sa_inspect(inquiry)

    course_title = None
    course_slug = None
    if "course" not in state.unloaded and inquiry.course:
        course_slug = inquiry.course.slug
        c_state = sa_inspect(inquiry.course)
        if "translations" not in c_state.unloaded and inquiry.course.translations:
            matched = next(
                (
                    t.title
                    for t in inquiry.course.translations
                    if getattr(t, "language_code", None) == inquiry.locale
                ),
                inquiry.course.translations[0].title if inquiry.course.translations else None,
            )
            course_title = matched or inquiry.course.slug
        else:
            course_title = inquiry.course.slug

    assigned_to_name = None
    if "assigned_to" not in state.unloaded and inquiry.assigned_to:
        assigned_to_name = inquiry.assigned_to.full_name or inquiry.assigned_to.email

    return InquiryResponse(
        id=inquiry.id,
        full_name=inquiry.full_name,
        email=inquiry.email,
        phone_number=inquiry.phone_number,
        inquiry_type=inquiry.inquiry_type,
        course_id=inquiry.course_id,
        subject=inquiry.subject,
        message=inquiry.message,
        locale=inquiry.locale,
        status=inquiry.status,
        admin_notes=inquiry.admin_notes,
        assigned_to_id=inquiry.assigned_to_id,
        created_at=inquiry.created_at,
        updated_at=inquiry.updated_at,
        course_title=course_title,
        course_slug=course_slug,
        assigned_to_name=assigned_to_name,
    )


@router.post(
    "",
    response_model=InquiryResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(check_inquiry_rate_limit)],
)
async def submit_inquiry(
    payload: InquiryCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Public inquiry and pre-registration interest submission.
    Guarded by:
    1. Sliding-window IP rate limiter
    2. Honeypot anti-spam field trap
    3. Strict Pydantic payload validation
    """
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent", "")[:255]

    # Anti-spam Honeypot: if hidden field is filled, silently ignore insertion
    if payload.website:
        logger.warning(
            f"Honeypot triggered for inquiry submission from IP {client_ip}. Bot submission dropped."
        )
        now = datetime.now(timezone.utc)
        return InquiryResponse(
            id="hp-filtered",
            full_name=payload.full_name,
            email=payload.email,
            phone_number=payload.phone_number,
            inquiry_type=payload.inquiry_type,
            course_id=payload.course_id,
            subject=payload.subject,
            message=payload.message,
            locale=payload.locale,
            status="PENDING",
            admin_notes=None,
            assigned_to_id=None,
            created_at=now,
            updated_at=now,
            course_title=None,
            course_slug=None,
            assigned_to_name=None,
        )

    # Optional course verification
    if payload.course_id:
        c_stmt = select(Course.id).where(Course.id == payload.course_id)
        c_res = await db.execute(c_stmt)
        if not c_res.scalar_one_or_none():
            payload.course_id = None

    inquiry = Inquiry(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        phone_number=payload.phone_number.strip() if payload.phone_number else None,
        inquiry_type=payload.inquiry_type.upper().strip(),
        course_id=payload.course_id,
        subject=payload.subject.strip() if payload.subject else None,
        message=payload.message.strip(),
        locale=payload.locale.strip(),
        ip_address=client_ip,
        user_agent=user_agent,
        status="PENDING",
        admin_notes=None,
        assigned_to_id=None,
    )
    db.add(inquiry)
    await db.flush()

    # Record audit log
    audit = AuditLog(
        action="INQUIRY_SUBMITTED",
        resource_type="inquiries",
        resource_id=inquiry.id,
        ip_address=client_ip,
        user_agent=user_agent,
        payload=f'{{"email": "{inquiry.email}", "type": "{inquiry.inquiry_type}"}}',
    )
    db.add(audit)
    await db.commit()
    await db.refresh(inquiry)

    return _serialize_inquiry(inquiry)


@router.get(
    "/stats",
    response_model=InquiryStatsResponse,
    dependencies=[Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER))],
)
async def get_inquiry_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    """
    Staff/Admin aggregated metrics across all inquiries.
    """
    total = (await db.execute(select(func.count(Inquiry.id)))).scalar() or 0
    pending = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == "PENDING"))).scalar() or 0
    contacted = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == "CONTACTED"))).scalar() or 0
    in_progress = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == "IN_PROGRESS"))).scalar() or 0
    resolved = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == "RESOLVED"))).scalar() or 0
    closed = (await db.execute(select(func.count(Inquiry.id)).where(Inquiry.status == "CLOSED"))).scalar() or 0

    return InquiryStatsResponse(
        total=total,
        pending=pending,
        contacted=contacted,
        in_progress=in_progress,
        resolved=resolved,
        closed=closed,
    )


@router.get(
    "",
    response_model=List[InquiryResponse],
    dependencies=[Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER))],
)
async def list_inquiries(
    status_filter: Optional[str] = None,
    inquiry_type: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    """
    Staff/Admin inquiry queue. Supports status, type, and keyword search filtering.
    """
    stmt = (
        select(Inquiry)
        .options(selectinload(Inquiry.course).selectinload(Course.translations), selectinload(Inquiry.assigned_to))
        .order_by(desc(Inquiry.created_at))
        .limit(min(limit, 100))
        .offset(offset)
    )

    if status_filter and status_filter.upper() != "ALL":
        stmt = stmt.where(Inquiry.status == status_filter.upper())
    if inquiry_type and inquiry_type.upper() != "ALL":
        stmt = stmt.where(Inquiry.inquiry_type == inquiry_type.upper())
    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Inquiry.full_name).like(term),
                func.lower(Inquiry.email).like(term),
                func.lower(Inquiry.phone_number).like(term),
                func.lower(Inquiry.message).like(term),
                func.lower(Inquiry.subject).like(term),
            )
        )

    result = await db.execute(stmt)
    records = result.scalars().all()
    return [_serialize_inquiry(rec) for rec in records]


@router.get(
    "/{inquiry_id}",
    response_model=InquiryResponse,
    dependencies=[Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER))],
)
async def get_inquiry(
    inquiry_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    """
    Get detailed inquiry information.
    """
    stmt = (
        select(Inquiry)
        .options(selectinload(Inquiry.course).selectinload(Course.translations), selectinload(Inquiry.assigned_to))
        .where(Inquiry.id == inquiry_id)
    )
    result = await db.execute(stmt)
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inquiry not found.",
        )
    return _serialize_inquiry(inquiry)


@router.patch(
    "/{inquiry_id}",
    response_model=InquiryResponse,
    dependencies=[Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER))],
)
async def update_inquiry(
    inquiry_id: str,
    payload: InquiryUpdateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    """
    Update inquiry status, internal administrative notes, or assigned staff member.
    """
    stmt = (
        select(Inquiry)
        .options(selectinload(Inquiry.course).selectinload(Course.translations), selectinload(Inquiry.assigned_to))
        .where(Inquiry.id == inquiry_id)
    )
    result = await db.execute(stmt)
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inquiry not found.",
        )

    changes = []
    if payload.status and payload.status != inquiry.status:
        old_status = inquiry.status
        inquiry.status = payload.status
        changes.append(f"status: {old_status} -> {payload.status}")

    if payload.admin_notes is not None:
        inquiry.admin_notes = payload.admin_notes.strip() if payload.admin_notes else None
        changes.append("admin_notes updated")

    if payload.assigned_to_id is not None:
        if payload.assigned_to_id == "":
            inquiry.assigned_to_id = None
            changes.append("assigned_to unassigned")
        else:
            # Verify user exists
            u_stmt = select(User.id).where(User.id == payload.assigned_to_id)
            u_res = await db.execute(u_stmt)
            if not u_res.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assigned user not found.",
                )
            inquiry.assigned_to_id = payload.assigned_to_id
            changes.append(f"assigned_to: {payload.assigned_to_id}")

    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent", "")[:255]

    audit = AuditLog(
        user_id=current_user.id,
        action="INQUIRY_UPDATED",
        resource_type="inquiries",
        resource_id=inquiry.id,
        ip_address=client_ip,
        user_agent=user_agent,
        payload=f'{{"changes": "{", ".join(changes)}"}}',
    )
    db.add(audit)
    await db.commit()
    await db.refresh(inquiry)

    return _serialize_inquiry(inquiry)


@router.delete(
    "/{inquiry_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN))],
)
async def delete_inquiry(
    inquiry_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN)),
):
    """
    Administrative deletion of spam or obsolete inquiry record.
    """
    stmt = select(Inquiry).where(Inquiry.id == inquiry_id)
    result = await db.execute(stmt)
    inquiry = result.scalar_one_or_none()
    if not inquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inquiry not found.",
        )

    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent", "")[:255]

    audit = AuditLog(
        user_id=current_user.id,
        action="INQUIRY_DELETED",
        resource_type="inquiries",
        resource_id=inquiry.id,
        ip_address=client_ip,
        user_agent=user_agent,
        payload=f'{{"email": "{inquiry.email}", "full_name": "{inquiry.full_name}"}}',
    )
    db.add(audit)
    await db.delete(inquiry)
    await db.commit()
    return None
