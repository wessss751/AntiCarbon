"""Sites router."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.site import SiteCreate, SiteRead, SiteUpdate
from app.services.site_service import create_site, delete_site, get_site_for_user, list_sites, update_site

router = APIRouter(prefix="/sites", tags=["sites"])


@router.get("", response_model=list[SiteRead])
async def get_sites(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SiteRead]:
    """List sites visible to the current user."""

    return [SiteRead.model_validate(site) for site in list_sites(db, current_user)]


@router.post("", response_model=SiteRead, status_code=status.HTTP_201_CREATED)
async def post_site(
    payload: SiteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SiteRead:
    """Create a site."""

    return SiteRead.model_validate(create_site(db, payload, current_user))


@router.get("/{site_id}", response_model=SiteRead)
async def get_site(
    site_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SiteRead:
    """Get one site."""

    return SiteRead.model_validate(get_site_for_user(db, site_id, current_user))


@router.patch("/{site_id}", response_model=SiteRead)
async def patch_site(
    site_id: int,
    payload: SiteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SiteRead:
    """Update a site."""

    return SiteRead.model_validate(update_site(db, site_id, payload, current_user))


@router.delete("/{site_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_site(
    site_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Delete a site."""

    delete_site(db, site_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
