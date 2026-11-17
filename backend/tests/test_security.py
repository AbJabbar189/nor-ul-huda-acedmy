import pytest
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)


def test_argon2id_hashing_and_verification():
    password = "StrongPassword@123"
    hashed = hash_password(password)

    # Must start with argon2id prefix
    assert hashed.startswith("$argon2id$")
    assert verify_password(password, hashed) is True
    assert verify_password("WrongPassword@999", hashed) is False


def test_jwt_token_creation_and_decoding():
    user_id = "test-user-uuid-1234"
    role = "STUDENT"

    token = create_access_token(subject=user_id, role=role)
    assert isinstance(token, str)

    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == user_id
    assert payload["role"] == role
    assert "exp" in payload
    assert "jti" in payload


def test_jwt_invalid_token_returns_none():
    assert decode_access_token("invalid.token.signature") is None
