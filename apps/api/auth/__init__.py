"""Autenticación: verifica los JWT de Neon Auth (Managed Better Auth) que manda la web desde el servidor."""

from .deps import CurrentUser, OptionalUser, get_current_user, get_optional_user, get_token_verifier
from .tokens import AuthUser, AuthUnavailable, InvalidToken, TokenVerifier

__all__ = [
    "AuthUnavailable",
    "AuthUser",
    "CurrentUser",
    "InvalidToken",
    "OptionalUser",
    "TokenVerifier",
    "get_current_user",
    "get_optional_user",
    "get_token_verifier",
]
