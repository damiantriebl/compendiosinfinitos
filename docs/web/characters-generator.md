---
title: Generador de personajes (web)
sidebar_label: Generador de personajes
sidebar_position: 5
description: La página /personajes, el drawer «Generar con IA», el stream SSE que llena la hoja en vivo, el mock, guardar y la hoja de un personaje guardado.
---

## Qué es y para qué

`app/[lang]/characters/` es la página `/es/personajes`: una hoja de D&D 2024 editable y un drawer «Generar con IA».
Lo que pide el usuario viaja a FastAPI y la hoja **se llena mientras el modelo escribe**. Después se puede guardar en
la base, abrir de nuevo desde la biblioteca (`/es/personajes/{id}`), ilustrar y ver los personajes parecidos.

Vistas de punta a punta: [Generar un personaje](../architecture/flow-generate-character.md),
[Guardar un personaje](../architecture/flow-save-character.md) y, del lado de la API,
[Endpoint de generación](../ai/generation-endpoint.md).

## Cómo se usa

- **Pantalla:** `/es/personajes`. «Generar con IA» abre el drawer (también la pestaña fija del borde derecho, o el
  parámetro `?generar` / `?generate` / `?gerar`, que usa el botón de la portada). Lo que ya está escrito en la hoja
  se respeta: si ponés nombre y clase, el personaje se arma alrededor de eso.
- **Sin sesión**, el drawer no muestra el formulario: muestra «Iniciar sesión» (generar daría 401 y se perdería lo
  elegido).
- **Pedido real** que manda el navegador (`stream.ts`):

  ```http
  POST /api/characters/generate
  Content-Type: application/json

  {"locale":"es","data":{"description":"una herrera gruñona","setting":"village","tones":["grim"],
   "equipment":"basic","backstory":"medium","scoring":"standard","sheet":{"name":"Brunhild"},"seed":123456}}
  ```

- **Sin gastar tokens:** `GENERATOR=mock` en `apps/web/.env.local` (ver [Configuración](./configuration.md)).

## El flujo paso a paso

```mermaid
sequenceDiagram
    autonumber
    participant U as Characters (cliente)
    participant S as stream.ts
    participant R as Route Handler<br/>/api/characters/generate
    participant F as FastAPI<br/>/personajes/generar

    U->>S: streamCharacter(data, locale, signal)
    S->>R: POST JSON (mismo origen)
    R->>R: isSameOriginJson · getApiToken · normalizeRequest
    alt GENERATOR=mock
        R-->>S: mockGenerationStream(request)
    else real
        R->>F: apiFetch(Accept: text/event-stream, signal del navegador, 90 s)
        F-->>R: SSE stage / partial / done / error
        R-->>S: el mismo body, sin tocar
    end
    S-->>U: GenerationEvent tipados
    U->>U: partial → showPreview (1 por cuadro) → liveValues
    U->>U: done → showCharacter → remonta la hoja
```

1. **Drawer.** `characters.tsx` → `submit` junta el `FormData` (descripción, lugar, disposición, edad, tonos, nivel
   de equipo, largo de la historia, método de puntajes), le suma `sheet: filledValues(hoja)` y una `seed` al azar,
   cierra el drawer, pone la etapa `thinking` y la hoja en solo lectura, y llama a `generate`.
2. **Cliente SSE.** `stream.ts` → `streamCharacter` hace `fetch("/api/characters/generate")`. Si la respuesta no es
   OK, la ruta mandó `{ error }` ya traducido y el evento `error` lleva el `status` (401 = ofrecer ingresar). Si es
   OK, lee el body con `TextDecoderStream`, corta en bloques separados por línea vacía y `parseEvent` arma el evento.
   Ignora comentarios de keep-alive y eventos que no conoce.
