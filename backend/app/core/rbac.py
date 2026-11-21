from enum import Enum
from typing import Dict, List, Set, Optional


class RoleEnum(str, Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    ACADEMIC_MANAGER = "ACADEMIC_MANAGER"
    TEACHER = "TEACHER"
    STUDENT = "STUDENT"
    CONTENT_MANAGER = "CONTENT_MANAGER"
    FINANCE_MANAGER = "FINANCE_MANAGER"


class PermissionEnum(str, Enum):
    # User & Profile Permissions
    USERS_READ = "users:read"
    USERS_MANAGE = "users:manage"
    STUDENTS_READ = "students:read"
    STUDENTS_MANAGE = "students:manage"
    TEACHERS_READ = "teachers:read"
    TEACHERS_MANAGE = "teachers:manage"

    # Course & Curriculum Permissions
    COURSES_READ = "courses:read"
    COURSES_CREATE = "courses:create"
    COURSES_CREATE_DRAFT = "courses:create_draft"
    COURSES_UPDATE = "courses:update"
    COURSES_DELETE = "courses:delete"
    COURSES_SUBMIT_REVIEW = "courses:submit_review"
    COURSES_REVIEW = "courses:review"
    COURSES_PUBLISH = "courses:publish"
    LESSONS_READ = "lessons:read"
    LESSONS_MANAGE = "lessons:manage"

    # Enrollment Permissions
    ENROLLMENT_READ = "enrollment:read"
    ENROLLMENT_CREATE = "enrollment:create"
    ENROLLMENT_MANAGE = "enrollment:manage"

    # Finance & Payment Permissions
    PAYMENTS_READ = "payments:read"
    PAYMENTS_SUBMIT = "payments:submit"
    PAYMENTS_VERIFY = "payments:verify"
    FINANCE_CONFIG_MANAGE = "finance_config:manage"

    # Examination & Assessment Permissions
    EXAMS_READ = "exams:read"
    EXAMS_CREATE = "exams:create"
    EXAMS_UPDATE = "exams:update"
    EXAMS_DELETE = "exams:delete"
    EXAMS_PUBLISH = "exams:publish"
    EXAMS_ATTEMPT = "exams:attempt"
    EXAMS_GRADE = "exams:grade"
    QUESTION_BANK_MANAGE = "question_bank:manage"

    # Marketing & Content
    BLOG_MANAGE = "blog:manage"
    LEADS_READ = "leads:read"

    # System & Audit
    AUDIT_READ = "audit:read"
    SETTINGS_MANAGE = "settings:manage"


# Canonical Role to Permissions Mapping
ROLE_PERMISSIONS_MAP: Dict[RoleEnum, Set[PermissionEnum]] = {
    RoleEnum.SUPER_ADMIN: set(PermissionEnum),
    RoleEnum.ADMIN: {
        PermissionEnum.USERS_READ,
        PermissionEnum.USERS_MANAGE,
        PermissionEnum.STUDENTS_READ,
        PermissionEnum.STUDENTS_MANAGE,
        PermissionEnum.TEACHERS_READ,
        PermissionEnum.TEACHERS_MANAGE,
        PermissionEnum.COURSES_READ,
        PermissionEnum.COURSES_CREATE,
        PermissionEnum.COURSES_CREATE_DRAFT,
        PermissionEnum.COURSES_UPDATE,
        PermissionEnum.COURSES_DELETE,
        PermissionEnum.COURSES_SUBMIT_REVIEW,
        PermissionEnum.COURSES_REVIEW,
        PermissionEnum.COURSES_PUBLISH,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.ENROLLMENT_READ,
        PermissionEnum.ENROLLMENT_MANAGE,
        PermissionEnum.PAYMENTS_READ,
        PermissionEnum.PAYMENTS_VERIFY,
        PermissionEnum.FINANCE_CONFIG_MANAGE,
        PermissionEnum.EXAMS_READ,
        PermissionEnum.EXAMS_CREATE,
        PermissionEnum.EXAMS_UPDATE,
        PermissionEnum.EXAMS_DELETE,
        PermissionEnum.EXAMS_PUBLISH,
        PermissionEnum.EXAMS_GRADE,
        PermissionEnum.QUESTION_BANK_MANAGE,
        PermissionEnum.BLOG_MANAGE,
        PermissionEnum.LEADS_READ,
        PermissionEnum.AUDIT_READ,
        PermissionEnum.SETTINGS_MANAGE,
    },
    RoleEnum.ACADEMIC_MANAGER: {
        PermissionEnum.STUDENTS_READ,
        PermissionEnum.TEACHERS_READ,
        PermissionEnum.COURSES_READ,
        PermissionEnum.COURSES_CREATE,
        PermissionEnum.COURSES_CREATE_DRAFT,
        PermissionEnum.COURSES_UPDATE,
        PermissionEnum.COURSES_SUBMIT_REVIEW,
        PermissionEnum.COURSES_REVIEW,
        PermissionEnum.COURSES_PUBLISH,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.ENROLLMENT_READ,
        PermissionEnum.EXAMS_READ,
        PermissionEnum.EXAMS_CREATE,
        PermissionEnum.EXAMS_UPDATE,
        PermissionEnum.EXAMS_DELETE,
        PermissionEnum.EXAMS_PUBLISH,
        PermissionEnum.EXAMS_GRADE,
        PermissionEnum.QUESTION_BANK_MANAGE,
    },
    RoleEnum.TEACHER: {
        PermissionEnum.COURSES_READ,
        PermissionEnum.COURSES_CREATE_DRAFT,
        PermissionEnum.COURSES_SUBMIT_REVIEW,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.STUDENTS_READ,
        PermissionEnum.EXAMS_READ,
        PermissionEnum.EXAMS_CREATE,
        PermissionEnum.EXAMS_UPDATE,
        PermissionEnum.EXAMS_GRADE,
        PermissionEnum.QUESTION_BANK_MANAGE,
    },
    RoleEnum.STUDENT: {
        PermissionEnum.COURSES_READ,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.ENROLLMENT_CREATE,
        PermissionEnum.PAYMENTS_SUBMIT,
        PermissionEnum.EXAMS_READ,
        PermissionEnum.EXAMS_ATTEMPT,
    },
    RoleEnum.CONTENT_MANAGER: {
        PermissionEnum.COURSES_READ,
        PermissionEnum.COURSES_UPDATE,
        PermissionEnum.BLOG_MANAGE,
        PermissionEnum.LEADS_READ,
    },
    RoleEnum.FINANCE_MANAGER: {
        PermissionEnum.PAYMENTS_READ,
        PermissionEnum.PAYMENTS_VERIFY,
        PermissionEnum.ENROLLMENT_READ,
        PermissionEnum.ENROLLMENT_MANAGE,
        PermissionEnum.FINANCE_CONFIG_MANAGE,
        PermissionEnum.AUDIT_READ,
    },
}


from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.models.user import User
from app.core.security import decode_access_token

security_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    token_auth: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Extract and validate current authenticated user.
    Checks Authorization: Bearer <token> header first, then fallback to HttpOnly access_token cookie.
    """
    token: Optional[str] = None
    if token_auth and token_auth.credentials:
        token = token_auth.credentials
    elif "access_token" in request.cookies:
        token = request.cookies.get("access_token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload["sub"]
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User associated with token not found",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )

    return user


def require_role(*allowed_roles: RoleEnum):
    """Dependency factory checking that current user possesses at least one of the allowed roles."""
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        user_role_names = {ur.role.name for ur in current_user.user_roles}

        # SUPER_ADMIN has master override
        if RoleEnum.SUPER_ADMIN.value in user_role_names:
            return current_user

        allowed_names = {r.value for r in allowed_roles}
        if not user_role_names.intersection(allowed_names):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: Action requires one of roles: {[r.value for r in allowed_roles]}",
            )
        return current_user

    return role_checker


def require_permission(required_permission: PermissionEnum):
    """Dependency factory checking that current user's roles grant the required permission."""
    async def permission_checker(current_user: User = Depends(get_current_user)) -> User:
        user_role_names = {ur.role.name for ur in current_user.user_roles}

        if RoleEnum.SUPER_ADMIN.value in user_role_names:
            return current_user

        granted_permissions: Set[PermissionEnum] = set()
        for role_name in user_role_names:
            try:
                role_enum_val = RoleEnum(role_name)
                granted_permissions.update(ROLE_PERMISSIONS_MAP.get(role_enum_val, set()))
            except ValueError:
                continue

        if required_permission not in granted_permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: Missing required permission '{required_permission.value}'",
            )
        return current_user

    return permission_checker


def has_permission(user: Optional[User], permission: PermissionEnum) -> bool:
    """Check if the user possesses the given permission either directly via SUPER_ADMIN or role mapping."""
    if not user or not user.is_active:
        return False
    user_role_names = {ur.role.name for ur in user.user_roles}
    if RoleEnum.SUPER_ADMIN.value in user_role_names:
        return True
    granted_permissions: Set[PermissionEnum] = set()
    for role_name in user_role_names:
        try:
            role_enum_val = RoleEnum(role_name)
            granted_permissions.update(ROLE_PERMISSIONS_MAP.get(role_enum_val, set()))
        except ValueError:
            continue
    return permission in granted_permissions

