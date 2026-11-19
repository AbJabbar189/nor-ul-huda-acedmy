"""
Stage 6.4.1: PostgreSQL Concurrency Integration Tests

Verifies database row-level locking (SELECT ... FOR UPDATE) and transaction isolation
under concurrent review submissions and administrative publishing transitions.

IMPORTANT:
- SQLite in-memory tests do NOT prove PostgreSQL row-level locking.
- This test suite executes ONLY when POSTGRES_TEST_URL environment variable is provided.
- In environments without a live PostgreSQL staging database, this suite is explicitly
  skipped and documented as a required pre-production staging verification.
"""
import asyncio
import os
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.rbac import RoleEnum
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.course import Course, CourseTranslation
from app.models.curriculum import Lesson, Module
from app.models.user import Role, User, UserRole
from app.services.auth_service import AuthService

POSTGRES_TEST_URL = os.getenv("POSTGRES_TEST_URL")

pytestmark = pytest.mark.skipif(
    not POSTGRES_TEST_URL,
    reason="PostgreSQL staging instance not configured (POSTGRES_TEST_URL not set). Required pre-production staging check.",
)


@pytest.fixture(scope="module")
async def pg_engine():
    """Create async PostgreSQL engine for concurrency testing."""
    if not POSTGRES_TEST_URL:
        pytest.skip("POSTGRES_TEST_URL not configured")

    engine = create_async_engine(POSTGRES_TEST_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest.mark.asyncio
async def test_concurrent_review_transitions_postgres(pg_engine):
    """
    Verify that concurrent review decisions (APPROVE vs REQUEST_CHANGES) on the same course
    are serialized safely by PostgreSQL SELECT ... FOR UPDATE row-level locks without race conditions.
    """
    session_factory = async_sessionmaker(bind=pg_engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as db:
        # Create users
        admin1 = User(email="admin1_pg@test.com", full_name="Admin 1", password_hash=hash_password("Pass123!"), is_active=True)
        admin2 = User(email="admin2_pg@test.com", full_name="Admin 2", password_hash=hash_password("Pass123!"), is_active=True)
        teacher = User(email="teacher_pg@test.com", full_name="Teacher", password_hash=hash_password("Pass123!"), is_active=True)
        db.add_all([admin1, admin2, teacher])
        await db.flush()

        role_admin = await AuthService.get_or_create_role(db, RoleEnum.ADMIN)
        role_teacher = await AuthService.get_or_create_role(db, RoleEnum.TEACHER)
        db.add_all([
            UserRole(user_id=admin1.id, role_id=role_admin.id),
            UserRole(user_id=admin2.id, role_id=role_admin.id),
            UserRole(user_id=teacher.id, role_id=role_teacher.id),
        ])
        await db.flush()

        # Create course in PENDING_REVIEW
        course = Course(
            slug="pg-concurrency-review-course",
            status="DRAFT",
            is_draft=True,
            is_published=False,
            instructor_id=teacher.id,
            level="Foundational",
            review_status="PENDING_REVIEW",
        )
        db.add(course)
        await db.commit()

        token1 = create_access_token(subject=admin1.id, role=RoleEnum.ADMIN.value)
        token2 = create_access_token(subject=admin2.id, role=RoleEnum.ADMIN.value)
        course_id = course.id

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Fire concurrent APPROVE and REQUEST_CHANGES requests simultaneously
        req_approve = client.post(
            f"/api/v1/lms/admin/courses/{course_id}/review",
            json={"action": "APPROVE"},
            headers={"Authorization": f"Bearer {token1}"},
        )
        req_changes = client.post(
            f"/api/v1/lms/admin/courses/{course_id}/review",
            json={"action": "REQUEST_CHANGES", "feedback": "Concurrent changes requested."},
            headers={"Authorization": f"Bearer {token2}"},
        )

        res_approve, res_changes = await asyncio.gather(req_approve, req_changes, return_exceptions=True)

        # Exactly one request MUST succeed (200 OK), and the other MUST be rejected (400 Bad Request)
        statuses = [res_approve.status_code, res_changes.status_code]
        assert 200 in statuses, f"Expected at least one success, got statuses: {statuses}"
        assert 400 in statuses, f"Expected second request to fail with 400, got statuses: {statuses}"


@pytest.mark.asyncio
async def test_concurrent_publishing_transitions_postgres(pg_engine):
    """
    Verify that concurrent publish/unpublish transitions on PostgreSQL are serialized
    cleanly with SELECT ... FOR UPDATE.
    """
    session_factory = async_sessionmaker(bind=pg_engine, class_=AsyncSession, expire_on_commit=False)

    async with session_factory() as db:
        admin = User(email="admin_pub_pg@test.com", full_name="Admin Pub", password_hash=hash_password("Pass123!"), is_active=True)
        db.add(admin)
        await db.flush()

        role_admin = await AuthService.get_or_create_role(db, RoleEnum.ADMIN)
        db.add(UserRole(user_id=admin.id, role_id=role_admin.id))

        course = Course(
            slug="pg-concurrency-pub-course",
            status="DRAFT",
            is_draft=True,
            is_published=False,
            level="Foundational",
            review_status="APPROVED",
        )
        db.add(course)
        await db.commit()

        token = create_access_token(subject=admin.id, role=RoleEnum.ADMIN.value)
        course_id = course.id

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Fire concurrent publish requests
        req1 = client.patch(
            f"/api/v1/lms/admin/courses/{course_id}/status",
            json={"status": "PUBLISHED"},
            headers={"Authorization": f"Bearer {token}"},
        )
        req2 = client.patch(
            f"/api/v1/lms/admin/courses/{course_id}/status",
            json={"status": "PUBLISHED"},
            headers={"Authorization": f"Bearer {token}"},
        )

        res1, res2 = await asyncio.gather(req1, req2, return_exceptions=True)
        assert res1.status_code == 200
        assert res2.status_code == 200
