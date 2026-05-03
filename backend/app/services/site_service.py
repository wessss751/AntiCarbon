"""Site service module."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.site import Site
from app.models.user import User, UserRole
from app.schemas.site import SiteCreate, SiteUpdate


def _ensure_site_access(site: Site, current_user: User) -> None:
    if current_user.role != UserRole.admin and site.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")


def list_sites(db: Session, current_user: User) -> list[Site]:
    """List sites visible to the current user."""

    if current_user.role == UserRole.admin:
        return db.query(Site).order_by(Site.id.asc()).all()
    return db.query(Site).filter(Site.user_id == current_user.id).order_by(Site.id.asc()).all()


def get_site_or_404(db: Session, site_id: int) -> Site:
    """Return a site or raise 404."""

    site = db.query(Site).filter(Site.id == site_id).first()
    if site is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Site not found")
    return site


def create_site(db: Session, payload: SiteCreate, current_user: User) -> Site:
    """Create a site with ownership checks."""

    owner_id = payload.user_id or current_user.id
    if current_user.role != UserRole.admin and owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    site = Site(user_id=owner_id, name=payload.name, address=payload.address)
    db.add(site)
    db.commit()
    db.refresh(site)
    return site


def get_site_for_user(db: Session, site_id: int, current_user: User) -> Site:
    """Return a site after checking visibility."""

    site = get_site_or_404(db, site_id)
    _ensure_site_access(site, current_user)
    return site


def update_site(db: Session, site_id: int, payload: SiteUpdate, current_user: User) -> Site:
    """Update a site."""

    site = get_site_for_user(db, site_id, current_user)
    update_data = payload.model_dump(exclude_none=True)
    if current_user.role != UserRole.admin and "user_id" in update_data:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    for field, value in update_data.items():
        setattr(site, field, value)

    db.commit()
    db.refresh(site)
    return site


def delete_site(db: Session, site_id: int, current_user: User) -> None:
    """Delete a site."""

    site = get_site_for_user(db, site_id, current_user)
    db.delete(site)
    db.commit()
