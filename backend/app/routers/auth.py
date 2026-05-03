"""Authentication router."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.core.security import oauth2_scheme
from app.models.user import User
from app.schemas.auth import LoginRequest, LogoutRequest, LogoutResponse, RefreshRequest, Token
from app.services.auth_service import (
    authenticate_user,
    create_access_token,
    create_refresh_token,
    decode_token,
    revoke_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=Token)
async def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    """Authenticate and issue access and refresh tokens."""

    user = authenticate_user(db, payload.email, payload.password)
    token_payload = {"sub": user.id}
    return Token(
        access_token=create_access_token(token_payload),
        refresh_token=create_refresh_token(token_payload),
    )


@router.post("/refresh", response_model=Token)
async def refresh(payload: RefreshRequest) -> Token:
    """Issue a new access token using a refresh token."""

    token_data = decode_token(payload.refresh_token)
    if token_data.token_type != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    return Token(
        access_token=create_access_token({"sub": token_data.user_id}),
        refresh_token=None,
    )


@router.post("/logout", response_model=LogoutResponse)
async def logout(
    payload: LogoutRequest,
    _: User = Depends(get_current_user),
    access_token: str = Depends(oauth2_scheme),
) -> LogoutResponse:
    """Revoke the current access token and optional refresh token."""

    revoke_token(access_token)
    if payload.refresh_token:
        revoke_token(payload.refresh_token)
    return LogoutResponse(message="Logged out")
