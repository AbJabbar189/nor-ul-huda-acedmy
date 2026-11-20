"""
LMS Enrollments & Manual Payments Endpoints
============================================
Handles student course enrollments, manual payment submissions, receipt streaming,
payment verification/rejection by admin, and payment account configuration.

Security & Financial Integrity Guarantees:
  - Server-authoritative pricing: tuition amounts are strictly computed from the Course model.
  - Zero trust in client-submitted prices.
  - Safe receipt storage with MIME, extension, magic byte validation, and 5MB size limit.
  - Strict IDOR guards on receipt streaming.
  - Transactional verification with row-level locking.
  - Detailed audit logging on all financial and enrollment state transitions.
"""
from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.rbac import (
    PermissionEnum,
    RoleEnum,
    get_current_user,
    require_permission,
)
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.course import Course, CourseTranslation
from app.models.enrollment import Enrollment, EnrollmentStatus
from app.models.payment import (
    Payment,
    PaymentAccountConfig,
    PaymentMethodCode,
    PaymentStatus,
)
from app.models.user import User
from app.schemas.payment import (
    AdminPaymentCourse,
    AdminPaymentItem,
    AdminPaymentListResponse,
    AdminPaymentUser,
    EnrollmentCreateRequest,
    EnrollmentResponse,
    PaymentAccountConfigRead,
    PaymentAccountConfigUpdate,
    PaymentRead,
    PaymentRejectRequest,
    PaymentVerifyRequest,
    StudentEnrollmentCourseInfo,
    StudentEnrollmentItem,
)
from app.services.pricing_service import calculate_course_payable_amount
from app.services.storage_service import (
    resolve_receipt_path,
    save_receipt_file,
    stream_file,
)

router = APIRouter(prefix="/lms", tags=["LMS Enrollments & Payments"])


def resolve_course_title(course: Optional[Course], preferred_locale: str = "ur") -> str:
    """Resolve localized course title from translations fallback chain."""
    if not course:
        return ""
    if not course.translations:
        return course.slug
    tr_map = {t.language_code.lower(): t.title for t in course.translations if t.title}
    for loc in (preferred_locale, "ur", "en", "ar"):
        if loc in tr_map and tr_map[loc]:
            return tr_map[loc].strip()
    for t in course.translations:
        if t.title and t.title.strip():
            return t.title.strip()
    return course.slug


