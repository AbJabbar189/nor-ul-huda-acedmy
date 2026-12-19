import hashlib
import hmac
import secrets
from fastapi import HTTPException, Request, status
from app.config import settings
from app.core.security import decode_access_token

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def generate_csrf_token(user_id: str) -> str:
    """
    Generate an HMAC-signed CSRF token cryptographically bound to the authenticated user ID.
    Format: <nonce>.<hmac_signature>
    Prevents cookie-injection, cookie-tossing, and cross-session token replay attacks.
    """
    nonce = secrets.token_hex(16)
    message = f"{user_id}:{nonce}".encode("utf-8")
    signature = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return f"{nonce}.{signature}"


def verify_csrf_token_signature(token: str, user_id: str) -> bool:
    """
    Cryptographically verify that the CSRF token was signed with the server secret
    and strictly bound to the authenticated user ID.
    """
    if not token or "." not in token:
        return False
    parts = token.split(".", 1)
    if len(parts) != 2:
        return False
    nonce, signature = parts
    message = f"{user_id}:{nonce}".encode("utf-8")
    expected_sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(signature, expected_sig)


async def verify_csrf_token(request: Request) -> None:
    """
    Enforce cryptographically signed, user-bound double-submit cookie CSRF validation
    for cookie-authenticated state-changing requests.
    Validates:
      1. Origin header (if present) against allowed CORS origins.
      2. If access_token cookie is present:
         a. csrf_token cookie exists.
         b. x-csrf-token header exists.
         c. csrf_cookie == csrf_header (constant-time compare).
         d. Decodes access_token to extract user_id.
         e. Cryptographically verifies HMAC signature of CSRF token bound to user_id.
            (Protects against cookie injection, tossing, and cross-session replay).
    """
    if request.method in SAFE_METHODS:
        return

    # Check origin/referer if present
    origin = request.headers.get("origin")
    if origin:
        normalized_origin = origin.rstrip("/")
        host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        scheme = request.headers.get("x-forwarded-proto") or request.url.scheme
        same_origin = bool(host and normalized_origin == f"{scheme}://{host}")
        allowed = (
            "*" in settings.CORS_ORIGINS
            or same_origin
            or any(origin.startswith(allowed_origin) for allowed_origin in settings.CORS_ORIGINS)
        )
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

        if not csrf_cookie or not csrf_header or not hmac.compare_digest(csrf_cookie, csrf_header):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token missing or mismatch",
            )

        payload = decode_access_token(access_cookie)
        if not payload or "sub" not in payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid access token for CSRF verification",
            )

        user_id = str(payload["sub"])
        if not verify_csrf_token_signature(csrf_header, user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token cryptographic verification failed: token is forged or belongs to another session",
            )
