# Cuentas, autenticación y cupo diario de planillas

:::info Estado
**Implementada, salvo los cobros del plan Pro y el ingreso con Google.** Cuentas con Neon Auth, verificación del JWT
en FastAPI, `accounts`, `generation_usage` y el cupo diario (migración `8f0c7739b06d`) entraron el 2026-12-03 con el
PR #11 (`26aaf53`). El tope diario de devoluciones (migración `11acb092d44e`), el 2026-12-06 con el PR #17
(`1f44b9d`).

**Cómo funciona hoy:** [Autenticación en la API](../api/auth.md), [Cuentas y cupo](../api/accounts-and-quota.md) y
[Cupo diario, de punta a punta](../architecture/flow-quota.md).

**Qué cambió respecto del plan:** el cupo se cobra dentro del handler de `POST /personajes/generar` y no en una
dependencia, para que un 422 no gaste una planilla. Las fallas devuelven la planilla hasta un tope diario
(`DAILY_GENERATION_REFUNDS`). Los retratos tienen su propio cupo mensual, aparte de este (`portrait_usage`). La web ya
no genera con el mock: el Route Handler `app/api/characters/generate/route.ts` llama a la API real, y el mock queda
solo con `GENERATOR=mock`.
:::

Generar personajes con el modelo gasta tokens, así que hace falta una cuenta para generar. Cada cuenta tiene un cupo
diario según su plan. También hace falta una cuenta para guardar personajes, y cada usuario ve solo los suyos.

## Flujo

```text
Navegador ── cookie de sesión (__Secure-neon-auth.session_token) ──▶ Next.js (Server Action)
                                                                        │ GET <NEON_AUTH_BASE_URL>/token → JWT
                                                                        ▼
                                                   fetch(API_URL, Authorization: Bearer <jwt>)
                                                                        ▼
FastAPI  get_current_user  →  verifica el JWT con el JWKS de Neon Auth
         ensure_account    →  crea la fila de `accounts` la primera vez (plan free)
         require_generation_quota → descuenta 1 del cupo del día, o 429
```

