from enum import Enum
from typing import Dict, List, Set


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
    COURSES_UPDATE = "courses:update"
    COURSES_DELETE = "courses:delete"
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
        PermissionEnum.COURSES_UPDATE,
        PermissionEnum.COURSES_DELETE,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.ENROLLMENT_READ,
        PermissionEnum.ENROLLMENT_MANAGE,
        PermissionEnum.PAYMENTS_READ,
        PermissionEnum.PAYMENTS_VERIFY,
        PermissionEnum.FINANCE_CONFIG_MANAGE,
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
        PermissionEnum.COURSES_UPDATE,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.ENROLLMENT_READ,
    },
    RoleEnum.TEACHER: {
        PermissionEnum.COURSES_READ,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.LESSONS_MANAGE,
        PermissionEnum.STUDENTS_READ,
    },
    RoleEnum.STUDENT: {
        PermissionEnum.COURSES_READ,
        PermissionEnum.LESSONS_READ,
        PermissionEnum.ENROLLMENT_CREATE,
        PermissionEnum.PAYMENTS_SUBMIT,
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
