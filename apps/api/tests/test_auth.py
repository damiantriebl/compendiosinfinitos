"""Verificación de los JWT de Neon Auth, sin red ni base: las claves se generan en el test."""

import time
import uuid
from dataclasses import dataclass
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi import FastAPI
from fastapi.testclient import TestClient

from auth import AuthUnavailable, CurrentUser, InvalidToken, TokenVerifier, get_token_verifier
from auth.tokens import auth_origin

BASE_URL = "https://ep-test.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth"
ORIGIN = "https://ep-test.neonauth.c-2.sa-east-1.aws.neon.tech"
KID = "test-key"


@dataclass
class _Key:
    key: Any


class FakeKeys:
    """Hace de `PyJWKClient`: devuelve la clave pública del test si el `kid` coincide."""

    def __init__(self, public_key: Any) -> None:
        self.public_key = public_key
        self.unreachable = False

    def get_signing_key_from_jwt(self, token: str) -> _Key:
        if self.unreachable:
            raise jwt.PyJWKClientConnectionError("sin red")
        if jwt.get_unverified_header(token).get("kid") != KID:
            raise jwt.PyJWKClientError("kid desconocido")
        return _Key(self.public_key)


@pytest.fixture
def private_key() -> Ed25519PrivateKey:
    return Ed25519PrivateKey.generate()


@pytest.fixture
def keys(private_key: Ed25519PrivateKey) -> FakeKeys:
    return FakeKeys(private_key.public_key())


@pytest.fixture
def verifier(keys: FakeKeys) -> TokenVerifier:
    return TokenVerifier(BASE_URL, keys=keys)


def make_token(private_key: Ed25519PrivateKey, **overrides: Any) -> str:
    now = int(time.time())
    claims = {
        "sub": str(uuid.uuid4()),
        "email": "ana@example.com",
        "emailVerified": True,
        "name": "Ana",
        "banned": False,
        "iat": now,
        "exp": now + 900,
        "iss": ORIGIN,
        "aud": ORIGIN,
    }
    claims.update(overrides)
    claims = {key: value for key, value in claims.items() if value is not None}
    return jwt.encode(claims, private_key, algorithm="EdDSA", headers={"kid": KID})


def test_origin_drops_the_path():
    assert auth_origin(BASE_URL) == ORIGIN
    with pytest.raises(ValueError):
        auth_origin("ep-test.neon.tech/neondb/auth")


def test_valid_token_returns_user(verifier, private_key):
    user_id = uuid.uuid4()
    user = verifier.verify(make_token(private_key, sub=str(user_id)))
    assert user.id == user_id
    assert user.email == "ana@example.com"
    assert user.email_verified is True
    assert user.banned is False


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"exp": int(time.time()) - 120}, id="vencido"),
        pytest.param({"iss": "https://otro.neon.tech"}, id="otro-emisor"),
        pytest.param({"aud": BASE_URL}, id="aud-con-path"),
        pytest.param({"sub": "no-es-un-uuid"}, id="sub-invalido"),
        pytest.param({"sub": None}, id="sin-sub"),
        pytest.param({"exp": None}, id="sin-exp"),
    ],
)
def test_rejects_bad_claims(verifier, private_key, overrides):
    with pytest.raises(InvalidToken):
        verifier.verify(make_token(private_key, **overrides))


def test_rejects_token_signed_by_another_key(verifier):
    with pytest.raises(InvalidToken):
        verifier.verify(make_token(Ed25519PrivateKey.generate()))


def test_rejects_symmetric_algorithm(verifier):
    # Ataque clásico: firmar con HS256 y esperar que se acepte. El `kid` coincide, pero `EdDSA` es la única opción.
    now = int(time.time())
    token = jwt.encode(
        {"sub": str(uuid.uuid4()), "iat": now, "exp": now + 900, "iss": ORIGIN, "aud": ORIGIN},
        "un-secreto-de-al-menos-32-bytes-para-hs256",
        algorithm="HS256",
        headers={"kid": KID},
    )
    with pytest.raises(InvalidToken):
        verifier.verify(token)


def test_rejects_garbage_and_unknown_kid(verifier, private_key):
    with pytest.raises(InvalidToken):
        verifier.verify("esto.no.es-un-jwt")
    token = jwt.encode({"sub": str(uuid.uuid4())}, private_key, algorithm="EdDSA", headers={"kid": "otra"})
    with pytest.raises(InvalidToken):
        verifier.verify(token)


def test_unreachable_jwks_is_our_problem(verifier, keys, private_key):
    keys.unreachable = True
    with pytest.raises(AuthUnavailable):
        verifier.verify(make_token(private_key))


# --- La dependencia, a través de HTTP ---------------------------------------------------------------------------


@pytest.fixture
def http(verifier) -> TestClient:
    app = FastAPI()

    @app.get("/yo")
    def me(user: CurrentUser):
        return {"id": str(user.id)}

    app.dependency_overrides[get_token_verifier] = lambda: verifier
    return TestClient(app)


def test_http_valid_token(http, private_key):
    user_id = uuid.uuid4()
    response = http.get("/yo", headers={"Authorization": f"Bearer {make_token(private_key, sub=str(user_id))}"})
    assert response.status_code == 200
    assert response.json() == {"id": str(user_id)}


def test_http_missing_token_is_401(http):
    response = http.get("/yo")
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_http_invalid_token_is_401(http, private_key):
    expired = make_token(private_key, exp=int(time.time()) - 120)
    response = http.get("/yo", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401
    assert "invalid_token" in response.headers["WWW-Authenticate"]


def test_http_banned_user_is_403(http, private_key):
    response = http.get("/yo", headers={"Authorization": f"Bearer {make_token(private_key, banned=True)}"})
    assert response.status_code == 403


def test_http_unreachable_jwks_is_503(http, keys, private_key):
    keys.unreachable = True
    response = http.get("/yo", headers={"Authorization": f"Bearer {make_token(private_key)}"})
    assert response.status_code == 503


@pytest.mark.parametrize("base_url", [None, "ep-sin-esquema.neon.tech/auth"])
def test_http_unconfigured_auth_is_503(monkeypatch, base_url):
    """Sin `NEON_AUTH_BASE_URL`, o con una URL que no es absoluta: error de configuración, 503 y no 500."""
    from settings import settings

    monkeypatch.setattr(settings, "neon_auth_base_url", base_url)
    app = FastAPI()

    @app.get("/yo")
    def me(user: CurrentUser):
        return {}

    response = TestClient(app).get("/yo", headers={"Authorization": "Bearer x"})
    assert response.status_code == 503
