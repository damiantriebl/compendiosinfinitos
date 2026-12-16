---
title: "Flujo: ilustrar un personaje"
sidebar_label: Retratos
sidebar_position: 8
description: Del botón «Ilustrar personaje» a la lámina en la hoja — route handlers de Next, el grafo LangGraph del retrato, Gemini, el cupo mensual, el almacenamiento y el busto de la biblioteca — y por qué cada pieza está así.
---

Este flujo sigue un retrato desde el botón «Ilustrar personaje» de una ficha guardada hasta la lámina dentro de la hoja,
la miniatura de la biblioteca y la imagen del link compartido. El detalle de la API (rutas, estados, configuración,
MAI) está en [Retratos](../api/portraits.md).

## Qué es y para qué

Un retrato es una lámina de cuerpo entero (832×1248, WebP) dibujada por un modelo de imágenes a partir de la ficha
guardada. Es opcional, se dibuja **una vez por personaje** y gasta del **cupo mensual** de retratos, aparte del cupo
diario de planillas. El backend por defecto es Gemini (`gemini-3.1-flash-lite-image`); también hay MAI y `mock`.

## Cómo se usa

- **Pantalla:** en `/es/personajes/{id}` (una ficha ya guardada), «Ilustrar personaje». Mientras se dibuja, el aviso
  queda arriba de la hoja; cuando está, la lámina va en el recuadro de la historia completa y se abre en grande al
  tocarla. En la biblioteca aparece el busto (la cabeza recortada) en la tarjeta.
- **HTTP (desde Next):**

  ```http
  POST /personajes/{id}/retrato           → PortraitState (dibuja antes de responder)
  GET  /personajes/{id}/retrato/estado    → PortraitState (y cierra generaciones abandonadas)
  GET  /personajes/{id}/retrato           → image/webp, para el dueño
  GET  /personajes/{id}/retrato/busto     → image/webp 256×256, para el dueño
  GET  /compartidos/{token}/retrato       → image/webp, sin sesión
  ```

- **Sin gastar saldo:** `PORTRAITS_BACKEND=mock` devuelve siempre la misma lámina. `/health` informa el backend; la
  spec de Playwright `portrait.spec.ts` lo necesita.
- **Para revisar el prompt:** `pnpm --filter @repo/api studio` abre el grafo `portrait` en LangGraph Studio sin tocar
  el cupo ni el estado.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant CP as character-portrait.tsx
  participant RH as /api/characters/[id]/portrait
  participant ST as /api/characters/[id]/portrait/status
  participant R as portraits/routes.py
  participant S as portraits/service.py
  participant G as portraits/graph.py
  participant P as Gemini / MAI / mock
  participant B as Disco o Vercel Blob

  CP->>RH: POST {locale} (sin señal de abort)
  RH->>R: POST /personajes/{id}/retrato (corte 120 s)
  R->>R: 503 sin proveedor o sin almacenamiento
  R->>S: start(session, character, provider, storage)
  S->>S: claim + reserve_portrait (una transacción, commit)
  S->>S: mark_processing (commit)
  S->>G: portrait_graph.invoke(...)
  G->>G: read_sheet (rollback al terminar)
  G->>G: who, looks, outfit en paralelo
  G->>G: compose
  G->>P: render(prompt, referencias)
  P-->>G: PNG o JPEG
  G->>G: encode (WebP 832×1248)
  G->>B: store (hasta 3 intentos)
  S->>S: finish (ready) o fail (libera la reserva)
  R-->>RH: PortraitState
  RH-->>CP: PortraitState
  loop mientras pending o processing (2 a 5 s)
    CP->>ST: GET status
    ST->>R: GET /personajes/{id}/retrato/estado
    R->>S: reconcile (da por fallida una generación abandonada)
    R-->>CP: PortraitState
  end
  CP->>CP: onReady(version) y la hoja muestra SheetPortrait
