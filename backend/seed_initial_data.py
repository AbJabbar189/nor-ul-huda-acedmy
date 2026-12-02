"""
Idempotent initial seed script for production / cloud deployments (Render, Railway, Docker).
Ensures all system RBAC roles exist and provisions default starter accounts only when
the database has no users yet.
"""

import asyncio
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from sqlalchemy import func, select
from app.core.rbac import RoleEnum
from app.core.security import hash_password
from app.db.session import async_session_factory
from app.models.user import Role, StudentProfile, TeacherProfile, User, UserRole


async def seed_initial_data() -> None:
    async with async_session_factory() as session:
        # 1. Ensure all RBAC roles exist
        role_map: dict[str, Role] = {}
        for role_enum in RoleEnum:
            res = await session.execute(select(Role).where(Role.name == role_enum.value))
            role = res.scalar_one_or_none()
            if not role:
                role = Role(
                    name=role_enum.value,
                    description=f"System role: {role_enum.value}",
                )
                session.add(role)
                await session.flush()
            role_map[role_enum.value] = role

        # 2. Seed initial starter accounts only if the users table is empty
        user_count_res = await session.execute(select(func.count(User.id)))
        user_count = user_count_res.scalar() or 0

        if user_count == 0:
            admin_pwd = os.getenv("INITIAL_ADMIN_PASSWORD", "AdminPass123!")
            teacher_pwd = os.getenv("INITIAL_TEACHER_PASSWORD", "TeacherPass123!")
            student_pwd = os.getenv("INITIAL_STUDENT_PASSWORD", "StudentPass123!")

            starters = [
                ("admin@noorulhuda.academy", admin_pwd, "Principal Admin", RoleEnum.ADMIN.value),
                ("teacher@noorulhuda.academy", teacher_pwd, "Ustadh Ahmad", RoleEnum.TEACHER.value),
                ("student@noorulhuda.academy", student_pwd, "Tariq Student", RoleEnum.STUDENT.value),
            ]

            for email, raw_pwd, full_name, role_name in starters:
                user = User(
                    email=email,
                    password_hash=hash_password(raw_pwd),
                    full_name=full_name,
                    is_active=True,
                    is_verified=True,
                )
                session.add(user)
                await session.flush()

                session.add(UserRole(user_id=user.id, role_id=role_map[role_name].id))
                if role_name == RoleEnum.TEACHER.value:
                    session.add(
                        TeacherProfile(
                            user_id=user.id,
                            designation="Senior Faculty",
                            is_public=True,
                        )
                    )
                elif role_name == RoleEnum.STUDENT.value:
                    session.add(
                        StudentProfile(
                            user_id=user.id,
                            admission_number="NH-0001",
                        )
                    )

            print("Seeded default RBAC roles and starter accounts.")
        else:
            print(f"Database already has {user_count} users; RBAC roles verified.")

        await session.commit()


if __name__ == "__main__":
    asyncio.run(seed_initial_data())
