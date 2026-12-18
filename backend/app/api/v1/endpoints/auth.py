from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.core.csrf import verify_csrf_token
from app.core.rate_limit import check_login_rate_limit, check_reset_rate_limit
from app.core.rbac import get_current_user
from app.core.security import hash_password, verify_password
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserRead
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth")


# Pydantic Request Models
class StudentRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, description="Minimum 8 characters")
    full_name: str = Field(min_length=2, max_length=150)
    phone_number: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, description="Minimum 8 characters")


# Cookie Helpers
def set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
    csrf_token: str,
) -> None:
    is_secure = not settings.DEBUG
    if settings.APP_ENV.lower() == "production" and not is_secure:
        raise RuntimeError(
            "Security violation: Cannot issue unencrypted non-Secure cookies in production environment."
        )
    # Access token (HttpOnly, scoped to API namespace)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/api/v1",
    )
    # Refresh token (HttpOnly, restricted strictly to auth path)
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/v1/auth",
    )
    # CSRF token (Readable by JS client to send in X-CSRF-Token header)
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        secure=is_secure,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key="access_token", path="/api/v1")
    response.delete_cookie(key="refresh_token", path="/api/v1/auth")
    response.delete_cookie(key="csrf_token", path="/")


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Public Student Registration",
)
async def register_student(
    payload: StudentRegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Public student registration.
    STRICT SECURITY RULE: Only STUDENT accounts can be created.
    Admin or staff privileges cannot be requested or self-assigned.
    """
    client_ip = request.client.host if request.client else None
    user = await AuthService.register_student(
        db=db,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        ip_address=client_ip,
    )
    return user


@router.post(
    "/login",
    summary="User Login & Secure Cookie Issuance",
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate user credentials with Argon2id.
    Issues secure HttpOnly cookies for access and refresh tokens.
    Never exposes raw tokens in response body.
    """
    check_login_rate_limit(request)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    user, access_token, raw_refresh_token, csrf_token = await AuthService.login(
        db=db,
        email=payload.email,
        password=payload.password,
        ip_address=client_ip,
        user_agent=user_agent,
    )

    set_auth_cookies(
        response=response,
        access_token=access_token,
        refresh_token=raw_refresh_token,
        csrf_token=csrf_token,
    )

    primary_roles = [ur.role.name for ur in user.user_roles]
    return {
        "status": "success",
        "message": "Authentication successful",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "roles": primary_roles,
        },
        "csrf_token": csrf_token,
    }


@router.post(
    "/refresh",
    summary="Rotate Refresh Token & Issue New Access Token",
)
async def refresh_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Refresh authentication session using HttpOnly refresh cookie.
    Enforces automatic token rotation and token reuse detection.
    """
    raw_refresh = request.cookies.get("refresh_token")
    if not raw_refresh:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token cookie missing",
        )

    client_ip = request.client.host if request.client else None
    user, new_access, new_refresh, new_csrf = await AuthService.rotate_refresh_token(
        db=db,
        raw_refresh_token=raw_refresh,
        ip_address=client_ip,
    )

    set_auth_cookies(
        response=response,
        access_token=new_access,
        refresh_token=new_refresh,
        csrf_token=new_csrf,
    )

    return {
        "status": "success",
        "message": "Token refreshed successfully",
        "csrf_token": new_csrf,
    }


@router.post(
    "/logout",
    summary="Revoke Session & Clear Cookies",
)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    _csrf: None = Depends(verify_csrf_token),
):
    """
    Revoke refresh token lineage, clear cookies, and record logout audit.
    """
    raw_refresh = request.cookies.get("refresh_token")
    client_ip = request.client.host if request.client else None

    await AuthService.logout(
        db=db,
        raw_refresh_token=raw_refresh,
        ip_address=client_ip,
    )
    clear_auth_cookies(response)

    return {
        "status": "success",
        "message": "Logged out successfully",
    }


@router.get(
    "/me",
    summary="Get Authenticated User Profile",
)
async def get_me(
    current_user: User = Depends(get_current_user),
):
    """
    Return currently authenticated user identity and assigned roles.
    """
    roles = [ur.role.name for ur in current_user.user_roles]
    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "phone_number": current_user.phone_number,
        "is_active": current_user.is_active,
        "is_verified": current_user.is_verified,
        "roles": roles,
    }


@router.post(
    "/forgot-password",
    summary="Initiate Password Reset (Anti-Enumeration)",
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Request password reset. Returns identical generic response regardless of whether
    email exists to prevent account enumeration attacks.
    """
    check_reset_rate_limit(request)
    client_ip = request.client.host if request.client else None
    generic_msg, _raw_token = await AuthService.request_password_reset(
        db=db,
        email=payload.email,
        ip_address=client_ip,
    )
    return {
        "status": "success",
        "message": generic_msg,
    }


@router.post(
    "/reset-password",
    summary="Complete Password Reset using Single-Use Token",
)
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Reset password with single-use expiring token. Invalids all active sessions.
    """
    client_ip = request.client.host if request.client else None
    await AuthService.reset_password(
        db=db,
        raw_token=payload.token,
        new_password=payload.new_password,
        ip_address=client_ip,
    )
    return {
        "status": "success",
        "message": "Password has been successfully reset. Please log in with your new credentials.",
    }


@router.post(
    "/change-password",
    summary="Change Current User Password",
    dependencies=[Depends(verify_csrf_token)],
)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Allow an authenticated student, teacher, or admin to update their own password."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    await db.commit()
    return {
        "status": "success",
        "message": "Password changed successfully.",
    }
