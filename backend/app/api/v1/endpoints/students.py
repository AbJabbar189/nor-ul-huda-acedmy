from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.rbac import RoleEnum, get_current_user
from app.db.session import get_db
from app.models.user import StudentProfile, User

router = APIRouter(prefix="/students")


class UpdateStudentProfileRequest(BaseModel):
    bio: str


@router.get(
    "/{student_user_id}/profile",
    summary="Get Student Profile (IDOR Protected)",
)
async def get_student_profile(
    student_user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Fetch student profile data.
    IDOR PREVENTION: Students can only view their own profile.
    Viewing other students' records is restricted to ADMIN and ACADEMIC_MANAGER roles.
    """
    user_roles = {ur.role.name for ur in current_user.user_roles}
    privileged = any(
        r in user_roles
        for r in [
            RoleEnum.SUPER_ADMIN.value,
            RoleEnum.ADMIN.value,
            RoleEnum.ACADEMIC_MANAGER.value,
        ]
    )

    if current_user.id != student_user_id and not privileged:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: You are not authorized to view another student's private records",
        )

    res = await db.execute(select(User).where(User.id == student_user_id))
    target_user = res.scalar_one_or_none()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    profile = target_user.student_profile
    return {
        "user_id": target_user.id,
        "full_name": target_user.full_name,
        "email": target_user.email,
        "admission_number": profile.admission_number if profile else None,
        "bio": profile.bio if profile else None,
    }
