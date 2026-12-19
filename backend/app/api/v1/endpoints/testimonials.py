from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.csrf import verify_csrf_token
from app.core.rate_limit import check_inquiry_rate_limit
from app.core.rbac import RoleEnum, require_role
from app.db.session import get_db
from app.models.testimonial import StudentTestimonial
from app.models.user import User

router = APIRouter()


class TestimonialCreatePayload(BaseModel):
    student_name: str = Field(..., min_length=2, max_length=120)
    location: Optional[str] = Field(default=None, max_length=120)
    course_name: Optional[str] = Field(default=None, max_length=150)
    rating: int = Field(default=5, ge=1, le=5)
    review_text: str = Field(..., min_length=10, max_length=2000)
    is_arabic: bool = Field(default=False)


class TestimonialModerationPayload(BaseModel):
    is_approved: bool


def _serialize(item: StudentTestimonial) -> dict:
    return {
        "id": item.id,
        "student_name": item.student_name,
        "location": item.location or "",
        "course_name": item.course_name or "",
        "rating": item.rating,
        "review_text": item.review_text,
        "is_arabic": item.is_arabic,
        "is_approved": item.is_approved,
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }


@router.get("/testimonials", summary="List approved public student reviews")
async def list_approved_testimonials(db: AsyncSession = Depends(get_db)):
    stmt = (
        select(StudentTestimonial)
        .where(StudentTestimonial.is_approved.is_(True))
        .order_by(desc(StudentTestimonial.created_at))
    )
    res = await db.execute(stmt)
    return [_serialize(r) for r in res.scalars().all()]


@router.post(
    "/testimonials",
    status_code=status.HTTP_201_CREATED,
    summary="Submit a public student review (pending admin approval)",
)
async def submit_public_testimonial(
    payload: TestimonialCreatePayload,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    check_inquiry_rate_limit(request)
    review = StudentTestimonial(
        student_name=payload.student_name.strip(),
        location=payload.location.strip() if payload.location else None,
        course_name=payload.course_name.strip() if payload.course_name else None,
        rating=payload.rating,
        review_text=payload.review_text.strip(),
        is_arabic=payload.is_arabic,
        is_approved=False,
    )
    db.add(review)
    await db.commit()
    await db.refresh(review)
    return {
        "status": "pending_approval",
        "message": "Review submitted successfully and is awaiting admin approval.",
        "review": _serialize(review),
    }


@router.get(
    "/admin/testimonials",
    summary="List all student reviews for admin moderation",
)
async def admin_list_testimonials(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    stmt = select(StudentTestimonial).order_by(
        StudentTestimonial.is_approved.asc(),
        desc(StudentTestimonial.created_at),
    )
    res = await db.execute(stmt)
    return [_serialize(r) for r in res.scalars().all()]


@router.patch(
    "/admin/testimonials/{review_id}",
    summary="Approve or unapprove a student review",
    dependencies=[Depends(verify_csrf_token)],
)
async def admin_moderate_testimonial(
    review_id: str,
    payload: TestimonialModerationPayload,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    res = await db.execute(select(StudentTestimonial).where(StudentTestimonial.id == review_id))
    review = res.scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found.")
    review.is_approved = payload.is_approved
    await db.commit()
    await db.refresh(review)
    return _serialize(review)


@router.delete(
    "/admin/testimonials/{review_id}",
    summary="Delete a student review",
    dependencies=[Depends(verify_csrf_token)],
)
async def admin_delete_testimonial(
    review_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_role(RoleEnum.SUPER_ADMIN, RoleEnum.ADMIN, RoleEnum.ACADEMIC_MANAGER)),
):
    res = await db.execute(select(StudentTestimonial).where(StudentTestimonial.id == review_id))
    review = res.scalar_one_or_none()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found.")
    await db.delete(review)
    await db.commit()
    return {"status": "deleted", "id": review_id}
