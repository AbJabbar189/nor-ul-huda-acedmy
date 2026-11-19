import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from app.config import Settings
from app.core.csrf import generate_csrf_token
from app.core.rate_limit import login_rate_limiter
from app.core.rbac import RoleEnum
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.main import app
from app.models.course import Course
from app.models.user import Role, StudentProfile, User, UserRole
from app.services.auth_service import AuthService
from sqlalchemy.ext.asyncio import AsyncSession


@pytest.mark.asyncio
async def test_public_registration_creates_student_only(db_session: AsyncSession):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "email": "newstudent@example.com",
            "password": "StudentPassword@123",
            "full_name": "New Registered Student",
            "phone_number": "+923001234567",
        }
        res = await client.post("/api/v1/auth/register", json=payload)
        if res.status_code != 201:
            print("ERROR RES:", res.json())
        assert res.status_code == 201
        data = res.json()
        assert data["email"] == "newstudent@example.com"

        # Verify on backend database that ONLY STUDENT role was assigned
        user = await db_session.get(User, data["id"])
        assert user is not None
        roles = [ur.role.name for ur in user.user_roles]
        assert roles == [RoleEnum.STUDENT.value]
        assert RoleEnum.ADMIN.value not in roles
        assert RoleEnum.SUPER_ADMIN.value not in roles


@pytest.mark.asyncio
async def test_unauthorized_access_without_token():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/auth/me")
        assert res.status_code == 401
        assert "Authentication required" in res.json()["detail"]


@pytest.mark.asyncio
async def test_student_attempting_admin_privileges(db_session: AsyncSession):
    # Setup Student
    student = User(
        email="attempting_student@noorulhuda.test",
        full_name="Normal Student",
        password_hash=hash_password("Pass12345!"),
    )
    db_session.add(student)
    await db_session.flush()

    role = await AuthService.get_or_create_role(db_session, RoleEnum.STUDENT)
    db_session.add(UserRole(user_id=student.id, role_id=role.id))
    await db_session.commit()

    token = create_access_token(subject=student.id, role="STUDENT")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Student attempts calling Admin endpoint
        res = await client.post(
            "/api/v1/admin/staff",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "email": "fakeadmin@noorulhuda.test",
                "password": "FakePassword123!",
                "full_name": "Fake Admin",
                "role": "ADMIN",
            },
        )
        assert res.status_code == 403
        assert "Forbidden" in res.json()["detail"]


