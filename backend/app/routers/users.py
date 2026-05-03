"""Users router."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db, role_required
from app.models.user import User
from app.schemas.user import UserCreate, UserRead, UserUpdate
from app.services.user_service import create_user, delete_user, get_user_or_404, list_users, update_user

router = APIRouter(
    prefix="/users",
    tags=["users"],
)


@router.get("/me", response_model=UserRead)
async def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    """Return the current authenticated user."""

    return UserRead.model_validate(current_user)


@router.get("", response_model=list[UserRead], dependencies=[Depends(role_required(["admin"]))])
async def get_users(db: Session = Depends(get_db)) -> list[UserRead]:
    """List all users."""

    return [UserRead.model_validate(user) for user in list_users(db)]


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED, dependencies=[Depends(role_required(["admin"]))])
async def post_user(payload: UserCreate, db: Session = Depends(get_db)) -> UserRead:
    """Create a user."""

    return UserRead.model_validate(create_user(db, payload))


@router.get("/{user_id}", response_model=UserRead, dependencies=[Depends(role_required(["admin"]))])
async def get_user(user_id: int, db: Session = Depends(get_db)) -> UserRead:
    """Get one user."""

    return UserRead.model_validate(get_user_or_404(db, user_id))


@router.patch("/{user_id}", response_model=UserRead, dependencies=[Depends(role_required(["admin"]))])
async def patch_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)) -> UserRead:
    """Update a user."""

    return UserRead.model_validate(update_user(db, user_id, payload))


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(role_required(["admin"]))])
async def remove_user(user_id: int, db: Session = Depends(get_db)) -> Response:
    """Delete a user."""

    delete_user(db, user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
