---
title: "Flujo: autenticación"
sidebar_label: Autenticación
sidebar_position: 3
description: Del formulario de ingreso en la web a la verificación del JWT en FastAPI, pasando por la cookie opaca de Neon Auth, GET /token y la creación de la cuenta.
---

Las cuentas viven en Neon Auth (Better Auth administrado por Neon). La web guarda una cookie de sesión opaca y, cada
vez que tiene que llamar a la API, la cambia por un JWT de 15 minutos. FastAPI verifica ese JWT con las claves
públicas de Neon Auth, sin preguntarle nada más, y crea la fila de `accounts` la primera vez que la necesita. La
referencia de cada pieza está en [API: autenticación](../api/auth.md) y en la spec
[Cuentas, autenticación y cupo](../specs/auth-and-limits.md).

## Cómo se usa

- **Ingresar:** `/es/ingresar` (carpeta `app/[lang]/sign-in/`), con email y contraseña. El mismo formulario crea la
  cuenta según el botón (`intent=sign-up`).
- **En una ruta de la API:** se pide el usuario con la dependencia `CurrentUser`.

  ```python
  @router.get("/algo")
  def algo(user: CurrentUser): ...
  ```

- **Desde la web:** cualquier llamada con `apiFetch` (`apps/web/lib/api.ts`) ya lleva el JWT. Para una ruta pública,
  `apiFetch(path, init, { anonymous: true })` no lo pide.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant F as sign-in-form.tsx
  participant SA as sign-in/actions.ts
  participant LA as lib/auth/server.ts
  participant NA as Neon Auth
  participant AF as lib/api.ts (apiFetch)
  participant API as FastAPI (auth/deps.py)
  participant TV as auth/tokens.py
  participant DB as Postgres

  B->>F: email y contraseña
  F->>SA: authenticate(formData) con useActionState
  SA->>LA: signInWithEmail o signUpWithEmail
  LA->>NA: signIn.email (instancia creada la primera vez)
  NA-->>LA: sesión y cookies
  LA-->>SA: null (sin error)
  SA-->>F: { redirectTo: "/es" } y Set-Cookie __Secure-neon-auth.session_token
  F->>B: window.location.assign (recarga completa)
  Note over B,DB: Más tarde, una Server Action o un Route Handler llama a la API
  AF->>LA: getApiToken()
  LA->>LA: lee la cookie opaca del pedido
  LA->>NA: GET NEON_AUTH_BASE_URL/token con esa cookie
  NA-->>LA: { token: JWT EdDSA, 15 min }
  AF->>API: fetch API_URL con Authorization Bearer JWT
  API->>TV: TokenVerifier.verify(jwt)
  TV->>NA: JWKS (solo si no está en caché o aparece un kid nuevo)
  TV-->>API: AuthUser(id = sub, email, banned…)
  API->>DB: ensure_account: INSERT … ON CONFLICT DO NOTHING
  API-->>AF: respuesta de la ruta
