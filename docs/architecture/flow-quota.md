---
title: "Flujo: cupos de generación y de retratos"
sidebar_label: Cupos
sidebar_position: 7
description: Cómo se cobra, se corta y se devuelve el cupo diario de planillas generadas y el cupo mensual de retratos, y por qué los dos viven en Postgres.
---

Generar una planilla gasta tokens de OpenAI y dibujar un retrato gasta saldo de Gemini o MAI, así que cada cuenta
tiene dos cupos: **planillas por día UTC** (`generation_usage`) y **retratos por mes calendario UTC**
(`portrait_usage`). Los dos son un contador en Postgres que sube con una sola sentencia atómica y se devuelve, con
tope, cuando la falla no es del usuario. La referencia de funciones está en
[API: cuentas y cupo](../api/accounts-and-quota.md) y [API: retratos](../api/portraits.md#cupo).

## Cómo se usa

| Plan | Planillas por día | Retratos por mes | Devoluciones |
| --- | --- | --- | --- |
| `free` | 3 (`FREE_DAILY_GENERATIONS`) | 100 (`MONTHLY_PORTRAITS`) | 3 por día (`DAILY_GENERATION_REFUNDS`) y 10 por mes (`MONTHLY_PORTRAIT_REFUNDS`) |
| `pro` | 50 (`PRO_DAILY_GENERATIONS`) | 100 | Igual |
| `root` | Sin tope | Sin tope | Igual: el contador sube aunque no haya límite, y una falla se devuelve con el mismo tope |

Los valores salen de `apps/api/settings.py` y se cambian por variable de entorno, sin migrar. `pro` y `root` valen
mientras `plan_expires_at` sea null o futuro (`effective_plan`); `root` se asigna solo a mano en la base.

- **Ver el cupo:** `GET /cuenta` devuelve `daily_limit`, `used_today`, `remaining_today`, `resets_at` y los mismos
  datos de retratos (`monthly_portrait_limit`, `portraits_used`, `portraits_remaining`, `portraits_reset_at`). La web
  lo lee con `getAccount()` (`apps/web/lib/account.ts`).
- **Sin cupo:** `POST /personajes/generar` responde 429 con
  `detail = { code: "daily_limit_reached", message, plan, limit, resets_at }` y los headers `Retry-After`,
  `RateLimit-Limit` y `RateLimit-Remaining: 0`. `POST /personajes/{id}/retrato` responde 429 con
  `code: "monthly_portrait_limit_reached"`. `apiErrorMessage` (`app/[lang]/characters/api-errors.ts`) mira `code` y
  arma el mensaje traducido («Se renueva en N h» o «El cupo se renueva el 1 de enero»).

## El flujo paso a paso: planillas

```mermaid
sequenceDiagram
  autonumber
  participant W as Route Handler /api/characters/generate
  participant R as agents/routes.py
  participant D as accounts/deps.py
  participant Q as accounts/quota.py
  participant DB as Postgres
  participant M as Generador (OpenAI)

  W->>R: POST /personajes/generar (body, Bearer)
  R->>R: FastAPI valida el body (422 sin cobrar)
  R->>R: ¿hay OPENAI_API_KEY? (503 sin cobrar)
  R->>D: require_generation_quota(user, session) en el threadpool
  D->>Q: ensure_account (INSERT … ON CONFLICT DO NOTHING, commit)
  D->>Q: effective_plan y daily_limit
  D->>Q: consume_generation(user, day, limit)
  Q->>DB: INSERT … ON CONFLICT DO UPDATE SET count = count + 1 WHERE count < limit RETURNING count
  DB-->>Q: count o ninguna fila
  Q->>DB: commit
  alt sin fila
    D-->>R: HTTPException 429 daily_limit_reached
  else con fila
    D-->>R: GenerationQuota(day, used, limit)
    R->>M: generate_character
    alt el paso 1 falla (rechazo, JSON inválido, excepción)
      R->>Q: quota.refund: UPDATE … WHERE count > 0 AND refunded < tope
      R-->>W: 502 o evento error
    else el cliente corta el stream
      R->>M: cancela la tarea (la planilla queda cobrada)
    else sale bien
      R-->>W: payload (o evento done)
    end
  end
```

1. **`generate_character_route`** (`agents/routes.py`) recibe `body: CharacterRequest`. Para cuando el handler corre,
   FastAPI ya validó el body: un 422 nunca llega a cobrar.
2. Sin `OPENAI_API_KEY` responde 503, también antes de cobrar.
3. **El cobro** es `await run_in_threadpool(require_generation_quota, user, session)`: la función de la dependencia,
   llamada a mano. Va al threadpool porque la sesión de SQLModel es síncrona.
4. **`require_generation_quota`** (`accounts/deps.py`) crea la cuenta si falta (`ensure_account`, por la FK de
   `generation_usage`), calcula el plan efectivo y el límite, y llama a `consume_generation` con el día UTC
   (`usage_day`).
5. **`consume_generation`** (`accounts/quota.py`) es una sola sentencia:

   ```sql
   INSERT INTO generation_usage (user_id, day, count, updated_at) VALUES (:user, :day, 1, :now)
   ON CONFLICT (user_id, day) DO UPDATE
     SET count = generation_usage.count + 1, updated_at = :now
     WHERE generation_usage.count < :limit
   RETURNING count
   ```

   Si devuelve fila, cobró; si no, se llegó al límite. Con `limit=None` (`root`) el `WHERE` desaparece y suma
   siempre, para seguir contando el uso. Con `limit <= 0` corta sin tocar la base. Hace commit enseguida.
6. Sin fila, `limit_reached` arma el 429 con `resets_at` en la próxima medianoche UTC (`next_reset`). En streaming
   también es un 429 HTTP, porque el cobro pasa antes de abrir el stream.
7. **Si el paso 1 falla**, `generate_steps` llama a `quota.refund(session)`, que es `refund_generation` con
   `settings.daily_generation_refunds` como tope. Pasa con `CharacterGenerationError` (rechazo o JSON inválido) y con
   cualquier otra excepción (clave inválida, bug). El 502 o el evento `error` salen después.
8. **Si falla solo el paso 2** (conjuros y dotes), el personaje sale igual y la planilla se cobra.
9. **Si el cliente corta** (cierra la pestaña a mitad del stream), `generation_events` cancela la tarea. El
   `CancelledError` no entra en el `except Exception` de `generate_steps`, así que no hay devolución.

`refund_generation` también es una sola sentencia:

```sql
UPDATE generation_usage SET count = count - 1, refunded = refunded + 1
WHERE user_id = :user AND day = :day AND count > 0 AND refunded < :max_refunds
RETURNING count
```

Recibe el `day` del cobro, no la fecha actual: si la generación cruzó la medianoche, devuelve al día correcto.

## El flujo paso a paso: retratos

```mermaid
sequenceDiagram
  autonumber
  participant R as portraits/routes.py
  participant S as portraits/service.py
  participant Q as portraits/quota.py
  participant DB as Postgres

  R->>S: start(session, character, provider, storage)
  S->>DB: claim: INSERT character_portraits … ON CONFLICT DO UPDATE WHERE status = failed
  alt ya hay una generación en curso o lista
    S->>DB: rollback y reconcile
  else reclamada
    S->>Q: reserve_portrait(user, period, limit) sin commit
    Q->>DB: INSERT portrait_usage … ON CONFLICT DO UPDATE WHERE count < limit
    alt sin fila
      S->>DB: rollback (deshace también el reclamo)
      S-->>R: PortraitLimitReached → 429
    else reservado
      S->>DB: commit (reclamo y reserva juntos)
      S->>S: corre el grafo y guarda la imagen
      opt falla
        S->>Q: release_portrait con tope solo si la falla es del usuario
        S->>DB: commit
      end
    end
  end
```

1. **`start`** (`portraits/service.py`) reclama la generación con `claim`: una fila por personaje en
   `character_portraits`, creada o reabierta solo si la anterior falló. Si ya hay una en curso o lista, hace
   `rollback` y no cobra nada.
2. **`reserve_portrait`** (`portraits/quota.py`) suma uno a `portrait_usage` para el mes (`portrait_period`, el día 1
   del mes UTC), con el mismo `INSERT … ON CONFLICT … WHERE count < limit`. **No hace commit.**
3. Sin fila, `start` hace `rollback`, que deshace también el reclamo, y tira `PortraitLimitReached`; la ruta responde
   429 con `resets_at` en el día 1 del mes siguiente (`next_portrait_reset`).
4. Con fila, un solo `commit` guarda el reclamo y la reserva.
5. **Si falla**, `fail` llama a `release_portrait` para devolver la reserva. Para los códigos que puede provocar el
   usuario (`USER_FAILURES`: `content_rejected` y `generation_failed`) usa el tope `monthly_portrait_refunds` y cuenta
   en `released`; para lo que es del servicio (proveedor caído, almacenamiento) devuelve siempre y no cuenta. La fila de
   `character_portraits` guarda en `refunded` si se devolvió.
6. Si el pedido muere a mitad de camino, `reconcile` (que corre en cada `GET …/retrato/estado`) da la generación por
   fallida pasado un rato y libera la reserva una sola vez.

El flujo completo del retrato está en [Generar un retrato](./flow-portrait.md).

## Por qué así

### El contador vive en Postgres

- **Por qué:** la API corre en funciones serverless de Vercel. Cada instancia tiene su propia memoria: un contador en
  proceso se reinicia con cada arranque en frío y se duplica con cada instancia nueva.
- **Qué se descartó:** un contador en la memoria del proceso.
- **Consecuencia o costo:** cada generación hace un viaje más a la base antes de llamar al modelo. A cambio, el cupo
  queda en la misma base que las cuentas, con FK y transacciones.

### Una sola sentencia, no `SELECT` y después `UPDATE`

- **Por qué:** con `SELECT count` seguido de `UPDATE`, dos pedidos simultáneos leen el mismo valor y los dos pasan.
  El `INSERT … ON CONFLICT … DO UPDATE … WHERE count < limit` bloquea la fila mientras la actualiza: el segundo espera
  y ve el valor nuevo.
- **Qué se descartó:** leer el contador, comparar en Python y escribir.
- **Consecuencia o costo:** el límite se lee del `RETURNING`: "sin fila" quiere decir "sin cupo". Lo protege
  `test_concurrent_requests_never_exceed_limit` (`tests/test_quota.py`), con hilos simultáneos contra la base real.

### Se cobra en el handler, no como dependencia

- **Por qué:** FastAPI resuelve las dependencias **antes** de validar el body. Con `GenerationQuotaDep` en la firma,
  un body inválido cobraría la planilla y después respondería 422. Lo mismo con el 503 por falta de clave.
- **Qué se descartó:** colgar `GenerationQuotaDep` de `POST /personajes/generar`, que era el plan original (el
  docstring de `accounts/deps.py` todavía lo muestra como uso posible en rutas sin body que validar).
- **Consecuencia o costo:** la ruta llama a `require_generation_quota` a mano y en el threadpool. Lo protegen
  `test_invalid_body_does_not_consume_quota` y `test_missing_key_does_not_consume_quota`
  (`tests/test_generation_route.py`).

### El commit va antes de llamar al modelo

- **Por qué:** el commit hace visible el consumo para los pedidos que llegan en paralelo. Si se cobrara al final, un
  usuario podría abrir diez pestañas y generar diez planillas con cupo para tres.
- **Qué se descartó:** cobrar al terminar, o dentro de una transacción larga que abarque la llamada al modelo.
- **Consecuencia o costo:** una falla nuestra cobra primero y devuelve después; por eso existe `refund_generation`.

### Las devoluciones tienen tope

- **Por qué:** un rechazo del modelo lo puede provocar el usuario a propósito (una descripción que dispare el
  filtro). Sin tope, gastaría tokens sin gastar cupo.
- **Qué se descartó:** devolver siempre, que era el comportamiento hasta `1f44b9d`.
- **Consecuencia o costo:** pasadas tres fallas en el día, la cuarta se cobra aunque sea culpa nuestra. La columna
  `generation_usage.refunded` lleva la cuenta. Lo protegen `test_refunds_stop_at_the_daily_cap` y
  `test_refunds_are_capped_per_day`.

### Si el cliente corta, no se devuelve

- **Por qué:** cuando el cliente cierra la pestaña, el modelo ya gastó tokens. La API cancela la llamada para no
  seguir gastando, pero lo gastado se cobra.
- **Qué se descartó:** devolver en cualquier salida anormal.
- **Consecuencia o costo:** cerrar la pestaña a mitad de una generación pierde la planilla. Lo protege
  `test_closing_the_stream_stops_the_model_and_keeps_the_charge`.

### El cupo de retratos no hace commit propio

- **Por qué:** la reserva y el reclamo de `character_portraits` tienen que pasar juntos. Si se commiteara la reserva
  y después fallara el reclamo (o al revés), quedaría un retrato cobrado sin generación, o una generación sin cobrar.
  Con un solo `commit` en `start`, el `rollback` deshace las dos.
- **Qué se descartó:** reusar `consume_generation`, que hace commit adentro.
- **Consecuencia o costo:** las funciones de `portraits/quota.py` no se pueden usar solas: quien las llama decide
  cuándo commitear (`start` y `fail` en `portraits/service.py`).

## Qué se hizo

- `26aaf53` (#11): cuentas, `generation_usage` y el contador atómico.
- `e16bf3c` (#15): el generador real cobra en el handler y la web muestra cuántas planillas quedan.
- `1f44b9d` (#17): tope diario a las devoluciones (migración `11acb092d44e`, columna `refunded`).
- `3a73b4e`: retratos, con `portrait_usage` y su cupo mensual (migración `8813677abfff`).

## Trampas

- **No cambies el cobro a dependencia.** Ver arriba: un 422 costaría una planilla.
- **No pases `date.today()` a `refund_generation` ni a `release_portrait`.** Reciben el día o el mes del cobro; la
  fecha actual devolvería al período equivocado si la generación cruzó la medianoche o el fin de mes.
- **`ensure_account` va antes del cobro.** `generation_usage.user_id` y `portrait_usage.user_id` tienen FK a
  `accounts`.
- **No agregues un `commit` en `portraits/quota.py`.** Rompería la atomicidad de reclamo y reserva. Lo protegen
  `test_account_without_quota_cannot_start` y `test_simultaneous_failures_release_the_reservation_once`
  (`tests/test_portraits.py`).
- **El día y el mes son UTC.** Para un usuario en Argentina el cupo se renueva a las 21:00. Lo protegen
  `test_day_and_reset_are_utc` y `test_period_and_reset_are_calendar_months_in_utc`.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/accounts/quota.py` | `ensure_account`, `effective_plan`, `daily_limit`, `consume_generation`, `refund_generation` |
| `apps/api/accounts/deps.py` | `require_generation_quota`, `GenerationQuota.refund`, `limit_reached` (el 429) |
| `apps/api/accounts/models.py` | Tablas `accounts` y `generation_usage`; `AccountRead` |
| `apps/api/accounts/routes.py` | `GET /cuenta` con los dos cupos |
| `apps/api/agents/routes.py` | Cobro en el handler, devolución en `generate_steps`, cancelación en `generation_events` |
| `apps/api/portraits/quota.py` | `reserve_portrait`, `release_portrait`, `quota_for`, sin commit |
| `apps/api/portraits/service.py` | `start` (reclamo y reserva en una transacción), `fail` y `reconcile` |
| `apps/api/settings.py` | Límites y topes de devolución |
| `apps/web/lib/account.ts` | `getAccount` para mostrar el cupo |
| `apps/web/app/[lang]/characters/api-errors.ts` | Mensajes traducidos para los dos 429 |
| `apps/api/tests/test_quota.py` | Contador, día UTC, concurrencia, `root`, 429 |
| `apps/api/tests/test_generation_route.py` | Cobro, devolución, tope y corte del stream en la ruta |