# ──────────────────────────────────────────────────────────────────────────────
# Student Enrollment Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post(
    "/enrollments",
    response_model=EnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Enroll in a course (free or initialize paid enrollment)",
)
async def create_or_get_enrollment(
    body: EnrollmentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Enroll a student into a published course.
    - Free courses activate immediately (status: ACTIVE).
    - Paid courses enter status PENDING_PAYMENT awaiting manual payment proof.
    - Idempotent: returns existing enrollment if one is already present.
    """
    # 1. Fetch course
    c_res = await db.execute(
        select(Course)
        .options(selectinload(Course.translations))
        .where(Course.id == body.course_id)
    )
    course = c_res.scalar_one_or_none()
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found.",
        )

    if course.status != "PUBLISHED" or not course.is_published:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Course is not published for enrollment.",
        )

    payable_amount, is_free = calculate_course_payable_amount(course)

    # 2. Check existing enrollment
    enr_res = await db.execute(
        select(Enrollment).where(
            Enrollment.user_id == current_user.id,
            Enrollment.course_id == course.id,
        )
    )
    existing_enrollment = enr_res.scalar_one_or_none()

    now = datetime.now(timezone.utc)

    if existing_enrollment:
        # If already active, return immediately
        if existing_enrollment.status == EnrollmentStatus.ACTIVE.value:
            return EnrollmentResponse(
                id=existing_enrollment.id,
                user_id=existing_enrollment.user_id,
                course_id=existing_enrollment.course_id,
                status=existing_enrollment.status,
                payable_amount=0.0,
                is_free=is_free,
                enrolled_at=existing_enrollment.enrolled_at,
                created_at=existing_enrollment.created_at,
            )

        # If course is free and existing was pending/rejected, activate it
        if is_free:
            existing_enrollment.status = EnrollmentStatus.ACTIVE.value
            existing_enrollment.enrolled_at = now
            db.add(
                AuditLog(
                    user_id=current_user.id,
                    action="ENROLLMENT_ACTIVATED_FREE",
                    resource_type="enrollment",
                    resource_id=existing_enrollment.id,
                    payload=json.dumps({
                        "course_id": course.id,
                        "course_title": resolve_course_title(course),
                    }),
                )
            )
            await db.commit()
            await db.refresh(existing_enrollment)
            return EnrollmentResponse(
                id=existing_enrollment.id,
                user_id=existing_enrollment.user_id,
                course_id=existing_enrollment.course_id,
                status=existing_enrollment.status,
                payable_amount=0.0,
                is_free=True,
                enrolled_at=existing_enrollment.enrolled_at,
                created_at=existing_enrollment.created_at,
            )

        # Otherwise return existing pending/rejected enrollment
        return EnrollmentResponse(
            id=existing_enrollment.id,
            user_id=existing_enrollment.user_id,
            course_id=existing_enrollment.course_id,
            status=existing_enrollment.status,
            payable_amount=payable_amount,
            is_free=False,
            enrolled_at=existing_enrollment.enrolled_at,
            created_at=existing_enrollment.created_at,
        )

    # 3. Create new enrollment
    if is_free:
        new_enrollment = Enrollment(
            user_id=current_user.id,
            course_id=course.id,
            status=EnrollmentStatus.ACTIVE.value,
            enrolled_at=now,
        )
        db.add(new_enrollment)
        await db.flush()
        db.add(
            AuditLog(
                user_id=current_user.id,
                action="ENROLLMENT_CREATED_FREE",
                resource_type="enrollment",
                resource_id=new_enrollment.id,
                payload=json.dumps({
                    "course_id": course.id,
                    "course_title": resolve_course_title(course),
                }),
            )
        )
        await db.commit()
        await db.refresh(new_enrollment)
        return EnrollmentResponse(
            id=new_enrollment.id,
            user_id=new_enrollment.user_id,
            course_id=new_enrollment.course_id,
            status=new_enrollment.status,
            payable_amount=0.0,
            is_free=True,
            enrolled_at=new_enrollment.enrolled_at,
            created_at=new_enrollment.created_at,
        )
    else:
        new_enrollment = Enrollment(
            user_id=current_user.id,
            course_id=course.id,
            status=EnrollmentStatus.PENDING_PAYMENT.value,
        )
        db.add(new_enrollment)
        await db.flush()
        db.add(
            AuditLog(
                user_id=current_user.id,
                action="ENROLLMENT_CREATED_PENDING",
                resource_type="enrollment",
                resource_id=new_enrollment.id,
                payload=json.dumps({
                    "course_id": course.id,
                    "course_title": resolve_course_title(course),
                    "payable_amount": payable_amount,
                }),
            )
        )
        await db.commit()
        await db.refresh(new_enrollment)
        return EnrollmentResponse(
            id=new_enrollment.id,
            user_id=new_enrollment.user_id,
            course_id=new_enrollment.course_id,
            status=new_enrollment.status,
            payable_amount=payable_amount,
            is_free=False,
            enrolled_at=new_enrollment.enrolled_at,
            created_at=new_enrollment.created_at,
        )


@router.get(
    "/student/enrollments",
    response_model=List[StudentEnrollmentItem],
    summary="List all enrollments for the authenticated student",
)
async def list_student_enrollments(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns student's enrollments across all statuses (ACTIVE, PENDING_PAYMENT,
    PAYMENT_SUBMITTED, PAYMENT_REJECTED) with associated course and latest payment info.
    """
    stmt = (
        select(Enrollment)
        .options(
            selectinload(Enrollment.course).selectinload(Course.translations),
            selectinload(Enrollment.course).selectinload(Course.category),
            selectinload(Enrollment.payments),
        )
        .where(Enrollment.user_id == current_user.id)
        .order_by(Enrollment.created_at.desc())
    )
    result = await db.execute(stmt)
    enrollments = result.scalars().all()

    items: List[StudentEnrollmentItem] = []
    for enr in enrollments:
        course = enr.course
        payable, _ = calculate_course_payable_amount(course)

        # Find latest payment
        latest_payment: Optional[Payment] = None
        if enr.payments:
            sorted_payments = sorted(
                enr.payments, key=lambda p: p.created_at, reverse=True
            )
            latest_payment = sorted_payments[0]

        cat_slug = course.category.slug if course.category else None

        items.append(
            StudentEnrollmentItem(
                id=enr.id,
                course_id=enr.course_id,
                status=enr.status,
                enrolled_at=enr.enrolled_at,
                created_at=enr.created_at,
                course=StudentEnrollmentCourseInfo(
                    id=course.id,
                    title=resolve_course_title(course),
                    slug=course.slug,
                    category_slug=cat_slug,
                    level=course.level,
                    price_pkr=float(course.price_pkr) if course.price_pkr is not None else None,
                    discount_price_pkr=(
                        float(course.discount_price_pkr)
                        if course.discount_price_pkr is not None
                        else None
                    ),
                    payable_amount=payable,
                    cover_image_url=None,
                ),
                latest_payment_status=latest_payment.status if latest_payment else None,
                latest_payment_id=latest_payment.id if latest_payment else None,
                latest_payment_notes=latest_payment.admin_notes if latest_payment else None,
            )
        )
    return items


# ──────────────────────────────────────────────────────────────────────────────
# Public Payment Account Configurations (For Checkout Modal / Payment Info)
# ──────────────────────────────────────────────────────────────────────────────

@router.get(
    "/payment-accounts",
    response_model=List[PaymentAccountConfigRead],
    summary="Get active manual payment accounts for checkout instructions",
)
async def get_active_payment_accounts(
    db: AsyncSession = Depends(get_db),
):
    """
    Returns public active payment account details (JazzCash, EasyPaisa, Bank Transfer).
    """
    stmt = (
        select(PaymentAccountConfig)
        .where(PaymentAccountConfig.is_active == True)
        .order_by(PaymentAccountConfig.method_code)
    )
    res = await db.execute(stmt)
    configs = res.scalars().all()
    return configs


# ──────────────────────────────────────────────────────────────────────────────
# Student Payment Submission & Receipt
# ──────────────────────────────────────────────────────────────────────────────

@router.post(
    "/payments",
    response_model=PaymentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Submit manual payment proof for a course",
)
async def submit_payment_proof(
    course_id: str = Form(...),
    payment_method: str = Form(...),
    transaction_reference: str = Form(...),
    amount_pkr: Optional[float] = Form(None),  # Ignored; calculated server-side
    receipt_file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Submit payment proof for manual verification.
    Financial Integrity:
      - payable_amount is strictly calculated from the database Course record.
      - Any client-submitted amount is completely discarded.
      - Transaction reference must be unique.
      - Receipt file is validated against MIME, extension, and magic bytes.
      - Receipt size is capped at 5 MB.
    """
    # 1. Validate course
    c_res = await db.execute(
        select(Course)
        .options(selectinload(Course.translations))
        .where(Course.id == course_id)
    )
    course = c_res.scalar_one_or_none()
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found.",
        )
    if course.status != "PUBLISHED" or not course.is_published:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Course is not published.",
        )

    payable_amount, is_free = calculate_course_payable_amount(course)
    if is_free:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This course is free. Please enroll directly without submitting payment.",
        )

    # 2. Validate payment method
    clean_method = payment_method.strip().upper()
    valid_methods = {e.value for e in PaymentMethodCode}
    if clean_method not in valid_methods:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid payment_method '{payment_method}'. Allowed: {sorted(valid_methods)}",
        )

    # 3. Validate transaction reference
    clean_ref = transaction_reference.strip()
    if len(clean_ref) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Transaction reference must be at least 3 characters long.",
        )

    ref_check = await db.execute(
        select(Payment).where(Payment.transaction_reference == clean_ref)
    )
    if ref_check.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A payment with this transaction reference has already been submitted.",
        )

    # 4. Check enrollment status
    enr_res = await db.execute(
        select(Enrollment).where(
            Enrollment.user_id == current_user.id,
            Enrollment.course_id == course.id,
        )
    )
    enrollment = enr_res.scalar_one_or_none()

    if enrollment:
        if enrollment.status == EnrollmentStatus.ACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already have an active enrollment in this course.",
            )
        # Check if user already has a pending submission
        pending_check = await db.execute(
            select(Payment).where(
                Payment.user_id == current_user.id,
                Payment.course_id == course.id,
                Payment.status == PaymentStatus.SUBMITTED.value,
            )
        )
        if pending_check.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A payment proof is already pending review for this course.",
            )
    else:
        # Auto-create pending enrollment if not yet initialized
        enrollment = Enrollment(
            user_id=current_user.id,
            course_id=course.id,
            status=EnrollmentStatus.PENDING_PAYMENT.value,
        )
        db.add(enrollment)
        await db.flush()

    # 5. Save receipt file (validates extension, MIME, magic bytes, 5MB limit)
    rel_path, file_size, content_type = await save_receipt_file(
        receipt_file, current_user.id
    )

    # 6. Create Payment record with server-calculated price
    payment = Payment(
        user_id=current_user.id,
        course_id=course.id,
        enrollment_id=enrollment.id,
        amount_pkr=payable_amount,  # strictly server-authoritative
        payment_method=clean_method,
        transaction_reference=clean_ref,
        receipt_image_path=rel_path,
        status=PaymentStatus.SUBMITTED.value,
    )
    db.add(payment)

    # 7. Update enrollment status to PAYMENT_SUBMITTED
    enrollment.status = EnrollmentStatus.PAYMENT_SUBMITTED.value

    await db.flush()
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PAYMENT_SUBMITTED",
            resource_type="payment",
            resource_id=payment.id,
            payload=json.dumps({
                "course_id": course.id,
                "amount_pkr": payable_amount,
                "payment_method": clean_method,
                "transaction_reference": clean_ref,
                "file_size": file_size,
            }),
        )
    )

    await db.commit()
    await db.refresh(payment)
    return payment


@router.get(
    "/student/payments/{payment_id}/receipt",
    summary="Download or stream payment receipt (own receipt only)",
)
async def get_student_receipt(
    payment_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Stream payment receipt image or PDF.
    Strict IDOR prevention: student can only view their own receipts.
    """
    stmt = select(Payment).where(
        Payment.id == payment_id,
        Payment.user_id == current_user.id,
    )
    res = await db.execute(stmt)
    payment = res.scalar_one_or_none()
    if not payment or not payment.receipt_image_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment receipt not found.",
        )

    try:
        abs_path = resolve_receipt_path(payment.receipt_image_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Receipt file does not exist on disk.",
        )

    ext = abs_path.suffix.lower()
    media_type = "application/pdf" if ext == ".pdf" else f"image/{ext.lstrip('.')}"
    return StreamingResponse(
        stream_file(abs_path),
        media_type=media_type,
        headers={
            "Content-Disposition": f'inline; filename="{abs_path.name}"',
        },
    )


# ──────────────────────────────────────────────────────────────────────────────
# Admin Payment Management Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.get(
    "/admin/payments",
    response_model=AdminPaymentListResponse,
    summary="List payments with filtering and pagination (Staff only)",
)
async def list_admin_payments(
    status_filter: Optional[str] = Query(None, alias="status"),
    course_id: Optional[str] = Query(None),
    payment_method: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_permission(PermissionEnum.PAYMENTS_READ)),
    db: AsyncSession = Depends(get_db),
):
    """
    Admin listing of submitted and processed payments with optional filters.
    """
    conditions = []
    if status_filter:
        conditions.append(Payment.status == status_filter.strip().upper())
    if course_id:
        conditions.append(Payment.course_id == course_id)
    if payment_method:
        conditions.append(Payment.payment_method == payment_method.strip().upper())

    count_stmt = select(func.count(Payment.id))
    if conditions:
        count_stmt = count_stmt.where(*conditions)
    total_res = await db.execute(count_stmt)
    total = total_res.scalar() or 0

    total_pages = math.ceil(total / page_size) if total > 0 else 1
    offset = (page - 1) * page_size

    stmt = (
        select(Payment)
        .options(
            selectinload(Payment.user),
            selectinload(Payment.enrollment)
            .selectinload(Enrollment.course)
            .selectinload(Course.translations),
        )
        .order_by(Payment.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    if conditions:
        stmt = stmt.where(*conditions)

    res = await db.execute(stmt)
    payments = res.scalars().all()

    items: List[AdminPaymentItem] = []
    for p in payments:
        u_info = (
            AdminPaymentUser(
                id=p.user.id,
                full_name=p.user.full_name,
                email=p.user.email,
            )
            if p.user
            else None
        )
        course = p.enrollment.course if (p.enrollment and p.enrollment.course) else None
        c_info = (
            AdminPaymentCourse(
                id=course.id,
                title=resolve_course_title(course),
                slug=course.slug,
            )
            if course
            else None
        )

        items.append(
            AdminPaymentItem(
                id=p.id,
                user_id=p.user_id,
                course_id=p.course_id,
                enrollment_id=p.enrollment_id,
                amount_pkr=float(p.amount_pkr),
                payment_method=p.payment_method,
                transaction_reference=p.transaction_reference,
                receipt_image_path=p.receipt_image_path,
                status=p.status,
                verified_by_user_id=p.verified_by_user_id,
                verified_at=p.verified_at,
                admin_notes=p.admin_notes,
                created_at=p.created_at,
                user=u_info,
                course=c_info,
            )
        )

    return AdminPaymentListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/admin/payments/{payment_id}/receipt",
    summary="Download or stream payment receipt for admin review",
)
async def get_admin_receipt(
    payment_id: str,
    current_user: User = Depends(require_permission(PermissionEnum.PAYMENTS_READ)),
    db: AsyncSession = Depends(get_db),
):
    """
    Stream payment receipt image or PDF for staff inspection.
    """
    stmt = select(Payment).where(Payment.id == payment_id)
    res = await db.execute(stmt)
    payment = res.scalar_one_or_none()
    if not payment or not payment.receipt_image_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment receipt not found.",
        )

    try:
        abs_path = resolve_receipt_path(payment.receipt_image_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Receipt file does not exist on disk.",
        )

    ext = abs_path.suffix.lower()
    media_type = "application/pdf" if ext == ".pdf" else f"image/{ext.lstrip('.')}"
    return StreamingResponse(
        stream_file(abs_path),
        media_type=media_type,
        headers={
            "Content-Disposition": f'inline; filename="{abs_path.name}"',
        },
    )


