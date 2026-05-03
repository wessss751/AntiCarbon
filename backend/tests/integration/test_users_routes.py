"""Integration tests for user management routes."""

from app.models.user import User, UserRole
from app.services.auth_service import get_password_hash


def _create_user(
    test_db,
    *,
    email: str,
    role: UserRole = UserRole.admin,
    password: str = "password123",
    full_name: str = "Test User",
    is_active: bool = True,
):
    user = User(
        full_name=full_name,
        email=email,
        password_hash=get_password_hash(password),
        role=role,
        is_active=is_active,
    )
    test_db.add(user)
    test_db.commit()
    test_db.refresh(user)
    return user


def test_login_accepts_reserved_local_email(client, test_db):
    """Reserved local admin emails should still be accepted for auth."""

    _create_user(test_db, email="admin@anticarbon.local")

    response = client.post(
        "/auth/login",
        json={"email": "Admin@AntiCarbon.Local", "password": "password123"},
    )

    assert response.status_code == 200
    assert "access_token" in response.json()


def test_users_list_supports_reserved_local_email(client, test_db):
    """User listing should not fail when the directory contains local-domain users."""

    local_admin = _create_user(test_db, email="admin@anticarbon.local")
    login = client.post(
        "/auth/login",
        json={"email": local_admin.email, "password": "password123"},
    )

    response = client.get(
        "/users",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert response.status_code == 200
    assert response.json()[0]["email"] == "admin@anticarbon.local"


def test_update_user_rejects_duplicate_email(client, auth_headers, test_db, test_user):
    """Updating a user to an existing email should return 409 instead of a DB error."""

    second_user = _create_user(
        test_db,
        email="operator@example.com",
        role=UserRole.technician,
        full_name="Site Operator",
    )

    response = client.patch(
        f"/users/{second_user.id}",
        headers=auth_headers,
        json={"email": test_user.email},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Email already used"
