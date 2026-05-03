"""Unit tests for authentication service."""

from datetime import timedelta

import pytest
from fastapi import HTTPException

from app.services.auth_service import (
    create_access_token,
    decode_token,
    get_password_hash,
    verify_password,
)


def test_password_hash_and_verify():
    """Hashed passwords should verify and differ from plaintext."""

    plain = "my-strong-password"
    hashed = get_password_hash(plain)
    assert hashed != plain
    assert verify_password(plain, hashed) is True


def test_wrong_password_returns_false():
    """Verification must fail for the wrong password."""

    hashed = get_password_hash("password123")
    assert verify_password("wrong-password", hashed) is False


def test_create_access_token():
    """Access token should be a string and decodable."""

    token = create_access_token({"sub": 123})
    decoded = decode_token(token)
    assert isinstance(token, str)
    assert decoded.user_id == 123


def test_expired_token_raises_401():
    """Expired tokens should raise HTTP 401."""

    expired_token = create_access_token({"sub": 1}, expires_delta=timedelta(minutes=-1))
    with pytest.raises(HTTPException) as exc:
        decode_token(expired_token)
    assert exc.value.status_code == 401


def test_decode_valid_token():
    """Decoding a valid token should return the user ID."""

    token = create_access_token({"sub": 42})
    decoded = decode_token(token)
    assert decoded.user_id == 42
    assert decoded.token_type == "access"
