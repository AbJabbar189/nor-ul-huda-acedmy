from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.rbac import RoleEnum, get_current_user, require_role
from app.db.session import get_db
from app.models.course import Course
from app.models.user import User

router = APIRouter(prefix="/courses")


class CourseUpdateRequest(BaseModel):
    price_pkr: float


@router.put(
    "/{course_id}",
    summary="Update Course (Teacher Course Ownership Enforced)",
)
async def update_course(
    course_id: str,
    payload: CourseUpdateRequest,
    current_user: User = Depends(
        require_role(
            RoleEnum.TEACHER,
            RoleEnum.ACADEMIC_MANAGER,
            RoleEnum.ADMIN,
            RoleEnum.SUPER_ADMIN,
        )
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Update course details.
    RESOURCE AUTHORIZATION: A teacher may only update a course where they are the assigned instructor.
    ADMIN and ACADEMIC_MANAGER have managerial access across courses.
    """
    res = await db.execute(select(Course).where(Course.id == course_id))
    course = res.scalar_one_or_none()
    if not course:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )

    user_roles = {ur.role.name for ur in current_user.user_roles}
    is_teacher_only = (
        RoleEnum.TEACHER.value in user_roles
        and RoleEnum.ADMIN.value not in user_roles
        and RoleEnum.SUPER_ADMIN.value not in user_roles
        and RoleEnum.ACADEMIC_MANAGER.value not in user_roles
    )

    if is_teacher_only and course.instructor_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Teachers can only modify courses assigned to them",
        )

    course.price_pkr = payload.price_pkr
    await db.commit()

    return {
        "status": "success",
        "message": "Course updated",
        "course_id": course.id,
        "price_pkr": course.price_pkr,
    }
