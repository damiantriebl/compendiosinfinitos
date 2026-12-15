---
title: Autenticación (auth/)
sidebar_label: Autenticación
sidebar_position: 3
description: Cómo apps/api verifica los JWT de Neon Auth con TokenVerifier, el JWKS cacheado y la dependencia CurrentUser.
---

El paquete `apps/api/auth/` decide **quién** hace cada pedido. La web (solo desde el servidor) manda
`Authorization: Bearer <jwt>` con el JWT que entrega Neon Auth (Managed Better Auth); la API lo verifica contra las
claves públicas de esa instancia y obtiene un `AuthUser`. No hay usuarios propios en la base: viven en el esquema
`neon_auth`, que administra Neon. El flujo completo navegador → web → API está en la spec
[auth-and-limits](../specs/auth-and-limits.md) y, paso a paso, en [el flujo de autenticación](../architecture/flow-auth.md).

## Archivos

| Archivo | Exporta | Lo usan |
| --- | --- | --- |
| `auth/__init__.py` | Reexporta `AuthUnavailable`, `AuthUser`, `CurrentUser`, `OptionalUser`, `InvalidToken`, `TokenVerifier`, `get_current_user`, `get_optional_user`, `get_token_verifier` | `accounts/routes.py`, `accounts/deps.py`, `agents/routes.py`, `characters/routes.py`, `catalog/routes.py`, `library/routes.py`, `portraits/routes.py`, `tests/*` |
| `auth/tokens.py` | `TokenVerifier`, `AuthUser`, `InvalidToken`, `AuthUnavailable`, `auth_origin`, `jwks_url`, `CLOCK_LEEWAY_SECONDS`, protocolos `KeySource` y `SigningKey` | `auth/deps.py`, `tests/test_auth.py` |
| `auth/deps.py` | `get_token_verifier`, `get_current_user`, `CurrentUser`, `get_optional_user`, `OptionalUser` | Rutas y tests |

`auth/tokens.py` **no importa `settings`** a propósito: así `tests/test_auth.py` corre sin base de datos (en CI no
hay `DATABASE_URL` real). `auth/deps.py` importa `settings` dentro de `get_token_verifier`, no al principio.

## `auth/tokens.py`

### Datos de Neon Auth que asume

| Dato | Valor |
| --- | --- |
| Algoritmo | `EdDSA` (Ed25519) |
| Duración del token | 15 minutos (la decide Neon) |
| JWKS | `<NEON_AUTH_BASE_URL>/.well-known/jwks.json` |
| `iss` y `aud` | El **origin** de `NEON_AUTH_BASE_URL` (`https://ep-….neon.tech`), **no** la URL completa |

:::danger La trampa del origin
`NEON_AUTH_BASE_URL` es algo como `https://ep-x.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth`, pero los tokens
traen `iss` y `aud` sin el path. Comparar contra la URL entera rechaza **todos** los tokens. Por eso existe
`auth_origin`, y por eso hay un test (`aud-con-path`) que verifica que un `aud` con path se rechace.
:::

### Piezas

| Símbolo | Qué es |
| --- | --- |
| `CLOCK_LEEWAY_SECONDS = 30` | Margen para relojes desfasados entre Neon y Vercel, aplicado a `exp` e `iat` |
| `InvalidToken` | El token falta, está mal formado, venció o no lo firmó nuestra instancia. Culpa del cliente → 401 |
| `AuthUnavailable` | No se pudo bajar el JWKS. Culpa nuestra o de Neon → 503 |
| `AuthUser` | `dataclass(frozen=True)`: `id: UUID` (el `sub`), `email`, `email_verified`, `name`, `banned` |
| `SigningKey` / `KeySource` | Protocolos con lo mínimo que se usa de `jwt.PyJWKClient`: `get_signing_key_from_jwt(token).key`. Los tests inyectan una implementación falsa |
| `auth_origin(base_url)` | `scheme://netloc` de la URL; `ValueError` si no es absoluta |
| `jwks_url(base_url)` | `base_url` sin `/` final + `/.well-known/jwks.json` |
| `TokenVerifier` | Valida y devuelve el `AuthUser` |

### `TokenVerifier`

```python
TokenVerifier(base_url: str, keys: KeySource | None = None)
```

- En el constructor calcula `self.origin = auth_origin(base_url)` (falla rápido si la URL no es absoluta) y, si no le
  pasan `keys`, crea `jwt.PyJWKClient(jwks_url(base_url), cache_keys=True, lifespan=3600, timeout=5)`.
  - `lifespan=3600`: el JWKS bajado se reusa durante una hora.
  - `cache_keys=True`: además cachea cada clave por `kid`.
  - Si llega un `kid` que no está en el JWKS cacheado, `PyJWKClient` vuelve a pedir el JWKS: así se absorbe una
    rotación de claves de Neon sin reiniciar.
  - `timeout=5`: segundos para bajar el JWKS.

