"""Authentication service module."""

from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.user import User
from app.schemas.email import normalize_email_value
from app.schemas.auth import TokenData

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
settings = get_settings()

TOKEN_BLACKLIST: set[str] = set()


def verify_password(plain: str, hashed: str) -> bool:
    """Verify plaintext password against bcrypt hash."""

    return pwd_context.verify(plain, hashed)


def get_password_hash(password: str) -> str:
    """Hash a plaintext password with bcrypt."""

    return pwd_context.hash(password)


def hash_password(password: str) -> str:
    """Backward-compatible alias for password hashing."""

    return get_password_hash(password)


def _build_token_payload(data: dict[str, Any], token_type: str, expires_delta: timedelta) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    subject = data.get("sub") or data.get("user_id")
    if subject is None:
        raise ValueError("Token data must include 'sub' or 'user_id'")
    return {
        "sub": str(subject),
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
    }


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    """Create a signed access token."""

    expires = expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    to_encode = _build_token_payload(data, token_type="access", expires_delta=expires)
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def create_refresh_token(data: dict[str, Any]) -> str:
    """Create a signed refresh token."""

    expires = timedelta(days=settings.refresh_token_expire_days)
    to_encode = _build_token_payload(data, token_type="refresh", expires_delta=expires)
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def decode_token(token: str) -> TokenData:
    """Decode a token and return validated token data."""

    if token in TOKEN_BLACKLIST:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token revoked")

    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc

    subject = payload.get("sub")
    token_type = payload.get("type")
    if subject is None or token_type is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    expires_at = payload.get("exp")
    decoded_exp = (
        datetime.fromtimestamp(expires_at, tz=timezone.utc)
        if isinstance(expires_at, (int, float))
        else None
    )
    return TokenData(user_id=int(subject), token_type=str(token_type), expires_at=decoded_exp)


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Authenticate user credentials and return the user."""

    normalized_email = normalize_email_value(email)
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inactive user")
    return user


def revoke_token(token: str) -> None:
    """Add token to in-memory blacklist."""

    TOKEN_BLACKLIST.add(token)
