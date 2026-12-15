---
title: Cuentas y cupo diario (accounts/)
sidebar_label: Cuentas y cupo
sidebar_position: 4
description: Modelos Account y GenerationUsage, plan efectivo, el contador atómico de planillas generadas, la devolución y GET /cuenta.
---

`apps/api/accounts/` guarda lo que la API sabe de cada usuario más allá de Neon Auth: su **plan** (`free`, `pro` o `root`) y
cuántas planillas generó con el LLM cada día. Los usuarios en sí viven en el esquema `neon_auth`; acá la clave es el
`sub` del JWT. La motivación y el flujo web están en la spec [auth-and-limits](../specs/auth-and-limits.md); el
recorrido completo de un cobro, de la web al modelo y la devolución, en [el flujo del cupo](../architecture/flow-quota.md).

## Archivos

| Archivo | Exporta | Lo usan |
| --- | --- | --- |
| `accounts/__init__.py` | Nada (solo el docstring del paquete) | — |
| `accounts/models.py` | `Plan`, `Account`, `GenerationUsage`, `AccountRead` | `quota.py`, `deps.py`, `routes.py`, `migrations/env.py`, tests |
| `accounts/quota.py` | `ensure_account`, `effective_plan`, `plan_of`, `daily_limit`, `remaining`, `usage_day`, `next_reset`, `consume_generation`, `refund_generation`, `used_on` | `routes.py`, `deps.py`, `characters/routes.py` y `catalog/routes.py` (`ensure_account`), `portraits/` (`plan_of`), tests |
| `accounts/deps.py` | `GenerationQuota`, `limit_reached`, `require_generation_quota`, `GenerationQuotaDep` | `agents/routes.py` (`require_generation_quota`, como función), `tests/test_quota.py` |
| `accounts/routes.py` | `router` (`GET /cuenta`) | `app.py` |

## Modelos (`accounts/models.py`)

```mermaid
erDiagram
  ACCOUNTS ||--o{ GENERATION_USAGE : "uso por dia"
  ACCOUNTS ||--o{ CHARACTERS : "owner_id"
  ACCOUNTS {
    uuid user_id PK "sub de Neon Auth, sin FK a neon_auth"
    varchar10 plan "free, pro o root"
    timestamptz plan_expires_at "null es sin vencimiento"
    timestamptz created_at
    timestamptz updated_at
  }
  GENERATION_USAGE {
    uuid user_id PK "FK accounts, ON DELETE CASCADE"
    date day PK "dia UTC"
    int count "planillas consumidas"
    timestamptz updated_at
  }
  CHARACTERS {
    uuid id PK
    uuid owner_id FK "nullable, ON DELETE CASCADE"
  }
```

### `Plan`

`StrEnum` con `free`, `pro` y `root`. En la base es `String(10)`, **no** un `ENUM` de Postgres: sumar un plan no debería pedir
una migración.

### `Account` (tabla `accounts`)

| Columna | Tipo | Notas |
| --- | --- | --- |
| `user_id` | `uuid` PK | El `sub` del JWT. Sin FK a `neon_auth`: ese esquema no es nuestro y Alembic no lo administra |
| `plan` | `varchar(10)` | `free` (por defecto), `pro` o `root`. `root` no tiene tope de planillas ni de retratos y solo se asigna a mano con un `UPDATE accounts SET plan = 'root' …` |
| `plan_expires_at` | `timestamptz` null | Hasta cuándo vale `pro`. Null = sin vencimiento (asignado a mano). El comentario dice que lo actualizarán los webhooks de pago, que **todavía no existen** |
| `created_at`, `updated_at` | `timestamptz` | `utc_now()` al crear. Ningún código actualiza `updated_at` después |

### `GenerationUsage` (tabla `generation_usage`)

Una fila por usuario y día UTC. PK compuesta `(user_id, day)`; `user_id` con FK a `accounts.user_id` y
`ON DELETE CASCADE`.

