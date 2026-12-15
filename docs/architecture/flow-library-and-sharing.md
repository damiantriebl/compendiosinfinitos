---
title: "Flujo: biblioteca, compartir y comunidad"
sidebar_label: Biblioteca y compartir
sidebar_position: 9
description: Cómo se arma la biblioteca mezclando tablas sin UNION ALL, cómo funcionan los links compartidos públicos, qué es publicar un personaje o una tarjeta y cómo se guardan los favoritos.
---

Este flujo cubre todo lo que el usuario hace con lo que ya guardó: verlo en la biblioteca, compartirlo por link,
publicarlo para otros y marcar con estrella lo de la comunidad. La vista de la web está en
[Biblioteca y compartir (web)](../web/library-and-sharing.md); las tarjetas y sus rutas, en
[Catálogo](../api/catalog.md).

## Qué es y para qué

- **Biblioteca** (`/es/biblioteca`, privada): todas las creaciones del usuario (personajes y tarjetas de conjuro, dote,
  herbolario y Forja) en una sola lista, de lo último que tocó a lo más viejo.
- **Link compartido** (`/es/compartido/{token}`, público): la hoja de un personaje en solo lectura, sin cuenta.
- **Publicar:** un personaje publicado aparece en los [personajes parecidos](./flow-similar-characters.md) de otros
  usuarios; una tarjeta publicada aparece en el origen «comunidad» de su tomo.
- **Favoritos:** estrellas sobre tarjetas (SRD, propias o publicadas por otros).

## Cómo se usa

| Acción | Web | API |
| --- | --- | --- |
| Ver la biblioteca | `app/[lang]/library/page.tsx` | `GET /biblioteca?limit=24&offset=0[&kind=character]` |
| Compartir (o copiar el link) | «Compartir» en la tarjeta → `shareItem` | `POST /personajes/{id}/compartir` → `{ share_token }` |
| Dejar de compartir | «Dejar de compartir» → `unshareItem` | `DELETE /personajes/{id}/compartir` |
| Publicar / despublicar un personaje | «Publicar» → `publishItem` / `unpublishItem` | `POST` / `DELETE /personajes/{id}/publicar` |
| Abrir un link | `app/[lang]/shared/[token]/page.tsx` | `GET /compartidos/{token}?locale=es` (sin sesión) |
| Publicar una tarjeta | El formulario de la tarjeta en su tomo | `published: true` en el `POST`/`PUT` de `/conjuros`, `/dotes`, `/herbolario`, `/forja` |
| Marcar con estrella | La estrella de la tarjeta | `PUT` / `DELETE /conjuros/{id}/favorito` (y `/dotes`, `/herbolario`, `/forja`) |
| Ver la comunidad o mis favoritos | El filtro de origen del tomo | `GET /conjuros?origen=comunidad` o `?origen=favoritos` |

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant L as library/page.tsx
  participant IA as item-actions.tsx
  participant SA as library/actions.ts
  participant API as FastAPI
  participant V as Visitante sin cuenta
  participant SP as shared/[token]/page.tsx

  B->>L: GET /es/biblioteca
  L->>API: GET /biblioteca?limit=25 (listLibrary)
  API->>API: cada Source trae sus offset+limit más recientes, mezcla y corta
  API-->>L: LibraryItem[]
  L-->>B: tarjetas con busto, «Compartido» o «Publicado»
  B->>IA: «Compartir»
  IA->>SA: shareItem(kind, id, locale)
  SA->>API: POST /personajes/{id}/compartir
  API-->>SA: share_token (nuevo o el de siempre)
  SA->>SA: refresh()
  SA-->>IA: token
  IA->>IA: arma la URL con window.location.origin y la copia
  V->>SP: GET /es/compartido/{token}
  SP->>API: GET /compartidos/{token}?locale=es (anonymous)
  API-->>SP: SharedItem sin id ni dueño
  SP-->>V: hoja en solo lectura, noindex