3. **Route Handler.** `app/api/characters/generate/route.ts` → `POST`:
   1. `isSameOriginJson` (si no, 403; ver [Autenticación](./auth.md#csrf-a-mano-en-los-route-handlers)).
   2. `getApiToken()`: sin sesión, 401 con `SIGN_IN_REQUIRED`; Neon Auth caído, 503 con `API_DOWN`.
   3. `normalizeRequest` (`contract.ts`) descarta lo que no está en las listas, recorta la descripción a 500
      caracteres, hasta 3 tonos y la hoja a 300 entradas de 500 caracteres.
   4. Con `GENERATOR=mock` devuelve `mockGenerationStream`. Si no, `apiFetch("/personajes/generar")` con
      `Accept: text/event-stream`, la señal del pedido del navegador y un corte de 90 s.
   5. Si FastAPI respondió error antes de empezar el stream, `apiErrorMessage` lo traduce (`{ error }` con el status
      de la API). Si no, devuelve `res.body` tal cual con `Content-Type: text/event-stream`,
      `Cache-Control: no-cache, no-transform` y `X-Accel-Buffering: no`.
4. **Vista previa.** Cada `partial` trae una instantánea **entera** (no un delta) del payload. `showPreview` guarda la
   última y la dibuja como mucho una vez por `requestAnimationFrame`: `Character.fromPayload(payload).toSheetValues()`
   y encima lo que ya estaba escrito. Va a la prop `liveValues` de `Dnd2024Sheet`, que reemplaza lo que se ve sin
   remontar la hoja.
5. **Final.** `done` trae `{ payload, catalog }`. `showCharacter` calcula la hoja con `@repo/rules` (pericias, CA, PG,
   ataques), suma los conjuros y dotes elegidos al `catalog` (que solo crece) y remonta la hoja con `load`.
6. **Error.** Con `error`, o si el payload final no se puede leer, la hoja vuelve a como estaba (`before`) y el drawer
   se reabre con el mensaje. Después de cada intento se vuelve a pedir el cupo (`fetchQuota`).
7. **Guardar.** «Guardar» llama a la Server Action `saveCharacter` (`actions.ts`): convierte la hoja al payload
   compacto con `Character.fromSheetValues(sheet, lang, catalog).toJSON()` y hace `POST /personajes` (sin id) o
   `PUT /personajes/{id}` (con id). La primera vez guarda el id devuelto: los siguientes «Guardar» reemplazan.
8. **Personaje guardado.** `characters/[id]/page.tsx` valida que el id sea un UUID (si no, 404 sin preguntarle a la
   API), pide en paralelo `getSavedCharacter` y `getSimilarCharacters` (`lib/library.ts`), calcula la hoja **en el
   servidor** y le pasa a `Characters` los valores listos más el `catalog` (para que guardar conserve los ids).
   Sin sesión redirige a `/ingresar`; si no existe, 404; si la API no responde, un aviso con «Reintentar».

### Piezas de la página

| Pieza | Qué hace |
| --- | --- |
| `page.tsx` | Server Component. Lee la sesión (`getSessionUser().catch(() => null)`: si Neon Auth no responde, se trata como sin sesión) y monta `Characters` con `initialOpen`, `dict`, `cardsDict`, `siteName` y `signedIn` |
| `characters.tsx` | Componente de cliente con todo el estado: la hoja (`Dnd2024Sheet` de `@repo/character-sheet`), el drawer, la vista previa, guardar, el buscador de catálogo («+ Crear» abre `CardDialog`; sin sesión invita a ingresar) y el retrato. Importa `@repo/rules` para calcular la hoja en el navegador |
| Props de `Characters` | `cardsDict`: textos de las tarjetas de conjuros y dotes del modal «+ Crear». `siteName`: la marca de agua del retrato impreso. `signedIn`: muestra el formulario o el link para ingresar. `saved`: el personaje abierto desde `/personajes/{id}` |
| `contract.ts` | Contrato: listas de opciones (ids en inglés), `CharacterRequest`, `GeneratedCharacter`, `GenerationWireEvent` (lo que viaja) y `GenerationEvent` (lo ya leído), `normalizeRequest`, `filledValues`, `isBlankSheet`, `isExtended` |
| `stream.ts` | Lee el SSE en el cliente y devuelve eventos tipados; siempre termina en `done` o `error`, salvo que se corte con la señal |
| `generate.ts` | `"use server"` solo con `fetchQuota()` (planillas que quedan hoy). Generar **ya no** es una Server Action |
| `actions.ts` | Server Action `saveCharacter` |
| `api-errors.ts` | Mensajes traducidos según la respuesta de FastAPI: 401, 429 de cupo diario (`daily_limit_reached`) y de retratos (`monthly_portrait_limit_reached`), 502 `generation_failed`, 5xx |
| `mock.ts` | `generateCharacterMock`: generador falso, determinístico por entrada + semilla, con el tesoro de las mismas tablas (`rollLoot`) |
| `mock-stream.ts` | `mockGenerationStream`: cuenta el mock como la API (etapas, instantáneas que crecen en el orden de `LLM_ORDER`, `done`) |
| `ability-methods-dialog.tsx` | «¿Cómo funciona?» del drawer: los tres métodos (`standard`, `heroic`, `points`) con rango, cuándo usarlo y la tabla de costos de la compra de puntos |
| `point-buy-dialog.tsx` | `PointBuy`: el rótulo «Compra de puntos · 27/27» arriba de los atributos y el editor con − y +, siempre de 8 a 15 y sin pasarse de 27. Si alguien escribió a mano y ya no cumple, dice «modificada». En solo lectura (link compartido, o mientras genera) no abre el editor |
| `character-portrait.tsx` | El aviso de retrato y el botón «Ilustrar personaje» (ver [Retratos](../architecture/flow-portrait.md)) |
| `similar-characters.tsx` | «Personajes parecidos» debajo de un personaje guardado: los míos se abren en su hoja, los publicados por otros en su link compartido. Sin sugerencias no se muestra (ver [Personajes parecidos](../architecture/flow-similar-characters.md)) |
| `[id]/page.tsx` | Personaje guardado: hoja calculada en el servidor, `robots: { index: false }` |
| `layout.tsx` | Reexporta el layout de `/sheet` (tipografía y `--sheet-pt`) |
| `_compendium/sheet-portrait.tsx` | `SheetPortrait`: el retrato dentro de la hoja (página 3) y un visor que acerca al doble sobre el punto tocado |

## Por qué así

### La generación es un Route Handler, no una Server Action

- **Por qué:** una Server Action devuelve **un solo valor al final**. La hoja tiene que llenarse mientras el modelo
  escribe, así que hace falta un `Response` con un body que se lee de a pedazos. El Route Handler pasa el stream de
  FastAPI sin tocarlo, y la URL de la API y el JWT se quedan en el servidor igual que con `apiFetch`.
- **Qué se descartó:** la Server Action `generateCharacter` que esperaba la respuesta entera (antes de `7e215b3`), y
  que el navegador hable directo con FastAPI (expondría `API_URL` y el JWT).
- **Consecuencia o costo:** el Route Handler no trae la defensa CSRF de las Server Actions y tuvo que sumarla a mano
  (`isSameOriginJson`). `generate.ts` quedó solo para `fetchQuota`, con un comentario que explica el cambio.

### Chequear la sesión antes de llamar a la API

- **Por qué:** generar gasta tokens y la API lleva un cupo diario por usuario. Sin token, la ruta corta en 401 sin
  llegar a FastAPI. El chequeo va **antes** de mirar `GENERATOR`.
- **Qué se descartó:** dejar que la API responda 401 como en el resto de `apiFetch`.
- **Consecuencia o costo:** el mock también pide sesión. Playwright la consigue con `auth.setup.ts`.

### Instantáneas enteras y una por cuadro

- **Por qué:** la API manda el payload entero en cada `partial` (sin validar), así el cliente no tiene que aplicar
  deltas ni guardar estado del stream: `Character.fromPayload` tolera lo que falta. Llegan más pedazos que cuadros,
  así que `showPreview` se queda con el último y dibuja con `requestAnimationFrame`.
- **Qué se descartó:** deltas JSON y redibujar en cada evento.
- **Consecuencia o costo:** cada instantánea pesa más que un delta; a cambio, perder una no rompe nada.

### Lo escrito siempre gana

- **Por qué:** lo que el usuario ya cargó viaja en `sheet` para que el modelo lo respete, y además se vuelve a poner
  encima de cada vista previa y del resultado (`{ ...toSheetValues(), ...filled }`). Si el modelo lo cambiara, no se
  vería.
- **Qué se descartó:** confiar solo en el prompt.
- **Consecuencia o costo:** mientras genera, la hoja es de solo lectura (`readOnly={generating}`): lo que llega del
  generador pisaría lo que se escriba en ese momento.

### Generar sobre un personaje abierto lo modifica

- **Por qué:** como lo escrito gana, generar con la hoja llena completa o retoca ese mismo personaje, no inventa otro.
  Por eso `showCharacter` llama a `show`, que remonta la hoja pero **conserva `savedId`**: el retrato sigue en la hoja
  y «Guardar» hace `PUT` sobre el mismo personaje. El único camino a otro personaje es «Hoja en blanco»
  (`startBlank`), que además borra el id.
- **Qué se descartó:** tratar cada resultado del generador como un personaje nuevo. Así era hasta el 2026-12-14
  (`load()` ponía `savedId` en null). Pedir una modificación con IA escondía el retrato, volvía a mostrar «guardá
  para ilustrarlo», y el siguiente «Guardar» creaba un duplicado sin retrato.
- **Consecuencia o costo:** el retrato no se vuelve a dibujar solo. Si la modificación cambia el aspecto (la especie,
  la clase), la lámina queda como estaba.

### Cortar el stream cuando el usuario se va

- **Por qué:** el Route Handler pasa `request.signal` a `apiFetch`. Si se cierra la pestaña o se cambia de página
  (`characters.tsx` aborta su `AbortController` al desmontar), se corta el pedido y la API deja de llamar al modelo.
- **Qué se descartó:** dejar terminar la generación en segundo plano.
- **Consecuencia o costo:** una desconexión no reembolsa el cupo (lo decide la API).

### El corte de la web es más largo que el de la API

- **Por qué:** `GENERATION_TIMEOUT_MS` es 90 s y el presupuesto de la API es 80 s. Si el modelo tarda, corta FastAPI,
  avisa con un evento y devuelve la planilla, en vez de que la web corte a ciegas.
- **Qué se descartó:** el timeout por defecto de `apiFetch` (15 s).
- **Consecuencia o costo:** si se baja este número por debajo del de la API, el usuario ve «API caída» en vez del
  mensaje de la API.

### El mock imita el stream, no solo el resultado

- **Por qué:** con `GENERATOR=mock`, `mock-stream.ts` manda etapas, textos que crecen de a cuatro pedazos y
  `done`, en el mismo orden de escritura que la API (`WRITE_ORDER`, copia de `LLM_ORDER` en
  `apps/api/agents/character.py`). Así Playwright y el desarrollo prueban la hoja llenándose sin gastar cupo ni
  tokens.
- **Qué se descartó:** que el mock devuelva el JSON entero de una.
- **Consecuencia o costo:** `WRITE_ORDER` y `LIVE_TEXT` están duplicados con la API; si cambian allá, el mock se
  desfasa (los tests no lo detectan).

### La hoja del personaje guardado se calcula en el servidor

- **Por qué:** la base guarda solo el payload compacto de decisiones. `[id]/page.tsx` lo expande con
  `Character.fromPayload(payload).toSheetValues({ catalog, locale })` en el servidor; el navegador recibe valores
  listos. El `catalog` viaja también al cliente para que, al guardar, los nombres de conjuros y dotes vuelvan a ser
  ids.
- **Qué se descartó:** mandar el payload y calcular en el cliente al montar.
- **Consecuencia o costo:** `@repo/rules` corre en los dos lados (el cliente lo necesita igual para la vista previa y
  para `recompute`).

### Convertir la hoja a payload en la Server Action

- **Por qué:** `saveCharacter` hace `Character.fromSheetValues(...).toJSON()` en el servidor de Next, y la API valida
  el payload contra el JSON Schema. Pasar esa conversión a la API (`POST /personajes/hoja`) depende de un motor de
  reglas en Python que no existe (specs [characters-web-api](../specs/characters-web-api.md) y
  [rules-engine-python](../specs/rules-engine-python.md)); el comentario de `actions.ts` ya no lo menciona.
- **Qué se descartó:** mandar los valores de la hoja crudos a la API.
- **Consecuencia o costo:** el `catalog` llega desde el navegador; en el peor caso el dueño se asigna otra tarjeta de
  la base a su propio personaje, y el schema de la API igual valida.

### El retrato va `unoptimized`

- **Por qué:** la imagen la sirve un Route Handler de la web que pide la sesión del visitante (o el token del link
  compartido). El optimizador de imágenes de Next la pediría **sin** las cookies del visitante. La API ya la guarda en
  WebP y al tamaño final.
- **Qué se descartó:** `next/image` optimizado.
- **Consecuencia o costo:** sin `srcset` ni redimensionado automático. Lo mismo vale para los bustos de la biblioteca
  y de los personajes parecidos.

## Qué se hizo

- `aa8001a`: guardar personajes desde `/personajes`.
- `26aaf53` (#11) y `f4f535f` (#12): sesión, `[id]/page.tsx` y el catálogo de nombres para conjuros y dotes.
- `e16bf3c` (#15): generador real contra FastAPI, conjuros y dotes por id, cupo visible.
- `7e215b3` (#18): la hoja se llena en vivo. Route Handler, `stream.ts`, `mock-stream.ts` y `liveValues`.
- `ea438eb` (#19): nivel de equipo, largo de la historia y tesoro.
- `ab95e76`: métodos de puntajes (`ability-methods-dialog.tsx`, `point-buy-dialog.tsx`), personajes parecidos y el
  visor del retrato (`sheet-portrait.tsx`).

## Trampas

- **No volver a una Server Action para generar**: se pierde el streaming.
- **Nada que comprima en el camino:** `no-transform` y `X-Accel-Buffering: no` existen porque comprimir junta los
  pedazos y se pierde el streaming.
- **El evento `error` de la API está en español y es para el log:** `stream.ts` muestra `GENERATION_FAILED` en el
  idioma de la página.
- **`contract.ts` es el contrato con la API:** cambiar una lista de opciones sin cambiar `apps/api` hace que la API
  rechace el pedido (o al revés).
- **`api-errors.ts` no lleva `"use server"`:** un archivo de Server Actions solo puede exportar funciones async, y este
  exporta constantes que también usa el cliente.
- **El ritmo de `mockGenerationStream`** importa: el test «the sheet fills in live» espera ver el nombre escrito y la
  hoja en solo lectura mientras todavía se muestra «Escribiendo el personaje…». Si el mock mandara todo de una, ese
  test fallaría.
- Lo protegen, con `GENERATOR=mock`: `characters.spec.ts` (generar, en vivo, conservar lo escrito, clase desde la
  descripción, tonos, inglés, niveles de equipo y página 3), `characters-blank.spec.ts`, `characters-save.spec.ts`
  (POST y después PUT, también después de generar encima), `ability-scores.spec.ts` y `similar-characters.spec.ts`. Ver [Tests de la web](./testing.md).

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/characters/page.tsx` | Página `/personajes` |
| `apps/web/app/[lang]/characters/characters.tsx` | Hoja, drawer, vista previa, guardar, catálogo, retrato |
| `apps/web/app/[lang]/characters/contract.ts` | Contrato del pedido y de los eventos |
| `apps/web/app/[lang]/characters/stream.ts` | Cliente SSE |
| `apps/web/app/api/characters/generate/route.ts` | Route Handler que pasa el stream de FastAPI (o el del mock) |
| `apps/web/app/[lang]/characters/generate.ts` | `fetchQuota` |
| `apps/web/app/[lang]/characters/actions.ts` | `saveCharacter` |
| `apps/web/app/[lang]/characters/api-errors.ts` | Mensajes de error traducidos |
| `apps/web/app/[lang]/characters/mock.ts` | Generador falso |
| `apps/web/app/[lang]/characters/mock-stream.ts` | Stream falso con el formato de la API |
| `apps/web/app/[lang]/characters/fonts.ts` | Letra manuscrita del drawer |
| `apps/web/app/[lang]/characters/ability-methods-dialog.tsx` | Guía de métodos de puntajes |
| `apps/web/app/[lang]/characters/point-buy-dialog.tsx` | Rótulo y editor de compra de puntos |
| `apps/web/app/[lang]/characters/character-portrait.tsx` | Aviso y botón de retrato |
| `apps/web/app/[lang]/characters/similar-characters.tsx` | Tira de personajes parecidos |
| `apps/web/app/[lang]/characters/[id]/page.tsx` | Personaje guardado |
| `apps/web/app/[lang]/_compendium/sheet-portrait.tsx` | Retrato en la hoja y visor con zoom |
| `apps/web/lib/library.ts` | `getSavedCharacter`, `getSimilarCharacters` |