- `count` sube con el `INSERT … ON CONFLICT` de `consume_generation`.
- `refunded` (`smallint`, default 0) cuenta las generaciones fallidas que se devolvieron ese día. Tiene tope
  (`DAILY_GENERATION_REFUNDS`, 3 por defecto), porque un rechazo del modelo lo puede provocar el usuario a propósito.
  Ver [`refund_generation`](#refund_generation).

### `AccountRead`

Respuesta de `GET /cuenta`: `user_id`, `email`, `plan`, `plan_expires_at`, `daily_limit`, `used_today`,
`remaining_today`, `resets_at`. Sirve para que la web muestre "te quedan 2 de 3". Con plan `root`, `daily_limit`,
`remaining_today`, `monthly_portrait_limit` y `portraits_remaining` vienen en `null` (sin tope) y la web no muestra el cupo. Ejemplo JSON en la
[referencia de endpoints](./endpoints.md#get-cuenta).

## Funciones (`accounts/quota.py`)

El contador vive en Postgres y no en memoria porque la API corre en Vercel (serverless): cada instancia tiene su
propia memoria, y un contador en proceso se reinicia o se duplica.

| Función | Qué hace | ¿Commit? |
| --- | --- | --- |
| `ensure_account(session, user_id, now)` | `INSERT INTO accounts … ON CONFLICT (user_id) DO NOTHING` con plan `free`, y después `session.get`. Idempotente: si ya existía, **no** pisa el plan | Sí |
| `effective_plan(account, now)` | `pro` o `root` solo si (`plan_expires_at` es null o > `now`); si no, `free` | — |
| `plan_of(session, user_id, now)` | El plan efectivo de un usuario, `free` si no tiene cuenta. No la crea (lo usa el cupo de retratos) | — |
| `daily_limit(plan)` | `settings.pro_daily_generations` (50), `settings.free_daily_generations` (3) o `None` para `root` | — |
| `usage_day(now)` | `now.astimezone(UTC).date()`: el día **UTC** | — |
| `next_reset(now)` | Medianoche UTC del día siguiente a `usage_day(now)` | — |
| `consume_generation(session, user_id, day, limit, now)` | Suma 1 si queda cupo y devuelve el total del día; `None` si ya llegó al límite (o si `limit <= 0`). Con `limit=None` suma siempre, sin el `WHERE` del `ON CONFLICT` | Sí |
| `refund_generation(session, user_id, day, max_refunds)` | Resta 1 si hay algo consumido y ese día no se devolvieron `max_refunds`; devuelve si lo hizo | Sí |
| `used_on(session, user_id, day)` | `count` del día o 0 | — |

### Plan efectivo

```mermaid
stateDiagram-v2
  [*] --> free : ensure_account crea la cuenta
  free --> pro_sin_vencimiento : plan pro asignado a mano, plan_expires_at null
  free --> pro_vigente : plan pro con plan_expires_at futuro
  pro_vigente --> pro_vencido : now supera plan_expires_at
  pro_vencido --> pro_vigente : se extiende plan_expires_at
  pro_vencido --> free : se cambia plan a free
  pro_sin_vencimiento --> free : se cambia plan a free
  note right of pro_vencido
    La columna sigue diciendo pro,
    pero effective_plan devuelve free
    y GET /cuenta informa free
  end note
```

Hoy **nada en el código cambia `plan`** salvo los tests: `pro` se asigna a mano en la base. El vencimiento no
necesita ningún job: se evalúa en cada pedido.

### `consume_generation`: por qué es atómico

La sentencia que arma, en SQL:

```sql
INSERT INTO generation_usage (user_id, day, count, updated_at)
VALUES (:user_id, :day, 1, :now)
ON CONFLICT (user_id, day) DO UPDATE
  SET count = generation_usage.count + 1, updated_at = :now
  WHERE generation_usage.count < :limit
RETURNING generation_usage.count;
```

- **Primera generación del día:** no hay fila, el `INSERT` entra con `count = 1` y `RETURNING` devuelve 1.
- **Siguientes:** hay conflicto con la PK `(user_id, day)` y se intenta el `UPDATE`. Postgres **bloquea la fila**
  mientras la actualiza; un segundo pedido simultáneo espera ese lock y después vuelve a evaluar el `WHERE` con el
  valor ya incrementado.
- **Sin cupo:** el `WHERE count < :limit` es falso, el `UPDATE` no toca nada y `RETURNING` no devuelve filas:
  `scalar_one_or_none()` da `None`.

Un `SELECT count` seguido de un `UPDATE` sí podría pasarse del límite: dos pedidos leen 2, los dos ven que queda uno y
los dos suman. Con una sola sentencia, leer y escribir es la misma operación sobre una fila bloqueada. El test
`test_concurrent_requests_never_exceed_limit` lanza 10 hilos con límite 3 y espera exactamente `[1, 2, 3]` y siete
`None`.

`limit <= 0` corta antes de tocar la base: con `FREE_DAILY_GENERATIONS=0` se bloquea todo (el `INSERT` inicial
habría entrado con `count = 1` sin mirar el límite).

### Por qué el commit va antes de llamar al LLM

`consume_generation` hace `commit` apenas suma. Si la sesión quedara abierta durante la llamada al modelo (segundos):

1. El lock de la fila duraría toda la generación y los demás pedidos del mismo usuario quedarían esperando.
2. Hasta el commit, el consumo no es visible para otras transacciones.
3. Si el proceso muere a mitad de camino, el rollback "devolvería" el cupo sin que nadie lo decida.

Por eso el orden es cobrar y confirmar primero, llamar al modelo después y, si falla por culpa nuestra o del modelo,
devolver explícitamente con `refund_generation`.

### `refund_generation`

```sql
UPDATE generation_usage SET count = count - 1, refunded = refunded + 1
WHERE user_id = :user_id AND day = :day AND count > 0 AND refunded < :max_refunds
RETURNING count;
```

- Recibe el `day` **del consumo**, no la fecha actual: si la generación cruzó la medianoche UTC, se devuelve al día
  correcto.
- `count > 0` evita negativos si se llama de más, sin gastar tope.
- **El tope de devoluciones:** `GenerationQuota.refund` lo pasa desde `settings.daily_generation_refunds` (variable
  `DAILY_GENERATION_REFUNDS`, 3 por defecto). Sin tope, alguien podría provocar rechazos del modelo a propósito y
  gastar tokens sin gastar cupo. Pasado el tope, la falla se cobra.
- Es una sola sentencia, como el consumo: dos fallas simultáneas no se pasan del tope.
- Devuelve `True` si devolvió. La ruta lo deja en el log (`Generación fallida (devuelta: …)`).

## La dependencia de cupo (`accounts/deps.py`)

`require_generation_quota(user: CurrentUser, session: SessionDep) -> GenerationQuota`:

1. `now = utc_now()`.
2. `ensure_account` (commit), `effective_plan`, `daily_limit`, `usage_day`.
3. `consume_generation` (commit).
4. Si devuelve `None` → `raise limit_reached(limit, plan, now)` (429).
5. Si no, devuelve `GenerationQuota(user_id, plan, day, used, limit)`.

`GenerationQuota` es un `dataclass(frozen=True)` con la propiedad `remaining = max(limit - used, 0)` y el método
`refund(session) -> bool`, que llama a `refund_generation` con el `day` guardado y el tope
`settings.daily_generation_refunds`.

`GenerationQuotaDep = Annotated[GenerationQuota, Depends(require_generation_quota)]` existe para rutas que gasten
tokens sin body que validar; hoy ninguna ruta la usa.

### `limit_reached` y el 429

| Parte | Valor |
| --- | --- |
| `detail.code` | `"daily_limit_reached"` (estable: la web elige su mensaje traducido por esto) |
| `detail.message` | `"Llegaste al límite de {limit} planillas por día."` |
| `detail.plan`, `detail.limit` | Plan efectivo y límite |
| `detail.resets_at` | `next_reset(now).isoformat()` (formato `+00:00`) |
| `Retry-After` | Segundos hasta `resets_at`, redondeados hacia arriba, mínimo 1 |
| `RateLimit-Limit` | El límite |
| `RateLimit-Remaining` | `"0"` |

Los headers `RateLimit-*` solo van en el 429; las respuestas exitosas no los llevan.

### Cómo se engancha en el generador

`POST /personajes/generar` (`agents/routes.py` → `generate_character_route`) llama a `require_generation_quota`
**como función**, dentro del handler y en el threadpool:

```python
if settings.openai_api_key is None:
    raise HTTPException(503, detail="Falta OPENAI_API_KEY.")
quota = await run_in_threadpool(require_generation_quota, user, session)
```

- **Por qué en el handler y no como dependencia:** FastAPI resuelve las dependencias **antes** de validar el body. Con
  `GenerationQuotaDep`, un pedido con body inválido (422) o sin clave configurada (503) ya habría gastado una planilla.
- **Qué se descartó:** colgar `GenerationQuotaDep` de la ruta, como mostraba el ejemplo del docstring de
  `accounts/deps.py` (que todavía está, como patrón para rutas sin body).
- **Consecuencia o costo:** la sesión es síncrona y la ruta `async`, por eso `run_in_threadpool`. Como FastAPI cachea
  las dependencias por pedido, el cupo y la ruta comparten la misma `session`.

Después del cobro, `generate_steps` corre el paso 1. Si falla con `CharacterGenerationError` (rechazo o JSON
inválido) o con cualquier otra excepción, llama a `quota.refund(session)` y relanza: en modo JSON sale un 502, en SSE
un evento `error`. **Una desconexión del cliente** (`CancelledError`) no entra en esos `except`: el modelo ya gastó y
la planilla se cobra. Si falla solo el paso 2 (conjuros y dotes), el personaje sale sin ellos y la planilla también se
cobra. Detalle en [el endpoint de generación](../ai/generation-endpoint.md).

### Secuencia del cupo

```mermaid
sequenceDiagram
  autonumber
  participant Web as apps/web
  participant Dep as require_generation_quota
  participant DB as Postgres
  participant LLM as Modelo

  Web->>Dep: POST /personajes/generar con Bearer JWT
  Note over Dep: get_current_user ya validó el JWT
  Dep->>DB: INSERT accounts ON CONFLICT DO NOTHING
  Dep->>DB: COMMIT
  Dep->>Dep: effective_plan, daily_limit, usage_day
  Dep->>DB: INSERT generation_usage ON CONFLICT DO UPDATE WHERE count menor que limit RETURNING count
  Dep->>DB: COMMIT
  alt RETURNING sin filas
    Dep-->>Web: 429 daily_limit_reached con Retry-After
  else count devuelto
    Dep->>LLM: generar planilla
    alt el modelo falla
      LLM-->>Dep: error
      Dep->>DB: UPDATE count = count - 1, refunded = refunded + 1 WHERE refunded menor que el tope
      Dep->>DB: COMMIT
      Dep-->>Web: 502 o evento error
    else ok
      LLM-->>Dep: payload
      Dep-->>Web: 200 con el payload
    end
  end
```

En el diagrama, «Dep» representa a `require_generation_quota` y a la ruta que lo llama (`agents/routes.py`): el cobro
lo hace la función y la devolución, `GenerationQuota.refund` desde `generate_steps`.

## `GET /cuenta` (`accounts/routes.py`)

`router = APIRouter(prefix="/cuenta", tags=["accounts"])`, con una sola ruta `@router.get("")`:

1. `ensure_account` (crea la cuenta si falta; commit).
2. `effective_plan` y `daily_limit`.
3. `used_on(session, user.id, usage_day(now))`. **No consume** cupo.
4. Devuelve `AccountRead` con `remaining_today = max(limit - used, 0)` y `resets_at = next_reset(now)`.

`plan_expires_at` se devuelve tal cual está en la columna; `plan` es el efectivo. Una cuenta `pro` vencida se ve como
`plan: "free"` con un `plan_expires_at` en el pasado.

`AccountRead` trae además el **cupo mensual de retratos** (`monthly_portrait_limit`, `portraits_used`,
`portraits_remaining`, `portraits_reset_at`). Es otro cupo, con otra tabla (`portrait_usage`) y por mes calendario UTC,
no por día: ver [Retratos](./portraits.md#cupo).

## Trampas

- **El día es UTC.** Para alguien en Buenos Aires (UTC−3) el cupo se renueva a las 21:00. Hay un test que lo fija.
- **Cambiar los límites no necesita migración** (son variables de entorno), pero si se baja el límite por debajo de lo
  ya usado, el siguiente pedido da 429 y `remaining_today` queda en 0.
- **`ensure_account` hace commit** aunque la ruta falle después. En `POST /personajes` con un payload inválido no
  llega a correr (el 422 sale antes), pero cualquier error posterior deja la cuenta creada, lo que es inofensivo.
- **Borrar una cuenta borra todo**: `generation_usage` y `characters` tienen `ON DELETE CASCADE` hacia `accounts`.
- **`accounts/models.py` importa `utc_now` de `characters/models.py`**: el helper de tiempo vive en el módulo de
  personajes.
