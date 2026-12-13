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
| `GET` | `/personajes/{character_id}/parecidos` | Sí | 200 `SimilarCharacter[]` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/{character_id}/publicar` | Sí | 200 `ShareLink` | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `DELETE` | `/personajes/{character_id}/publicar` | Sí | 204 sin cuerpo | 401, 403, 404, 422, 503 | `characters/routes.py` |
| `POST` | `/personajes/{character_id}/retrato` | Sí | 200 `PortraitState` | 401, 403, 404, 422, 429, 503 | `portraits/routes.py` |
| `GET` | `/personajes/{character_id}/retrato/estado` | Sí | 200 `PortraitState` | 401, 403, 404, 422, 503 | `portraits/routes.py` |
| `GET` | `/personajes/{character_id}/retrato` | Sí | 200 `image/webp` | 401, 403, 404, 422, 503 | `portraits/routes.py` |
| `GET` | `/compartidos/{token}/retrato` | No | 200 `image/webp`, 304 | 404, 422 | `portraits/routes.py` |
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
| `GET` | `/compartidos/{token}/conjuros/{spell_id}` | No | 200 `SpellRead` | 404, 422 | `catalog/routes.py` |

**Sesión opcional** (`OptionalUser`, `auth/deps.py`): sin header `Authorization` la ruta responde como pública y
**no pide el verificador**, así que anda aunque falte `NEON_AUTH_BASE_URL`. Si el header viene, se verifica igual que
en `CurrentUser`: un token inválido da 401, una cuenta suspendida 403 y un JWKS caído 503.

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
| `/conjuros/{id}` (no existe, o es una tarjeta ajena; en `PUT`/`DELETE`, también si es de la SRD) | `"Conjuro no encontrado."` |
| `/dotes/{id}` (las mismas reglas) | `"Dote no encontrada."` |

### 409: tope de tarjetas

`POST /conjuros` y `POST /dotes` con 500 tarjetas de ese tipo ya creadas (`MAX_CARDS_PER_KIND` en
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
(`less_than_equal`), `nivel_max=10`, `locale=fr` en el catálogo, una tarjeta sin `description` o con una escuela que no es de la SRD.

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

## `POST` y `DELETE /personajes/{character_id}/publicar`

Publicar hace que el personaje aparezca en los «parecidos» de otros usuarios.

- **`POST`:** crea el link compartido si no había y marca `published_at` (si ya estaba publicado, conserva la fecha).
  Responde 200 `{ "share_token": "…" }`.
- **`DELETE`:** despublica. **El link sigue andando**: se corta aparte con `DELETE /personajes/{id}/compartir`.
- `DELETE /personajes/{id}/compartir` **también despublica**: sin link, la sugerencia no tendría a dónde llevar.
- `CharacterSummary`, `CharacterRead` y los personajes de `GET /biblioteca` traen `published`.

## Retratos: `/personajes/{character_id}/retrato`

Pedir, consultar y servir el retrato de un personaje guardado. El detalle (estados, cupo mensual, prompt y
almacenamiento) está en [Retratos](./portraits.md).

## `GET /conjuros`

Lista resumida de conjuros, ordenada por `(level, id)`. Sesión **opcional**: sin sesión sale solo la SRD; con sesión,
la SRD y las tarjetas propias ([tarjetas del usuario](../specs/user-cards.md)). Una tarjeta ajena solo sale si está
publicada y se pide un `origen` que la incluya (`todos` o `comunidad`).

:::warning El orden es contrato
El generador va a armar con esta lista el `enum` de candidatos para el LLM. Si el orden cambiara entre pedidos, la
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
Ejemplo real con el seed y sin sesión:
`GET /conjuros?clase=druid&nivel_max=1&locale=es`

```json
[
  { "id": 3, "level": 0, "name": "Orientación", "school": "divination", "mine": false },
  { "id": 4, "level": 0, "name": "Druidismo", "school": "transmutation", "mine": false },
  { "id": 7, "level": 0, "name": "Crear llama", "school": "conjuration", "mine": false },
  { "id": 9, "level": 1, "name": "Curar heridas", "school": "abjuration", "mine": false },
  { "id": 10, "level": 1, "name": "Palabra de curación", "school": "abjuration", "mine": false },
  { "id": 11, "level": 1, "name": "Detectar magia", "school": "divination", "mine": false },
  { "id": 13, "level": 1, "name": "Enmarañar", "school": "conjuration", "mine": false },
  { "id": 16, "level": 1, "name": "Bayas nutritivas", "school": "conjuration", "mine": false }
]
```

Una clase que no existe devuelve `[]`, no 404. El buscador de la hoja usa `?q=…&limite=20`.

## `GET /conjuros/{spell_id}`

Conjuro completo en un idioma, con la lista de clases ordenada alfabéticamente. La SRD es pública; una tarjeta solo
la ve su dueño.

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
  "description": "Uma explosão de chamas numa esfera de 6 m: cada criatura faz uma salvaguarda de Destreza e sofre 8d6 de dano de fogo, ou metade se passar. +1d6 por nível de espaço acima de 3.",
  "casting_time": "1 ação",
  "range": "45 m",
  "duration": null,
  "verbal": null,
  "somatic": null,
  "concentration": false,
  "ritual": false,
  "material": true,
  "material_text": null,
  "higher_levels": null,
  "classes": ["sorcerer", "wizard"],
  "source": "srd-5.2",
  "locale": null
}
```

