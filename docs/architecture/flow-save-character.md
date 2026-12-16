---
title: "Flujo: guardar y abrir un personaje"
sidebar_label: Guardar un personaje
sidebar_position: 5
description: De la hoja editada en la web a la fila en characters (payload compacto, validación contra el JSON Schema, columnas derivadas y vector en segundo plano), y de vuelta a la hoja calculada en Next.
---

Guardar convierte la hoja que el usuario editó en un **payload compacto de decisiones** (especie, clases,
puntuaciones, equipo, conjuros por id, narrativa) y lo manda a FastAPI, que lo valida contra
`apps/api/schemas/character.schema.json`, deriva algunas columnas para listar y lo guarda en `characters.payload`.
Abrirlo hace el camino inverso: la API devuelve el payload con los nombres del catálogo y Next calcula la hoja con
`@repo/rules`. La referencia de las rutas está en [API: personajes](../api/characters.md).

## Cómo se usa

- **En la UI:** el botón «Guardar» de `/es/personajes`. La primera vez crea; después, con el id ya guardado en el
  estado del componente, reemplaza. Generar con IA sobre la hoja abierta no cambia ese id (es una modificación del
  mismo personaje); solo «Hoja en blanco» lo borra. Un personaje guardado se abre en `/es/personajes/{id}`.
- **En la API:**

  ```http
  POST /personajes
  Authorization: Bearer <jwt>
  Content-Type: application/json

  { "payload": { "v": 1, "name": "Brunilda", "species": "dwarf", "cls": "cleric", "lvl": 3, "abilities": { … } },
    "locale": "es" }
  ```

  Responde 201 con `CharacterRead` (`id`, `name`, `species`, `class_ids`, `level`, `locale`, `shared`, `published`,
  `payload`, `share_token`, fechas). `PUT /personajes/{id}` recibe el mismo cuerpo y reemplaza todo.
  `GET /personajes/{id}?locale=es` devuelve `CharacterDetail`: lo mismo más `catalog` y `portrait`.

## El flujo paso a paso: guardar

```mermaid
sequenceDiagram
  autonumber
  participant C as characters.tsx (cliente)
  participant SA as characters/actions.ts
  participant R as @repo/rules
  participant AF as apiFetch
  participant API as characters/routes.py
  participant V as payloads.py
  participant S as summary.py
  participant DB as Postgres
  participant BG as embeddings.py (tarea de fondo)
  participant OAI as OpenAI embeddings

  C->>SA: saveCharacter(sheet, locale, savedId, catalog)
  SA->>SA: isBlankSheet: hoja vacía, error sin llamar a nadie
  SA->>R: Character.fromSheetValues(sheet, lang, catalog).toJSON()
  R-->>SA: payload compacto
  SA->>AF: POST /personajes o PUT /personajes/{id}
  AF->>API: Bearer JWT, { payload, locale }
  API->>V: CharacterCreate valida payload contra character.schema.json
  V-->>API: errores, 422
  API->>DB: ensure_account (solo en POST)
  API->>S: summarize(payload)
  S-->>API: name, species, class_ids, level
  API->>DB: INSERT o UPDATE characters, commit
  API-->>AF: 201 o 200 con CharacterRead
  AF-->>SA: { id }
  SA-->>C: { ok: true, id }
  API-)BG: refresh_embedding_task(id) después de responder
  BG->>DB: abre su propia sesión, lee el personaje y su vector
  alt el texto o el modelo cambiaron
    BG->>OAI: embed(texto)
    BG->>DB: upsert character_embeddings
  end
```

1. **El cliente** (`app/[lang]/characters/characters.tsx`, función `save`) llama a la Server Action con los valores
   de la hoja (`filledValues`), el idioma, el id si ya estaba guardado y el `catalog`: los conjuros, dotes y objetos
   de la Forja y del herbolario que vinieron con el personaje o que se eligieron en el buscador.
2. **`saveCharacter`** (`app/[lang]/characters/actions.ts`) corta si la hoja está en blanco (`isBlankSheet`): la UI ya
   deshabilita el botón, pero una Server Action se puede llamar sin la UI.
