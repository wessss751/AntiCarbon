"""User service module."""

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.email import normalize_email_value
from app.schemas.user import UserCreate, UserUpdate
from app.services.auth_service import get_password_hash


def list_users(db: Session) -> list[User]:
    """List all users."""

    return db.query(User).order_by(User.id.asc()).all()


def _get_user_by_email(db: Session, email: str) -> User | None:
    """Return a user matching the normalized email address."""

    normalized_email = normalize_email_value(email)
    return db.query(User).filter(func.lower(User.email) == normalized_email).first()


def get_user_or_404(db: Session, user_id: int) -> User:
    """Return a user or raise 404."""

    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


def create_user(db: Session, payload: UserCreate) -> User:
    """Create a new user."""

    normalized_email = normalize_email_value(payload.email)
    existing = _get_user_by_email(db, normalized_email)
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already used")

    user = User(
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=get_password_hash(payload.password),
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_user(db: Session, user_id: int, payload: UserUpdate) -> User:
    """Update an existing user."""

    user = get_user_or_404(db, user_id)
    update_data = payload.model_dump(exclude_none=True)
    password = update_data.pop("password", None)
    email = update_data.get("email")

    if email is not None:
        normalized_email = normalize_email_value(email)
        existing = _get_user_by_email(db, normalized_email)
        if existing is not None and existing.id != user.id:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already used")
        update_data["email"] = normalized_email

    for field, value in update_data.items():
        setattr(user, field, value)
    if password is not None:
        user.password_hash = get_password_hash(password)

    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: int) -> None:
    """Delete a user."""

    user = get_user_or_404(db, user_id)
    db.delete(user)
    db.commit()