@router.post(
    "/admin/payments/{payment_id}/verify",
    response_model=PaymentRead,
    summary="Verify payment proof and activate student enrollment",
)
async def verify_payment(
    payment_id: str,
    body: Optional[PaymentVerifyRequest] = None,
    current_user: User = Depends(require_permission(PermissionEnum.PAYMENTS_VERIFY)),
    db: AsyncSession = Depends(get_db),
):
    """
    Verify payment proof.
    Transactional & Idempotent:
      - Uses row lock.
      - Sets Payment status -> VERIFIED.
      - Sets associated Enrollment status -> ACTIVE.
      - Sets enrolled_at timestamp.
      - Writes AuditLog.
    """
    payment = await db.get(Payment, payment_id, with_for_update=True)
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )

    if payment.status == PaymentStatus.VERIFIED.value:
        return payment

    if payment.status != PaymentStatus.SUBMITTED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment with status '{payment.status}' cannot be verified.",
        )

    now = datetime.now(timezone.utc)
    payment.status = PaymentStatus.VERIFIED.value
    payment.verified_by_user_id = current_user.id
    payment.verified_at = now
    if body and body.admin_notes:
        payment.admin_notes = body.admin_notes

    # Update associated enrollment
    if payment.enrollment_id:
        enrollment = await db.get(Enrollment, payment.enrollment_id, with_for_update=True)
        if enrollment:
            enrollment.status = EnrollmentStatus.ACTIVE.value
            enrollment.enrolled_at = now

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PAYMENT_VERIFIED",
            resource_type="payment",
            resource_id=payment.id,
            payload=json.dumps({
                "enrollment_id": payment.enrollment_id,
                "amount_pkr": float(payment.amount_pkr),
                "verified_by": current_user.id,
            }),
        )
    )

    await db.commit()
    await db.refresh(payment)
    return payment