3. **La hoja se convierte en payload en el servidor de Next:**
   `Character.fromSheetValues(sheet, lang, catalog).toJSON()` (`packages/rules/src/character.ts`). Con el `catalog`,
   los nombres que coinciden con una entrada del catálogo vuelven a ser ids (`spells: [3, 18]`,
   `{ "forge": 7 }`, `{ "herb": 3 }`). `toJSON` no incluye nada calculado y agrega `v: 1` (`PAYLOAD_VERSION`).
4. **`apiFetch`** manda `POST /personajes` (sin id) o `PUT /personajes/{id}` con `{ payload, locale }` y el JWT. Si la
   API o Neon Auth no responden, la acción devuelve `API_DOWN`; si la API responde un error, `apiErrorMessage` lo
   traduce (un 401 es «Iniciá sesión…»).
5. **La validación** es parte del modelo: `CharacterCreate` tiene un `field_validator` que llama a
   `validation_errors("character", payload)` (`apps/api/payloads.py`). Valida contra el esquema **completo**
   (`minimum`, `maximum`, `pattern`, `additionalProperties`) con `Draft202012Validator`. Un payload inválido es 422
   antes de entrar al handler. `locale` tiene que ser `es`, `en` o `pt`.
6. **`create_character`** (`characters/routes.py`) llama a `ensure_account`, porque `characters.owner_id` tiene FK a
   `accounts`. **`replace_character`** busca el personaje con `get_owned_or_404`: uno ajeno es 404, no 403, para no
   revelar qué ids existen.
7. **`summarize`** (`characters/summary.py`) deriva `name`, `species`, `class_ids` y `level` del payload. Replica
   `Character.readClasses` de `@repo/rules`: en multiclase conserva el orden, suma niveles de una clase repetida,
   acota a 20 y, con la lista vacía, usa `civilian`. El cliente nunca manda estas columnas.
8. **Se guarda** la fila (en `PUT`, con `sqlmodel_update` y `updated_at` nuevo), commit, y se responde
   `CharacterRead`. La acción devuelve `{ ok: true, id }` y el cliente guarda el id: el próximo «Guardar» es un `PUT`.
9. **Después de responder**, `BackgroundTasks` corre `refresh_embedding_task` (`characters/embeddings.py`):
   - Sin `OPENAI_API_KEY`, `get_embedder()` es `None` y la tarea no hace nada.
   - Abre **su propia sesión** con `get_session_factory()`: la del pedido ya se cerró.
   - `refresh_embeddings` arma el texto (`embedding_text`: especie, clases, subclases, trasfondo, alineamiento,
     rasgos, aspecto e historia; sin nombre, números ni equipo) y calcula su sha256. Si coincide con
     `content_hash` y `model` de la fila guardada, no llama a OpenAI.
   - Si cambió, pide el vector (`text-embedding-3-small`, 1536 dimensiones) y hace upsert en
     `character_embeddings`.
   - Un error se loguea y no sube: el personaje ya está guardado. Queda sin vector hasta el próximo guardado o
     hasta `pnpm --filter @repo/api db:embed`.

## El flujo paso a paso: abrir

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant P as characters/[id]/page.tsx
  participant L as lib/library.ts
  participant API as characters/routes.py
  participant CL as catalog/lookup.py
  participant R as @repo/rules

  B->>P: GET /es/personajes/{id}
  P->>P: ¿el id es un uuid? (si no, 404 sin preguntar)
  par
    P->>L: getSavedCharacter(id, locale)
    L->>API: GET /personajes/{id}?locale=es
    API->>CL: catalog_for(payload, locale, owner_id)
    API-->>L: CharacterDetail (payload, catalog, portrait)
  and
    P->>L: getSimilarCharacters(id)
  end
  P->>R: Character.fromPayload(payload)
  R-->>P: toSheetValues({ catalog, locale }) y summary(locale)
  P-->>B: HTML de la hoja con los valores ya calculados