@pytest.mark.asyncio
async def test_student_accessing_another_student_data_idor(db_session: AsyncSession):
    # Setup Student A and Student B
    student_a = User(
        email="student_a@noorulhuda.test",
        full_name="Student Alpha",
        password_hash=hash_password("Pass123!"),
    )
    student_b = User(
        email="student_b@noorulhuda.test",
        full_name="Student Beta",
        password_hash=hash_password("Pass123!"),
    )
    db_session.add_all([student_a, student_b])
    await db_session.flush()

    role = await AuthService.get_or_create_role(db_session, RoleEnum.STUDENT)
    db_session.add_all([
        UserRole(user_id=student_a.id, role_id=role.id),
        UserRole(user_id=student_b.id, role_id=role.id),
        StudentProfile(user_id=student_a.id, admission_number="NHA-001"),
        StudentProfile(user_id=student_b.id, admission_number="NHA-002", bio="Confidential notes"),
    ])
    await db_session.commit()

    token_a = create_access_token(subject=student_a.id, role="STUDENT")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Student A accesses Student A's own profile -> Allowed
        res_own = await client.get(
            f"/api/v1/students/{student_a.id}/profile",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert res_own.status_code == 200
        assert res_own.json()["admission_number"] == "NHA-001"

        # Student A attempts accessing Student B's profile -> IDOR blocked
        res_other = await client.get(
            f"/api/v1/students/{student_b.id}/profile",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert res_other.status_code == 403
        assert "not authorized" in res_other.json()["detail"]


@pytest.mark.asyncio
async def test_teacher_accessing_unauthorized_course(db_session: AsyncSession):
    # Setup Teacher A and Teacher B
    teacher_a = User(
        email="ustadh_a@noorulhuda.test",
        full_name="Ustadh Alpha",
        password_hash=hash_password("Pass123!"),
    )
    teacher_b = User(
        email="ustadh_b@noorulhuda.test",
        full_name="Ustadh Beta",
        password_hash=hash_password("Pass123!"),
    )
    db_session.add_all([teacher_a, teacher_b])
    await db_session.flush()

    role = await AuthService.get_or_create_role(db_session, RoleEnum.TEACHER)
    db_session.add_all([
        UserRole(user_id=teacher_a.id, role_id=role.id),
        UserRole(user_id=teacher_b.id, role_id=role.id),
    ])

    course_b = Course(
        slug="course-assigned-to-b",
        instructor_id=teacher_b.id,
        level="Intermediate",
        price_pkr=4000.00,
    )
    db_session.add(course_b)
    await db_session.commit()

    token_teacher_a = create_access_token(subject=teacher_a.id, role="TEACHER")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Teacher A tries to modify Course B (assigned to Teacher B) -> Blocked
        res = await client.put(
            f"/api/v1/courses/{course_b.id}",
            headers={"Authorization": f"Bearer {token_teacher_a}"},
            json={"price_pkr": 9999.00},
        )
        assert res.status_code == 403
        assert "Teachers can only modify courses assigned to them" in res.json()["detail"]


@pytest.mark.asyncio
async def test_refresh_token_rotation_and_reuse_detection(db_session: AsyncSession):
    # Create User
    user = User(
        email="rotation_test@noorulhuda.test",
        full_name="Rotation Tester",
        password_hash=hash_password("RotationPass@123"),
    )
    db_session.add(user)
    await db_session.flush()
    role = await AuthService.get_or_create_role(db_session, RoleEnum.STUDENT)
    db_session.add(UserRole(user_id=user.id, role_id=role.id))
    await db_session.commit()

    # Step 1: User logs in, gets initial tokens
    _, _, raw_refresh_1, _ = await AuthService.login(
        db_session, "rotation_test@noorulhuda.test", "RotationPass@123"
    )

    # Step 2: Legitimate rotation -> Token 1 is rotated to Token 2
    _, _, raw_refresh_2, _ = await AuthService.rotate_refresh_token(
        db_session, raw_refresh_1
    )
    assert raw_refresh_1 != raw_refresh_2

    # Step 3: Attacker attempts to replay old raw_refresh_1 -> REUSE DETECTED!
    with pytest.raises(Exception) as exc_info:
        await AuthService.rotate_refresh_token(db_session, raw_refresh_1)
    assert "Token reuse detected" in str(exc_info.value)

    # Step 4: Token 2 should also now be revoked because the entire family was invalidated
    with pytest.raises(Exception) as exc_info2:
        await AuthService.rotate_refresh_token(db_session, raw_refresh_2)
    assert "Token reuse detected" in str(exc_info2.value)


@pytest.mark.asyncio
async def test_csrf_double_submit_and_cryptographic_session_binding(db_session: AsyncSession):
    # Setup User A (Legitimate session) and User B (Attacker / Other session)
    user_a = User(
        email="csrf_user_a@example.com",
        full_name="User Alpha",
        password_hash=hash_password("Pass123!"),
    )
    user_b = User(
        email="csrf_user_b@example.com",
        full_name="User Beta",
        password_hash=hash_password("Pass123!"),
    )
    db_session.add_all([user_a, user_b])
    await db_session.commit()

    token_a = create_access_token(subject=user_a.id, role="STUDENT")
    token_b = create_access_token(subject=user_b.id, role="STUDENT")

    valid_csrf_a = generate_csrf_token(user_a.id)
    csrf_b = generate_csrf_token(user_b.id)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Case 1: Missing X-CSRF-Token header -> 403 Forbidden
        client.cookies.set("access_token", token_a)
        client.cookies.set("csrf_token", valid_csrf_a)
        res_no_header = await client.post("/api/v1/auth/logout")
        assert res_no_header.status_code == 403
        assert "CSRF" in res_no_header.json()["detail"]

        # Case 2: Missing csrf_token cookie -> 403 Forbidden
        client.cookies.clear()
        client.cookies.set("access_token", token_a)
        res_no_cookie = await client.post(
            "/api/v1/auth/logout",
            headers={"x-csrf-token": valid_csrf_a},
        )
        assert res_no_cookie.status_code == 403

        # Case 3: Tampered/Modified CSRF token signature -> 403 Forbidden
        tampered_csrf = valid_csrf_a[:-6] + "abcdef"
        client.cookies.set("csrf_token", tampered_csrf)
        res_tampered = await client.post(
            "/api/v1/auth/logout",
            headers={"x-csrf-token": tampered_csrf},
        )
        assert res_tampered.status_code == 403
        assert "forged or belongs to another session" in res_tampered.json()["detail"]

        # Case 4: Cookie-injection / Cross-session token tossing attack -> 403 Forbidden
        # Attacker injects User B's CSRF token into User A's browser
        client.cookies.set("csrf_token", csrf_b)
        res_cross_session = await client.post(
            "/api/v1/auth/logout",
            headers={"x-csrf-token": csrf_b},
        )
        assert res_cross_session.status_code == 403
        assert "forged or belongs to another session" in res_cross_session.json()["detail"]

        # Case 5: Valid cryptographic token strictly bound to User A -> 200 OK
        client.cookies.set("csrf_token", valid_csrf_a)
        res_valid = await client.post(
            "/api/v1/auth/logout",
            headers={"x-csrf-token": valid_csrf_a},
        )
        assert res_valid.status_code == 200
        assert res_valid.json()["message"] == "Logged out successfully"


def test_production_environment_security_enforcement():
    """Verify that production startup strictly rejects DEBUG=True and weak/default SECRET_KEY."""
    # 1. Production with DEBUG=True must be rejected
    with pytest.raises(ValidationError) as exc_debug:
        Settings(APP_ENV="production", DEBUG=True, SECRET_KEY="a" * 32)
    assert "DEBUG must be False in production" in str(exc_debug.value)

    # 2. Production with default SECRET_KEY must be rejected
    with pytest.raises(ValidationError) as exc_secret:
        Settings(APP_ENV="production", DEBUG=False, SECRET_KEY="insecure-default-change-me")
    assert "Production requires a secure SECRET_KEY" in str(exc_secret.value)

    # 3. Production with short SECRET_KEY must be rejected
    with pytest.raises(ValidationError) as exc_short:
        Settings(APP_ENV="production", DEBUG=False, SECRET_KEY="short-secret-key")
    assert "at least 32 characters" in str(exc_short.value)

    # 4. Empty or missing APP_ENV must be rejected
    with pytest.raises(ValidationError) as exc_empty:
        Settings(APP_ENV="")
    assert "APP_ENV cannot be empty or missing" in str(exc_empty.value)

    # 5. Invalid APP_ENV must be rejected
    with pytest.raises(ValidationError) as exc_invalid:
        Settings(APP_ENV="unsupported_environment")
    assert "Invalid APP_ENV" in str(exc_invalid.value)

    # 6. Production deployment indicator without APP_ENV=production must be rejected
    import os
    os.environ["ENVIRONMENT"] = "production"
    try:
        with pytest.raises(ValidationError) as exc_ind:
            Settings(APP_ENV="development")
        assert "Production deployment environment detected" in str(exc_ind.value)
    finally:
        os.environ.pop("ENVIRONMENT", None)

    # 7. Valid production settings with alias 'prod' must normalize to 'production'
    prod_alias_settings = Settings(
        APP_ENV="prod",
        DEBUG=False,
        SECRET_KEY="production-super-strong-secret-key-32chars!!",
    )
    assert prod_alias_settings.APP_ENV == "production"

    # 8. Valid production settings must succeed
    prod_settings = Settings(
        APP_ENV="production",
        DEBUG=False,
        SECRET_KEY="production-super-strong-secret-key-32chars!!",
    )
    assert prod_settings.DEBUG is False
    assert prod_settings.APP_ENV == "production"


@pytest.mark.asyncio
async def test_password_reset_token_single_use_and_reuse_prevention(db_session: AsyncSession):
    user = User(
        email="reset_test@noorulhuda.test",
        full_name="Reset Tester",
        password_hash=hash_password("OldPassword@123"),
    )
    db_session.add(user)
    await db_session.commit()

    # Request reset
    _, raw_token = await AuthService.request_password_reset(
        db_session, "reset_test@noorulhuda.test"
    )
    assert raw_token is not None

    # First reset attempt -> Successful
    await AuthService.reset_password(
        db_session, raw_token, "NewStrongPassword@999"
    )

    # Attempt to REUSE the single-use token -> Must fail
    with pytest.raises(Exception) as exc_info:
        await AuthService.reset_password(
            db_session, raw_token, "AnotherPassword@888"
        )
    assert "Invalid, expired, or previously used" in str(exc_info.value)


@pytest.mark.asyncio
async def test_login_rate_limiting(db_session: AsyncSession):
    transport = ASGITransport(app=app)
    login_rate_limiter.reset("testclient")

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Fire 6 rapid login requests
        for i in range(5):
            res = await client.post(
                "/api/v1/auth/login",
                json={"email": "nobody@test.com", "password": "wrong"},
            )
            assert res.status_code == 401

        # 6th attempt should be blocked by rate limiter
        res_rate_limited = await client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@test.com", "password": "wrong"},
        )
        assert res_rate_limited.status_code == 429
        assert "Too many authentication attempts" in res_rate_limited.json()["detail"]

    login_rate_limiter.reset("testclient")


@pytest.mark.asyncio
async def test_cookie_paths_and_security_attributes(db_session: AsyncSession):
    user = User(
        email="cookie_attr_test@example.com",
        full_name="Cookie Tester",
        password_hash=hash_password("StrongPassword@123"),
    )
    db_session.add(user)
    await db_session.flush()
    role = await AuthService.get_or_create_role(db_session, RoleEnum.STUDENT)
    db_session.add(UserRole(user_id=user.id, role_id=role.id))
    await db_session.commit()

    transport = ASGITransport(app=app)
    login_rate_limiter.requests.clear()
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/v1/auth/login",
            json={"email": "cookie_attr_test@example.com", "password": "StrongPassword@123"},
        )
        assert res.status_code == 200

        # Inspect raw Set-Cookie headers
        set_cookie_headers = res.headers.get_list("set-cookie")
        cookie_header_str = " ".join(set_cookie_headers).lower()

        # 1. access_token cookie
        assert "access_token=" in cookie_header_str
        assert "path=/api/v1" in cookie_header_str
        assert "httponly" in cookie_header_str
        assert "samesite=lax" in cookie_header_str

        # 2. refresh_token cookie
        assert "refresh_token=" in cookie_header_str
        assert "path=/api/v1/auth" in cookie_header_str
        assert "httponly" in cookie_header_str
        assert "samesite=lax" in cookie_header_str

        # 3. csrf_token cookie
        assert "csrf_token=" in cookie_header_str
        assert "path=/" in cookie_header_str
        assert "samesite=lax" in cookie_header_str