```

### En la web

1. **`characters/character-portrait.tsx` → `CharacterPortrait`.** Al montar pide el estado (`readState` →
   `/api/characters/{id}/portrait/status`) para mostrar el cupo antes del clic. «Ilustrar» llama a `illustrate`, que
   hace `POST` a `portraitPath(id)` con `{ locale }`. Si el `POST` falla o se corta, vuelve a pedir el estado: si la
   generación ya está en marcha, sigue esperando sin mostrar error.
2. **Polling.** Mientras el estado sea `pending` o `processing` (`isDrawing`), pregunta cada 2 s, sumando 1 s por
   vuelta hasta 5 s. Con la pestaña oculta no pregunta; al volver (`visibilitychange`) retoma enseguida.
3. **`app/api/characters/[id]/portrait/route.ts`.** `POST` revisa `isSameOriginJson` y que el id sea un UUID, y llama
   a la API con `apiFetch(..., { timeoutMs: 120_000 })` **sin** `request.signal`. Si falla, responde `{ error }` ya
   traducido (`apiErrorMessage`). `GET` pasa la imagen con `proxyPortrait`.
4. **`.../portrait/status/route.ts`.** Pasa `GET /personajes/{id}/retrato/estado` con `Cache-Control: no-store`.
5. **`.../portrait/bust/route.ts` y `app/api/shared/[token]/portrait/route.ts`.** Pasan el busto y la imagen del link
   compartido con `proxyPortrait`. La del link va con `anonymous: true` y valida el token con la misma forma que la
   API (8 a 32 caracteres URL-safe).
6. **`lib/portrait-proxy.ts` → `proxyPortrait`.** Reenvía `If-None-Match`, pasa solo `content-type`, `cache-control`,
   `etag` y `x-content-type-options`, y convierte cualquier error en 404/401/502/503 sin detalle.
7. **`_compendium/sheet-portrait.tsx` → `SheetPortrait`.** Muestra la lámina con `next/image` y `unoptimized`, abre el
   visor con zoom y la trae a la vista una vez cuando se termina de dibujar con la ficha abierta (`reveal`). Las URLs
   salen de `lib/portraits.ts`: `portraitUrl(id, version)` (`?v=` con el número de intento), `portraitBustUrl` y
   `sharedPortraitUrl(token)`.

### En la API

1. **`portraits/routes.py` → `illustrate_character`.** 503 si `get_provider()` es `None` (falta la clave del backend
   elegido) o el almacenamiento no está configurado, **antes** de reservar nada. Verifica el dueño
   (`get_owned_or_404`) y llama a `start`. `PortraitLimitReached` se vuelve un 429 con `Retry-After` y
   `code: "monthly_portrait_limit_reached"`.
2. **`portraits/service.py` → `start`.**
   - `claim`: una sola sentencia `INSERT … ON CONFLICT DO UPDATE … WHERE status = 'failed'` que crea la fila o reabre
     una fallida (`attempt + 1`). Con una en curso o lista no toca nada: doble clic u otra pestaña ven esa misma.
   - `reserve_portrait` (`portraits/quota.py`) suma uno al contador del mes si queda cupo, en la **misma
     transacción** que el reclamo. Sin cupo, `rollback` deshace las dos.
   - `commit`, y `mark_processing` anota `processing` con un `prediction_id` nuevo (`uuid4().hex`), que también nombra
     el archivo: `portraits/{character_id}/{generation_id}.webp`.
   - Corre el grafo dentro de `ai_trace("portrait", …)` y al final `flush_traces()`.
   - `finish` marca `ready` con una condición sobre `attempt`, `status` y `prediction_id`; si ya no gana (el personaje
     se borró o `reconcile` lo dio por perdido), borra el archivo recién guardado.
   - `fail` marca `failed` y devuelve la reserva **una sola vez**. Las fallas que puede provocar el usuario
     (`content_rejected`, `generation_failed`) se devuelven con tope mensual (`MONTHLY_PORTRAIT_REFUNDS`, 10); las del
     servicio, siempre.
3. **`portraits/graph.py` → `portrait_graph`.** Un `StateGraph` compilado una vez por proceso:
    - `read_sheet`: con `catalog_for(…, Locale.en, …)` busca los nombres en inglés de los objetos de la Forja que la
      ficha nombra por id, y hace `rollback`.
    - `who` (`identity`): «A female dwarf fighter», de especie, clase inicial y género (`prompt.subject`).
    - `looks` (`appearance`): la descripción `portrait` que escribió el generador, en inglés, con `{gender}`,
      `{species}` y `{class}` resueltos con la ficha de ahora (`resolve_template`). Si la ficha no la tiene, traduce
      `look` con `translate_look`.
    - `outfit` (`gear`): armadura, escudo y hasta dos armas. Los nombres homebrew entran solo si la ficha está en inglés.
    - `compose` (`prompt.compose`): lo del personaje primero, después `COMPOSITION`, `STYLE` y, con referencias,
      `REFERENCE_GUIDE`.
    - `render`: `provider.render(prompt, referencias)`. Un `ProviderError` se vuelve `PortraitFailure(code)`.
    - `encode` (`image.to_portrait`): lleva la salida a WebP 2:3 de 832×1248 sin recortar.
    - `store`: `storage.put` con hasta `STORE_ATTEMPTS = 3` intentos; si no, `storage_failed`.
4. **`portraits/translation.py` → `translate_look`.** Una llamada corta a `gpt-6-luna` (`build_chat_model` con
    `max_tokens=2000` y `timeout=8`) que reescribe el aspecto en inglés, en 60 palabras como mucho y solo lo visible.
    Si la ficha está en inglés, no hay clave o falla, usa el texto original.
5. **`portraits/provider.py`.** `GeminiProvider` hace `POST {modelo}:generateContent` con las referencias como partes
    `inlineData` antes del texto, a 2:3 y 1K. `MaiProvider` usa `images/generations` sin referencias o `images/edits`
    con ellas. `MockProvider` devuelve `assets/mock-portrait.webp`. Lo elige `deps.get_provider` según
    `PORTRAITS_BACKEND`.
6. **`portraits/style.py`.** El tamaño, el estilo y las láminas de referencia (`assets/references/*.jpg`, con
    `LEAD_REFERENCE` primero). Gemini recibe `GEMINI_REFERENCES` láminas (1 por defecto), MAI hasta cinco, `mock`
    ninguna; con `PORTRAIT_REFERENCES` apagado, ninguna.
7. **`read_portrait_state` → `reconcile`.** Cada consulta de estado mira si la generación quedó abandonada: una reserva
    `pending` de más de 120 s pasa a `failed` con `start_timeout`, y una `processing` de más de 6 minutos, con
    `provider_timeout`. Las dos devuelven la reserva.
8. **`image_response`.** Lee la fila, hace `rollback` y recién después baja la imagen del almacenamiento. El dueño
    recibe `Cache-Control: private, max-age=31536000, immutable`; el link compartido, `private, no-cache`, siempre con
    `ETag` (`"{attempt}-{prediction_id}"`, con `-bust` para el busto) y 304 si coincide. El busto se recorta en cada
    pedido con `image.to_bust`.

## Por qué así

### Route handlers y no Server Actions

- **Por qué:** Next corre las Server Actions de a una por cliente. Pedir un retrato tarda varios segundos; si fuera una
  acción, mientras tanto no se podría guardar la ficha (que sí es una acción). Los route handlers corren en paralelo.
- **Qué se descartó:** una Server Action `illustrate`, como las de la biblioteca.
- **Consecuencia o costo:** sin la defensa CSRF de las acciones: el `POST` revisa `isSameOriginJson`. Las imágenes
  también tienen que salir por route handlers, porque el navegador no conoce la URL de la API.

### El `POST` no pasa la señal de abort

- **Por qué:** al revés que la generación de texto, acá conviene que la generación termine aunque el usuario cierre la
  pestaña: la imagen se paga igual, y al volver la encuentra lista. Por eso el `fetch` a la API no lleva
  `request.signal` y tiene un corte largo (120 s).
- **Qué se descartó:** cortar la generación con la pestaña, como en `/api/characters/generate`.
- **Consecuencia o costo:** si la función de Vercel muere a mitad de camino, la fila queda en curso sin nadie que la
  termine. Para eso está `reconcile`.

### El polling a `/status` es lo que cierra lo que quedó colgado

- **Por qué:** el dibujo lo hace el `POST`, en el mismo pedido. Pero si ese pedido muere (timeout, despliegue), nadie
  más pasaría por la fila. Cada consulta de estado corre `reconcile`, que da por fallida una reserva sin arrancar
  (120 s) o una generación trabada (6 min) y devuelve el cupo; así la ficha deja de mostrar «dibujando» y ofrece
  reintentar. También es lo que le muestra a otra pestaña, o a la misma después de recargar, que la lámina ya está.
- **Qué se descartó:** un job programado que limpie filas viejas (otra pieza que desplegar).
- **Consecuencia o costo:** una generación abandonada se cierra recién cuando alguien abre la ficha. En el primer
  diseño, con Replicate, la predicción era asincrónica y cada consulta la hacía avanzar; hoy la consulta solo la
  cierra si quedó abandonada (lo dicen así los comentarios de `portrait/status/route.ts`, `character-portrait.tsx` y
  `portraits/service.py`). El nombre `prediction_id` es lo que queda de esa época. Lo protegen
  `test_reservation_that_never_started_is_released_after_a_while` y
  `test_generation_in_progress_is_left_alone_until_it_is_stuck`.

### Cada transición es una sentencia con su condición

- **Por qué:** dos pedidos simultáneos (doble clic, dos pestañas) no pueden generar dos imágenes ni devolver la reserva
  dos veces. `claim`, `mark_processing`, `finish` y `fail` son un `INSERT`/`UPDATE … WHERE status = … AND attempt = …`:
  uno gana y el otro no toca nada. Mismo criterio que el cupo diario (ver [Cupo diario](./flow-quota.md)).
- **Qué se descartó:** leer, decidir en Python y escribir (carrera entre la lectura y la escritura).
- **Consecuencia o costo:** el reclamo y la reserva van en una sola transacción, así que las funciones de
  `portraits/quota.py` no hacen commit (al revés que `accounts/quota.py`). Lo protegen
  `test_simultaneous_requests_make_one_generation` y `test_simultaneous_failures_release_the_reservation_once`.

### `rollback` antes de cada llamada externa

- **Por qué:** una transacción abierta mientras se espera a Gemini (segundos) o a Vercel Blob retiene una conexión de
  la base todo ese tiempo. Cada tramo con la base termina en `commit` o `rollback` antes de llamar afuera:
  `read_sheet` hace `rollback` antes de las ramas que traducen y dibujan, e `image_response` antes de bajar la imagen.
- **Qué se descartó:** una sesión con la transacción abierta todo el pedido.
- **Consecuencia o costo:** un `rollback` vence los objetos ORM de la sesión: por eso `start` copia lo que necesita en
  un `Sheet` (dataclass congelado) antes de empezar.

### Tres intentos al guardar

- **Por qué:** cuando se llega a `store`, la imagen **ya se pagó** y no se puede volver a pedir igual. Un error pasajero
  de Vercel Blob no puede tirar ese gasto.
- **Qué se descartó:** reintentar el render (pagaría otra imagen) o no reintentar.
- **Consecuencia o costo:** si los tres fallan, `storage_failed` es una falla del servicio: el retrato se devuelve sin
  tope. Lo protege `test_storage_is_retried_then_given_up`.

### Un archivo por intento, nombrado por `prediction_id`

- **Por qué:** un reintento no pisa la imagen de otro, y la URL del dueño lleva la versión (`?v={attempt}`), así que lo
  que hay detrás de una URL no cambia nunca y se puede cachear como `immutable`.
- **Qué se descartó:** un archivo fijo por personaje (habría que invalidar cachés).
- **Consecuencia o costo:** al terminar tarde un intento ya perdido queda un archivo sobrante, que `finish` borra
  (`test_a_late_finish_after_being_given_up_discards_its_file`). Borrar el personaje borra el archivo aparte del
  `ON DELETE CASCADE` de la fila.

### Las imágenes salen solo por la API, desde un store privado

- **Por qué:** con una URL pública del almacenamiento, dejar de compartir un personaje no cortaría el acceso a su
  retrato. El store de Vercel Blob es privado y cada imagen pasa por la API, que revisa dueño o token en cada pedido;
  la del link compartido se revalida siempre (`no-cache` + `ETag`, un 304 sin cuerpo si no cambió).
- **Qué se descartó:** URLs firmadas o públicas de Blob.
- **Consecuencia o costo:** cada imagen hace dos saltos (Next → API → Blob). En desarrollo, `PORTRAIT_STORAGE_DIR` usa
  el disco, que en Vercel no persiste. Lo protegen `test_shared_link_shows_the_portrait_until_unshared` y
  `test_unsharing_hides_the_portrait_from_the_link`.

### `unoptimized` en `next/image`

- **Por qué:** el optimizador de Next pediría la imagen al route handler desde el servidor, **sin las cookies** del
  visitante (o sin contexto del token), y recibiría un 401/404. La API ya la entrega en WebP y al tamaño final.
- **Qué se descartó:** dejar la optimización por defecto.
- **Consecuencia o costo:** la imagen llega tal cual la guardó la API; el tamaño se reserva con `PORTRAIT_SIZE` para que
  la hoja no salte al cargar.

### El busto se recorta en cada pedido y no se guarda

- **Por qué:** recortar son milisegundos (`bust_box` busca la figura contra el fondo liso y centra la cabeza), y la URL
  lleva la versión, así que cada navegador lo pide una vez. Guardarlo sería un segundo archivo que mantener en
  sincronía.
- **Qué se descartó:** generar y guardar el busto al terminar el retrato.
- **Consecuencia o costo:** el recorte depende del **fondo liso y claro** que pide `STYLE`; cambiar la dirección de arte
  a un fondo con escena rompe el busto. Lo protegen `test_bust_box_frames_the_head` y
  `test_bust_is_a_small_square_webp`.

### Láminas de referencia de estilo, una sola con Gemini

- **Por qué:** el texto solo no alcanza para fijar el estilo de cómic pintado. Las láminas de `assets/references/` lo
  muestran, y `REFERENCE_GUIDE` le dice al modelo que tome el estilo y no copie al personaje. Cada lámina se paga como
  tokens de entrada en cada retrato, y el modelo lite no está pensado para varias: Gemini recibe solo
  `LEAD_REFERENCE`.
- **Qué se descartó:** solo texto, o cinco láminas siempre.
- **Consecuencia o costo:** MAI no acepta WebP, por eso las láminas están en JPEG. Lo protege
  `test_gemini_gets_only_the_lead_reference`.

### La descripción `portrait` viene del generador, en inglés y con variables

- **Por qué:** el modelo de imágenes entiende bien solo inglés. El generador escribe `portrait` en inglés con
  `{gender}`, `{species}` y `{class}`, que se resuelven con la ficha al dibujar: si el usuario cambia la clase, el
  prompt sale actualizado sin traducir nada. Solo las fichas viejas (sin `portrait`) pasan por `translate_look`.
- **Qué se descartó:** traducir siempre el aspecto `look`.
- **Consecuencia o costo:** quedan afuera a propósito el nombre (el modelo tiende a escribirlo en la lámina), la
  historia y lo que no se ve. Lo protege `test_saved_portrait_skips_translation_and_follows_sheet_edits`.

## Qué se hizo

| Commit | Qué introdujo |
| --- | --- |
| `3a73b4e` | Módulo `portraits` (con Replicate flux-schnell), cupo mensual, devoluciones, Blob o disco, «Ilustrar personaje», miniatura en la biblioteca y retrato en el link compartido; campos `gender` y `portrait` |
| `ab95e76` | El grafo LangGraph, láminas de referencia, Gemini y MAI, el busto y las trazas |

## Trampas

| Si cambiás… | Se rompe… | Lo protege |
| --- | --- | --- |
| La reserva a otra transacción que el reclamo | Una reserva cobrada sin generación, o al revés | `test_account_without_quota_cannot_start` |
| Un `rollback` antes de una llamada externa | Conexiones retenidas mientras se espera al proveedor | — |
| La condición de `fail` | La reserva se devuelve dos veces | `test_simultaneous_failures_release_the_reservation_once` |
| El fondo liso de `STYLE` | El busto encuadra mal | `test_bust_box_frames_the_head` |
| Quitar `unoptimized` | La lámina y el busto dan 401/404 | — |
| Pasar `request.signal` en el `POST` | Cerrar la pestaña tira una imagen ya pagada | — |
| `SHARED_CACHE` a algo cacheable | El retrato se sigue viendo después de dejar de compartir | `test_unsharing_hides_the_portrait_from_the_link` |
| `ORPHAN_AFTER`/`STUCK_AFTER` por debajo de lo que dura un pedido | Se da por fallida una generación viva | `test_generation_in_progress_is_left_alone_until_it_is_stuck` |

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/characters/character-portrait.tsx` | Botón, cupo, `POST` y polling del estado |
| `apps/web/app/[lang]/_compendium/sheet-portrait.tsx` | La lámina en la hoja y el visor con zoom |
| `apps/web/app/api/characters/[id]/portrait/route.ts` | `GET` imagen del dueño, `POST` pedir el retrato |
| `apps/web/app/api/characters/[id]/portrait/status/route.ts` | Estado y cupo, sin caché |
| `apps/web/app/api/characters/[id]/portrait/bust/route.ts` | Busto para la biblioteca |
| `apps/web/app/api/shared/[token]/portrait/route.ts` | Imagen del link compartido, sin sesión |
| `apps/web/lib/portrait-proxy.ts` | `proxyPortrait`: pasa la imagen con sus cabeceras de caché |
| `apps/web/lib/portraits.ts` | Tipos y URLs de los retratos |
| `apps/api/portraits/routes.py` | Rutas, 429 con `Retry-After`, `image_response` |
| `apps/api/portraits/service.py` | Estados: `claim`, `start`, `finish`, `fail`, `reconcile` |
| `apps/api/portraits/graph.py` | El grafo: `read_sheet` → `who`/`looks`/`outfit` → `compose` → `render` → `encode` → `store` |
| `apps/api/portraits/prompt.py` | Piezas del prompt, funciones puras |
| `apps/api/portraits/translation.py` | `translate_look` con `gpt-6-luna` |
| `apps/api/portraits/provider.py` | `GeminiProvider`, `MaiProvider`, `MockProvider` |
| `apps/api/portraits/style.py` | Tamaño, estilo, láminas de referencia |
| `apps/api/portraits/image.py` | `to_portrait`, `bust_box`, `to_bust` |
| `apps/api/portraits/quota.py` | Cupo mensual: reservar y devolver sin commit |
| `apps/api/portraits/storage.py` | `LocalStorage` y `BlobStorage` (privado) |
| `apps/api/portraits/deps.py` | Proveedor, almacenamiento y cantidad de referencias |
| `apps/api/tests/test_portraits.py` | Tests del grafo, estados, cupo, caché y concurrencia |