`verify(token)` hace dos pasos:

1. **Elegir la clave.** `self._keys.get_signing_key_from_jwt(token).key`.
   - `jwt.PyJWKClientConnectionError` → `AuthUnavailable` (se captura **antes** que `PyJWTError`, porque es
     subclase).
   - Cualquier otro `jwt.PyJWTError` (token ilegible, `kid` desconocido) → `InvalidToken`.
2. **Decodificar y validar.** `jwt.decode` con:
   - `algorithms=["EdDSA"]`: lista cerrada. Un token con `alg: HS256` o `none` se rechaza aunque su `kid` coincida
     (ataque de confusión de algoritmo; hay un test).
   - `issuer=self.origin`, `audience=self.origin`.
   - `leeway=CLOCK_LEEWAY_SECONDS`.
   - `options={"require": ["exp", "iat", "sub", "iss", "aud"]}`: los cinco claims son obligatorios.
   - Después, `uuid.UUID(claims["sub"])`: un `sub` que no es UUID da `ValueError`.
   - `PyJWTError` o `ValueError` → `InvalidToken`.

Si todo pasa, arma el `AuthUser`:

| Campo de `AuthUser` | Claim | Si falta |
| --- | --- | --- |
| `id` | `sub` | Imposible: es obligatorio |
| `email` | `email` | `None` |
| `email_verified` | `emailVerified` (camelCase, como lo manda Better Auth) | `False` |
| `name` | `name` | `None` |
| `banned` | `banned` | `False` |

### Verificación, paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant Web as apps/web (Server Action)
  participant Dep as get_current_user
  participant Ver as TokenVerifier
  participant JWKS as PyJWKClient (cache 1 h)
  participant Neon as Neon Auth

  Web->>Dep: Authorization Bearer JWT
  alt sin header Bearer
    Dep-->>Web: 401 Hace falta iniciar sesión
  end
  Dep->>Ver: verify(token)
  Ver->>JWKS: get_signing_key_from_jwt(token)
  alt kid ya cacheado
    JWKS-->>Ver: clave pública Ed25519
  else kid desconocido o cache vencida
    JWKS->>Neon: GET /.well-known/jwks.json
    alt Neon no responde
      JWKS-->>Ver: PyJWKClientConnectionError
      Ver-->>Dep: AuthUnavailable
      Dep-->>Web: 503
    else kid sigue sin aparecer
      JWKS-->>Ver: PyJWKClientError
      Ver-->>Dep: InvalidToken
      Dep-->>Web: 401 invalid_token
    end
    JWKS-->>Ver: clave pública Ed25519
  end
  Ver->>Ver: jwt.decode con EdDSA, iss y aud iguales al origin, leeway 30 s
  alt firma, alg, iss, aud, exp o sub inválidos
    Ver-->>Dep: InvalidToken
    Dep-->>Web: 401 invalid_token
  end
  Ver-->>Dep: AuthUser
  alt banned es true
    Dep-->>Web: 403 La cuenta está suspendida
  end
  Dep-->>Web: la ruta recibe user CurrentUser
```

## `auth/deps.py`

| Símbolo | Qué hace |
| --- | --- |
| `_bearer = HTTPBearer(auto_error=False, …)` | Lee `Authorization: Bearer …`. Con `auto_error=False` devuelve `None` en vez de responder él mismo, así el 401 y su mensaje los decide `get_current_user`. También registra el esquema de seguridad en OpenAPI (el candado de `/docs`) |
| `_verifier_for(base_url)` | Con `@lru_cache`: **un** `TokenVerifier` por proceso y URL. Así el JWKS cacheado sobrevive entre pedidos dentro de la misma instancia de Vercel |
| `get_token_verifier()` | Dependencia que devuelve el verificador configurado. 503 si falta `NEON_AUTH_BASE_URL`. Es una dependencia aparte para que los tests la reemplacen con `app.dependency_overrides` |
| `get_current_user(credentials, verifier)` | Convierte las excepciones en respuestas HTTP (tabla abajo) |
| `CurrentUser` | `Annotated[AuthUser, Depends(get_current_user)]` |
| `get_optional_user(credentials)` | Sin header devuelve `None` **sin pedir el verificador**; con header, llama a `get_current_user(credentials, get_token_verifier())` y responde lo mismo (401, 403, 503) |
| `OptionalUser` | `Annotated[AuthUser \| None, Depends(get_optional_user)]`. Lo usan las lecturas de `/conjuros`, `/dotes`, `/herbolario` y `/forja`: públicas, pero con sesión suman las tarjetas propias, `mine` y `favorite` |

### Respuestas

| Situación | Código | `detail` | `WWW-Authenticate` |
| --- | --- | --- | --- |
| Falta `NEON_AUTH_BASE_URL` | 503 | `La autenticación no está configurada.` | — |
| Sin header, o esquema distinto de `Bearer` | 401 | `Hace falta iniciar sesión.` | `Bearer` |
| `InvalidToken` | 401 | `La sesión no es válida o venció.` | `Bearer error="invalid_token"` |
| `AuthUnavailable` | 503 | `No se pudo verificar la sesión. Probá de nuevo.` | — |
| `banned: true` | 403 | `La cuenta está suspendida.` | — |
| Todo bien | — | La ruta recibe el `AuthUser` | — |

Las excepciones se relanzan con `from None` para que el traceback de PyJWT no termine en la respuesta ni en los logs
como causa encadenada.

### Uso en una ruta

```python
from auth import CurrentUser

