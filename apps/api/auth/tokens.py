"""Verificación de los JWT de Neon Auth.

Neon Auth firma con EdDSA (Ed25519), los tokens duran 15 minutos y las claves públicas están en
`<NEON_AUTH_BASE_URL>/.well-known/jwks.json`. `iss` y `aud` son el *origin* de esa URL (`https://ep-….neon.tech`),
no la URL completa: comparar contra la URL entera rechaza todos los tokens.

Este módulo no importa `settings`: así se prueba sin base de datos (el CI no tiene `DATABASE_URL`).
"""

import uuid
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.parse import urlsplit

import jwt

# Margen para relojes un poco desfasados entre Neon y Vercel.
CLOCK_LEEWAY_SECONDS = 30


class InvalidToken(Exception):
    """El token falta, está mal formado, venció o no lo firmó nuestra instancia de Neon Auth."""


class AuthUnavailable(Exception):
    """No se pudo bajar el JWKS: el problema es nuestro (o de Neon), no del usuario."""


@dataclass(frozen=True)
class AuthUser:
    """Quién hace el pedido, según el JWT. `id` es el `sub`: el id del usuario en Neon Auth."""

    id: uuid.UUID
    email: str | None = None
    email_verified: bool = False
    name: str | None = None
    banned: bool = False


class SigningKey(Protocol):
    key: Any


class KeySource(Protocol):
    """Lo que hace falta de `jwt.PyJWKClient`. Los tests lo reemplazan por una clave generada en el momento."""

    def get_signing_key_from_jwt(self, token: str) -> SigningKey: ...


def auth_origin(base_url: str) -> str:
    """`https://ep-x.neonauth…/neondb/auth` → `https://ep-x.neonauth…`: el valor de `iss` y `aud`."""
    parts = urlsplit(base_url)
    if not parts.scheme or not parts.netloc:
        raise ValueError(f"NEON_AUTH_BASE_URL no es una URL absoluta: {base_url!r}")
    return f"{parts.scheme}://{parts.netloc}"


def jwks_url(base_url: str) -> str:
    return base_url.rstrip("/") + "/.well-known/jwks.json"


class TokenVerifier:
    """Valida firma, algoritmo, emisor, audiencia y vencimiento, y devuelve el usuario.

    Con la fuente de claves por defecto (`PyJWKClient`), el JWKS se cachea y se vuelve a pedir solo cuando aparece
    un `kid` desconocido, que es lo que pasa cuando Neon rota las claves.
    """

    def __init__(self, base_url: str, keys: KeySource | None = None) -> None:
        self.origin = auth_origin(base_url)
        self._keys = keys or jwt.PyJWKClient(jwks_url(base_url), cache_keys=True, lifespan=3600, timeout=5)

    def verify(self, token: str) -> AuthUser:
        try:
            signing_key = self._keys.get_signing_key_from_jwt(token).key
        except jwt.PyJWKClientConnectionError as error:
            raise AuthUnavailable("no se pudo obtener el JWKS de Neon Auth") from error
        except jwt.PyJWTError as error:
            # Token ilegible o con un `kid` que no está en el JWKS.
            raise InvalidToken(str(error)) from error

        try:
            claims = jwt.decode(
                token,
                signing_key,
                # Lista cerrada: un token con `alg: HS256` o `none` se rechaza aunque el `kid` coincida.
                algorithms=["EdDSA"],
                issuer=self.origin,
                audience=self.origin,
                leeway=CLOCK_LEEWAY_SECONDS,
                options={"require": ["exp", "iat", "sub", "iss", "aud"]},
            )
            user_id = uuid.UUID(claims["sub"])
        except (jwt.PyJWTError, ValueError) as error:
            raise InvalidToken(str(error)) from error

        return AuthUser(
            id=user_id,
            email=claims.get("email"),
            email_verified=bool(claims.get("emailVerified", False)),
            name=claims.get("name"),
            banned=bool(claims.get("banned", False)),
        )
