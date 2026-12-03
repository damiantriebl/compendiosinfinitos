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
| `GET` | `/personajes/{character_id}` | Sí | 200 `CharacterRead` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `PUT` | `/personajes/{character_id}` | Sí | 200 `CharacterRead` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `DELETE` | `/personajes/{character_id}` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `GET` | `/conjuros` | No | 200 `SpellSummary[]` | 422 | `catalog/routes.py` |
| `GET` | `/conjuros/{spell_id}` | No | 200 `SpellRead` | 404, 422 | `catalog/routes.py` |
| `GET` | `/dotes` | No | 200 `FeatSummary[]` | 422 | `catalog/routes.py` |
| `GET` | `/dotes/{feat_id}` | No | 200 `FeatRead` | 404, 422 | `catalog/routes.py` |

El código **429** todavía no lo devuelve ninguna ruta montada: lo produce `GenerationQuotaDep`, que se va a colgar de
`POST /personajes/generar` cuando exista (ver [cuentas y cupo](./accounts-and-quota.md)). Igual se documenta abajo
porque su formato ya está fijado y la web ya lo traduce.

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
| `/conjuros/{id}` | `"Conjuro no encontrado."` |
| `/dotes/{id}` | `"Dote no encontrada."` |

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
(`less_than_equal`), `nivel_max=10`, `locale=fr` en el catálogo.

### 429: sin cupo diario

Formato fijo (`accounts/deps.py`, `limit_reached`). `detail` es un **objeto**, no un texto:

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

## `GET /health`

Chequeo de vida. No toca la base ni pide sesión.

```json
{ "status": "ok" }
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
  "resets_at": "2026-12-02T00:00:00Z"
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
  "created_at": "2026-12-01T22:30:00.123456Z",
  "updated_at": "2026-12-01T22:30:00.123456Z",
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
    "created_at": "2026-12-01T22:31:10.000000Z",
    "updated_at": "2026-12-01T22:31:10.000000Z"
  }
]
```

- **Errores:** 401, 403, 503, 422 (`limit` o `offset` fuera de rango, textos demasiado largos).

## `GET /personajes/{character_id}`

El personaje completo, con el payload.

- **Sesión:** sí.
- **Ruta:** `character_id` UUID (si no es UUID → 422).
- **Respuesta 200:** `CharacterRead`, igual que en `POST`.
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

## `GET /conjuros`

Lista resumida de conjuros, ordenada por `(level, id)`. **Pública**: no pide sesión.

:::warning El orden es contrato
El generador va a armar con esta lista el `enum` de candidatos para el LLM. Si el orden cambiara entre pedidos, la
gramática no se podría cachear (docstring de `catalog/routes.py`).
:::

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `clase` | texto | `max_length=20` | Id de clase en inglés (`druid`). Hace `JOIN spell_classes` |
| `nivel_max` | entero | `0..9` | Nivel máximo; `0` = solo trucos |
| `locale` | `es \| en \| pt` | por defecto `es` | Idioma de `name`; si falta la traducción, sale en inglés |

Ejemplo real con el seed: `GET /conjuros?clase=druid&nivel_max=1&locale=es`

```json
[
  { "id": 3, "level": 0, "name": "Orientación", "school": "divination" },
  { "id": 4, "level": 0, "name": "Druidismo", "school": "transmutation" },
  { "id": 7, "level": 0, "name": "Crear llama", "school": "conjuration" },
  { "id": 9, "level": 1, "name": "Curar heridas", "school": "abjuration" },
  { "id": 10, "level": 1, "name": "Palabra de curación", "school": "abjuration" },
  { "id": 11, "level": 1, "name": "Detectar magia", "school": "divination" },
  { "id": 13, "level": 1, "name": "Enmarañar", "school": "conjuration" },
  { "id": 16, "level": 1, "name": "Bayas nutritivas", "school": "conjuration" }
]
```

Una clase que no existe devuelve `[]`, no 404.

## `GET /conjuros/{spell_id}`

Conjuro completo en un idioma, con la lista de clases ordenada alfabéticamente. Público.

- **Ruta:** `spell_id` entero.
- **Query:** `locale` (por defecto `es`).
- **Respuesta 200** (`SpellRead`), `GET /conjuros/21?locale=pt`:

```json
{
  "id": 21,
  "level": 3,
  "name": "Bola de Fogo",
  "school": "evocation",
  "description": "Uma explosão de chamas numa esfera de 6 m: cada criatura faz uma salvaguarda de Destreza e sofre 8d6 de dano de fogo, ou metade se passar. +1d6 por nível de espaço acima de 3.",
  "casting_time": "1 ação",
  "range": "45 m",
  "concentration": false,
  "ritual": false,
  "material": true,
  "classes": ["sorcerer", "wizard"],
  "source": "srd-5.2"
}
```

- **Errores:** 404 `"Conjuro no encontrado."`, 422 (id no entero, `locale` inválido).

## `GET /dotes`

Lista resumida de dotes ordenada por `id`. Pública.

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `categoria` | texto | `max_length=20` | `origin`, `general`, `fighting_style` o `epic_boon` (no se valida contra esa lista: otro valor da `[]`) |
| `locale` | `es \| en \| pt` | por defecto `es` | Idioma de `name` |

`GET /dotes?categoria=origin&locale=en`:

```json
[
  { "id": 1, "category": "origin", "name": "Alert" },
  { "id": 2, "category": "origin", "name": "Magic Initiate" },
  { "id": 3, "category": "origin", "name": "Savage Attacker" },
  { "id": 4, "category": "origin", "name": "Skilled" }
]
```

## `GET /dotes/{feat_id}`

Dote completa. Pública. `prerequisite` es `null` si la dote no tiene requisitos.

`GET /dotes/6?locale=es`:

```json
{
  "id": 6,
  "category": "general",
  "name": "Agarrador",
  "description": "+1 a Fuerza o Destreza. Al impactar con un ataque sin armas podés hacer daño y agarrar a la vez; tenés ventaja contra quien tengas agarrado y lo movés sin penalización si es de tu tamaño o menor.",
  "prerequisite": "Nivel 4 o más; Fuerza o Destreza 13+",
  "source": "srd-5.2"
}
```

- **Errores:** 404 `"Dote no encontrada."`, 422.

## Formato de fechas

Las columnas de fecha son `timestamptz` (`UTCDateTime` de SQLModel) y pydantic las serializa en ISO 8601 con `Z`
(`"2026-12-02T00:00:00Z"`). La excepción es `resets_at` dentro del 429, que se arma con `datetime.isoformat()` y sale
con `+00:00`. Quien las lea tiene que aceptar las dos formas (cualquier parser ISO 8601 lo hace).

## Quién llama a cada endpoint hoy

| Endpoint | Llamador |
| --- | --- |
| `POST`/`PUT /personajes` | `apps/web/app/[lang]/characters/actions.ts` (Server Action, vía `apiFetch` de `apps/web/lib/api.ts`) |
| `GET /personajes?name=` | Test e2e `apps/web/e2e/characters-save.spec.ts` |
| `GET /cuenta`, `/conjuros`, `/dotes` | Ningún código de la web todavía; los cubren los tests de la API |