@router.get("/algo")
def algo(user: CurrentUser):
    ...  # user.id es el sub de Neon Auth (UUID)
```

Hoy piden `CurrentUser`:

- `GET /cuenta` (`accounts/routes.py`);
- todas las rutas de `/personajes` (`characters/routes.py`): CRUD, `parecidos`, `compartir` y `publicar`;
- `POST /personajes/generar` (`agents/routes.py`), que además pasa el usuario a `require_generation_quota`;
- las rutas `/personajes/{id}/retrato…` (`portraits/routes.py`);
- `GET /biblioteca` (`library/routes.py`);
- la escritura y los favoritos del catálogo (`POST`, `PUT`, `DELETE` y `…/favorito` en `catalog/routes.py`).

Las lecturas del catálogo (`GET` de `/conjuros`, `/dotes`, `/herbolario` y `/forja`) usan `OptionalUser`. Son
públicos, sin ninguna dependencia de auth: `/health` y todo `/compartidos/{token}…` (`GET /compartidos/{token}`, su
retrato y sus conjuros), donde el token largo y aleatorio es la llave.

## Cómo se testea

`tests/test_auth.py` no usa red ni base:

- Genera un par Ed25519 en cada test (`Ed25519PrivateKey.generate()` de `cryptography`).
- `FakeKeys` cumple el protocolo `KeySource`: devuelve la clave pública si el `kid` del header es `test-key`, tira
  `PyJWKClientError` si no, y `PyJWKClientConnectionError` si se marca `unreachable = True`.
- `make_token(private_key, **overrides)` firma con `EdDSA` un token con todos los claims válidos (`iss`/`aud` iguales
  al origin, `exp` a 900 s); pasar `None` en un override **quita** ese claim.
- Para probar la dependencia por HTTP arma una `FastAPI()` mínima con una ruta `/yo` que pide `CurrentUser` y
  reemplaza `get_token_verifier` con `dependency_overrides`.

Casos cubiertos: origin sin path, token válido, vencido, otro emisor, `aud` con path, `sub` no UUID, sin `sub`, sin
`exp`, firmado por otra clave, HS256, basura, `kid` desconocido, JWKS inalcanzable y, por HTTP, 200, 401 sin token,
401 vencido (`invalid_token`), 403 suspendido, 503 sin JWKS y 503 sin `NEON_AUTH_BASE_URL`. Detalle en
[tests](./testing.md).

En los tests de rutas (`client` de `conftest.py`) no se verifica ningún JWT: se reemplaza `get_current_user` por una
función que devuelve el usuario del fixture `current_user`.

## Trampas y decisiones

- **Nunca mandar el token opaco de la cookie.** `session.token` de Better Auth es opaco y da 401; la web pide el JWT a
  `GET <NEON_AUTH_BASE_URL>/token` en cada llamada (ver la spec).
- **Mismo Neon Auth que la base.** `NEON_AUTH_BASE_URL` tiene que ser el Auth del mismo branch: cada branch de Neon
  tiene sus propios usuarios. Ver [deployment](../deployment.md).
- **503 antes que 401.** Como `get_token_verifier` se resuelve antes de mirar el header, con la variable sin
  configurar hasta un pedido sin token recibe 503. `OptionalUser` no tiene este problema: sin token no pide el
  verificador, así `GET /conjuros` (y las otras lecturas del catálogo) sigue andando sin auth configurada. Las rutas de
`/compartidos/{token}` ni siquiera lo consultan.
- **`get_optional_user` llama a `get_token_verifier()` directo**, no por `Depends`: reemplazar `get_token_verifier` en
  `dependency_overrides` no lo alcanza. Los tests reemplazan `get_optional_user` entero (`tests/conftest.py`).
- **El verificador se crea una vez.** Si se cambia `NEON_AUTH_BASE_URL` en caliente (por ejemplo con `monkeypatch`),
  `_verifier_for` crea otro porque la clave del `lru_cache` es la URL.
- **No hay revocación.** Un token emitido sigue valiendo hasta su `exp` (15 min + 30 s de margen) aunque se cierre la
  sesión; `banned` solo se ve en el próximo token que emita Neon.
- **`email` no se persiste**: `GET /cuenta` lo devuelve del JWT.
