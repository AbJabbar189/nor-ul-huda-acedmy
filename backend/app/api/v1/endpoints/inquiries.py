import logging
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import check_inquiry_rate_limit
from app.core.rbac import require_role, RoleEnum
from app.db.session import get_db
from app.models.inquiry import Inquiry
from app.models.audit import AuditLog
from app.models.user import User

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
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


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
        return InquiryResponse(
            id="hp-filtered",
            full_name=payload.full_name,
            email=payload.email,
            phone_number=payload.phone_number,
            inquiry_type=payload.inquiry_type,
            status="PENDING",
            created_at=datetime.now(timezone.utc),
        )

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

    return inquiry


@router.get(
    "",
    response_model=List[InquiryResponse],
    dependencies=[Depends(require_role([RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN]))],
)
async def list_inquiries(
    status_filter: Optional[str] = None,
    inquiry_type: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN])),
):
    """
    Staff/Admin inquiry queue. Strictly requires ADMIN or SUPER_ADMIN role.
    """
    stmt = select(Inquiry).order_by(desc(Inquiry.created_at)).limit(min(limit, 100)).offset(offset)
    if status_filter:
        stmt = stmt.where(Inquiry.status == status_filter.upper())
    if inquiry_type:
        stmt = stmt.where(Inquiry.inquiry_type == inquiry_type.upper())

    result = await db.execute(stmt)
    return result.scalars().all()
