"""Dependencias de FastAPI para exigir un usuario autenticado.

Uso en una ruta:

    @router.get("/algo")
    def algo(user: CurrentUser): ...

La web llama a la API solo desde el servidor (Server Actions) y manda `Authorization: Bearer <jwt de Neon Auth>`.
"""

from functools import lru_cache
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .tokens import AuthUnavailable, AuthUser, InvalidToken, TokenVerifier

_bearer = HTTPBearer(auto_error=False, description="JWT de sesión de Neon Auth.")


@lru_cache
def _verifier_for(base_url: str) -> TokenVerifier:
    # Uno por proceso: así el JWKS cacheado sobrevive entre pedidos dentro de la misma instancia.
    return TokenVerifier(base_url)


def get_token_verifier() -> TokenVerifier:
    """El verificador configurado. Es una dependencia propia para que los tests la reemplacen."""
    # Import tardío: `settings` exige DATABASE_URL, y los tests de auth corren sin base.
    from settings import settings

    not_configured = HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="La autenticación no está configurada.")
    if not settings.neon_auth_base_url:
        raise not_configured
    try:
        return _verifier_for(settings.neon_auth_base_url)
    except ValueError:
        # `NEON_AUTH_BASE_URL` no es una URL absoluta: es un error de configuración nuestro, no un 500 del pedido.
        raise not_configured from None


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    verifier: Annotated[TokenVerifier, Depends(get_token_verifier)],
) -> AuthUser:
    """401 sin token o con un token inválido; 403 si la cuenta está suspendida; 503 si no hay JWKS."""
    if credentials is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            detail="Hace falta iniciar sesión.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        user = verifier.verify(credentials.credentials)
    except InvalidToken:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no es válida o venció.",
            headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
        ) from None
    except AuthUnavailable:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, detail="No se pudo verificar la sesión. Probá de nuevo."
        ) from None
    if user.banned:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="La cuenta está suspendida.")
    return user


CurrentUser = Annotated[AuthUser, Depends(get_current_user)]


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> AuthUser | None:
    """`None` sin token; con token, lo mismo que `get_current_user` (401, 403 o 503 si no se puede verificar).

    El verificador se pide recién si hay token: sin `NEON_AUTH_BASE_URL` (los tests, o un deploy sin auth),
    `get_token_verifier` da 503, y una ruta pública como `GET /conjuros` tiene que seguir andando para quien no
    inició sesión.
    """
    if credentials is None:
        return None
    return get_current_user(credentials, get_token_verifier())


OptionalUser = Annotated[AuthUser | None, Depends(get_optional_user)]
