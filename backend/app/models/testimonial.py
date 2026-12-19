import uuid
from typing import Optional
from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base, TimestampMixin


def gen_uuid() -> str:
    return str(uuid.uuid4())


class StudentTestimonial(Base, TimestampMixin):
    __tablename__ = "student_testimonials"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    student_name: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
    )
    location: Mapped[Optional[str]] = mapped_column(
        String(120),
        nullable=True,
    )
    course_name: Mapped[Optional[str]] = mapped_column(
        String(150),
        nullable=True,
    )
    rating: Mapped[int] = mapped_column(
        Integer,
        default=5,
        nullable=False,
    )
    review_text: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    is_arabic: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    is_approved: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        index=True,
    )
