from enum import Enum
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, TimestampMixin

def gen_uuid() -> str:
    return str(uuid.uuid4())


class PaymentStatus(str, Enum):
    SUBMITTED = "SUBMITTED"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"
    REFUNDED = "REFUNDED"


class PaymentMethodCode(str, Enum):
    JAZZCASH = "JAZZCASH"
    EASYPAISA = "EASYPAISA"
    BANK_TRANSFER = "BANK_TRANSFER"


class Payment(Base, TimestampMixin):
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    user_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    course_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("courses.id", ondelete="RESTRICT"),
        nullable=False,
    )
    enrollment_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("enrollments.id", ondelete="SET NULL"),
        nullable=True,
    )
    amount_pkr: Mapped[float] = mapped_column(
        Numeric(10, 2),
        nullable=False,
    )
    payment_method: Mapped[str] = mapped_column(
        String(50),  # JAZZCASH | EASYPAISA | BANK_TRANSFER
        nullable=False,
    )
    transaction_reference: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        index=True,
        nullable=False,
    )
    receipt_image_path: Mapped[Optional[str]] = mapped_column(
        String(500),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        String(50),
        default="SUBMITTED",  # SUBMITTED | VERIFIED | REJECTED | REFUNDED
        index=True,
        nullable=False,
    )
    verified_by_user_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    verified_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    admin_notes: Mapped[Optional[str]] = mapped_column(
        Text,
        nullable=True,
    )

    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        foreign_keys=[user_id],
        back_populates="payments",
    )
    verified_by_user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[verified_by_user_id],
    )
    enrollment: Mapped[Optional["Enrollment"]] = relationship(
        "Enrollment",
        back_populates="payments",
    )


class PaymentAccountConfig(Base, TimestampMixin):
    """
    Configurable manual payment destination details managed by Admin.
    Zero hardcoded account credentials.
    """
    __tablename__ = "payment_account_configs"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    method_code: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        index=True,
        nullable=False,  # JAZZCASH | EASYPAISA | BANK_TRANSFER
    )
    account_title: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )
    account_number_masked: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    account_identifier: Mapped[Optional[str]] = mapped_column(
        String(100),
        nullable=True,
    )
    bank_name: Mapped[Optional[str]] = mapped_column(
        String(150),
        nullable=True,
    )
    instructions_ur: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    instructions_ar: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    instructions_en: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )
