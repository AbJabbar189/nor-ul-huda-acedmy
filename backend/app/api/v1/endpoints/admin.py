from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.rbac import RoleEnum, require_role
from app.core.security import hash_password
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.user import Role, TeacherProfile, User, UserRole
from app.services.auth_service import AuthService

router = APIRouter(prefix="/admin")


class CreateStaffRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, description="Minimum 10 characters for staff")
    full_name: str
    role: RoleEnum
    designation: Optional[str] = None


@router.post(
    "/staff",
    summary="Create Staff/Administrative Account (Admin Only)",
    status_code=status.HTTP_201_CREATED,
)
async def create_staff_user(
    payload: CreateStaffRequest,
    request: Request,
    current_admin: User = Depends(require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN)),
    db: AsyncSession = Depends(get_db),
):
    """
    Authorized process for provisioning administrative, teacher, or staff accounts.
    Only accessible by users with ADMIN or SUPER_ADMIN roles.
    """
    # Prevent regular ADMIN from creating SUPER_ADMIN
    admin_roles = {ur.role.name for ur in current_admin.user_roles}
    if payload.role == RoleEnum.SUPER_ADMIN and RoleEnum.SUPER_ADMIN.value not in admin_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a SUPER_ADMIN can provision another SUPER_ADMIN account",
        )

    res = await db.execute(select(User).where(User.email == payload.email.lower().strip()))
    if res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )

    pwd_hash = hash_password(payload.password)
    user = User(
        email=payload.email.lower().strip(),
        password_hash=pwd_hash,
        full_name=payload.full_name.strip(),
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    await db.flush()

    # Assign requested role
    role_obj = await AuthService.get_or_create_role(db, payload.role)
    user_role = UserRole(user_id=user.id, role_id=role_obj.id)
    db.add(user_role)

    # If teacher, create teacher profile
    if payload.role == RoleEnum.TEACHER:
        teacher_prof = TeacherProfile(
            user_id=user.id,
            designation=payload.designation or "Lecturer in Arabic",
            is_public=False,
        )
        db.add(teacher_prof)

    # Security Audit Trail
    client_ip = request.client.host if request.client else None
    audit = AuditLog(
        user_id=current_admin.id,
        action="STAFF_ACCOUNT_PROVISIONED",
        resource_type="USER",
        resource_id=user.id,
        ip_address=client_ip,
        payload=f'{{"assigned_role": "{payload.role.value}", "target_email": "{user.email}"}}',
    )
    db.add(audit)
    await db.commit()

    return {
        "status": "success",
        "message": f"Staff account created with role {payload.role.value}",
        "user_id": user.id,
        "email": user.email,
    }


@router.get(
    "/audit-logs",
    summary="View Security & Administrative Audit Logs",
)
async def get_audit_logs(
    limit: int = 50,
    current_user: User = Depends(
        require_role(RoleEnum.ADMIN, RoleEnum.SUPER_ADMIN, RoleEnum.FINANCE_MANAGER)
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Access security and operational audit logs. Gated by strict RBAC.
    """
    res = await db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    )
    logs = res.scalars().all()
    return [
        {
            "id": log.id,
            "user_id": log.user_id,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in logs
    ]
