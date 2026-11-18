import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.core.csrf import generate_csrf_token
from app.core.rbac import RoleEnum
from app.core.security import (
    create_access_token,
    generate_secure_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.audit import AuditLog
from app.models.user import (
    PasswordResetToken,
    RefreshToken,
    Role,
    StudentProfile,
    User,
    UserRole,
)


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt



class AuthService:
    @staticmethod
    async def get_or_create_role(db: AsyncSession, role_enum: RoleEnum) -> Role:
        res = await db.execute(select(Role).where(Role.name == role_enum.value))
        role = res.scalar_one_or_none()
        if not role:
            role = Role(
                name=role_enum.value,
                description=f"System role {role_enum.value}",
            )
            db.add(role)
            await db.flush()
        return role

    @staticmethod
    async def register_student(
        db: AsyncSession,
        email: str,
        password: str,
        full_name: str,
        phone_number: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> User:
        # Check if email is already registered
        res = await db.execute(select(User).where(User.email == email.lower().strip()))
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this email address already exists",
            )

        # Check phone number if provided
        if phone_number:
            res_phone = await db.execute(select(User).where(User.phone_number == phone_number.strip()))
            if res_phone.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A user with this phone number already exists",
                )

        # Hash password with Argon2id
        pwd_hash = hash_password(password)

        user = User(
            email=email.lower().strip(),
            password_hash=pwd_hash,
            full_name=full_name.strip(),
            phone_number=phone_number.strip() if phone_number else None,
            is_active=True,
            is_verified=False,
        )
        db.add(user)
        await db.flush()

        # STRICT: Public registration ONLY creates STUDENT role. Self-assignment of ADMIN is impossible.
        student_role = await AuthService.get_or_create_role(db, RoleEnum.STUDENT)
        user_role = UserRole(user_id=user.id, role_id=student_role.id)
        db.add(user_role)

        # Create Student profile
        student_profile = StudentProfile(user_id=user.id)
        db.add(student_profile)

        # Security Audit Log
        audit = AuditLog(
            user_id=user.id,
            action="STUDENT_REGISTERED",
            resource_type="USER",
            resource_id=user.id,
            ip_address=ip_address,
            payload=f'{{"email": "{user.email}", "role": "STUDENT"}}',
        )
        db.add(audit)
        await db.commit()

        # Refresh user object
        res_user = await db.execute(select(User).where(User.id == user.id))
        return res_user.scalar_one()

    @staticmethod
    async def login(
        db: AsyncSession,
        email: str,
        password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Tuple[User, str, str, str]:
        res = await db.execute(select(User).where(User.email == email.lower().strip()))
        user = res.scalar_one_or_none()

        if not user or not verify_password(password, user.password_hash):
            audit = AuditLog(
                user_id=user.id if user else None,
                action="LOGIN_FAILED",
                resource_type="AUTH",
                ip_address=ip_address,
                user_agent=user_agent,
                payload=f'{{"attempted_email": "{email.lower().strip()}"}}',
            )
            db.add(audit)
            await db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is deactivated",
            )

        primary_role = user.user_roles[0].role.name if user.user_roles else "STUDENT"
        access_token = create_access_token(subject=user.id, role=primary_role)

        # Generate refresh token and token family for reuse detection
        raw_refresh_token = generate_secure_token()
        token_digest = hash_token(raw_refresh_token)
        family_id = str(uuid.uuid4())
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        refresh_record = RefreshToken(
            user_id=user.id,
            token_hash=token_digest,
            family_id=family_id,
            is_revoked=False,
            expires_at=expires_at,
        )
        db.add(refresh_record)

        # CSRF token bound cryptographically to authenticated user
        csrf_token = generate_csrf_token(user.id)

        audit = AuditLog(
            user_id=user.id,
            action="LOGIN_SUCCESS",
            resource_type="AUTH",
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.add(audit)
        await db.commit()

        return user, access_token, raw_refresh_token, csrf_token

    @staticmethod
    async def rotate_refresh_token(
        db: AsyncSession,
        raw_refresh_token: str,
        ip_address: Optional[str] = None,
    ) -> Tuple[User, str, str, str]:
        token_digest = hash_token(raw_refresh_token)
        now = datetime.now(timezone.utc)

        res = await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_digest)
        )
        token_record = res.scalar_one_or_none()

        if not token_record:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token",
            )

        # REUSE DETECTION: If token was already revoked, someone is replaying a stolen token!
        if token_record.is_revoked:
            # Invalidate all tokens in the family immediately
            await db.execute(
                update(RefreshToken)
                .where(RefreshToken.family_id == token_record.family_id)
                .values(is_revoked=True)
            )
            audit = AuditLog(
                user_id=token_record.user_id,
                action="REFRESH_TOKEN_REUSE_DETECTED",
                resource_type="AUTH",
                ip_address=ip_address,
                payload=f'{{"family_id": "{token_record.family_id}"}}',
            )
            db.add(audit)
            await db.commit()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Security alert: Token reuse detected. Session terminated.",
            )

        # Check expiration
        if ensure_utc(token_record.expires_at) < now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Expired refresh token",
            )

        # Mark current token as revoked
        token_record.is_revoked = True

        # Generate new rotated refresh token in the same family
        raw_new_refresh_token = generate_secure_token()
        new_digest = hash_token(raw_new_refresh_token)
        new_expires = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        new_token_record = RefreshToken(
            user_id=token_record.user_id,
            token_hash=new_digest,
            family_id=token_record.family_id,
            is_revoked=False,
            expires_at=new_expires,
        )
        db.add(new_token_record)

        # Fetch user
        u_res = await db.execute(select(User).where(User.id == token_record.user_id))
        user = u_res.scalar_one()

        primary_role = user.user_roles[0].role.name if user.user_roles else "STUDENT"
        new_access_token = create_access_token(subject=user.id, role=primary_role)
        new_csrf_token = generate_csrf_token(user.id)

        await db.commit()
        return user, new_access_token, raw_new_refresh_token, new_csrf_token

    @staticmethod
    async def logout(
        db: AsyncSession,
        raw_refresh_token: Optional[str] = None,
        user_id: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> None:
        if raw_refresh_token:
            token_digest = hash_token(raw_refresh_token)
            res = await db.execute(
                select(RefreshToken).where(RefreshToken.token_hash == token_digest)
            )
            token_record = res.scalar_one_or_none()
            if token_record:
                # Revoke family
                await db.execute(
                    update(RefreshToken)
                    .where(RefreshToken.family_id == token_record.family_id)
                    .values(is_revoked=True)
                )

        if user_id:
            audit = AuditLog(
                user_id=user_id,
                action="LOGOUT",
                resource_type="AUTH",
                ip_address=ip_address,
            )
            db.add(audit)

        await db.commit()

    @staticmethod
    async def request_password_reset(
        db: AsyncSession,
        email: str,
        ip_address: Optional[str] = None,
    ) -> Tuple[str, Optional[str]]:
        """
        Generates single-use password reset token with 15-minute expiration.
        Always returns generic message to prevent user enumeration.
        """
        generic_msg = "If the email is registered with Noorul Huda Academy, instructions have been sent."
        res = await db.execute(select(User).where(User.email == email.lower().strip()))
        user = res.scalar_one_or_none()

        raw_token: Optional[str] = None
        if user and user.is_active:
            raw_token = generate_secure_token()
            token_digest = hash_token(raw_token)
            expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

            reset_record = PasswordResetToken(
                user_id=user.id,
                token_hash=token_digest,
                is_used=False,
                expires_at=expires_at,
            )
            db.add(reset_record)

            audit = AuditLog(
                user_id=user.id,
                action="PASSWORD_RESET_REQUESTED",
                resource_type="AUTH",
                ip_address=ip_address,
            )
            db.add(audit)
            await db.commit()

        # Returns generic message, and raw_token (for delivery service or testing)
        return generic_msg, raw_token

    @staticmethod
    async def reset_password(
        db: AsyncSession,
        raw_token: str,
        new_password: str,
        ip_address: Optional[str] = None,
    ) -> None:
        token_digest = hash_token(raw_token)
        now = datetime.now(timezone.utc)

        res = await db.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == token_digest
            )
        )
        reset_record = res.scalar_one_or_none()

        if not reset_record or reset_record.is_used or ensure_utc(reset_record.expires_at) < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid, expired, or previously used password reset token",
            )

        # Mark token as used
        reset_record.is_used = True

        # Update password
        new_pwd_hash = hash_password(new_password)
        await db.execute(
            update(User)
            .where(User.id == reset_record.user_id)
            .values(password_hash=new_pwd_hash)
        )

        # Invalidate all active refresh tokens for the user
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == reset_record.user_id)
            .values(is_revoked=True)
        )

        audit = AuditLog(
            user_id=reset_record.user_id,
            action="PASSWORD_RESET_COMPLETED",
            resource_type="AUTH",
            ip_address=ip_address,
        )
        db.add(audit)
        await db.commit()
