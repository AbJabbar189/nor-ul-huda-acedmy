import time
from collections import defaultdict
from typing import Dict, List
from fastapi import HTTPException, Request, status


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int = 5, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.requests: Dict[str, List[float]] = defaultdict(list)

    def is_rate_limited(self, key: str) -> bool:
        now = time.time()
        window_start = now - self.window_seconds

        # Filter out timestamps outside the current sliding window
        self.requests[key] = [t for t in self.requests[key] if t > window_start]

        if len(self.requests[key]) >= self.max_requests:
            return True

        self.requests[key].append(now)
        return False

    def reset(self, key: str) -> None:
        if key in self.requests:
            del self.requests[key]


# Shared limiters
login_rate_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=60)
reset_rate_limiter = SlidingWindowRateLimiter(max_requests=3, window_seconds=300)
inquiry_rate_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=600)


def check_login_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    if login_rate_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please try again in a few minutes.",
        )


def check_reset_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    if reset_rate_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many password reset requests. Please try again later.",
        )


def check_inquiry_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    if inquiry_rate_limiter.is_rate_limited(client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many inquiry submissions. Please wait a few minutes before submitting another request.",
        )
