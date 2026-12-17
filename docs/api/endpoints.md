---
title: Referencia de endpoints
sidebar_label: Endpoints
sidebar_position: 2
description: Cada endpoint de apps/api con método, ruta, autenticación, parámetros, cuerpo, respuesta y errores, con ejemplos JSON.
---

Esta página lista **todos** los endpoints que hoy expone `apps/api` (los mismos que muestra `/openapi.json`). Los
ejemplos salen de los modelos de SQLModel y de los datos de `seeds/*.json`.

## Resumen

| Método | Ruta | Sesión | Respuesta OK | Errores posibles | Código |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/health` | No | 200 | — | `app.py` |
| `GET` | `/cuenta` | Sí | 200 `AccountRead` | 401, 403, 503 | `accounts/routes.py` |
| `POST` | `/personajes` | Sí | 201 `CharacterRead` | 401, 403, 422, 503 | `characters/routes.py` |
| `GET` | `/personajes` | Sí | 200 `CharacterSummary[]` | 401, 403, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/generar` | Sí | 200 `{payload, catalog}` o SSE | 401, 403, 422, 429, 502, 503 | `agents/routes.py` |
| `GET` | `/personajes/{character_id}` | Sí | 200 `CharacterDetail` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `PUT` | `/personajes/{character_id}` | Sí | 200 `CharacterRead` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `DELETE` | `/personajes/{character_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `GET` | `/personajes/{character_id}/parecidos` | Sí | 200 `SimilarCharacter[]` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/{character_id}/compartir` | Sí | 200 `ShareLink` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `DELETE` | `/personajes/{character_id}/compartir` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/{character_id}/publicar` | Sí | 200 `ShareLink` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `DELETE` | `/personajes/{character_id}/publicar` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/{character_id}/retrato` | Sí | 200 `PortraitState` | 401, 403, 404, 422, 429, 503 | `portraits/routes.py` |
| `GET` | `/personajes/{character_id}/retrato/estado` | Sí | 200 `PortraitState` | 401, 403, 404, 422, 503 | `portraits/routes.py` |
| `GET` | `/personajes/{character_id}/retrato` | Sí | 200 `image/webp`, 304 | 401, 403, 404, 422, 502, 503 | `portraits/routes.py` |
| `GET` | `/personajes/{character_id}/retrato/busto` | Sí | 200 `image/webp`, 304 | 401, 403, 404, 422, 502, 503 | `portraits/routes.py` |
| `GET` | `/biblioteca` | Sí | 200 `LibraryItem[]` | 401, 403, 422, 503 | `library/routes.py` |
| `GET` | `/compartidos/{token}` | No | 200 `SharedItem` | 404, 422 | `library/routes.py` |
| `GET` | `/compartidos/{token}/retrato` | No | 200 `image/webp`, 304 | 404, 422, 502 | `portraits/routes.py` |
| `GET` | `/compartidos/{token}/conjuros/{spell_id}` | No | 200 `SpellRead` | 404, 422 | `catalog/routes.py` |
| `GET` | `/conjuros` | Opcional | 200 `SpellSummary[]` | 401, 403, 422, 503 | `catalog/routes.py` |
| `GET` | `/conjuros/{spell_id}` | Opcional | 200 `SpellRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `POST` | `/conjuros` | Sí | 201 `SpellRead` | 401, 403, 409, 422, 503 | `catalog/routes.py` |
| `PUT` | `/conjuros/{spell_id}` | Sí | 200 `SpellRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/conjuros/{spell_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `PUT` | `/conjuros/{spell_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/conjuros/{spell_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `GET` | `/dotes` | Opcional | 200 `FeatSummary[]` | 401, 403, 422, 503 | `catalog/routes.py` |
| `GET` | `/dotes/{feat_id}` | Opcional | 200 `FeatRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `POST` | `/dotes` | Sí | 201 `FeatRead` | 401, 403, 409, 422, 503 | `catalog/routes.py` |
| `PUT` | `/dotes/{feat_id}` | Sí | 200 `FeatRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/dotes/{feat_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `PUT` | `/dotes/{feat_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/dotes/{feat_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `GET` | `/herbolario` | Opcional | 200 `HerbSummary[]` | 401, 403, 422, 503 | `catalog/routes.py` |
| `GET` | `/herbolario/{herb_id}` | Opcional | 200 `HerbRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `POST` | `/herbolario` | Sí | 201 `HerbRead` | 401, 403, 409, 422, 503 | `catalog/routes.py` |
| `PUT` | `/herbolario/{herb_id}` | Sí | 200 `HerbRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/herbolario/{herb_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `PUT` | `/herbolario/{herb_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/herbolario/{herb_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `GET` | `/forja` | Opcional | 200 `ForgeSummary[]` | 401, 403, 422, 503 | `catalog/routes.py` |
| `GET` | `/forja/{item_id}` | Opcional | 200 `ForgeRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `POST` | `/forja` | Sí | 201 `ForgeRead` | 401, 403, 409, 422, 503 | `catalog/routes.py` |
| `PUT` | `/forja/{item_id}` | Sí | 200 `ForgeRead` | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/forja/{item_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `PUT` | `/forja/{item_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `DELETE` | `/forja/{item_id}/favorito` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `catalog/routes.py` |
| `GET` | `/bestiario` | Opcional | 200 `MonsterPage` | 401, 403, 422, 503 | `catalog/bestiary.py` |
| `GET` | `/bestiario/subtipos` | Opcional | 200 `SubtypeOption[]` | 401, 403, 422, 503 | `catalog/bestiary.py` |
| `GET` | `/bestiario/{monster_id}` | Opcional | 200 `MonsterRead` | 401, 403, 404, 422, 503 | `catalog/bestiary.py` |

**Sesión opcional** (`OptionalUser`, `auth/deps.py`): sin header `Authorization` la ruta responde como pública y
**no pide el verificador**, así que anda aunque falte `NEON_AUTH_BASE_URL`. Si el header viene, se verifica igual que
en `CurrentUser`: un token inválido da 401, una cuenta suspendida 403 y un JWKS caído 503.

El código **429** lo devuelven dos rutas, con formatos parecidos pero distinto `code`: `POST /personajes/generar`
(`daily_limit_reached`, cupo diario de planillas) y `POST /personajes/{id}/retrato` (`monthly_portrait_limit_reached`,
cupo mensual de retratos; ver [Retratos](./portraits.md)).

:::warning El OpenAPI no lista todos los errores
Ninguna ruta declara `responses=`, así que `/docs` y `/openapi.json` solo muestran el código de éxito y el 422. Los
401, 403, 404, 429 y 503 de esta página no aparecen ahí.
:::

## Errores comunes

Todos los errores salen de `HTTPException`, así que el cuerpo es `{"detail": …}`.

### 401: sin sesión o sesión inválida

Lo produce `get_current_user` (`auth/deps.py`) en toda ruta que pida `CurrentUser`.

| Caso | `detail` | Header `WWW-Authenticate` |
| --- | --- | --- |
| Sin header `Authorization`, o con un esquema que no es `Bearer` (por ejemplo `Basic …`) | `"Hace falta iniciar sesión."` | `Bearer` |
| Token ilegible, firma inválida, vencido, otro emisor o audiencia, otro algoritmo, `sub` que no es UUID | `"La sesión no es válida o venció."` | `Bearer error="invalid_token"` |

```json
{ "detail": "Hace falta iniciar sesión." }
```

### 403: cuenta suspendida

El JWT trae `"banned": true`.

```json
{ "detail": "La cuenta está suspendida." }
```

### 503: no se puede verificar la sesión

| Caso | `detail` |
| --- | --- |
| Falta `NEON_AUTH_BASE_URL` en el entorno | `"La autenticación no está configurada."` |
| No se pudo bajar el JWKS de Neon Auth (red, timeout de 5 s) | `"No se pudo verificar la sesión. Probá de nuevo."` |

:::note Orden de evaluación
`get_token_verifier` se resuelve **antes** de mirar el header: sin `NEON_AUTH_BASE_URL`, un pedido sin token recibe
503 y no 401.
:::

### 404

| Ruta | `detail` |
| --- | --- |
| `/personajes/{id}` (no existe **o es de otro usuario**) | `"Personaje no encontrado."` |
| `/conjuros/{id}` (no existe, o es una tarjeta ajena sin publicar; en `PUT`/`DELETE`, también si es de la SRD o ajena aunque esté publicada) | `"Conjuro no encontrado."` |
| `/dotes/{id}` (las mismas reglas) | `"Dote no encontrada."` |
| `/herbolario/{id}` (las mismas reglas) | `"Entrada del herbolario no encontrada."` |
| `/forja/{id}` (las mismas reglas) | `"Objeto de la Forja no encontrado."` |
| `/bestiario/{id}` (no existe, o es una criatura ajena) | `"Criatura no encontrada."` |
| `/compartidos/{token}` y `/compartidos/{token}/retrato` (el token no existe o se dejó de compartir) | `"El link no existe o se dejó de compartir."` |
| `/personajes/{id}/retrato`, `…/busto` y `/compartidos/{token}/retrato` sin retrato listo | `"El personaje no tiene retrato."` |

### 409: tope de tarjetas

`POST /conjuros`, `/dotes`, `/herbolario` y `/forja` con 500 tarjetas de ese tipo ya creadas (`MAX_CARDS_PER_KIND` en
`catalog/routes.py`).

```json
{ "detail": "Llegaste al máximo de 500 tarjetas de este tipo. Borrá alguna para crear otra." }
```

### 422: validación

Lo genera FastAPI cuando el cuerpo, un parámetro de ruta o uno de query no valida. `detail` es una lista con un
elemento por error (`type`, `loc`, `msg`, `input`, `ctx`). Ejemplo real de `POST /personajes` con un payload que
tiene una clave de más y una fuerza fuera de rango, y un idioma desconocido:

```json
{
  "detail": [
    {
      "type": "value_error",
      "loc": ["body", "payload"],
      "msg": "Value error, el payload no cumple character.schema.json: (raíz): Additional properties are not allowed ('hp' was unexpected); abilities/STR: 40 is greater than the maximum of 30",
      "input": { "v": 1, "name": "X", "species": "dwarf", "cls": "fighter", "lvl": 3, "abilities": { "STR": 40, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8 }, "hp": 3 },
      "ctx": { "error": {} }
    },
    {
      "type": "enum",
      "loc": ["body", "locale"],
      "msg": "Input should be 'es', 'en' or 'pt'",
      "input": "fr",
      "ctx": { "expected": "'es', 'en' or 'pt'" }
    }
  ]
}
```

Todos los errores del esquema van juntos en un solo `msg`, separados por `; `, cada uno con su ruta
(`abilities/STR`) o `(raíz)`. Otros 422 típicos: un `character_id` que no es UUID (`uuid_parsing`), `limit=500`
(`less_than_equal`), `nivel_max=10`, `locale=fr` en el catálogo, un `q` con un carácter NUL (`string_pattern_mismatch`:
Postgres no lo acepta en un texto), una tarjeta sin `description` o con una escuela que no es de la SRD.

`GET /bestiario` también responde 422 cuando un filtro trae un valor que no está en las tablas de `@repo/rules`
(`tipo=dragn`, `vd_min=1/3`, `orden=foo`) o cuando un `subtipo` trae un NUL. Ese 422 lo arma la ruta, no FastAPI:
`detail` es un texto y no una lista, por ejemplo `"tipo: valor desconocido «dragn»."`.

### 429: sin cupo diario

Lo devuelve `POST /personajes/generar`. Formato fijo (`accounts/deps.py`, `limit_reached`). `detail` es un **objeto**, no un texto:

```json
{
  "detail": {
    "code": "daily_limit_reached",
    "message": "Llegaste al límite de 3 planillas por día.",
    "plan": "free",
    "limit": 3,
    "resets_at": "2026-12-02T00:00:00+00:00"
  }
}
```

Headers: `Retry-After: <segundos hasta las 00:00 UTC, mínimo 1>`, `RateLimit-Limit: 3`, `RateLimit-Remaining: 0`.
La web elige su mensaje traducido por `code`; `message` es para quien lea la API a mano.

El 429 de retratos (`portraits/routes.py`, `limit_reached`) tiene la misma forma con `"code":
"monthly_portrait_limit_reached"`, sin `plan`, y `resets_at` en el primer día del mes siguiente (UTC).

### 502: falla de un servicio externo

| Ruta | `detail` |
| --- | --- |
| `POST /personajes/generar` (modo JSON), el modelo no devolvió un personaje usable | `{"code": "generation_failed", "message": "…"}` |
| Imágenes de retrato, si no se pudo leer el archivo del almacenamiento o recortar el busto | `"No se pudo leer el retrato."` |

En modo SSE, la falla del generador no es un 502: llega como evento `error` con el mismo `{code, message}`.

## `GET /health`

Chequeo de vida. No toca la base ni pide sesión. `portraits` es el backend de retratos activo
(`PORTRAITS_BACKEND`: `gemini` por defecto, `mai` o `mock`); la spec e2e de retratos lo mira para saltearse.

```json
{ "status": "ok", "portraits": "gemini" }
```

## `GET /cuenta`

Plan y cupo del día del usuario. **Crea la cuenta** (plan `free`) si es la primera vez que ese usuario llega a la API:
es un GET con efecto secundario.

- **Sesión:** sí (`CurrentUser`).
- **Parámetros:** ninguno.
- **Respuesta 200** (`AccountRead`):

```json
{
  "user_id": "5b0f8c1e-2a7d-4c3e-9f61-0d4e8a7b9c21",
  "email": "ana@example.com",
  "plan": "free",
  "plan_expires_at": null,
  "daily_limit": 3,
  "used_today": 1,
  "remaining_today": 2,
  "resets_at": "2026-12-02T00:00:00Z",
  "monthly_portrait_limit": 100,
  "portraits_used": 3,
  "portraits_remaining": 97,
  "portraits_reset_at": "2027-01-01T00:00:00Z"
}
```

| Campo | De dónde sale |
| --- | --- |
| `user_id` | `sub` del JWT |
| `email` | Claim `email` del JWT (no se guarda en la base) |
| `plan` | Plan **efectivo**: `pro` vencido se informa como `free` |
| `plan_expires_at` | Columna `accounts.plan_expires_at` (sin aplicar el vencimiento) |
| `daily_limit` | `FREE_DAILY_GENERATIONS` o `PRO_DAILY_GENERATIONS` |
| `used_today` | `generation_usage.count` del día UTC, o 0 |
| `remaining_today` | `max(daily_limit - used_today, 0)` |
| `resets_at` | Próxima medianoche UTC |
| `monthly_portrait_limit`, `portraits_used`, `portraits_remaining`, `portraits_reset_at` | Cupo mensual de retratos (`portraits/quota.py`), aparte del de planillas |

Con plan `root`, `daily_limit`, `remaining_today`, `monthly_portrait_limit` y `portraits_remaining` vienen en `null`
(sin tope).

- **Errores:** 401, 403, 503.

## `POST /personajes`

Crea un personaje del usuario.

- **Sesión:** sí. Antes de insertar, `ensure_account` crea la cuenta si falta (la FK de `owner_id` lo exige).
- **Cuerpo** (`CharacterCreate`):

| Campo | Tipo | Validación |
| --- | --- | --- |
| `payload` | objeto | Tiene que cumplir `schemas/character.schema.json` completo (rangos, patrones, `additionalProperties: false`) |
| `locale` | `"es" \| "en" \| "pt"` | Idioma del texto narrativo del payload |

```json
{
  "locale": "es",
  "payload": {
    "v": 1,
    "name": "Brunilda Martillo",
    "species": "dwarf",
    "cls": "fighter",
    "lvl": 3,
    "abilities": { "STR": 16, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8 }
  }
}
```

- **Respuesta 201** (`CharacterRead`): las columnas derivadas (`name`, `species`, `class_ids`, `level`) las calcula el
  servidor con `summarize`; el cliente nunca las manda.

```json
{
  "id": "0d6f3b0a-8f7e-4a43-9b1e-3c2a5e8d7f10",
  "name": "Brunilda Martillo",
  "species": "dwarf",
  "class_ids": ["fighter"],
  "level": 3,
  "locale": "es",
  "shared": false,
  "published": false,
  "created_at": "2026-12-01T22:30:00.123456Z",
  "updated_at": "2026-12-01T22:30:00.123456Z",
  "share_token": null,
  "payload": {
    "v": 1,
    "name": "Brunilda Martillo",
    "species": "dwarf",
    "cls": "fighter",
    "lvl": 3,
    "abilities": { "STR": 16, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8 }
  }
}
```

- `shared` dice si tiene un link para compartir activo y `published` si aparece en los «parecidos» de otros
  usuarios. `share_token` solo viaja en `CharacterRead` y `CharacterDetail`, que ve únicamente el dueño.
- Después de responder, una tarea de fondo calcula el vector del personaje (ver
  [`GET /personajes/{id}/parecidos`](#get-personajescharacter_idparecidos)). Guardar no espera a OpenAI.
- **Errores:** 401, 403, 503, 422 (payload fuera del esquema o `locale` desconocido).

## `GET /personajes`

Lista los personajes del usuario, de más nuevo a más viejo, **sin el payload**.

- **Sesión:** sí. Solo devuelve filas con `owner_id = <sub>`; las filas viejas sin dueño no las ve nadie.
- **Query:**

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `name` | texto | `max_length=100` | Substring del nombre, sin distinguir mayúsculas (`ILIKE '%…%'`). `%`, `_` y `\` se buscan literales |
| `cls` | texto | `max_length=40` | Id de clase en inglés (`wizard`). Usa `class_ids @> ARRAY['wizard']`, así que encuentra multiclases |
| `species` | texto | `max_length=80` | Igualdad exacta con la columna `species` (id o texto homebrew) |
| `limit` | entero | `1..100`, por defecto 20 | Tamaño de página |
| `offset` | entero | `>= 0`, por defecto 0 | Desplazamiento |

Orden: `created_at DESC, id`. El `id` desempata personajes creados en el mismo instante, así la paginación es estable.

- **Respuesta 200** (`CharacterSummary[]`), por ejemplo `GET /personajes?cls=rogue`:

```json
[
  {
    "id": "a3c9e2f4-1b7d-4e8a-9c0f-5d6b7a8e9f01",
    "name": "Ilsa Brumaverde",
    "species": "elf",
    "class_ids": ["wizard", "rogue"],
    "level": 7,
    "locale": "en",
    "shared": true,
    "published": false,
    "created_at": "2026-12-01T22:31:10.000000Z",
    "updated_at": "2026-12-01T22:31:10.000000Z"
  }
]
```

- **Errores:** 401, 403, 503, 422 (`limit` o `offset` fuera de rango, textos demasiado largos).

## `POST /personajes/generar`

Genera un personaje con el LLM y cobra una planilla del cupo diario. **No lo guarda**: devuelve el payload para que
la web lo muestre en la hoja; guardarlo es un `POST /personajes` aparte. El contrato completo (cuerpo, eventos,
reintentos, presupuesto de tiempo y devoluciones) está en [el endpoint de generación](../ai/generation-endpoint.md).

- **Sesión:** sí. El cupo se cobra **dentro del handler** con `require_generation_quota`, después de validar el
  cuerpo: un 422 no gasta planilla.
- **Cuerpo** (`CharacterRequest`, `agents/character.py`): `locale` obligatorio; opcionales `description` (≤ 500),
  `species`, `profession`, `age`, `setting`, `disposition`, `tones` (hasta 3), `equipment` (por defecto `basic`),
  `backstory` (por defecto `medium`), `scoring` (por defecto `standard`), `sheet` (lo que ya cargó el usuario) y
  `seed`.
- **Respuesta:** según `Accept`.
  - `application/json` (por defecto): 200 `{ "payload": {…}, "catalog": {…} }` cuando termina todo.
  - `text/event-stream`: eventos `stage` (`{"stage": "thinking" | "writing" | "choosing"}`), `partial`
    (`{"payload"}`, una instantánea entera, no un delta), y al final `done` (`{payload, catalog}`) o `error`
    (`{code, message}`).
- Si falla el segundo paso (conjuros y dotes), el personaje sale igual, sin ellos, y la planilla se cobra.
- **Errores:** 401, 403, 422, 429 (`daily_limit_reached`), 503 (`"Falta OPENAI_API_KEY."`, antes de cobrar) y 502 en
  modo JSON si el modelo no devolvió un personaje usable (la planilla se devuelve, con tope diario).

## `GET /personajes/{character_id}`

El personaje completo, con el payload, el `catalog` de lo que referencia por id y el estado de su retrato.

- **Sesión:** sí.
- **Ruta:** `character_id` UUID (si no es UUID → 422).
- **Query:** `locale` (`es`, `en` o `pt`), el idioma del `catalog`. Por defecto, el del personaje.
- **Respuesta 200** (`CharacterDetail`): todo lo de `CharacterRead`, más:
  - `catalog`: `{spells, feats, herbs, forge}` indexados por id, con los nombres (y lo que la hoja necesita) de los
    conjuros, dotes, entradas del Herbolario y objetos de la Forja que el payload usa por id. Resuelve la SRD y las
    tarjetas del dueño (`catalog_for`, ver [Catálogo](./catalog.md)). En JSON las claves salen como texto (`"3"`).
  - `portrait`: `{status, version, error_code}` o `null` si nunca se pidió un retrato.

```json
{
  "id": "0d6f3b0a-8f7e-4a43-9b1e-3c2a5e8d7f10",
  "name": "Brunilda Martillo",
  "…": "los campos de CharacterRead",
  "catalog": {
    "spells": {},
    "feats": { "1": { "name": "Alerta", "desc": "…" } },
    "herbs": {},
    "forge": {}
  },
  "portrait": { "status": "ready", "version": 1, "error_code": null }
}
```

- **Errores:** 401, 403, 503, 422, **404 si no existe o es de otro usuario** (no 403: así no se puede averiguar qué
  ids existen).

## `PUT /personajes/{character_id}`

Reemplazo completo: cambia `payload` y `locale` y recalcula `name`, `species`, `class_ids` y `level`. Actualiza
`updated_at`; `created_at` y `owner_id` no cambian.

- **Sesión:** sí.
- **Cuerpo:** `CharacterCreate`, igual que en `POST`.
- **Respuesta 200:** `CharacterRead`.
- **Errores:** 401, 403, 503, 422, 404 (no existe o es ajeno).

Ejemplo: pasar a Brunilda a guerrera 3 / paladina 2 (sin `lvl` en la raíz, porque es multiclase):

```json
{
  "locale": "pt",
  "payload": {
    "v": 1,
    "name": "Brunilda Martillo",
    "species": "dwarf",
    "cls": [{ "id": "fighter", "lvl": 3 }, { "id": "paladin", "lvl": 2 }],
    "abilities": { "STR": 16, "DEX": 12, "CON": 15, "INT": 10, "WIS": 11, "CHA": 8 }
  }
}
```

La respuesta trae `"class_ids": ["fighter", "paladin"]`, `"level": 5` y `"locale": "pt"`.

## `DELETE /personajes/{character_id}`

Borra el personaje.

- **Sesión:** sí.
- **Respuesta:** 204 sin cuerpo.
- **Errores:** 401, 403, 503, 422, 404 (no existe, ya se borró o es ajeno).

Borra también su retrato, si tenía: la fila y el archivo.

## `GET /personajes/{character_id}/parecidos`

Los personajes más parecidos a uno mío, por vector (pgvector, distancia coseno): míos o **publicados** por otros
usuarios. Lo usa la tira «Personajes parecidos» de la ficha guardada.

- **Sesión:** sí. El personaje tiene que ser mío (404 si es ajeno).
- **Query:** `limite` (1–12, por defecto 6).
- **Respuesta:** 200 `SimilarCharacter[]`, del más parecido al menos, sin el propio:
  - mío (`mine: true`): trae `id`; se abre en `/personajes/{id}`;
  - ajeno (`mine: false`): **sin `id` ni dueño**, con `share_token`; se abre en `/compartidos/{token}`;
  - además `name`, `species`, `class_ids`, `level`, `locale`, `similarity` (1 − distancia; 1 = igual) y `portrait`
    (solo si está listo).
- Si el personaje todavía no tiene vector (guardado antes de esta función, o falló OpenAI), responde `[]` y lo pide en
  segundo plano: aparece en la próxima visita.

**Cómo se calcula el vector** (`characters/embeddings.py`): al guardar (`POST`/`PUT`), en una tarea de fondo, con
`text-embedding-3-small` (`EMBEDDING_MODEL`) a 1536 dimensiones. Se embebe especie, clases y subclases, trasfondo,
alineamiento, nombres de rasgos, aspecto e historia (hasta 6.000 caracteres); **no** el nombre, los números ni el
equipo. Si el texto no cambió (hash en `character_embeddings.content_hash`), no se vuelve a pedir. Sin
`OPENAI_API_KEY` no se calcula. Para lo guardado antes o tras cambiar de modelo: `pnpm --filter @repo/api db:embed`
(embebe también los conjuros de la SRD).

## `POST` y `DELETE /personajes/{character_id}/compartir`

El link para compartir: `/compartidos/{token}` en la web, que lee [`GET /compartidos/{token}`](#get-compartidostoken).

- **`POST`:** activa el link y responde 200 `{ "share_token": "…" }` (22 caracteres URL-safe,
  `secrets.token_urlsafe(16)`). Si ya estaba compartido devuelve **el mismo** token: el link que se mandó sigue
  andando.
- **`DELETE`:** 204. Borra el token (el link deja de funcionar al instante, también el retrato compartido) y
  **despublica**. Volver a compartir crea otro token, así un link viejo no revive. No toca `updated_at`.
- **Errores:** 401, 403, 503, 422, 404 (no existe o es ajeno).

## `POST` y `DELETE /personajes/{character_id}/publicar`

Publicar hace que el personaje aparezca en los «parecidos» de otros usuarios.

- **`POST`:** crea el link compartido si no había y marca `published_at` (si ya estaba publicado, conserva la fecha).
  Responde 200 `{ "share_token": "…" }`.
- **`DELETE`:** despublica. **El link sigue andando**: se corta aparte con `DELETE /personajes/{id}/compartir`.
- `DELETE /personajes/{id}/compartir` **también despublica**: sin link, la sugerencia no tendría a dónde llevar.
- `CharacterSummary`, `CharacterRead` y los personajes de `GET /biblioteca` traen `published`.

## `GET /biblioteca`

Todo lo que guardó el usuario, mezclado y de lo último que tocó a lo más viejo (`updated_at`): personajes y tarjetas
de conjuro, dote, Herbolario y Forja.

- **Sesión:** sí. Solo lo propio.
- **Query:** `kind` (`character`, `spell`, `feat`, `herb` o `forge`; sin él, todos), `limit` (1–100, por defecto 24) y
  `offset` (0–1000, por defecto 0).
- **Respuesta 200** (`LibraryItem[]`): `kind`, `id` (UUID en personajes, entero en tarjetas), `title`, `details`
  (según el tipo: `species`/`class_ids`/`level` en un personaje, `level`/`school` en un conjuro, `category` en una dote
  o entrada del Herbolario, `category`/`section` en la Forja), `locale`, `shared`, `published` y `portrait` (solo en
  personajes), `created_at` y `updated_at`.
- Cada fuente (`library/sources.py`) trae sus `offset + limit` más recientes y la ruta las mezcla y corta: no hay
  `UNION ALL` entre tablas distintas.
- Las tarjetas salen con `shared: false`: una tarjeta suelta no se comparte por link.

## `GET /compartidos/{token}`

Lo que ve quien abre un link compartido. **Sin sesión**: el token es la llave.

- **Ruta:** `token` (8 a 32 caracteres; otro largo → 422).
- **Query:** `locale`, el idioma del `catalog`; por defecto, el del personaje.
- **Respuesta 200** (`SharedItem`): `kind`, `title`, `locale`, `payload`, `catalog` (la SRD y las tarjetas **del
  dueño** que el payload usa), `portrait` (solo si está listo) y `updated_at`. **Sin `id` ni dueño.**
- Hoy solo los personajes se comparten; las demás fuentes no responden a un token.
- **Errores:** 404 `"El link no existe o se dejó de compartir."`, 422.

## Retratos: `/personajes/{character_id}/retrato`

Pedir, consultar y servir el retrato de un personaje guardado: `POST …/retrato`, `GET …/retrato/estado`,
`GET …/retrato` (la lámina), `GET …/retrato/busto` (la cabeza recortada en un cuadrado chico, para la biblioteca) y
`GET /compartidos/{token}/retrato`. El detalle (estados, cupo mensual, prompt y
almacenamiento) está en [Retratos](./portraits.md).

## `GET /conjuros`

Lista resumida de conjuros, ordenada por `(level, id)`. Sesión **opcional**: sin sesión sale solo la SRD; con sesión,
la SRD y las tarjetas propias ([tarjetas del usuario](../specs/user-cards.md)). Una tarjeta ajena solo sale si está
publicada y se pide un `origen` que la incluya (`todos` o `comunidad`).

:::warning El orden es contrato
El generador arma el `enum` de candidatos con el mismo orden `(level, id)`, solo con la SRD (`load_candidates` en
`agents/choices.py`, que consulta la base directo y no llama a esta ruta). Si el orden cambiara entre pedidos, la
gramática no se podría cachear (docstring de `catalog/routes.py`). Las tarjetas tienen ids desde 1.000.000, así que
dentro de cada nivel quedan después de la SRD.
:::

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `q` | texto | `1..80` | Parte del nombre, sin distinguir mayúsculas ni acentos (`unaccent` + `ILIKE`). Busca en el nombre del `locale` pedido, y si falta, en el del idioma de la tarjeta o en inglés |
| `clase` | texto | `max_length=20` | Id de clase en inglés (`druid`). Hace `JOIN spell_classes` |
| `nivel_max` | entero | `0..9` | Nivel máximo; `0` = solo trucos |
| `origen` | `todos \| srd \| comunidad \| favoritos \| mios` | — | `todos`: SRD, propias y publicadas. `comunidad`: publicadas (de cualquiera). `favoritos`: las que marqué con estrella. `mios`: las mías. Sin él, SRD y propias. Sin sesión, `favoritos` y `mios` dan `[]` |
| `limite` | entero | `1..200` | Cuántos resultados como máximo. Sin él, todos |
| `locale` | `es \| en \| pt` | por defecto `es` | Idioma de `name`; si falta la traducción, sale en inglés |

`mine` es `true` solo en las tarjetas de quien pregunta. Cada resumen trae además `published` (publicada para la
comunidad), `favorites` (cuántas estrellas tiene) y `favorite` (si quien pregunta le puso una); el ejemplo los omite.
Ejemplo real con el seed y sin sesión (sin `limite` salen 29: los trucos primero y después los de nivel 1):
`GET /conjuros?clase=druid&nivel_max=1&limite=8&locale=es`

```json
[
  { "id": 3, "level": 0, "name": "Orientación", "school": "divination", "mine": false },
  { "id": 4, "level": 0, "name": "Druidismo", "school": "transmutation", "mine": false },
  { "id": 7, "level": 0, "name": "Crear llama", "school": "conjuration", "mine": false },
  { "id": 121, "level": 0, "name": "Elementalismo", "school": "transmutation", "mine": false },
  { "id": 217, "level": 0, "name": "Reparar", "school": "transmutation", "mine": false },
  { "id": 218, "level": 0, "name": "Mensaje", "school": "transmutation", "mine": false },
  { "id": 238, "level": 0, "name": "Rociada venenosa", "school": "necromancy", "mine": false },
  { "id": 262, "level": 0, "name": "Resistencia", "school": "abjuration", "mine": false }
]
```

Una clase que no existe devuelve `[]`, no 404. El buscador de la hoja usa `?q=…&limite=20`.

## `GET /conjuros/{spell_id}`

Conjuro completo en un idioma, con la lista de clases ordenada alfabéticamente. La SRD es pública; una tarjeta la ve
su dueño y, si está publicada, cualquiera (también sin sesión).

- **Ruta:** `spell_id` entero.
- **Query:** `locale` (por defecto `es`).
- **Respuesta 200** (`SpellRead`), `GET /conjuros/21?locale=pt`:

```json
{
  "id": 21,
  "level": 3,
  "name": "Bola de Fogo",
  "school": "evocation",
  "mine": false,
  "published": false,
  "favorites": 0,
  "favorite": false,
  "description": "Uma explosão de chamas numa esfera de 6 m: cada criatura faz uma salvaguarda de Destreza e sofre 8d6 de dano de fogo, ou metade se passar. +1d6 por nível de espaço acima de 3.",
  "casting_time": "1 ação",
  "range": "45 m",
  "duration": "Instantânea",
  "verbal": true,
  "somatic": true,
  "concentration": false,
  "ritual": false,
  "material": true,
  "material_text": "a ball of bat guano and sulfur",
  "higher_levels": "The damage increases by 1d6 for each spell slot level above 3.",
  "classes": ["sorcerer", "wizard"],
  "source": "srd-5.2",
  "locale": null
}
```

- `material_text` y `higher_levels` salen en inglés en el ejemplo porque el seed no los tiene en portugués: cada texto
  cae al inglés por separado. En las columnas que admiten `null` (`duration`, `verbal`, `somatic`, `material_text`,
  `higher_levels`), `null` quiere decir "no cargado" o "no tiene" (un conjuro sin material no trae `material_text`).
- `locale` es el idioma en que se escribió la tarjeta (`null` en la SRD). Una tarjeta tiene sus textos en ese solo
  idioma y sale igual desde cualquier `?locale=`.
- `source` es `"srd-5.2"` en la SRD y `"homebrew"` en una tarjeta.
- **Errores:** 404 `"Conjuro no encontrado."` (no existe, o es una tarjeta ajena: no se distingue a propósito), 422
  (id no entero, `locale` inválido).

## `GET /compartidos/{token}/conjuros/{spell_id}`

Un conjuro completo de un personaje compartido, para quien abre el link (sin sesión). Es lo que abre el botón «Ver»
de la hoja compartida (`docs/specs/user-cards.md`, «Ver una tarjeta»).

- **Ruta:** `token`, el de `/compartidos/{token}` (8 a 32 caracteres); `spell_id` entero.
- **Query:** `locale` (por defecto `es`).
- **Respuesta 200:** `SpellRead`, igual que [`GET /conjuros/{spell_id}`](#get-conjurosspell_id), con `mine` siempre
  `false` (quien mira no es el dueño).
- **Qué deja ver:** solo los conjuros que el personaje usa **por id**, y solo si son de la SRD o del dueño del
  personaje. Así el token no abre otras tarjetas privadas del dueño, ni las de otro usuario que se hayan puesto a mano
  en el payload.
- **Errores:** 404 `"Conjuro no encontrado."` si el token no existe (o se dejó de compartir), si el personaje no usa
  ese id, o si es una tarjeta de otro usuario; no se distinguen a propósito. 422 si el token es muy corto o muy largo,
  o el id no es entero.

## `POST /conjuros`

Crea una tarjeta de conjuro del usuario. Antes de insertar, `ensure_account` crea la cuenta si no existía (la FK de
`owner_id` apunta a `accounts`). El id sale de la secuencia, desde 1.000.000.

- **Sesión:** sí.
- **Cuerpo** (`SpellCardIn`): los textos se recortan (`strip`) y se guardan con una sola clave, la de `locale`.

| Campo | Tipo | Regla |
| --- | --- | --- |
| `name` | texto | `1..80` |
| `level` | entero | `0..9` (0 = truco) |
| `school` | texto | Una de las 8 escuelas de la SRD (`evocation`, `abjuration`…) |
| `casting_time`, `range`, `duration` | texto | `1..40` cada uno |
| `verbal`, `somatic`, `material`, `concentration`, `ritual` | booleano | Por defecto `false` |
| `material_text` | texto o `null` | `≤ 200`. Se descarta si `material` es `false` |
| `description` | texto | `1..4000` |
| `higher_levels` | texto o `null` | `≤ 1000` ("A niveles superiores") |
| `classes` | lista | Ids de `bard`, `cleric`, `druid`, `paladin`, `ranger`, `sorcerer`, `warlock`, `wizard`; los repetidos se quitan |
| `locale` | `es \| en \| pt` | Obligatorio: el idioma en que se escribió |
| `published` | booleano | Por defecto `false`. `true` la publica para la comunidad: cualquiera la lee y la marca con estrella. Al editar, si ya estaba publicada conserva la fecha; `false` la despublica |

```json
{
  "name": "Bola helada",
  "level": 3,
  "school": "evocation",
  "casting_time": "1 acción",
  "range": "45 m",
  "duration": "Instantánea",
  "verbal": true,
  "somatic": true,
  "material": true,
  "material_text": "una perla de escarcha",
  "concentration": false,
  "ritual": false,
  "description": "Una esfera de hielo de 6 m de radio estalla en un punto que elijas…",
  "higher_levels": "+1d6 de daño de frío por cada nivel de espacio por encima de 3.",
  "classes": ["wizard", "sorcerer"],
  "locale": "es"
}
```

- **Respuesta 201** (`SpellRead`), con `"mine": true`, `"source": "homebrew"` y `"locale": "es"`.
- **Errores:** 401, 403, 503, 422 (validación), 409 si ya tiene 500 tarjetas de conjuro (`"Llegaste al máximo de 500
  tarjetas de este tipo. Borrá alguna para crear otra."`).

## `PUT /conjuros/{spell_id}`

Reemplaza una tarjeta propia con el mismo cuerpo que `POST`; las clases se reescriben enteras y `updated_at` se
actualiza. Los personajes que la usan ven el cambio, porque guardan el id.

- **Sesión:** sí.
- **Respuesta:** 200 `SpellRead`.
- **Errores:** 401, 403, 503, 422, 404 (no existe, es ajena o es de la SRD: la SRD no se edita por la API).

## `DELETE /conjuros/{spell_id}`

Borra una tarjeta propia. En la misma transacción, antes de borrarla, cambia su id por una **copia en línea**
(homebrew `{ name, lvl, time, range, conc, ritual, mat, notes }`, en el idioma de la tarjeta) en el `payload.spells` de
cada personaje del dueño que la usa. Así ningún personaje queda con un id suelto. No toca el `updated_at` de los
personajes.

- **Sesión:** sí.
- **Respuesta:** 204 sin cuerpo.
- **Errores:** 401, 403, 503, 422, 404 (no existe, es ajena o es de la SRD).

## `GET /dotes`

Lista resumida de dotes ordenada por `id`. Sesión opcional, con la misma regla que `/conjuros`: la SRD y, con sesión,
las tarjetas propias; con `origen`, también las publicadas.

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `q` | texto | `1..80` | Igual que en `/conjuros` |
| `categoria` | texto | `max_length=20` | `origin`, `general`, `fighting_style` o `epic_boon` (no se valida contra esa lista: otro valor da `[]`) |
| `origen` | `todos \| srd \| comunidad \| favoritos \| mios` | — | Igual que en `/conjuros` |
| `limite` | entero | `1..200` | Cuántos resultados como máximo |
| `locale` | `es \| en \| pt` | por defecto `es` | Idioma de `name` |

`GET /dotes?categoria=origin&locale=en`:

```json
[
  { "id": 1, "category": "origin", "name": "Alert", "mine": false },
  { "id": 2, "category": "origin", "name": "Magic Initiate", "mine": false },
  { "id": 3, "category": "origin", "name": "Savage Attacker", "mine": false },
  { "id": 4, "category": "origin", "name": "Skilled", "mine": false }
]
```

## `GET /dotes/{feat_id}`

Dote completa. La SRD es pública; una tarjeta la ve su dueño y, si está publicada, cualquiera. `prerequisite` es `null` si la dote no tiene
requisitos.

`GET /dotes/6?locale=es`:

```json
{
  "id": 6,
  "category": "general",
  "name": "Agarrador",
  "mine": false,
  "published": false,
  "favorites": 0,
  "favorite": false,
  "description": "+1 a Fuerza o Destreza. Al impactar con un ataque sin armas podés hacer daño y agarrar a la vez; tenés ventaja contra quien tengas agarrado y lo movés sin penalización si es de tu tamaño o menor.",
  "prerequisite": "Nivel 4 o más; Fuerza o Destreza 13+",
  "repeatable": false,
  "source": "srd-5.2",
  "locale": null
}
```

- **Errores:** 404 `"Dote no encontrada."` (tampoco distingue una tarjeta ajena), 422.

## `POST`, `PUT` y `DELETE /dotes`

Lo mismo que en `/conjuros`, con el cuerpo `FeatCardIn`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `name` | texto | `1..80` |
| `category` | texto | `origin`, `general`, `fighting_style` o `epic_boon` |
| `prerequisite` | texto o `null` | `≤ 200` |
| `repeatable` | booleano | Por defecto `false` |
| `description` | texto | `1..2000` |
| `locale` | `es \| en \| pt` | Obligatorio |
| `published` | booleano | Por defecto `false`; igual que en `SpellCardIn` |

- `POST` responde 201 `FeatRead` (409 con 500 tarjetas de dote); `PUT`, 200 `FeatRead`; `DELETE`, 204.
- `DELETE` deja en `payload.feats` de los personajes del dueño la copia `{ name, desc }`.

## Favoritos: `PUT` y `DELETE …/{id}/favorito`

Las cuatro familias (`/conjuros`, `/dotes`, `/herbolario`, `/forja`) tienen el mismo par.

- **Sesión:** sí. `PUT` crea la cuenta si falta y marca la estrella (repetirlo no cambia nada:
  `ON CONFLICT DO NOTHING`); `DELETE` la saca.
- Se puede marcar lo que se puede leer: la SRD, una tarjeta propia o una publicada. Una tarjeta privada ajena da 404.
- **Respuesta:** 204. Los resúmenes y detalles traen `favorites` (cuántas estrellas) y `favorite` (si quien pregunta
  le puso una), y `?origen=favoritos` lista las marcadas.

## `/herbolario`

Venenos, pociones, ungüentos, hierbas, raíces y plasmas: 40 entradas de la SRD y las tarjetas de cada usuario. Un
personaje las lleva en el equipo como `{"herb": id}`. Mismas reglas de lectura, escritura, tope y favoritos que
`/conjuros`; detalle en [Catálogo](./catalog.md).

| Ruta | Qué hace |
| --- | --- |
| `GET /herbolario` | Lista ordenada por `id`. Query: `q`, `categoria` (`poison`, `potion`, `ointment`, `herb`, `root` o `plasm`; no se valida), `origen`, `limite`, `locale` |
| `GET /herbolario/{herb_id}` | `HerbRead` |
| `POST /herbolario` | 201 `HerbRead` (409 con 500 tarjetas) |
| `PUT /herbolario/{herb_id}` | 200 `HerbRead` |
| `DELETE /herbolario/{herb_id}` | 204. En el equipo de los personajes del dueño, `{"herb": id}` pasa a ser el nombre como texto |
| `PUT`/`DELETE /herbolario/{herb_id}/favorito` | 204 |

`HerbSummary`: `id`, `category`, `name`, `mine`, `published`, `favorites`, `favorite`. `HerbRead` suma `description`,
`cost_gp`, `rarity`, `poison_type`, `source` y `locale`.

Cuerpo `HerbCardIn`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `name` | texto | `1..80`, sin `,`, `;` ni saltos de línea (el equipo de la hoja se separa por esos) |
| `category` | texto | Una de las seis de arriba |
| `cost_gp` | entero o `null` | `0..1.000.000` (precio de una dosis en po) |
| `rarity` | texto o `null` | `common`, `uncommon`, `rare`, `very_rare`, `legendary`, `artifact` o `varies` |
| `poison_type` | texto o `null` | `contact`, `ingested`, `inhaled` o `injury`; **solo** si `category` es `poison` |
| `description` | texto | `1..4000` |
| `locale` | `es \| en \| pt` | Obligatorio |
| `published` | booleano | Por defecto `false` |

## `/forja`

Armas, armaduras, objetos mágicos, baratijas y equipo no mágico: 517 objetos de la SRD y las tarjetas de cada
usuario. Un personaje los lleva como `{"forge": id}` en `gear`, `weapons` y `armor`. Mismas reglas que `/conjuros`;
detalle en [Catálogo](./catalog.md).

| Ruta | Qué hace |
| --- | --- |
| `GET /forja` | Lista ordenada por `(category, section, id)`. Query: `q`, `categoria` (`weapon`, `armor`, `magic`, `trinket` o `gear`), `seccion` (`martial_melee`, `heavy`, `ring`…), `rareza`, `sintonizacion` (`si`: solo las que requieren sintonización; `no`: las que no), `origen`, `limite`, `locale`. `categoria`, `seccion` y `rareza` no se validan: otro valor da `[]` |
| `GET /forja/{item_id}` | `ForgeRead` |
| `POST /forja` | 201 `ForgeRead` (409 con 500 tarjetas) |
| `PUT /forja/{item_id}` | 200 `ForgeRead`. Si deja de ser arma, o armadura que se viste, la referencia pasa de `weapons`/`armor` al equipo en los personajes del dueño |
| `DELETE /forja/{item_id}` | 204. En el equipo queda el nombre; en `weapons`, un arma propia `{name, dice, dmg, props}` (o el nombre al equipo si no tiene dados); en `armor`, el nombre va al equipo |
| `PUT`/`DELETE /forja/{item_id}/favorito` | 204 |

`ForgeSummary` trae lo que la fila del buscador muestra sin abrir la tarjeta: `id`, `category`, `section`, `name`,
`mine`, `published`, `favorites`, `favorite`, `rarity`, `attunement`, `cost_cp`, `weight_lb` y `stats`. `ForgeRead`
suma `description`, `base_item`, `attunement_by`, `source` y `locale`. `GET /forja?categoria=weapon&seccion=simple_melee&limite=1&locale=es` (sin `seccion`, el primero sería
`martial_melee`, que va antes en el orden):

```json
[
  {
    "id": 1001,
    "category": "weapon",
    "section": "simple_melee",
    "name": "Garrote",
    "mine": false,
    "published": false,
    "favorites": 0,
    "favorite": false,
    "rarity": null,
    "attunement": false,
    "cost_cp": 10,
    "weight_lb": 2.0,
    "stats": { "damage": "1d4", "damage_type": "bludgeoning", "mastery": "slow", "properties": [{ "id": "light" }], "rules_id": "club" }
  }
]
```

Cuerpo `ForgeCardIn`:

| Campo | Tipo | Regla |
| --- | --- | --- |
| `name` | texto | `1..80`, sin `,`, `;` ni saltos de línea |
| `category` | texto | `weapon`, `armor`, `magic`, `trinket` o `gear` |
| `section` | texto | Una de las secciones de esa categoría (`FORGE_SECTIONS` en `catalog/models.py`) |
| `description` | texto o `null` | `≤ 6000`; vacío es `null` |
| `base_item`, `attunement_by` | texto o `null` | `≤ 80`; vacío es `null`. `attunement_by` solo con `attunement` |
| `rarity`, `attunement`, `base_item` | — | Solo en `magic` |
| `cost_cp` | entero o `null` | `0..100.000.000` (piezas de cobre) |
| `weight_lb` | número o `null` | `0..100.000` |
| `stats` | objeto | Según la categoría: `weapon` pide `damage`, `damage_type` y acepta `mastery`, `properties`, `rules_id`; `armor` pide `ac` y acepta `strength`, `stealth_disadvantage`, `rules_id`; las demás, `{}`. Se guarda normalizado, sin nulos |
| `locale` | `es \| en \| pt` | Obligatorio |
| `published` | booleano | Por defecto `false` |

## `/bestiario`

Las criaturas del Bestiario: las 330 de la SRD 5.2.1 (`source: "srd-5.2"`) y las dos de «Compendios»
(`source: "compendios"`, la Farolera y el Cenizo, ids 331 y 332). Solo lectura: todavía no hay criaturas de usuarios.
Mismas reglas de visibilidad que `/conjuros`. Detalle en [Catálogo](./catalog.md#el-bestiario).

| Ruta | Qué hace |
| --- | --- |
| `GET /bestiario` | `MonsterPage`: `items` (de a 20, `PAGE_SIZE`) y `total` (cuántas cumplen los filtros, en todas las páginas). Una `pagina` más allá de la última da `items: []` con el `total` real |
| `GET /bestiario/subtipos` | `SubtypeOption[]` (`{value, label}`): los subtipos de las criaturas visibles (`value` en inglés, el que acepta `subtipo`) con su etiqueta en `locale`, ordenados por etiqueta |
| `GET /bestiario/{monster_id}` | `MonsterRead`: el resumen más `names` (los tres idiomas), `payload` (en inglés) y `texts` (solo `texts[locale]`; con `locale=en`, `{}`) |

Parámetros de `GET /bestiario`, todos opcionales. Los repetibles van como `?tipo=dragon&tipo=undead`. **Dentro de un
filtro, cualquiera de los valores; entre filtros, todos**: `tipo=dragon&tipo=undead&movimiento=fly` es «(dragón o
no muerto) y vuela». Un id desconocido es un 422 (ver arriba).

| Parámetro | Valores | Filtra |
| --- | --- | --- |
| `q` | texto, `1..80` | Parte del nombre en `locale` (o en inglés), sin mayúsculas ni acentos: `q=arana` encuentra «Araña gigante» |
| `vd_min`, `vd_max` | VD como en el bloque (`1/4`, `10`) | La columna `cr_value` |
| `tipo` (repetible) | ids de `CREATURE_TYPES` (`dragon`) | La columna `type` |
| `subtipo` (repetible) | el `value` de `/bestiario/subtipos` (`Metallic`) | `payload->>'tag'`. No se valida: otro valor da 0 |
| `tamano` (repetible) | ids de `SIZES` (`S`) | La columna `size` **o** `payload->>'size_alt'`: «Medium or Small» entra en los dos |
| `alineamiento` (repetible) | ids de `ALIGNMENTS` (`U` = sin alineamiento) | La columna `alignment` |
| `ca_min`, `ca_max`, `pg_min`, `pg_max` | enteros `≥ 0` | Las columnas `ac` y `hp` |
| `movimiento` (repetible) | `burrow`, `climb`, `fly`, `swim`, `hover` | Una clave en `payload->'speed'`; `hover` es `payload->>'hover' = 'true'` |
| `sentido` (repetible) | `blindsight`, `darkvision`, `tremorsense`, `truesight` | Una clave en `payload->'senses'` |
| `idioma` (repetible) | el nombre en inglés de `LANGUAGES` (`Draconic`, `Thieves’ Cant`, `telepathy`) | La palabra entera en `payload->'langs'`, sin mayúsculas. «Understands Common» cuenta como `Common`, y quien habla «All» entra en todos salvo `telepathy` |
| `resistencia`, `inmunidad`, `vulnerabilidad` (repetibles) | ids de `DAMAGE_TYPES` (`fire`) | `payload->'res'`, `'imm'`, `'vuln'` |
| `inmune_condicion` (repetible) | ids de `CONDITIONS` (`charmed`) | `payload->'cond_imm'` |
| `salvacion` (repetible) | abilities (`DEX`) | `payload->'saves'` |
| `habilidad` (repetible) | skills (`STE`) | `payload->'prof'` o `payload->'expertise'` |
| `legendario` | `true` | Tiene acciones legendarias |
| `guarida` | `true` | `payload->>'lair' = 'true'` |
| `fuente` (repetible) | `srd-5.2`, `compendios` | La columna `source` |
| `orden` | `vd` (por defecto), `nombre`, `ca`, `pg`; con `-` adelante, de mayor a menor | `vd`, `ca` y `pg` desempatan por el nombre; todos, al final, por `id` |
| `pagina` | `≥ 1`, por defecto 1 | De a 20 |
| `locale` | `es \| en \| pt` | Idioma de `name`, `tag` y de la búsqueda |

Los ids válidos salen de `schemas/bestiary-filters.json`, que escribe `pnpm --filter @repo/rules schema` desde las
tablas de `@repo/rules`. `GET /bestiario?vd_min=30&locale=es`:

```json
{
  "items": [
    {
      "id": 204,
      "name": "Tarasca",
      "cr": "30",
      "type": "monstrosity",
      "tag": "Titán",
      "size": "G",
      "alignment": "U",
      "ac": 25,
      "hp": 697,
      "source": "srd-5.2"
    }
  ],
  "total": 1
}
```

`tag` es el subtipo traducido si el lote lo trae (`texts[locale].tag`), o el de `payload` en inglés.

## Formato de fechas

Las columnas de fecha son `timestamptz` (`UTCDateTime` de SQLModel) y pydantic las serializa en ISO 8601 con `Z`
(`"2026-12-02T00:00:00Z"`). La excepción es `resets_at` dentro del 429, que se arma con `datetime.isoformat()` y sale
con `+00:00`. Quien las lea tiene que aceptar las dos formas (cualquier parser ISO 8601 lo hace).

## Quién llama a cada endpoint hoy

| Endpoint | Llamador |
| --- | --- |
| `POST`/`PUT /personajes` | `apps/web/app/[lang]/characters/actions.ts` (Server Action, vía `apiFetch` de `apps/web/lib/api.ts`) |
| `GET /personajes?name=` | Test e2e `apps/web/e2e/characters-save.spec.ts` |
| `POST /personajes/generar` | Route Handler `apps/web/app/api/characters/generate/route.ts` |
| `GET /personajes/{id}?locale=`, `GET /biblioteca`, `GET /compartidos/{token}`, `GET /personajes/{id}/parecidos` | `apps/web/lib/library.ts` (desde Server Components) |
| `POST`/`DELETE /personajes/{id}/compartir` y `…/publicar` | `apps/web/app/[lang]/library/actions.ts` |
| `GET`/`POST`/`PUT` y favoritos de `/conjuros`, `/dotes`, `/herbolario` y `/forja` | `apps/web/app/[lang]/arcana/actions.ts` (Server Actions del buscador de la hoja y de los tomos) |
| `DELETE /conjuros/{id}`, `/dotes/{id}`, `/herbolario/{id}`, `/forja/{id}` | `deleteItem` de `apps/web/app/[lang]/library/actions.ts` (tomos y biblioteca) |
| `GET /compartidos/{token}/conjuros/{id}` | `readSharedSpell` de `apps/web/app/[lang]/arcana/actions.ts` (el «Ver» de la hoja compartida) |
| `GET /cuenta` | `getAccount` de `apps/web/lib/account.ts` |
| `POST`/`GET /personajes/{id}/retrato`, `…/retrato/estado`, `…/retrato/busto` | Route Handlers `apps/web/app/api/characters/[id]/portrait/` (`route.ts`, `status/route.ts` y `bust/route.ts`) |
| `GET /compartidos/{token}/retrato` | Route Handler `apps/web/app/api/shared/[token]/portrait/route.ts` |
| `GET /bestiario` y `GET /bestiario/subtipos` | `listMonsters` y `listSubtypes` de `apps/web/lib/bestiary.ts`, sin sesión, desde el listado `apps/web/app/[lang]/bestiary/page.tsx` |
| `GET /bestiario/{monster_id}` | `readMonster` de `apps/web/lib/bestiary.ts`, sin sesión, desde el Route Handler `apps/web/app/api/bestiary/[id]/route.ts` (la ficha de una fila del listado al abrirse) y desde la página de la criatura `apps/web/app/[lang]/bestiary/[creature]/page.tsx` |
