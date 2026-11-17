import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.rbac import RoleEnum, PermissionEnum, ROLE_PERMISSIONS_MAP
from app.models.user import User, Role, Permission, RolePermission, UserRole
from app.core.security import hash_password


@pytest.mark.asyncio
async def test_rbac_roles_and_permissions_setup(db_session: AsyncSession):
    # Verify canonical roles exist in enum
    assert len(RoleEnum) == 7
    assert RoleEnum.SUPER_ADMIN in ROLE_PERMISSIONS_MAP
    assert RoleEnum.FINANCE_MANAGER in ROLE_PERMISSIONS_MAP

    # Persist a role and permission
    role = Role(name=RoleEnum.FINANCE_MANAGER.value, description="Handles payment verification")
    perm = Permission(code=PermissionEnum.PAYMENTS_VERIFY.value, description="Verify manual receipts")
    db_session.add_all([role, perm])
    await db_session.flush()

    # Link via RolePermission
    role_perm = RolePermission(role_id=role.id, permission_id=perm.id)
    db_session.add(role_perm)
    await db_session.flush()

    # Create User and assign UserRole
    user = User(
        email="finance@noorulhuda.test",
        full_name="Finance Admin",
        password_hash=hash_password("DevFinancePass!"),
    )
    db_session.add(user)
    await db_session.flush()

    user_role = UserRole(user_id=user.id, role_id=role.id)
    db_session.add(user_role)
    await db_session.flush()

    # Query back and verify relations
    result = await db_session.execute(
        select(User).where(User.id == user.id)
    )
    fetched_user = result.scalar_one()
    assert fetched_user.email == "finance@noorulhuda.test"
    assert len(fetched_user.user_roles) == 1
    assert fetched_user.user_roles[0].role.name == RoleEnum.FINANCE_MANAGER.value