```

### La biblioteca

1. **`app/[lang]/library/page.tsx` → `LibraryPage`.** Lee `?n=` (cuántas mostrar, de a 24 hasta 96) y llama a
   `listLibrary(shown + 1)` (`lib/library.ts`): una de más para saber si hay otra tanda. Sin sesión
   (`reason: "signed-out"`) redirige a ingresar. La metadata lleva `robots: { index: false }`.
2. **`library/routes.py` → `list_library`.** Con `window = offset + limit`, recorre `SOURCES` (`library/sources.py`),
   le pide a cada fuente sus `window` creaciones más recientes, las junta, ordena por `(updated_at, str(id))`
   descendente y devuelve `items[offset:window]`. Con `kind`, solo esa fuente.
3. **`library/sources.py`.** Una `Source` por tipo, con `latest` y `shared`. `_latest_characters` ordena por
   `updated_at DESC, id DESC` y trae los retratos de toda la página en **una** consulta. `_latest_cards` hace lo mismo
   en `spells`, `feats`, `herbs` y `forge_items` (solo `owner_id = user`).
4. **`ItemCard`.** Muestra el busto si el retrato está listo (`portraitBustUrl`, sin optimizar; ver
   [Retratos](./flow-portrait.md)), «Compartido» o «Publicado», el título, una línea con `describeItem` (para los
   personajes, `describe.ts` → `describeCharacter`: «Enana · Guerrera, nivel 3» con los nombres de `@repo/rules` en el
   idioma de la página) y las acciones.

### Compartir y publicar

1. **`library/item-actions.tsx` → `ItemActions`.** Cada botón corre una Server Action de `library/actions.ts` dentro
   de `useTransition`. «Compartir» arma la URL con `window.location.origin` + `href(locale, "/shared/{token}")` y la
   copia al portapapeles (si no hay permiso, queda a la vista en un `<Input>`).
2. **`library/actions.ts`.** `call` hace `apiFetch` a `KIND_ROUTES[kind].api + "/{id}" + sufijo` y traduce los
   errores. Después de cada acción llama a `refresh()` de `next/cache`: la lista se vuelve a leer en el servidor, y el
   estado «Compartido» sale de la base, no del cliente.
3. **`characters/routes.py` → `share_character`.** `_ensure_share_token` crea un token solo si no había
   (`secrets.token_urlsafe(16)`, 22 caracteres): compartir dos veces devuelve el mismo link.
4. **`unshare_character`.** Pone `share_token` y `published_at` en `None`. No toca `updated_at`: el personaje no
   cambió.
5. **`publish_character` / `unpublish_character`.** Publicar crea el link si no había y pone `published_at` (si ya
   estaba publicado, conserva la fecha). Despublicar solo borra `published_at`: el link sigue andando.

### El link compartido

1. **`app/[lang]/shared/[token]/page.tsx` → `SharedPage`.** `getSharedItem(token, locale)` (con `cache` de React,
   porque la metadata y la página piden lo mismo) llama a la API con `anonymous: true`. Si la API no responde,
   muestra «reintentar»; cualquier otro fallo es `notFound()`. Con los datos, `Character.fromPayload(payload)` y
   `toSheetValues({ catalog, locale })` arman la hoja de solo lectura (`SharedSheet`), con el retrato si está listo
   (`sharedPortraitUrl(token)`). La metadata lleva `robots: { index: false, follow: false }`, y `layout.tsx`
   reexporta el de `/sheet` para tener la tipografía de la hoja.
2. **`library/routes.py` → `read_shared`.** Recorre las fuentes con `source.shared(session, token, locale)`; solo los
   personajes responden (las tarjetas tienen `_not_shared`). `_shared_character` busca por `share_token` y devuelve
   un `SharedItem`: título, idioma, `payload`, `catalog` (los nombres de los conjuros, dotes y objetos que el payload
   nombra por id, en el idioma pedido e incluidas las tarjetas del dueño) y el retrato solo si está `ready`. Sin `id`
   ni dueño. Si no existe, 404 «El link no existe o se dejó de compartir.».

### Tarjetas publicadas y favoritos

1. **Publicar una tarjeta.** Las tarjetas guardan `published_at`. `_published_at` en `catalog/routes.py` pone la fecha
   al publicar, la conserva si ya estaba y la borra al despublicar. Una tarjeta ajena es legible si es de la SRD, mía
   o publicada (`_readable`); si no, 404 como si no existiera.
2. **Favoritos.** Cuatro tablas, `spell_favorites`, `feat_favorites`, `herb_favorites` y `forge_favorites`, con
   `(user_id, card_id)` de clave primaria y un índice propio sobre `card_id` para contar. `_set_favorite` exige que la
   tarjeta sea legible, hace `INSERT … ON CONFLICT DO NOTHING` (o `DELETE`) y crea la cuenta si hacía falta.
   `_favorite_stats` cuenta estrellas y las mías para toda la lista en dos consultas; cada resumen trae
   `published`, `favorites` y `favorite`.
3. **Orígenes** (`_origin_filter`): sin `origen`, SRD + propias (lo usan el generador y la búsqueda de la hoja);
   `todos` suma las publicadas; `comunidad` son solo las publicadas; `favoritos`, las que tienen mi estrella y sigo
   pudiendo leer; `mios`, las propias. `favoritos` y `mios` sin sesión no traen nada.

## Por qué así

### La biblioteca mezcla fuentes en Python, sin `UNION ALL`

- **Por qué:** cada tipo vive en su tabla, con columnas distintas. Si cada fuente trae sus `offset + limit` más
  recientes, la página exacta está entre esas filas: se mezclan, se ordenan y se corta. Con cinco tipos, `limit` ≤ 100
  y `offset` ≤ 1000, son pocas filas. Sumar un tipo es escribir una `Source` y agregarla a `SOURCES`.
- **Qué se descartó:** un `UNION ALL` entre tablas con columnas distintas (habría que proyectar todo a un esquema
  común en SQL) y una tabla de «creaciones» genérica.
- **Consecuencia o costo:** el costo crece con `offset`, por eso está acotado a 1000. La web no pagina por `offset`:
  pide `limit` creciente (`?n=`) hasta 96.

### El mismo desempate en SQL y en la mezcla

- **Por qué:** con dos creaciones con el mismo `updated_at` justo en el borde de la ventana, si la base desempata
  distinto que Python, una página repite o saltea una creación. Las fuentes ordenan por `id DESC` y la mezcla por
  `str(id)`; en las tarjetas coinciden porque todos los ids de usuario tienen 7 dígitos (desde 1.000.000).
- **Qué se descartó:** ordenar solo por fecha.
- **Consecuencia o costo:** si los ids de tarjeta pasaran a tener otra cantidad de dígitos, el orden de texto dejaría
  de coincidir con el numérico. Lo protege `test_library_pages_are_stable_when_updated_at_ties`.

### El token es la llave, y re-compartir genera uno nuevo

- **Por qué:** `/compartidos/{token}` no pide sesión: lo que lo protege es un token aleatorio de 16 bytes, imposible de
  adivinar. Compartir de nuevo algo ya compartido devuelve el mismo token, así el link que se mandó sigue andando. Pero
  dejar de compartir **borra** el token: si se vuelve a compartir, sale uno nuevo, y el link viejo no revive.
- **Qué se descartó:** un flag `shared` con token fijo (dejar de compartir no revocaría los links ya enviados) o
  links firmados con vencimiento.
- **Consecuencia o costo:** quien tenía el link viejo tiene que pedir el nuevo. Lo protegen
  `test_share_is_idempotent_and_marks_item_shared` y `test_unshare_revokes_link_and_resharing_makes_a_new_one`.

### La respuesta pública no trae ni `id` ni dueño

- **Por qué:** con el `id` alguien podría intentar las rutas del dueño, y el dueño es un dato personal. `SharedItem`
  trae solo lo necesario para la hoja; el retrato sale por `/compartidos/{token}/retrato`, que vuelve a revisar el
  token en cada pedido.
- **Qué se descartó:** reusar `CharacterDetail`.
- **Consecuencia o costo:** la web del link no puede ofrecer nada que necesite el `id` (editar, ilustrar). Lo protege
  `test_shared_link_is_public_and_hides_owner`.

### Dejar de compartir también despublica

- **Por qué:** un personaje publicado se abre, en las sugerencias de otros, por su link compartido. Sin link, la
  sugerencia no tendría a dónde llevar. Al revés no: despublicar deja el link andando, porque se pudo haber mandado a
  alguien.
- **Qué se descartó:** publicar y compartir independientes.
- **Consecuencia o costo:** `similar.py` vuelve a exigir `published_at` **y** `share_token` aunque publicar ya lo
  asegure. Lo protege `test_unpublishing_keeps_the_share_link`.

### Las acciones de la biblioteca son Server Actions con `refresh()`

- **Por qué:** son rápidas y traen la defensa CSRF de fábrica. Después de cada una, `refresh()` vuelve a renderizar la
  página en el servidor con lo que dice la base, así no hay estado optimista que se desincronice.
- **Qué se descartó:** route handlers (hacen falta solo para streams o pedidos largos, como los retratos).
- **Consecuencia o costo:** cada acción cuesta un render de la página.

### El link compartido es `noindex` y anónimo

- **Por qué:** un link no listado no tiene que aparecer en buscadores; y la página tiene que andar aunque Neon Auth
  esté caído, por eso `apiFetch(..., { anonymous: true })` no pide JWT.
- **Qué se descartó:** reusar `read` con sesión (un visitante sin cuenta daría 401).
- **Consecuencia o costo:** `signed-out` no debería pasar en esa página; si pasa, se trata como inexistente.

### Favoritos en una tabla por tipo de tarjeta

- **Por qué:** cada tabla tiene clave foránea real a su tabla de tarjetas con `ON DELETE CASCADE` (borrar una tarjeta
  borra sus estrellas) y a `accounts`. Una tabla polimórfica no podría tener esas FK.
- **Qué se descartó:** una sola tabla `favorites(kind, card_id)`.
- **Consecuencia o costo:** sumar un tipo de tarjeta es sumar su tabla de favoritos y su migración.

## Qué se hizo

| Commit | Qué introdujo |
| --- | --- |
| `26aaf53` (#11) | Links compartidos (junto con cuentas y cupo) |
| `f4f535f` (#12) | Biblioteca y links compartidos en la web, con nombres de conjuros y dotes |
| `3650798` (#14) | Tarjetas de usuario en la biblioteca |
| `b0c4ac8` (#21) | Comunidad: tarjetas publicadas y favoritos en Arcana y Dotes |
| `ca3dd6a`, `9819186` | Herbolario y Forja como fuentes de la biblioteca |
| `ab95e76` | Publicar personajes y el busto en la tarjeta de la biblioteca |

## Trampas

| Si cambiás… | Se rompe… | Lo protege |
| --- | --- | --- |
| El desempate de una fuente o de la mezcla | Páginas que repiten o saltean creaciones | `test_library_pages_are_stable_when_updated_at_ties` |
| `unshare` sin borrar el token | Un link revocado vuelve a andar al re-compartir | `test_unshare_revokes_link_and_resharing_makes_a_new_one` |
| `SharedItem` con `id` u `owner_id` | Se filtra el dueño en una ruta pública | `test_shared_link_is_public_and_hides_owner` |
| Que `unshare` no despublique | Sugerencias a links muertos | `test_others_characters_appear_only_when_published` |
| Borrar un personaje | El link deja de andar (esperado) | `test_deleting_a_shared_character_kills_the_link` |
| El `Path(min_length=8, max_length=32)` del token sin tocar `TOKEN` de la web | La web responde 404 antes de preguntar | — |

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/library/routes.py` | `GET /biblioteca` (mezcla) y `GET /compartidos/{token}` |
| `apps/api/library/sources.py` | Una `Source` por tipo: `latest` y `shared` |
| `apps/api/library/models.py` | `Kind`, `LibraryItem`, `SharedItem` |
| `apps/api/characters/routes.py` | Compartir, dejar de compartir, publicar y despublicar |
| `apps/api/catalog/routes.py` | Publicar tarjetas, orígenes y favoritos |
| `apps/api/catalog/models.py` | `published_at` y las tablas `*_favorites` |
| `apps/web/app/[lang]/library/page.tsx` | La biblioteca: tarjetas, busto, «ver más» |
| `apps/web/app/[lang]/library/actions.ts` | Server Actions: compartir, publicar, borrar |
| `apps/web/app/[lang]/library/item-actions.tsx` | Botones, copia del link y estado |
| `apps/web/app/[lang]/library/describe.ts` | «Enana · Guerrera, nivel 3» |
| `apps/web/app/[lang]/shared/[token]/page.tsx` | La hoja del link, anónima y `noindex` |
| `apps/web/lib/library.ts` | Tipos, `KIND_ROUTES`, `read`, `listLibrary`, `getSharedItem` |
| `apps/api/tests/test_library_api.py` | Biblioteca y links compartidos |
