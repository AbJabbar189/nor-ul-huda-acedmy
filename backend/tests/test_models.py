import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User, StudentProfile, TeacherProfile
from app.models.course import CourseCategory, Course, CourseTranslation
from app.models.curriculum import Module, Lesson, LessonProgress
from app.models.enrollment import Enrollment
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_user_and_profiles_relationships(db_session: AsyncSession):
    student_user = User(
        email="talib@noorulhuda.test",
        full_name="Talib e Ilm",
        password_hash=hash_password("SecurePass@123"),
    )
    db_session.add(student_user)
    await db_session.flush()

    student_profile = StudentProfile(
        user_id=student_user.id,
        admission_number="NHA-2026-001",
        academic_notes="Enrolled in Arabic Grammar foundation",
    )
    db_session.add(student_profile)
    await db_session.flush()

    # Verify 1-to-1 relationship
    res = await db_session.execute(select(User).where(User.id == student_user.id))
    u = res.scalar_one()
    assert u.student_profile is not None
    assert u.student_profile.admission_number == "NHA-2026-001"


@pytest.mark.asyncio
async def test_course_translations_and_curriculum(db_session: AsyncSession):
    category = CourseCategory(
        slug="arabic-grammar",
        title_ur="قواعدِ لسان",
        title_ar="قواعد اللسان",
        title_en="Arabic Syntax",
    )
    db_session.add(category)
    await db_session.flush()

    course = Course(
        slug="arabic-grammar-nahw",
        category_id=category.id,
        level="Foundational",
        duration_weeks=16,
        is_published=False,
        is_draft=True,
    )
    db_session.add(course)
    await db_session.flush()

    # Add translations for Urdu and Arabic
    trans_ur = CourseTranslation(
        course_id=course.id,
        language_code="ur",
        title="علم النحو (عربی گرامر)",
        short_description="عربی جملے کی ساخت اور اعراب",
    )
    trans_ar = CourseTranslation(
        course_id=course.id,
        language_code="ar",
        title="علم النحو العربي",
        short_description="دراسة شاملة لتركيب الجملة",
    )
    db_session.add_all([trans_ur, trans_ar])
    await db_session.flush()

    # Add Module and Lesson
    mod = Module(
        course_id=course.id,
        order_index=1,
        title_ur="مقدمة في علم النحو",
        title_ar="مقدمة في علم النحو",
        title_en="Introduction to Nahw",
    )
    db_session.add(mod)
    await db_session.flush()

    lesson = Lesson(
        module_id=mod.id,
        order_index=1,
        title_ur="تعریفِ کلمہ و کلام",
        title_ar="تعريف الكلمة والكلام",
        title_en="Definition of Kalimah & Kalam",
        is_free_preview=True,
        video_provider="independent",
        duration_seconds=900,
    )
    db_session.add(lesson)
    await db_session.flush()

    # Query back and verify hierarchy
    res = await db_session.execute(select(Course).where(Course.id == course.id))
    c = res.scalar_one()
    assert len(c.translations) == 2
    assert len(c.modules) == 1
    assert len(c.modules[0].lessons) == 1
    assert c.modules[0].lessons[0].title_ur == "تعریفِ کلمہ و کلام"


@pytest.mark.asyncio
async def test_enrollment_unique_constraint(db_session: AsyncSession):
    user = User(
        email="student2@noorulhuda.test",
        full_name="Student Two",
        password_hash=hash_password("Pass123!"),
    )
    course = Course(
        slug="spoken-arabic",
        level="Beginner",
        is_draft=True,
    )
    db_session.add_all([user, course])
    await db_session.flush()

    enr1 = Enrollment(user_id=user.id, course_id=course.id, status="ACTIVE")
    db_session.add(enr1)
    await db_session.flush()

    # Duplicate enrollment must fail unique constraint
    enr2 = Enrollment(user_id=user.id, course_id=course.id, status="PENDING_PAYMENT")
    db_session.add(enr2)
    with pytest.raises(IntegrityError):
        await db_session.flush()
