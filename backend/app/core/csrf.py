from fastapi import HTTPException, Request, status
from app.config import settings

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


async def verify_csrf_token(request: Request) -> None:
    """
    Enforce double-submit cookie CSRF validation for cookie-authenticated state-changing requests.
    Validates origin and matching x-csrf-token header against csrf_token cookie.
    """
    if request.method in SAFE_METHODS:
        return

    # Check origin/referer if present
    origin = request.headers.get("origin")
    referer = request.headers.get("referer")

    if origin:
        allowed = any(origin.startswith(allowed_origin) for allowed_origin in settings.CORS_ORIGINS)
        if not allowed and not settings.DEBUG:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF origin verification failed",
            )

    # Double-submit cookie verification if auth cookie is present
    access_cookie = request.cookies.get("access_token")
    if access_cookie:
        csrf_cookie = request.cookies.get("csrf_token")
        csrf_header = request.headers.get("x-csrf-token")

        if not csrf_cookie or not csrf_header or csrf_cookie != csrf_header:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token missing or mismatch",
            )