@router.post(
    "/admin/payments/{payment_id}/reject",
    response_model=PaymentRead,
    summary="Reject payment proof with mandatory reason",
)
async def reject_payment(
    payment_id: str,
    body: PaymentRejectRequest,
    current_user: User = Depends(require_permission(PermissionEnum.PAYMENTS_VERIFY)),
    db: AsyncSession = Depends(get_db),
):
    """
    Reject payment proof.
    - Requires mandatory rejection notes/reason.
    - Sets Payment status -> REJECTED.
    - Sets associated Enrollment status -> PAYMENT_REJECTED.
    - Classroom access remains locked (403).
    - Writes AuditLog.
    """
    payment = await db.get(Payment, payment_id, with_for_update=True)
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )

    if payment.status != PaymentStatus.SUBMITTED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment with status '{payment.status}' cannot be rejected.",
        )

    now = datetime.now(timezone.utc)
    payment.status = PaymentStatus.REJECTED.value
    payment.verified_by_user_id = current_user.id
    payment.verified_at = now
    payment.admin_notes = body.admin_notes

    if payment.enrollment_id:
        enrollment = await db.get(Enrollment, payment.enrollment_id, with_for_update=True)
        if enrollment:
            enrollment.status = EnrollmentStatus.PAYMENT_REJECTED.value

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PAYMENT_REJECTED",
            resource_type="payment",
            resource_id=payment.id,
            payload=json.dumps({
                "enrollment_id": payment.enrollment_id,
                "reason": body.admin_notes,
                "rejected_by": current_user.id,
            }),
        )
    )

    await db.commit()
    await db.refresh(payment)
    return payment


