"""Integration tests for auth routes."""


def test_login_success(client, test_user):
    """Valid credentials should return both tokens."""

    response = client.post(
        "/auth/login",
        json={"email": test_user.email, "password": "password123"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert "access_token" in payload
    assert "refresh_token" in payload


def test_login_wrong_password(client, test_user):
    """Wrong passwords should be rejected."""

    response = client.post(
        "/auth/login",
        json={"email": test_user.email, "password": "wrong"},
    )
    assert response.status_code == 401


def test_login_unknown_email(client):
    """Unknown emails should be rejected."""

    response = client.post(
        "/auth/login",
        json={"email": "unknown@example.com", "password": "password123"},
    )
    assert response.status_code == 401


def test_login_missing_fields(client):
    """Missing required fields should raise validation errors."""

    response = client.post("/auth/login", json={"email": "admin@example.com"})
    assert response.status_code == 422


def test_refresh_token(client, test_user):
    """Refresh route should return a new access token."""

    login = client.post(
        "/auth/login",
        json={"email": test_user.email, "password": "password123"},
    )
    refresh_token = login.json()["refresh_token"]
    response = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert response.status_code == 200
    assert "access_token" in response.json()


def test_protected_route_without_token(client):
    """Protected routes should reject missing tokens."""

    response = client.get("/users")
    assert response.status_code == 401


def test_protected_route_with_token(client, auth_headers):
    """Protected routes should allow valid tokens."""

    response = client.get("/users", headers=auth_headers)
    assert response.status_code == 200
