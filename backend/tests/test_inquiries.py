import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select

from app.main import app
from app.models.inquiry import Inquiry
from app.core.rate_limit import inquiry_rate_limiter


@pytest.mark.asyncio
async def test_submit_inquiry_success(db_session):
    inquiry_rate_limiter.reset("127.0.0.1")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "full_name": "Tariq Ahmad",
            "email": "tariq.ahmad@example.com",
            "phone_number": "+923001122334",
            "inquiry_type": "PRE_REGISTRATION",
            "subject": "Inquiry about Arabic Grammar course",
            "message": "Assalamu Alaikum, I would like to know the tentative start date for the Nahw course.",
            "locale": "ur",
        }
        res = await client.post("/api/v1/inquiries", json=payload)
        assert res.status_code == 201
        data = res.json()
        assert data["email"] == "tariq.ahmad@example.com"
        assert data["inquiry_type"] == "PRE_REGISTRATION"
        assert data["status"] == "PENDING"

        # Check in DB
        stmt = select(Inquiry).where(Inquiry.email == "tariq.ahmad@example.com")
        result = await db_session.execute(stmt)
        record = result.scalar_one_or_none()
        assert record is not None
        assert record.full_name == "Tariq Ahmad"


@pytest.mark.asyncio
async def test_submit_inquiry_honeypot_trap(db_session):
    inquiry_rate_limiter.reset("127.0.0.1")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "full_name": "Spam Bot",
            "email": "bot@spammer.org",
            "message": "Buy cheap watches at our site online now!",
            "locale": "en",
            "website": "http://spamsite.com",  # Honeypot filled!
        }
        res = await client.post("/api/v1/inquiries", json=payload)
        assert res.status_code == 201
        data = res.json()
        assert data["id"] == "hp-filtered"

        # Ensure bot entry is NOT saved in DB
        stmt = select(Inquiry).where(Inquiry.email == "bot@spammer.org")
        result = await db_session.execute(stmt)
        record = result.scalar_one_or_none()
        assert record is None


@pytest.mark.asyncio
async def test_submit_inquiry_validation_error():
    inquiry_rate_limiter.reset("127.0.0.1")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "full_name": "A",  # Too short (< 2 chars)
            "email": "not-an-email",  # Invalid email
            "message": "hi",  # Too short (< 5 chars)
        }
        res = await client.post("/api/v1/inquiries", json=payload)
        assert res.status_code == 422


@pytest.mark.asyncio
async def test_inquiry_rate_limiting(db_session):
    inquiry_rate_limiter.requests.clear()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "full_name": "Zaid Khan",
            "email": "zaid@example.com",
            "message": "Testing inquiries rate limiting submission.",
            "locale": "ur",
        }
        # Exhaust the 5-request limit
        for _ in range(5):
            res = await client.post("/api/v1/inquiries", json=payload)
            assert res.status_code == 201

        # 6th request should be rate limited
        blocked = await client.post("/api/v1/inquiries", json=payload)
        assert blocked.status_code == 429
        assert "Too many inquiry submissions" in blocked.json()["detail"]
    inquiry_rate_limiter.reset("testclient")