# ──────────────────────────────────────────────────────────────────────────────
# Admin Payment Account Configuration Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.get(
    "/admin/payment-accounts",
    response_model=List[PaymentAccountConfigRead],
    summary="List all payment account configs (active and inactive)",
)
async def list_admin_payment_accounts(
    current_user: User = Depends(
        require_permission(PermissionEnum.FINANCE_CONFIG_MANAGE)
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Admin listing of all payment account destination configurations.
    """
    stmt = select(PaymentAccountConfig).order_by(PaymentAccountConfig.method_code)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.put(
    "/admin/payment-accounts/{method_code}",
    response_model=PaymentAccountConfigRead,
    summary="Create or update manual payment destination config",
)
async def upsert_payment_account(
    method_code: str,
    body: PaymentAccountConfigUpdate,
    current_user: User = Depends(
        require_permission(PermissionEnum.FINANCE_CONFIG_MANAGE)
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Upsert manual payment account instructions for a payment method code.
    Zero hardcoded account numbers. Fully manageable by admin.
    """
    clean_code = method_code.strip().upper()
    valid_methods = {e.value for e in PaymentMethodCode}
    if clean_code not in valid_methods:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid method_code '{method_code}'. Allowed: {sorted(valid_methods)}",
        )

    stmt = select(PaymentAccountConfig).where(
        PaymentAccountConfig.method_code == clean_code
    )
    res = await db.execute(stmt)
    config = res.scalar_one_or_none()

    is_new = False
    if not config:
        is_new = True
        config = PaymentAccountConfig(method_code=clean_code)
        db.add(config)

    config.account_title = body.account_title.strip()
    config.account_number_masked = body.account_number_masked.strip()
    config.account_identifier = (
        body.account_identifier.strip() if body.account_identifier else None
    )
    config.bank_name = body.bank_name.strip() if body.bank_name else None
    config.instructions_ur = body.instructions_ur
    config.instructions_ar = body.instructions_ar
    config.instructions_en = body.instructions_en
    config.is_active = body.is_active

    await db.flush()
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="PAYMENT_ACCOUNT_CONFIG_UPDATED"
            if not is_new
            else "PAYMENT_ACCOUNT_CONFIG_CREATED",
            resource_type="payment_account_config",
            resource_id=config.id,
            payload=json.dumps({
                "method_code": clean_code,
                "account_title": config.account_title,
                "is_active": config.is_active,
            }),
        )
    )

    await db.commit()
    await db.refresh(config)
    return config
