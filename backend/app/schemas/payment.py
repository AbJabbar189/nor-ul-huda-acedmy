from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class PaymentAccountConfigRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    method_code: str
    account_title: str
    account_number_masked: str
    account_identifier: Optional[str] = None
    bank_name: Optional[str] = None
    instructions_ur: Optional[str] = None
    instructions_ar: Optional[str] = None
    instructions_en: Optional[str] = None
    is_active: bool


class PaymentAccountConfigUpdate(BaseModel):
    account_title: str
    account_number_masked: str
    account_identifier: Optional[str] = None
    bank_name: Optional[str] = None
    instructions_ur: Optional[str] = None
    instructions_ar: Optional[str] = None
    instructions_en: Optional[str] = None
    is_active: bool = True


class PaymentSubmissionCreate(BaseModel):
    course_id: str
    payment_method: str  # JAZZCASH | EASYPAISA | BANK_TRANSFER
    transaction_reference: str
    amount_pkr: Optional[float] = None  # Client input ignored in favor of server calculation


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    course_id: str
    enrollment_id: Optional[str] = None
    amount_pkr: float
    payment_method: str
    transaction_reference: str
    receipt_image_path: Optional[str] = None
    status: str
    admin_notes: Optional[str] = None
    verified_at: Optional[datetime] = None
    created_at: datetime


class PaymentVerifyRequest(BaseModel):
    admin_notes: Optional[str] = None


class PaymentRejectRequest(BaseModel):
    admin_notes: str = Field(..., min_length=3, description="Reason for rejecting the payment proof")


class EnrollmentCreateRequest(BaseModel):
    course_id: str


class EnrollmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    course_id: str
    status: str
    payable_amount: float
    is_free: bool
    enrolled_at: Optional[datetime] = None
    created_at: datetime


class StudentEnrollmentCourseInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    slug: str
    category_slug: Optional[str] = None
    level: str
    price_pkr: Optional[float] = None
    discount_price_pkr: Optional[float] = None
    payable_amount: float = 0.0
    cover_image_url: Optional[str] = None


class StudentEnrollmentItem(BaseModel):
    id: str
    course_id: str
    status: str
    enrolled_at: Optional[datetime] = None
    created_at: datetime
    course: StudentEnrollmentCourseInfo
    latest_payment_status: Optional[str] = None
    latest_payment_id: Optional[str] = None
    latest_payment_notes: Optional[str] = None


class AdminPaymentUser(BaseModel):
    id: str
    full_name: str
    email: str


class AdminPaymentCourse(BaseModel):
    id: str
    title: str
    slug: str


class AdminPaymentItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    course_id: str
    enrollment_id: Optional[str] = None
    amount_pkr: float
    payment_method: str
    transaction_reference: str
    receipt_image_path: Optional[str] = None
    status: str
    verified_by_user_id: Optional[str] = None
    verified_at: Optional[datetime] = None
    admin_notes: Optional[str] = None
    created_at: datetime
    user: Optional[AdminPaymentUser] = None
    course: Optional[AdminPaymentCourse] = None


class AdminPaymentListResponse(BaseModel):
    items: List[AdminPaymentItem]
    total: int
    page: int
    page_size: int
    total_pages: int
