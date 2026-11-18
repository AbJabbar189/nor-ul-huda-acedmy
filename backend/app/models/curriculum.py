import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, TimestampMixin

def gen_uuid() -> str:
    return str(uuid.uuid4())


class Module(Base, TimestampMixin):
    __tablename__ = "modules"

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
    order_index: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )
    title_ur: Mapped[str] = mapped_column(String(255), nullable=False)
    title_ar: Mapped[str] = mapped_column(String(255), nullable=False)
    title_en: Mapped[str] = mapped_column(String(255), nullable=False)

    __table_args__ = (
        Index("ix_module_course_order", "course_id", "order_index"),
    )

    course: Mapped["Course"] = relationship("Course", back_populates="modules")
    lessons: Mapped[List["Lesson"]] = relationship(
        "Lesson",
        back_populates="module",
        cascade="all, delete-orphan",
        order_by="Lesson.order_index",
        lazy="selectin",
    )


class Lesson(Base, TimestampMixin):
    __tablename__ = "lessons"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    module_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("modules.id", ondelete="CASCADE"),
        nullable=False,
    )
    order_index: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )
    title_ur: Mapped[str] = mapped_column(String(255), nullable=False)
    title_ar: Mapped[str] = mapped_column(String(255), nullable=False)
    title_en: Mapped[str] = mapped_column(String(255), nullable=False)
    is_free_preview: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    duration_seconds: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )
    video_provider: Mapped[str] = mapped_column(
        String(50),
        default="mock",  # mock | bunny | cloudflare | youtube | independent
        nullable=False,
    )
    video_id: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    # Phase 5: Lesson type (VIDEO | TEXT | HYBRID | RESOURCE_ONLY)
    lesson_type: Mapped[str] = mapped_column(
        String(30),
        default="VIDEO",
        nullable=False,
    )
    # Phase 5: Trilingual text / lecture-notes body
    content_ur: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    content_ar: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    content_en: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # Phase 5: Per-lesson publish flag (lets instructors draft inside active courses)
    is_published: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )
    # Phase 5: Optional prerequisite lesson (granular sequential chains)
    prerequisite_lesson_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("lessons.id", ondelete="SET NULL"),
        nullable=True,
    )

    __table_args__ = (
        Index("ix_lesson_module_order", "module_id", "order_index"),
    )

    module: Mapped["Module"] = relationship("Module", back_populates="lessons")
    # Self-referential prerequisite relationship
    prerequisite: Mapped[Optional["Lesson"]] = relationship(
        "Lesson",
        remote_side="Lesson.id",
        foreign_keys="[Lesson.prerequisite_lesson_id]",
    )
    resources: Mapped[List["LessonResource"]] = relationship(
        "LessonResource",
        back_populates="lesson",
        cascade="all, delete-orphan",
    )
    progress_records: Mapped[List["LessonProgress"]] = relationship(
        "LessonProgress",
        back_populates="lesson",
        cascade="all, delete-orphan",
    )


class LessonResource(Base, TimestampMixin):
    __tablename__ = "lesson_resources"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    lesson_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("lessons.id", ondelete="CASCADE"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_type: Mapped[str] = mapped_column(String(50), default="application/pdf", nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # Phase 5: Protected flag and download analytics
    is_protected: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    download_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    lesson: Mapped["Lesson"] = relationship("Lesson", back_populates="resources")


class LessonProgress(Base, TimestampMixin):
    __tablename__ = "lesson_progress"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=gen_uuid,
    )
    enrollment_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("enrollments.id", ondelete="CASCADE"),
        nullable=False,
    )
    lesson_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("lessons.id", ondelete="CASCADE"),
        nullable=False,
    )
    is_completed: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    last_second: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )
    # Stage 6.1: Heartbeat tracking and session isolation
    watched_seconds: Mapped[int] = mapped_column(
        Integer,
        server_default="0",
        default=0,
        nullable=False,
    )
    last_heartbeat_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    active_session_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        nullable=True,
    )
    session_expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    __table_args__ = (
        UniqueConstraint("enrollment_id", "lesson_id", name="uq_enrollment_lesson_progress"),
    )

    enrollment: Mapped["Enrollment"] = relationship("Enrollment", back_populates="lesson_progress")
    lesson: Mapped["Lesson"] = relationship("Lesson", back_populates="progress_records")