- **Proveedor:** [Neon Auth](https://neon.com/docs/auth/overview) (Managed Better Auth). Cada branch de Neon tiene su
  propia instancia y sus propios usuarios, que viven en el esquema `neon_auth`. Lo administra Neon y Alembic no lo toca.
- **Ingreso:** email y contraseña, en `/[lang]/sign-in` (`/es/ingresar`…). Google se puede sumar sin tocar la API,
  porque el JWT es el mismo.
- **La web llama a la API solo desde el servidor.** Ni el JWT ni la URL de la API llegan al navegador.

### Los dos tokens de Better Auth

| Token | Qué es | Quién lo usa |
| --- | --- | --- |
| Cookie `session_token` | Opaco (32 caracteres) | Solo el servidor de Neon Auth |
| JWT de `GET /token` | EdDSA (Ed25519), vence a los 15 minutos | FastAPI, verificándolo con el JWKS |

`session.token` de `getSession()` es el **opaco**: mandarlo como Bearer da 401. `getApiToken()`
(`apps/web/lib/auth/server.ts`) pide el JWT en cada llamada.

## Verificación en FastAPI (`apps/api/auth/`)

- `TokenVerifier.verify(token)` usa `PyJWKClient` sobre `<NEON_AUTH_BASE_URL>/.well-known/jwks.json`. Las claves
  quedan cacheadas y se vuelven a pedir cuando aparece un `kid` nuevo.
- Algoritmo `EdDSA` y nada más. `iss` y `aud` tienen que ser el **origin** de la URL de Auth
  (`https://ep-….neon.tech`), no la URL completa.
- Claims obligatorios: `exp`, `iat`, `sub`, `iss` y `aud`. `sub` es el id del usuario (UUID).
- Uso en una ruta: `def ruta(user: CurrentUser): ...`.

| Situación | Respuesta |
| --- | --- |
| Sin `Authorization` | 401, con `WWW-Authenticate: Bearer` |
| Token inválido, vencido, de otro emisor o con otro algoritmo | 401, con `WWW-Authenticate: Bearer error="invalid_token"` |
| Cuenta suspendida (claim `banned`) | 403 |
| No se pudo bajar el JWKS, o falta `NEON_AUTH_BASE_URL` | 503 |

## Cuentas y planes (`apps/api/accounts/`)

- **`accounts`:** `user_id` (PK, el `sub`), `plan` (`free`, `pro` o `root`) y `plan_expires_at`. No tiene FK a
  `neon_auth`. `root` no tiene tope de planillas ni de retratos y solo se asigna a mano en la base (cuentas del equipo).
- **Plan efectivo:** `pro` y `root` solo si `plan_expires_at` es null o está en el futuro. Si un pago no se renueva, la
  cuenta vuelve sola a free. Por ahora `pro` se asigna a mano; los cobros llevan su propia spec.
- **`GET /cuenta`:** devuelve `{ plan, daily_limit, used_today, remaining_today, resets_at, … }`.

## Cupo diario (`generation_usage`)

| Plan | Planillas por día | Variable |
| --- | --- | --- |
| free | 3 | `FREE_DAILY_GENERATIONS` |
| pro | 50 | `PRO_DAILY_GENERATIONS` |
| root | sin tope | — |

- **Devoluciones con tope:** una generación que falla se devuelve, hasta `DAILY_GENERATION_REFUNDS` (3) por usuario y
  día; pasado el tope, se cobra. Un rechazo del modelo lo puede provocar el usuario a propósito, y sin tope gastaría
  tokens sin gastar cupo. Lo cuenta `generation_usage.refunded`.

- **El día es UTC:** el cupo se renueva a las 00:00 UTC.
- **Contador atómico:** una sola sentencia `INSERT … ON CONFLICT … DO UPDATE … WHERE count < :limit RETURNING count`,
  con commit **antes** de llamar al modelo. Si no devuelve fila, se llegó al límite. Con pedidos simultáneos nunca se
  pasa del límite: hay un test con 10 hilos.
- **429:** responde `detail = { code: "daily_limit_reached", message, plan, limit, resets_at }`, con los headers
  `Retry-After`, `RateLimit-Limit` y `RateLimit-Remaining: 0`.
- **Devolución:** si la generación falla del lado nuestro o del modelo, `quota.refund(session)` devuelve la planilla.
- **Cómo engancharlo:** `require_generation_quota` (`GenerationQuotaDep`) se cuelga de `POST /personajes/generar`
  cuando ese endpoint exista. El docstring de `accounts/deps.py` tiene el ejemplo.

## Personajes con dueño

- `characters.owner_id` apunta a `accounts.user_id`, con `ON DELETE CASCADE`.
- Las cinco rutas de `/personajes` piden sesión y filtran por dueño. Un personaje ajeno responde 404 y no 403, para
  no revelar qué ids existen.

## Web (`apps/web`)

- `lib/auth/server.ts` envuelve el SDK y exporta solo funciones con tipos chicos: `authRoute`, `signInWithEmail`,
  `signUpWithEmail`, `signOutSession`, `getSessionUser` y `getApiToken`.
  - **Por qué no se exporta la instancia:** así el resto de la app no depende de la forma del SDK, y cambiar de
    proveedor toca solo `lib/auth`.
  - La instancia se crea la primera vez que se usa, no al importar: `next build` corre en CI sin las variables de
    Auth.
- `lib/api.ts` tiene `apiFetch(path, init)`, que agrega el Bearer, el timeout y `no-store`.
- `characters/api-errors.ts` traduce el 401 ("Iniciá sesión…"), el 429 (cupo y en cuántas horas se renueva) y los 5xx.
- `generate.ts` pide sesión aunque todavía use el mock, para que la experiencia ya sea la definitiva.
- El header muestra "Ingresar" o "Mi cuenta" con `useSignedIn()`, que lee la sesión en el navegador. Así las páginas
  siguen siendo estáticas.

## Variables

Detalle por ambiente en [deployment.md](../deployment.md#secretos-y-variables).

| Dónde | Variable | Para qué |
| --- | --- | --- |
| API | `NEON_AUTH_BASE_URL` | Origen del JWKS y valor esperado de `iss` y `aud` |
| API | `FREE_DAILY_GENERATIONS` y `PRO_DAILY_GENERATIONS` | Cupos (opcionales; 3 y 50) |
| API | `DAILY_GENERATION_REFUNDS` | Generaciones fallidas que se devuelven por usuario y día (opcional; 3). Pasado el tope, se cobran |
| API | `MONTHLY_PORTRAITS` y `MONTHLY_PORTRAIT_REFUNDS` | Cupo mensual de retratos y sus devoluciones, aparte del cupo de planillas (opcionales; 100 y 10) |
| API | `OPENAI_API_KEY` | Generación. Sin ella, `POST /personajes/generar` responde 503 sin cobrar |
| Web | `API_URL` | URL de la API. Solo la lee el servidor de Next (`lib/api.ts`) |
| Web | `NEON_AUTH_BASE_URL` | Servidor de Auth (tiene que ser el mismo que valida la API a la que llama) |
| Web | `NEON_AUTH_COOKIE_SECRET` | Firma la cookie de caché de sesión (32 caracteres o más, uno por ambiente) |

## Pendiente

Actualizado el 2026-12-04.

- ~~**Cupo en la generación**~~ (hecho): `POST /personajes/generar` (`apps/api/agents/routes.py`) cobra la planilla con
  `require_generation_quota` **dentro** del endpoint, después de validar el body: como dependencia, FastAPI la
  resolvería antes y un 422 gastaría cupo. Devuelve la planilla si la generación falla (502 o cualquier excepción),
  hasta el tope diario de devoluciones.
  Sin `OPENAI_API_KEY` responde 503 sin cobrar.
- ~~**El usuario no ve su cupo**~~ (hecho): el panel del generador muestra cuántas planillas quedan hoy y la página
  de cuenta (`/ingresar` con sesión) muestra plan, usadas y cuándo se renueva (`apps/web/lib/account.ts`).
- ~~**Conjuros y dotes en la generación**~~ (hecho): el segundo paso elige por id de la SRD. Si falla, el personaje
  sale sin conjuros ni dotes y la planilla se cobra ([etapa 2](../ai/stages.md#etapa-2-conjuros-y-dotes-por-id)).
- **Ingreso con Google:** opcional; no toca la API.
- **Cobros para `pro`:** van en su propia spec. Hoy `pro` se asigna a mano.
