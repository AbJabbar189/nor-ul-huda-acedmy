"""
Video Provider Abstraction Layer
=================================
Provider-independent interface for video streaming.

Supported providers (in order of evaluation):
  - LocalMockVideoProvider  — dev / testing (default when no env secret is set)
  - BunnyStreamProvider     — Bunny.net Stream (token-signed HMAC-SHA256 URL)
  - CloudflareStreamProvider — Cloudflare Stream (RS256 / HS256 signed JWT)
  - YouTubePublicProvider   — YouTube embed (FREE PREVIEW LESSONS ONLY)

No third-party API keys or credentials are present in this codebase.
All secrets must be injected via environment variables.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import time
from dataclasses import dataclass, field
from typing import Optional


# ──────────────────────────────────────────────────────────────────────────────
# Shared return type
# ──────────────────────────────────────────────────────────────────────────────

@dataclass
class VideoPlaybackTicket:
    """
    Provider-agnostic playback ticket returned to the client.

    Fields:
      provider      — which backend generated this ticket
      playback_url  — full signed URL / embed URL the player should load
      expires_at    — Unix timestamp when the ticket becomes invalid (0 = never)
      manifest_type — "iframe" | "hls" | "mock"
      extra         — optional dict for provider-specific metadata
    """
    provider: str
    playback_url: str
    expires_at: int
    manifest_type: str = "iframe"
    extra: dict = field(default_factory=dict)


# ──────────────────────────────────────────────────────────────────────────────
# Abstract base
# ──────────────────────────────────────────────────────────────────────────────

class BaseVideoProvider:
    """
    Abstract interface that every concrete provider must implement.
    """

    provider_name: str = "base"

    def generate_playback_ticket(
        self,
        video_id: str,
        user_id: str,
        client_ip: str,
        expiry_seconds: int = 1800,
    ) -> VideoPlaybackTicket:
        raise NotImplementedError

    def validate_provider_configuration(self) -> bool:
        """
        Returns True if the required environment variables / secrets are present.
        Returns False if the provider is not yet configured (no secrets loaded).
        """
        raise NotImplementedError


# ──────────────────────────────────────────────────────────────────────────────
# LocalMockVideoProvider — development & testing (zero external dependencies)
# ──────────────────────────────────────────────────────────────────────────────

class LocalMockVideoProvider(BaseVideoProvider):
    """
    Emits a signed-looking local playback ticket for local development and
    automated testing.  No network calls; no external service required.

    The token is a deterministic HMAC-SHA256 over (video_id + user_id +
    expires_at) using a local dev secret.  It is intentionally NOT suitable
    for production use.
    """

    provider_name = "mock"
    _DEV_SECRET = "noorul-huda-dev-mock-secret-do-not-use-in-production"

    def validate_provider_configuration(self) -> bool:
        return True  # Always configured; no secrets required

    def generate_playback_ticket(
        self,
        video_id: str,
        user_id: str,
        client_ip: str,
        expiry_seconds: int = 1800,
    ) -> VideoPlaybackTicket:
        expires_at = int(time.time()) + expiry_seconds
        signature = hmac.new(
            self._DEV_SECRET.encode(),
            f"{video_id}:{user_id}:{expires_at}".encode(),
            hashlib.sha256,
        ).hexdigest()
        playback_url = (
            f"/dev/mock-player?video_id={video_id}"
            f"&token={signature}&expires={expires_at}"
        )
        return VideoPlaybackTicket(
            provider=self.provider_name,
            playback_url=playback_url,
            expires_at=expires_at,
            manifest_type="mock",
            extra={"user_id": user_id, "client_ip": client_ip},
        )


# ──────────────────────────────────────────────────────────────────────────────
# BunnyStreamProvider — Bunny.net Stream (token-signed HMAC-SHA256 URL)
# ──────────────────────────────────────────────────────────────────────────────

class BunnyStreamProvider(BaseVideoProvider):
    """
    Generates time-limited, IP-optionally-pinned playback URLs for Bunny.net Stream.

    Required environment variables (set in backend/.env — NEVER commit to git):
      BUNNY_STREAM_TOKEN_KEY  — API token key from Bunny.net dashboard
      BUNNY_STREAM_LIBRARY_ID — Numeric library ID

    Token algorithm:
      SHA256(TokenKey + VideoID + ExpiresTimestamp + ClientIP)
    URL format:
      https://iframe.mediadelivery.net/embed/{library_id}/{video_id}
        ?token={token}&expires={expires}[&ClientIP={ip}]
    """

    provider_name = "bunny"
    ENV_TOKEN_KEY = "BUNNY_STREAM_TOKEN_KEY"
    ENV_LIBRARY_ID = "BUNNY_STREAM_LIBRARY_ID"

    def __init__(self) -> None:
        self._token_key: Optional[str] = os.getenv(self.ENV_TOKEN_KEY)
        self._library_id: Optional[str] = os.getenv(self.ENV_LIBRARY_ID)

    def validate_provider_configuration(self) -> bool:
        return bool(self._token_key and self._library_id)

    def generate_playback_ticket(
        self,
        video_id: str,
        user_id: str,
        client_ip: str,
        expiry_seconds: int = 1800,
    ) -> VideoPlaybackTicket:
        if not self.validate_provider_configuration():
            raise RuntimeError(
                "BunnyStreamProvider is not configured. "
                f"Set {self.ENV_TOKEN_KEY} and {self.ENV_LIBRARY_ID} environment variables."
            )
        expires_at = int(time.time()) + expiry_seconds
        # Bunny token: SHA256(token_key + video_id + expires + client_ip)
        raw = f"{self._token_key}{video_id}{expires_at}{client_ip}"
        token = hashlib.sha256(raw.encode()).hexdigest()
        playback_url = (
            f"https://iframe.mediadelivery.net/embed/{self._library_id}/{video_id}"
            f"?token={token}&expires={expires_at}&ClientIP={client_ip}"
        )
        return VideoPlaybackTicket(
            provider=self.provider_name,
            playback_url=playback_url,
            expires_at=expires_at,
            manifest_type="iframe",
        )


# ──────────────────────────────────────────────────────────────────────────────
# CloudflareStreamProvider — Cloudflare Stream (signed JWT / HS256)
# ──────────────────────────────────────────────────────────────────────────────

class CloudflareStreamProvider(BaseVideoProvider):
    """
    Generates signed JWT playback tokens for Cloudflare Stream.

    Required environment variables:
      CLOUDFLARE_STREAM_ACCOUNT_ID  — Cloudflare account ID
      CLOUDFLARE_STREAM_TOKEN_KEY   — Stream signing key secret (HS256)

    Note: This implementation uses HS256 for simplicity.  Cloudflare also
    supports RS256 with a JWK private key pair — upgrade path is straightforward.
    """

    provider_name = "cloudflare"
    ENV_ACCOUNT_ID = "CLOUDFLARE_STREAM_ACCOUNT_ID"
    ENV_TOKEN_KEY = "CLOUDFLARE_STREAM_TOKEN_KEY"

    def __init__(self) -> None:
        self._account_id: Optional[str] = os.getenv(self.ENV_ACCOUNT_ID)
        self._token_key: Optional[str] = os.getenv(self.ENV_TOKEN_KEY)

    def validate_provider_configuration(self) -> bool:
        return bool(self._account_id and self._token_key)

    def generate_playback_ticket(
        self,
        video_id: str,
        user_id: str,
        client_ip: str,
        expiry_seconds: int = 1800,
    ) -> VideoPlaybackTicket:
        if not self.validate_provider_configuration():
            raise RuntimeError(
                "CloudflareStreamProvider is not configured. "
                f"Set {self.ENV_ACCOUNT_ID} and {self.ENV_TOKEN_KEY} environment variables."
            )
        # Import PyJWT lazily — only required when Cloudflare is active
        try:
            import jwt as pyjwt  # type: ignore[import]
        except ImportError as exc:
            raise ImportError(
                "PyJWT is required for CloudflareStreamProvider. "
                "Install with: pip install PyJWT"
            ) from exc

        expires_at = int(time.time()) + expiry_seconds
        payload = {
            "sub": video_id,
            "kid": self._account_id,
            "exp": expires_at,
            "accessRules": [{"type": "any", "action": "allow"}],
        }
        token = pyjwt.encode(payload, self._token_key, algorithm="HS256")
        playback_url = (
            f"https://customer-{self._account_id}.cloudflarestream.com"
            f"/{token}/manifest/video.m3u8"
        )
        return VideoPlaybackTicket(
            provider=self.provider_name,
            playback_url=playback_url,
            expires_at=expires_at,
            manifest_type="hls",
        )


# ──────────────────────────────────────────────────────────────────────────────
# YouTubePublicProvider — FREE PREVIEW LESSONS ONLY
# ──────────────────────────────────────────────────────────────────────────────

class YouTubePublicProvider(BaseVideoProvider):
    """
    Returns a standard YouTube embed URL.

    IMPORTANT: This provider MUST only be used for lessons where
    is_free_preview == True.  Setting video_provider = "youtube" on a
    protected, enrollment-gated lesson is a validation error.
    """

    provider_name = "youtube"

    def validate_provider_configuration(self) -> bool:
        return True  # No credentials needed for public embeds

    def generate_playback_ticket(
        self,
        video_id: str,
        user_id: str,
        client_ip: str,
        expiry_seconds: int = 1800,
    ) -> VideoPlaybackTicket:
        playback_url = f"https://www.youtube.com/embed/{video_id}"
        return VideoPlaybackTicket(
            provider=self.provider_name,
            playback_url=playback_url,
            expires_at=0,  # YouTube URLs do not expire
            manifest_type="iframe",
        )


# ──────────────────────────────────────────────────────────────────────────────
# Provider Factory
# ──────────────────────────────────────────────────────────────────────────────

_PROVIDER_REGISTRY: dict[str, type[BaseVideoProvider]] = {
    "mock": LocalMockVideoProvider,
    "independent": LocalMockVideoProvider,  # Backward compatibility alias
    "bunny": BunnyStreamProvider,
    "cloudflare": CloudflareStreamProvider,
    "youtube": YouTubePublicProvider,
}

# Providers considered suitable for protected (non-free-preview) content
PROTECTED_PROVIDERS = {"mock", "independent", "bunny", "cloudflare"}
# Providers only suitable for free-preview public content
PUBLIC_ONLY_PROVIDERS = {"youtube"}


def get_video_provider(provider_name: str) -> BaseVideoProvider:
    """
    Resolve a provider by name and return a configured instance.

    In production:
      - LocalMockVideoProvider (names 'mock' or 'independent') is strictly forbidden.
      - Real providers must have valid configuration; missing configuration raises RuntimeError.
      - Does not silently fall back to LocalMockVideoProvider.

    In development / test mode:
      - 'mock' and 'independent' resolve to LocalMockVideoProvider.
      - Unconfigured providers fall back to LocalMockVideoProvider.

    Raises ValueError for unknown provider names.
    Raises RuntimeError for production configuration violations.
    """
    from app.config import settings

    provider_name = provider_name.lower().strip()
    cls = _PROVIDER_REGISTRY.get(provider_name)
    if cls is None:
        raise ValueError(
            f"Unknown video provider '{provider_name}'. "
            f"Valid options: {list(_PROVIDER_REGISTRY.keys())}"
        )

    is_production = getattr(settings, "APP_ENV", "development").lower() == "production"

    if is_production:
        if issubclass(cls, LocalMockVideoProvider):
            raise RuntimeError(
                f"Video provider '{provider_name}' (LocalMockVideoProvider) is forbidden in production environment."
            )
        instance = cls()
        if not instance.validate_provider_configuration():
            raise RuntimeError(
                f"Production video provider '{provider_name}' is missing required configuration or credentials."
            )
        return instance

    # Development / Testing mode: allow mock and unconfigured fallback
    instance = cls()
    if not instance.validate_provider_configuration():
        return LocalMockVideoProvider()
    return instance
