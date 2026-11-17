from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class PaymentAccountConfigRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    method_code: str
    account_title: str
    account_number_masked: str
    bank_name: Optional[str] = None
    instructions_ur: Optional[str] = None
    instructions_ar: Optional[str] = None
    instructions_en: Optional[str] = None
    is_active: bool


class PaymentSubmissionCreate(BaseModel):
    course_id: str
    amount_pkr: float
    payment_method: str  # JAZZCASH | EASYPAISA | BANK_TRANSFER
    transaction_reference: str
    receipt_image_path: Optional[str] = None


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    course_id: str
    enrollment_id: Optional[str] = None
    amount_pkr: float
    payment_method: str
    transaction_reference: str
    status: str
    created_at: datetime
