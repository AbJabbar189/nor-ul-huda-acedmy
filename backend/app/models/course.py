import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, TimestampMixin

def gen_uuid() -> str:
    return str(uuid.uuid4())


class CourseCategory(Base, TimestampMixin):
    __tablename__ = "course_categories"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    slug: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        index=True,
        nullable=False,
    )
    title_ur: Mapped[str] = mapped_column(String(150), nullable=False)
    title_ar: Mapped[str] = mapped_column(String(150), nullable=False)
    title_en: Mapped[str] = mapped_column(String(150), nullable=False)

    courses: Mapped[List["Course"]] = relationship(
        "Course",
        back_populates="category",
    )


class Course(Base, TimestampMixin):
    __tablename__ = "courses"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    slug: Mapped[str] = mapped_column(
        String(120),
        unique=True,
        index=True,
        nullable=False,
    )
    category_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("course_categories.id", ondelete="SET NULL"),
        nullable=True,
    )
    instructor_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    price_pkr: Mapped[Optional[float]] = mapped_column(
        Numeric(10, 2),
        nullable=True,  # Editable, nullable in draft stage
    )
    discount_price_pkr: Mapped[Optional[float]] = mapped_column(
        Numeric(10, 2),
        nullable=True,
    )
    duration_weeks: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )
    level: Mapped[str] = mapped_column(
        String(50),
        default="Foundational",
        nullable=False,
    )
    is_published: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    is_draft: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )
    # Phase 5: Explicit lifecycle state machine
    status: Mapped[str] = mapped_column(
        String(30),
        default="DRAFT",
        nullable=False,
        index=True,
    )
    # Phase 5: Per-course lesson unlock strategy (FLEXIBLE | SEQUENTIAL)
    unlock_mode: Mapped[str] = mapped_column(
        String(20),
        default="FLEXIBLE",
        nullable=False,
    )
    # Stage 6.4: Course Review & Publishing Workflow
    review_status: Mapped[str] = mapped_column(
        String(30),
        default="DRAFT",
        nullable=False,
        index=True,
    )
    review_feedback: Mapped[Optional[str]] = mapped_column(
        Text,
        nullable=True,
    )
    reviewed_by_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    reviewer: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[reviewed_by_id],
        lazy="selectin",
    )

    # Relationships
    category: Mapped[Optional["CourseCategory"]] = relationship(
        "CourseCategory",
        back_populates="courses",
    )
    translations: Mapped[List["CourseTranslation"]] = relationship(
        "CourseTranslation",
        back_populates="course",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    modules: Mapped[List["Module"]] = relationship(
        "Module",
        back_populates="course",
        cascade="all, delete-orphan",
        order_by="Module.order_index",
        lazy="selectin",
    )
    enrollments: Mapped[List["Enrollment"]] = relationship(
        "Enrollment",
        back_populates="course",
        cascade="all, delete-orphan",
    )


class CourseTranslation(Base, TimestampMixin):
    __tablename__ = "course_translations"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    course_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("courses.id", ondelete="CASCADE"),
        nullable=False,
    )
    language_code: Mapped[str] = mapped_column(
        String(10),  # "ur" | "ar" | "en"
        nullable=False,
    )
    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    short_description: Mapped[Optional[str]] = mapped_column(
        Text,
        nullable=True,
    )
    full_description: Mapped[Optional[str]] = mapped_column(
        Text,
        nullable=True,
    )
    highlights: Mapped[Optional[str]] = mapped_column(
        Text,  # Stored as JSON or structured delimiter
        nullable=True,
    )

    __table_args__ = (
        UniqueConstraint("course_id", "language_code", name="uq_course_translation"),
        Index("ix_course_translation_lang", "course_id", "language_code"),
    )

    course: Mapped["Course"] = relationship("Course", back_populates="translations")