- En la SRD, `duration`, `verbal`, `somatic`, `material_text` y `higher_levels` son `null`: el seed todavía no trae
  esos datos, y `null` quiere decir "no cargado", no "no tiene". Una tarjeta siempre los trae (los booleanos, aunque
  sean `false`).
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
las tarjetas propias.

| Parámetro | Tipo | Límite | Qué hace |
| --- | --- | --- | --- |
| `q` | texto | `1..80` | Igual que en `/conjuros` |
| `categoria` | texto | `max_length=20` | `origin`, `general`, `fighting_style` o `epic_boon` (no se valida contra esa lista: otro valor da `[]`) |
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

Dote completa. La SRD es pública; una tarjeta solo la ve su dueño. `prerequisite` es `null` si la dote no tiene
requisitos.

`GET /dotes/6?locale=es`:

```json
{
  "id": 6,
  "category": "general",
  "name": "Agarrador",
  "mine": false,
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

- `POST` responde 201 `FeatRead` (409 con 500 tarjetas de dote); `PUT`, 200 `FeatRead`; `DELETE`, 204.
- `DELETE` deja en `payload.feats` de los personajes del dueño la copia `{ name, desc }`.

## Formato de fechas

Las columnas de fecha son `timestamptz` (`UTCDateTime` de SQLModel) y pydantic las serializa en ISO 8601 con `Z`
(`"2026-12-02T00:00:00Z"`). La excepción es `resets_at` dentro del 429, que se arma con `datetime.isoformat()` y sale
con `+00:00`. Quien las lea tiene que aceptar las dos formas (cualquier parser ISO 8601 lo hace).

## Quién llama a cada endpoint hoy

| Endpoint | Llamador |
| --- | --- |
| `POST`/`PUT /personajes` | `apps/web/app/[lang]/characters/actions.ts` (Server Action, vía `apiFetch` de `apps/web/lib/api.ts`) |
| `GET /personajes?name=` | Test e2e `apps/web/e2e/characters-save.spec.ts` |
| `GET`/`POST`/`PUT /conjuros` y `/dotes` | `apps/web/app/[lang]/arcana/actions.ts` (Server Actions del buscador de la hoja y de Arcana) |
| `DELETE /conjuros/{id}`, `/dotes/{id}` | `deleteItem` de `apps/web/app/[lang]/library/actions.ts` (Arcana y la biblioteca) |
| `GET /compartidos/{token}/conjuros/{id}` | `readSharedSpell` de `apps/web/app/[lang]/arcana/actions.ts` (el «Ver» de la hoja compartida) |
| `GET /cuenta` | Ningún código de la web todavía; lo cubren los tests de la API |
| `POST`/`GET /personajes/{id}/retrato`, `…/retrato/estado` | Route Handlers `apps/web/app/api/characters/[id]/portrait/` (`route.ts` y `status/route.ts`) |
| `GET /compartidos/{token}/retrato` | Route Handler `apps/web/app/api/shared/[token]/portrait/route.ts` |