```

1. **`SavedCharacterPage`** (`app/[lang]/characters/[id]/page.tsx`) descarta lo que no sea un uuid y pide en paralelo
   el personaje y los parecidos (estos no son críticos: si fallan, la tira no aparece).
2. **`getSavedCharacter`** (`lib/library.ts`, envuelto en `cache` para que la metadata y la página compartan el
   pedido) llama a `GET /personajes/{id}?locale=…` con `read`, que traduce 401 a `signed-out` (redirige a ingresar),
   404 o 422 a `not-found` y lo demás a `unavailable` (pantalla de «probá de nuevo»).
3. **`read_character`** (`characters/routes.py`) arma el `catalog` con `catalog_for` (`catalog/lookup.py`): una
   consulta por tabla con los conjuros, dotes, objetos de la Forja y entradas del herbolario que el payload referencia
   por id, en el idioma pedido. Resuelve la SRD y **solo las tarjetas del dueño**. Suma el estado del retrato
   (`portrait`, null si nunca se pidió).
4. **La hoja se calcula en Next**, en el servidor: `Character.fromPayload(payload).toSheetValues({ catalog, locale })`.
   CA, puntos de golpe, modificadores, salvaciones y CD salen de las reglas, no de la base.
5. El `catalog` viaja también al cliente: al volver a guardar, los nombres de la hoja vuelven a ser ids.

## Por qué así

### Se guarda el payload de decisiones, no la hoja

- **Por qué:** todo lo derivable (CA, PV, CD, modificadores) lo calcula el motor de reglas al leer. Si cambia una regla
  o se corrige un cálculo, los personajes guardados se actualizan solos. El mismo payload es lo que devuelve el
  modelo al generar, y cuanto más chico, menos tokens cuesta.
- **Qué se descartó:** guardar los valores de la hoja tal como se ven (`toSheetValues`), con todo lo calculado.
- **Consecuencia o costo:** leer un personaje exige el motor de reglas. Hoy está solo en TypeScript, así que la API no
  puede devolver la hoja calculada; la conversión hoja → payload la hace Next (la spec
  [characters-web-api](../specs/characters-web-api.md) prevé moverla a `POST /personajes/hoja` cuando exista el motor
  en Python).

### La API valida contra el JSON Schema generado desde TypeScript

- **Por qué:** `packages/rules/src/schema.ts` genera `character.schema.json` desde las tablas de reglas (clases,
  especies, armas, pericias). Si se suma una clase en TypeScript, el esquema y la validación en Python cambian juntos.
  El mismo esquema valida lo que guarda la API y lo que devuelve el modelo.
- **Qué se descartó:** escribir el modelo del payload a mano en Pydantic.
- **Consecuencia o costo:** si cambiás un tipo del payload en `@repo/rules`, tenés que correr
  `pnpm --filter @repo/rules schema` y commitear el JSON. `schema.test.ts` falla si el commiteado no coincide.

### Columnas derivadas en el servidor

- **Por qué:** listar y filtrar por nombre, clase o especie sin abrir el JSONB (`class_ids @> ARRAY['wizard']`
  encuentra multiclases). Si las mandara el cliente, podrían no coincidir con el payload.
- **Qué se descartó:** que el cliente mande `name`, `level`, etc. (`CharacterCreate` acepta solo `payload` y `locale`).
- **Consecuencia o costo:** `summary.py` replica una función de `@repo/rules`. Si cambia cómo se lee el nivel en
  TypeScript, hay que cambiarlo en los dos lados. Lo protegen los tests de `tests/test_summary.py`.

### El vector se calcula después de responder

- **Por qué:** guardar no tiene que esperar a OpenAI ni fallar si OpenAI falla. El hash del texto evita volver a pedir
  el vector cuando solo cambió el equipo o un número.
- **Qué se descartó:** calcularlo dentro del pedido, antes del commit.
- **Consecuencia o costo:** recién guardado, un personaje puede no tener vector por unos segundos. La tarea abre su
  propia sesión (la del pedido ya se cerró), y los tests reemplazan `get_session_factory` por la sesión del test.
  Ver [Personajes parecidos](./flow-similar-characters.md).

### La hoja se calcula en el servidor de Next

- **Por qué:** el navegador recibe los valores ya listos (`saved.values`), sin calcular nada al abrir la página.
- **Qué se descartó:** mandar el payload al navegador y calcular ahí. (Al **generar** sí se calcula en el navegador,
  porque el payload llega por el stream; ver [Generar un personaje](./flow-generate-character.md).)
- **Consecuencia o costo:** abrir un personaje es dinámico (lee la sesión) y siempre pasa por la API.

## Qué se hizo

- `a58ebd2`: Postgres en Neon y CRUD de personajes con SQLModel (migración `d3d554a67878`).
- `aa8001a`: guardar personajes desde `/personajes`.
- `26aaf53` (#11): dueño por cuenta (`owner_id`), sesión hacia la API y links para compartir.
- `f4f535f` (#12): `catalog` con los nombres de conjuros y dotes en la hoja.
- `3650798` (#14) y `9824b29`: tarjetas del usuario y objetos de la Forja guardados por id.
- `ab95e76`: vector en segundo plano para «personajes parecidos» (migración `d62bec814aa5`).

## Trampas

- **`summarize` y `Character.readClasses` tienen que coincidir.** Si no, el nivel del listado no es el de la hoja.
  Lo protegen `test_multiclass_keeps_order_and_sums_levels`, `test_total_level_is_capped_at_twenty` y
  `test_empty_class_list_falls_back_to_civilian`.
- **No cambies un tipo del payload sin regenerar el esquema.** La API rechazaría con 422 lo que la web guarda.
  Lo protegen `schema.test.ts` en `@repo/rules` y `test_create_rejects_payload_outside_schema`.
- **Un personaje ajeno es 404.** No lo cambies a 403. Lo protege `test_other_users_characters_are_invisible`.
- **La tarea de fondo no puede usar la sesión del pedido.** Ya está cerrada cuando corre. Ningún test lo protege: `conftest.py` reemplaza `get_session_factory` por la
  misma sesión del test, así que `test_saving_stores_the_vector_once` no notaría el error.
- **El equipo no entra en el vector.** Si lo sumás a `embedding_text`, cada cambio de equipo (incluido el que hace
  `catalog/routes.py` en los payloads al borrar una tarjeta) pediría un vector nuevo. Lo protege
  `test_changing_gear_keeps_the_hash`.
- **`catalog` viene del navegador.** A lo sumo el dueño se asigna otra tarjeta de la base a su propio personaje, y
  `catalog_for` solo resuelve la SRD y las tarjetas del dueño al leer.

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/characters/characters.tsx` | Estado de la hoja y `save` (guarda el id para el próximo `PUT`) |
| `apps/web/app/[lang]/characters/actions.ts` | Server Action `saveCharacter`: hoja → payload → `POST`/`PUT` |
| `packages/rules/src/character.ts` | `fromSheetValues`, `toJSON`, `fromPayload`, `toSheetValues` |
| `apps/web/app/[lang]/characters/[id]/page.tsx` | Abre un personaje guardado y calcula la hoja |
| `apps/web/lib/library.ts` | `read`, `getSavedCharacter`, `getSimilarCharacters` |
| `apps/api/characters/routes.py` | `create_character`, `replace_character`, `read_character`, `CharacterDetail` |
| `apps/api/characters/models.py` | Tabla `characters`, `CharacterCreate` (con la validación), `CharacterRead` |
| `apps/api/payloads.py` | `validation_errors` contra `schemas/*.schema.json` |
| `apps/api/characters/summary.py` | `summarize`: columnas derivadas |
| `apps/api/characters/embeddings.py` | `embedding_text`, `refresh_embeddings`, `refresh_embedding_task` |
| `apps/api/catalog/lookup.py` | `catalog_for`: nombres de lo que el payload referencia por id |
| `apps/api/tests/test_characters_api.py` | CRUD, esquema, dueño y 401 |
