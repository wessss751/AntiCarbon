"""Shared email validation helpers for request and response schemas."""

from __future__ import annotations

import re
from typing import Annotated, Any

from email_validator import EmailNotValidError, validate_email
from pydantic import BeforeValidator

_RESERVED_EMAIL_DOMAIN_PATTERN = re.compile(
    r"^(?P<local>[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+)@(?P<domain>(?:[A-Z0-9-]+\.)*(?:local|test|example|invalid)|localhost)$",
    re.IGNORECASE,
)


def normalize_email_value(value: Any) -> str:
    """Normalize email input while allowing reserved local domains used in dev/test."""

    if not isinstance(value, str):
        raise TypeError("Email address must be a string")

    candidate = value.strip()
    if not candidate:
        raise ValueError("Email address is required")

    try:
        validated = validate_email(candidate, check_deliverability=False)
        return validated.normalized.lower()
    except EmailNotValidError as exc:
        match = _RESERVED_EMAIL_DOMAIN_PATTERN.fullmatch(candidate)
        if not match:
            raise ValueError(str(exc)) from exc

        return f"{match.group('local').lower()}@{match.group('domain').lower()}"


ProjectEmail = Annotated[str, BeforeValidator(normalize_email_value)]