```

### En la web

1. **El formulario** (`app/[lang]/sign-in/sign-in-form.tsx`) usa `useActionState(authenticate, null)`. Lo que se manda
   es un `FormData` con `email`, `password`, `name`, `locale` e `intent`.
2. **La Server Action** `authenticate` (`app/[lang]/sign-in/actions.ts`) valida que haya email y contraseña, llama a
   `signUpWithEmail` o `signInWithEmail` según `intent` y traduce los códigos del SDK (`invalid_credentials`,
   `user_already_exists`, `weak_password`) a un mensaje en el idioma del formulario. Si el SDK tira, responde
   `AUTH_FAILED` («Probá de nuevo en un rato»).
3. **El SDK deja las cookies de sesión en la respuesta** de la Server Action. La acción devuelve
   `{ redirectTo: href(lang) }` y el formulario hace `window.location.assign(state.redirectTo)`. `signOut` termina
   igual.
4. **El navegador nunca toca el JWT.** Para el botón de cuenta, el cliente (`lib/auth/client.ts`, `useSignedIn`) pide
   `/api/auth/get-session` al proxy `app/api/auth/[...path]/route.ts`, que reenvía al Neon Auth del branch y deja
   las cookies en el dominio de la web.
5. **Cada llamada a la API** pasa por `apiFetch`, que llama a `getApiToken()` (`lib/auth/server.ts`):
   - Lee la cookie cruda `__Secure-neon-auth.session_token` del pedido (sin decodificarla, para reenviarla igual).
   - Sin cookie devuelve `null` sin avisar: es lo normal de quien no ingresó, y la API va a responder 401.
   - Con cookie, hace `GET <NEON_AUTH_BASE_URL>/token` con `cache: "no-store"` y un corte de 5 segundos.
   - Un 5xx o un error de red tira `AuthUnreachable`, que `apiFetch` convierte en `ApiUnreachable`: la UI muestra
     «probá de nuevo» y no «iniciá sesión». Un 4xx devuelve `null` (en dev, con un `console.warn` que explica por
     qué).
6. `apiFetch` arma `Authorization: Bearer <jwt>` y hace el `fetch` a `${API_URL}${path}`, también con `no-store`.

### En la API

7. **`get_current_user`** (`auth/deps.py`) lee el header con `HTTPBearer(auto_error=False)`. Sin header responde 401
   con `WWW-Authenticate: Bearer`.
8. **`get_token_verifier`** devuelve un `TokenVerifier` por proceso (`_verifier_for`, con `lru_cache`), así el JWKS
   cacheado sobrevive entre pedidos de la misma instancia. Sin `NEON_AUTH_BASE_URL`, o si no es una URL absoluta,
   responde 503.
9. **`TokenVerifier.verify`** (`auth/tokens.py`):
   - Busca la clave por el `kid` del token con `jwt.PyJWKClient` (`cache_keys=True`, `lifespan=3600`, `timeout=5`).
     Si no puede bajar el JWKS tira `AuthUnavailable` (503); si el token es ilegible o el `kid` no está, tira
     `InvalidToken` (401).
   - Decodifica con `algorithms=["EdDSA"]`, `issuer` y `audience` iguales al **origin** de la URL de Auth
     (`auth_origin`), 30 segundos de margen de reloj y los claims `exp`, `iat`, `sub`, `iss` y `aud` obligatorios.
   - Devuelve `AuthUser` con `id = UUID(sub)`, `email`, `email_verified`, `name` y `banned`.
10. Si `banned` es verdadero, `get_current_user` responde 403.
11. **La ruta crea la cuenta si la necesita.** `ensure_account` (`accounts/quota.py`) hace
    `INSERT INTO accounts … ON CONFLICT (user_id) DO NOTHING`, commit, y lee la fila. La llaman `POST /personajes`
    (por la FK de `owner_id`), `GET /cuenta`, el cobro del cupo (`require_generation_quota`) y las rutas del
    catálogo que crean tarjetas o favoritos.

Para rutas públicas que cambian según quién pregunta (`GET /conjuros` marca las tarjetas propias),
`get_optional_user` devuelve `None` sin token y pide el verificador recién si hay token: así la ruta anda aunque el
deploy no tenga `NEON_AUTH_BASE_URL`.

### Respuestas de error

| Situación | Respuesta de la API | Qué ve el usuario |
| --- | --- | --- |
| Sin `Authorization` | 401, `WWW-Authenticate: Bearer` | «Iniciá sesión para guardar y generar personajes.» (`api-errors.ts`) |
| Token vencido, de otra instancia, con otro algoritmo | 401, `Bearer error="invalid_token"` | Lo mismo |
| Cuenta suspendida (`banned`) | 403 | El mensaje propio de la acción |
| JWKS caído, o falta `NEON_AUTH_BASE_URL` | 503 | «La API no responde» (`API_DOWN`) |
| Neon Auth no responde a `GET /token` | — (no llega a la API) | `API_DOWN` |

## Por qué así

### El navegador nunca ve el JWT

- **Por qué:** el JWT es una credencial al portador. Si viviera en el navegador (en `localStorage` o en una cookie
  legible por JavaScript) un XSS lo podría robar y usar contra la API hasta que venza. Además, como el navegador no
  llama a la API, FastAPI no necesita CORS y `API_URL` no se publica.
- **Qué se descartó:** que el cliente pida el JWT con el SDK y llame a FastAPI directo.
- **Consecuencia o costo:** cada llamada autenticada hace dos saltos desde el servidor de Next: `GET /token` a Neon
  Auth y después el `fetch` a la API. Y todo lo que el navegador necesita de la API (incluidas las imágenes de los
  retratos) pasa por un Route Handler o una Server Action.

### Se verifica sin consultar a Neon Auth

- **Por qué:** verificar la firma con el JWKS cacheado no cuesta un viaje de red por pedido, y la API sigue andando
  si Neon Auth tarda. `PyJWKClient` vuelve a pedir el JWKS solo cuando aparece un `kid` desconocido, que es lo que
  pasa cuando Neon rota las claves.
- **Qué se descartó:** mandar la cookie opaca a la API y que la API pregunte la sesión a Neon Auth en cada pedido.
- **Consecuencia o costo:** un JWT revocado (cierre de sesión, cuenta suspendida después de emitirlo) sigue valiendo
  hasta que vence, como mucho 15 minutos.

### Web y API tienen que usar el mismo Neon Auth

- **Por qué:** cada branch de Neon tiene su propia instancia de Neon Auth, con sus propias claves. La API acepta solo
  tokens cuyo `iss` y `aud` sean el origin de **su** `NEON_AUTH_BASE_URL` y cuya firma esté en **su** JWKS.
- **Qué se descartó:** nada; es como funciona Neon Auth.
- **Consecuencia o costo:** si la web apunta a un branch y la API a otro, todo responde 401 aunque el ingreso haya
  andado. Como las previews de la web llaman a la API de producción, también tienen que usar el Neon Auth de
  producción. Ver [Ambientes](../operations/environments.md).

### La instancia de Neon Auth es perezosa

- **Por qué:** `createNeonAuth` valida la configuración y tira si faltan `NEON_AUTH_BASE_URL` o
  `NEON_AUTH_COOKIE_SECRET`. `next build` importa los módulos aunque no los ejecute, y en CI esas variables no
  existen. Por eso `getAuth()` crea la instancia la primera vez que se usa, y el proxy `app/api/auth/[...path]`
  resuelve el handler en cada llamada (`authRoute(method)`), no al importar.
- **Qué se descartó:** crear la instancia en el nivel del módulo.
- **Consecuencia o costo:** un error de configuración aparece en el primer pedido que usa Auth, no en el build.
  `getSessionUser` devuelve `null` sin las variables, para que las páginas que lo usan se puedan prerenderizar.

### La instancia no se exporta

- **Por qué:** afuera de `lib/auth` salen funciones chicas con tipos propios (`signInWithEmail`, `getApiToken`,
  `useSignedIn`…). El resto de la app no depende de la forma del SDK.
- **Qué se descartó:** exportar el objeto de `createNeonAuth` y usarlo en cada página.
- **Consecuencia o costo:** cambiar de proveedor de auth toca solo `lib/auth`. Cada capacidad nueva del SDK necesita
  su función envoltorio.

### Recarga completa después de ingresar

- **Por qué:** el botón de cuenta del header lee la sesión una vez por carga de página (`useSignedIn`) y no se entera
  de un `redirect()` de Server Action. Una recarga completa garantiza que no quede en memoria ningún estado de la
  sesión anterior.
- **Qué se descartó:** `redirect()` dentro de la Server Action.
- **Consecuencia o costo:** ingresar o salir cuesta una carga entera de página. A cambio, el layout no lee cookies de
  sesión y las páginas pueden seguir siendo estáticas.

### La cuenta se crea sola, sin FK a `neon_auth`

- **Por qué:** los usuarios viven en el esquema `neon_auth`, que administra Neon y Alembic no toca. La API guarda solo
  lo suyo en `accounts` (plan y vencimiento), con `user_id` igual al `sub` del JWT. `ensure_account` es idempotente
  (`ON CONFLICT DO NOTHING`), así dos pedidos simultáneos del mismo usuario nuevo no chocan.
- **Qué se descartó:** una FK a `neon_auth.user` y un webhook de alta de usuario.
- **Consecuencia o costo:** borrar un usuario en Neon Auth no borra su cuenta ni sus datos. Cambiar de proveedor no
  pide migración. Toda ruta que escribe filas con FK a `accounts` tiene que llamar antes a `ensure_account`.

## Qué se hizo

- `26aaf53` (#11): cuentas con Neon Auth, verificación del JWT en la API, cupo diario y sesión hacia la API desde la
  web.
- `e16bf3c` (#15): el generador real pide sesión y la web muestra el cupo.
- `ab95e76`: `getApiToken` avisa en dev por qué una cookie de sesión no dio JWT (`warnNoToken`).

## Trampas

- **`iss` y `aud` son el origin, no la URL completa.** Comparar contra `https://ep-….neonauth…/neondb/auth` rechaza
  todos los tokens. Lo protege `test_origin_drops_the_path` (`tests/test_auth.py`).
