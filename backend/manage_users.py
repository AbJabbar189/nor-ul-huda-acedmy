"""
Noorul Huda Academy LMS - User Management Utility CLI
Usage examples:
  python manage_users.py list
  python manage_users.py set-password admin@noorulhuda.academy NewPassword123!
  python manage_users.py change-email admin@noorulhuda.academy myemail@gmail.com
  python manage_users.py create-user myemail@gmail.com MyPass123! "My Name" ADMIN
"""

import os
import sys
import asyncio

# Set working directory to script location (backend directory) so sqlite and app imports resolve cleanly
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from sqlalchemy import select
from app.db.session import async_session_factory
from app.models.user import User, Role, UserRole
from app.core.security import hash_password


async def list_users():
    async with async_session_factory() as session:
        result = await session.execute(
            select(User)
        )
        users = result.scalars().all()
        print("\n=== Current LMS Users ===")
        for u in users:
            roles = [ur.role.name for ur in u.user_roles if ur.role]
            print(f"- Email: {u.email:<30} | Name: {u.full_name:<20} | Roles: {', '.join(roles)} | Active: {u.is_active}")
        print("=========================\n")


async def set_password(email: str, new_password: str):
    if len(new_password) < 8:
        print("Error: Password must be at least 8 characters long.")
        return
    async with async_session_factory() as session:
        result = await session.execute(select(User).where(User.email == email.strip().lower()))
        user = result.scalar_one_or_none()
        if not user:
            print(f"Error: User with email '{email}' not found.")
            return
        user.password_hash = hash_password(new_password)
        await session.commit()
        print(f"Success: Password for '{email}' has been successfully updated!")


async def change_email(old_email: str, new_email: str):
    async with async_session_factory() as session:
        result = await session.execute(select(User).where(User.email == old_email.strip().lower()))
        user = result.scalar_one_or_none()
        if not user:
            print(f"Error: User with email '{old_email}' not found.")
            return
        
        # Check if new email already exists
        check = await session.execute(select(User).where(User.email == new_email.strip().lower()))
        if check.scalar_one_or_none():
            print(f"Error: A user with email '{new_email}' already exists.")
            return
            
        user.email = new_email.strip().lower()
        await session.commit()
        print(f"Success: Email changed from '{old_email}' to '{new_email}'!")


async def create_user(email: str, password: str, full_name: str, role_name: str):
    role_name = role_name.upper()
    async with async_session_factory() as session:
        roles_res = await session.execute(select(Role).where(Role.name == role_name))
        role = roles_res.scalar_one_or_none()
        if not role:
            print(f"Error: Role '{role_name}' does not exist. Choose ADMIN, TEACHER, or STUDENT.")
            return

        check = await session.execute(select(User).where(User.email == email.strip().lower()))
        if check.scalar_one_or_none():
            print(f"Error: User '{email}' already exists.")
            return

        user = User(
            email=email.strip().lower(),
            password_hash=hash_password(password),
            full_name=full_name.strip(),
            is_active=True,
            is_verified=True,
        )
        session.add(user)
        await session.flush()
        session.add(UserRole(user_id=user.id, role_id=role.id))
        await session.commit()
        print(f"Success: Created new user '{email}' with role '{role_name}'!")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return

    cmd = sys.argv[1].lower()
    if cmd == "list":
        asyncio.run(list_users())
    elif cmd == "set-password":
        if len(sys.argv) < 4:
            print("Usage: python manage_users.py set-password <email> <new_password>")
            return
        asyncio.run(set_password(sys.argv[2], sys.argv[3]))
    elif cmd == "change-email":
        if len(sys.argv) < 4:
            print("Usage: python manage_users.py change-email <old_email> <new_email>")
            return
        asyncio.run(change_email(sys.argv[2], sys.argv[3]))
    elif cmd == "create-user":
        if len(sys.argv) < 6:
            print('Usage: python manage_users.py create-user <email> <password> "<full_name>" <ADMIN|TEACHER|STUDENT>')
            return
        asyncio.run(create_user(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]))
    else:
        print(f"Unknown command: {cmd}")
        print(__doc__)


if __name__ == "__main__":
    main()