- **`session.token` de `getSession()` es el token opaco.** Mandarlo como Bearer da 401. Hay que usar `getApiToken()`.
- **La lista de algoritmos es cerrada** (`algorithms=["EdDSA"]`): un token con `alg: HS256` o `none` se rechaza
  aunque su `kid` coincida. No le sumes algoritmos "por compatibilidad". Lo protege
  `test_rejects_symmetric_algorithm`.
- **`auth/tokens.py` no importa `settings`.** `settings` exige `DATABASE_URL`, y los tests de auth corren sin base
  (el CI no la tiene). `get_token_verifier` importa `settings` adentro de la función por lo mismo.
- **La cookie firmada y `/token` pueden no coincidir.** La página puede mostrar sesión (lee una copia en caché de la
  cookie firmada, hasta 5 minutos) mientras `/token` ya no la reconoce. En dev, `warnNoToken` lo avisa por consola.
- **Un JWKS caído no es un 401.** `PyJWKClientConnectionError` se mapea a 503 para no mandar al usuario a ingresar
  por un problema nuestro. Lo protegen `test_unreachable_jwks_is_our_problem` y `test_http_unreachable_jwks_is_503`.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/sign-in/actions.ts` | Server Actions `authenticate` y `signOut`; traduce los errores del SDK |
| `apps/web/app/[lang]/sign-in/sign-in-form.tsx` | Formulario con `useActionState`; recarga completa al terminar |
| `apps/web/lib/auth/server.ts` | Instancia perezosa de Neon Auth, `authRoute`, `signInWithEmail`, `getSessionUser`, `getApiToken` |
| `apps/web/lib/auth/client.ts` | `useSignedIn` para el botón de cuenta |
| `apps/web/app/api/auth/[...path]/route.ts` | Proxy de `/api/auth/*` al Neon Auth del branch |
| `apps/web/lib/api.ts` | `apiFetch`: agrega el Bearer, el corte y `no-store` |
| `apps/web/app/[lang]/characters/api-errors.ts` | Traduce 401, 429 y 5xx a mensajes de la UI |
| `apps/api/auth/tokens.py` | `TokenVerifier`, `AuthUser`, `auth_origin`, `jwks_url` |
| `apps/api/auth/deps.py` | `CurrentUser`, `OptionalUser`, `get_token_verifier` |
| `apps/api/accounts/quota.py` | `ensure_account` |
| `apps/api/tests/test_auth.py` | Firma, claims, algoritmo, `kid` desconocido, JWKS caído y respuestas HTTP |
