---
title: Biblioteca y links compartidos (web)
sidebar_label: Biblioteca y compartir
sidebar_position: 6
description: La biblioteca privada de cada usuario, las acciones de compartir, publicar y borrar, y la hoja pública de un link compartido.
---

## Qué es y para qué

La **biblioteca** (`/es/biblioteca`) lista todo lo que guardó el usuario: personajes y tarjetas (conjuros, dotes,
entradas del herbolario y objetos de la Forja). Desde ahí se abre, se comparte por link, se publica y se borra. Un
**link compartido** (`/es/compartido/{token}`; en inglés `/en/shared/{token}`) muestra la hoja de un personaje en solo lectura a cualquiera, sin
cuenta. La vista de punta a punta, con la API, está en
[Biblioteca y links compartidos](../architecture/flow-library-and-sharing.md).

## Cómo se usa

- **Biblioteca:** el link «Biblioteca» de la cabecera aparece **solo con sesión** (`signedInOnly: true` en
  `_compendium/frame.tsx`, filtrado por `nav-links.tsx`). Sin sesión, entrar a `/es/biblioteca` redirige a
  `/es/ingresar`.
- **Ver más:** se muestran de a 24; «Ver más» suma otra tanda con `?n=48`, hasta 96.
- **Acciones de cada tarjeta** (`item-actions.tsx`): Abrir, Compartir (o «Copiar link» si ya estaba compartido),
  Dejar de compartir, Publicar / Despublicar (solo personajes) y Eliminar (con confirmación).
- **Link compartido:** `https://<sitio>/es/compartido/AbC123xyz`. Lo arma el navegador con su propio origen y lo
  copia al portapapeles; si no hay permiso, queda a la vista en un campo de solo lectura.

## El flujo paso a paso

```mermaid
sequenceDiagram
    autonumber
    participant U as ItemActions (cliente)
    participant SA as library/actions.ts
    participant F as FastAPI
    participant V as Visitante sin cuenta
    participant P as shared/[token]/page.tsx

    U->>SA: shareItem("character", id, locale)
    SA->>F: POST /personajes/{id}/compartir (Bearer)
    F-->>SA: { share_token }
    SA->>SA: refresh()
    SA-->>U: { ok, token }
    U->>U: arma la URL con window.location.origin y la copia
    V->>P: GET /es/compartido/{token}
    P->>F: GET /compartidos/{token}?locale=es (anonymous)
    F-->>P: { kind, title, payload, catalog, portrait }
    P-->>V: hoja calculada en el servidor, solo lectura, noindex
```

1. **Listar.** `library/page.tsx` → `LibraryPage` pide `listLibrary(shown + 1)` (`lib/library.ts`,
   `GET /biblioteca?limit=…`). Pide una de más para saber si hay otra tanda. Con `reason: "signed-out"` redirige a
   `/ingresar`; con `unavailable` muestra «El compendio está despertando…» y «Reintentar».
2. **Cada tarjeta.** `ItemCard` arma la línea de descripción (`describeItem`; para personajes,
   `describeCharacter` de `describe.ts`: «Enana · Guerrera, nivel 3»), el link para abrir (`itemHref`: el personaje en
   `/personajes/{id}`, una tarjeta en su tomo con `?ver=<kind>-<id>`, un objeto de la Forja en la pestaña de su
   categoría) y, si el personaje tiene retrato listo, el busto en lugar del ícono.
3. **Acción.** `item-actions.tsx` → `ItemActions` llama a una Server Action de `library/actions.ts` dentro de una
   transición. Todas pasan por `call(kind, id, method, suffix, locale)`, que arma la ruta con `KIND_ROUTES[kind].api`
   y llama a `apiFetch`:

   | Acción | Server Action | Pedido a la API |
   | --- | --- | --- |
   | Compartir | `shareItem` | `POST {api}/{id}/compartir` → `{ share_token }` (el que había, o uno nuevo) |
   | Dejar de compartir | `unshareItem` | `DELETE {api}/{id}/compartir` |
   | Publicar | `publishItem` | `POST {api}/{id}/publicar` (crea el link si no había) |
   | Despublicar | `unpublishItem` | `DELETE {api}/{id}/publicar` (el link sigue andando) |
   | Eliminar | `deleteItem` | `DELETE {api}/{id}` |

4. **Refrescar.** Si la API respondió bien, la acción llama a `refresh()` (`next/cache`) y la lista se vuelve a leer en
   el servidor. Si falló, devuelve el mensaje traducido por `apiErrorMessage` y la tarjeta lo muestra en su
   `role="status"`.
5. **Abrir el link.** `shared/[token]/page.tsx` → `SharedPage` pide `getSharedItem(token, locale)`, que llama a
   `GET /compartidos/{token}?locale=…` con `anonymous: true`. Con la respuesta calcula la hoja en el servidor
   (`Character.fromPayload(payload).toSheetValues({ catalog, locale })`) y se la pasa a `SharedSheet`.
6. **Hoja compartida.** `shared-sheet.tsx` → `SharedSheet` monta `Dnd2024Sheet` con `readOnly`. «Ver» en una fila de
   conjuros abre la tarjeta entera con `readSharedSpell(token, id)` (`GET /compartidos/{token}/conjuros/{id}`): por eso
   también se ven las tarjetas privadas del dueño que usa el personaje. Si se armó con compra de puntos, muestra el
   rótulo de `PointBuy` en solo lectura.
7. **Retrato.** Si el retrato está listo, la página lo pone en la hoja con `SheetPortrait` y la URL
   `sharedPortraitUrl(token)`, que sirve `app/api/shared/[token]/portrait/route.ts` sin sesión. Quien visita no puede
   pedir uno.
8. **Link muerto.** Si el dueño dejó de compartir o borró el personaje, la API da 404 y la página también. Si la API no
   responde, muestra el aviso con «Reintentar».

## Por qué así

### `refresh()` y el estado sale de la base

- **Por qué:** «Compartido» y «Publicado» se leen de la base en cada render. Después de cada acción, `refresh()`
  vuelve a correr el trabajo dinámico de la ruta, así la tarjeta muestra lo que de verdad quedó guardado. `refresh`
  solo se puede llamar desde una Server Action, que es justo donde está.
- **Qué se descartó:** estado optimista en el cliente (`useOptimistic`) o llevar `shared`/`published` en el estado del
  componente.
- **Consecuencia o costo:** cada acción hace un viaje más para releer la lista; mientras tanto el botón muestra
  «Un momento…».

### La URL del link la arma el navegador

- **Por qué:** la API devuelve solo el `share_token`. `ItemActions` arma
  `${window.location.origin}${href(locale, "/shared/" + token)}`, así el link sirve igual en local, en una preview
  y en producción, y sale con la ruta traducida del idioma de la página.
- **Qué se descartó:** que la API conozca el dominio de la web.
- **Consecuencia o costo:** el link copiado lleva el idioma de quien compartió (`/es/compartido/…`).

### El link compartido es anónimo de verdad

- **Por qué:** `getSharedItem` y la ruta del retrato compartido usan `apiFetch(..., { anonymous: true })`: no piden el
  JWT, así la página anda aunque Neon Auth esté caído y no depende de quién la abre.
- **Qué se descartó:** usar la sesión del visitante si la tuviera.
- **Consecuencia o costo:** la página trata `signed-out` como inexistente (no debería pasar). La lectura de una
  tarjeta de conjuro desde la hoja compartida (`readSharedSpell`) **sí** pasa por `apiFetch` sin `anonymous`: si el
  visitante tiene cookie y Neon Auth no responde, «Ver» no abre la tarjeta.

### Privado y no indexado

- **Por qué:** la biblioteca es de cada usuario y un link compartido es «no listado».
  `library/page.tsx` exporta `robots: { index: false }` y `shared/[token]/page.tsx`
  `robots: { index: false, follow: false }`. El personaje guardado (`/personajes/{id}`) también es `noindex`.
- **Qué se descartó:** indexar los links compartidos como contenido público.
- **Consecuencia o costo:** para que alguien llegue a un personaje ajeno hace falta el link, o que el dueño lo
  publique (aparece en los «personajes parecidos» de otros).

### Compartir y publicar son dos cosas

- **Por qué:** compartir da un link a quien uno elija; publicar además hace que el personaje aparezca en los
  «personajes parecidos» de otros usuarios, que lo abren por ese mismo link. Publicar crea el link si no había;
  despublicar lo deja andando; dejar de compartir borra el link **y** despublica (lo hace la API en
  `characters/routes.py`).
- **Qué se descartó:** un solo interruptor «público».
- **Consecuencia o costo:** la tarjeta muestra «Publicado» o «Compartido» según los dos campos. Las tarjetas sueltas
  no se comparten por link (`shareable` solo para personajes) y se publican desde su tomo.

### `cache()` para la metadata y la página

- **Por qué:** `generateMetadata` y la página piden lo mismo en un render. `getSharedItem` y `getSavedCharacter` están
  envueltas en `cache` de React, así el pedido sale una vez si se llama con los mismos argumentos.
- **Qué se descartó:** pasar el resultado de una a la otra (Next no lo permite).
- **Consecuencia o costo:** hay que llamarlas con exactamente los mismos argumentos (`token`, `locale`).

### `read()` traduce los status a razones

- **Por qué:** `lib/library.ts` → `read<T>` convierte la respuesta en `{ ok: true, data }` o
  `{ ok: false, reason }` con `signed-out` (401), `not-found` (404 y 422: un id o token mal formado es lo mismo que uno
  que no existe) o `unavailable` (la API o Neon Auth no respondieron, u otro error). Cada página decide qué mostrar
  con esas tres razones.
- **Qué se descartó:** que cada página mire status HTTP.
- **Consecuencia o costo:** un 500 de la API se ve igual que la API caída.

## Qué se hizo

- `26aaf53` (#11): links para compartir en la API (`share_token`), `/biblioteca` y `/compartidos/{token}`.
- `f4f535f` (#12): la biblioteca, el personaje guardado y la hoja compartida en la web, con nombres de conjuros y dotes.
- `3650798` (#14), `c8d2ce9` y `9824b29`: las tarjetas (conjuros, dotes, herbolario, Forja) entran a la biblioteca.
- `3a73b4e`: retrato en la biblioteca y en el link compartido.
- `ab95e76`: publicar y despublicar, `describe.ts` compartido con los personajes parecidos y «Biblioteca» solo con
  sesión.

## Trampas

- **`KIND_ROUTES`** (`lib/library.ts`) es la tabla tipo → ruta de la API y página. Un tipo nuevo de tarjeta sin
  entrada ahí no se puede abrir ni borrar desde la biblioteca (y `CardDetailsMap` no compila).
- **No sacar `anonymous: true`** de `getSharedItem` ni de la ruta del retrato compartido: la página dependería de Neon
  Auth.
- **No mover la segunda capa de `[lang]`:** la ruta es `shared/[token]`, un segmento dinámico en el segundo nivel. Un
  dinámico en el primer nivel de `[lang]` rompe la precarga de las URLs traducidas.
- **`shared/[token]/layout.tsx` reexporta el layout de `/sheet`:** sin él la hoja no tiene `--sheet-pt` y nada de lo
  que se mide en pt toma tamaño.
- Lo protegen `e2e/library.spec.ts` (link en la cabecera con sesión; guardar → biblioteca → abrir y editar →
  compartir → link de solo lectura en otro contexto → dejar de compartir → borrar; sin sesión pide ingresar),
  `e2e/similar-characters.spec.ts` (publicar y despublicar desde la biblioteca) y `e2e/cards.spec.ts` (la hoja
  compartida abre la tarjeta del dueño sin sesión). Ver [Tests de la web](./testing.md).

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/web/app/[lang]/library/page.tsx` | La biblioteca: lista paginada, descripción, link y busto de cada tarjeta |
| `apps/web/app/[lang]/library/actions.ts` | Server Actions `shareItem`, `unshareItem`, `publishItem`, `unpublishItem`, `deleteItem` |
| `apps/web/app/[lang]/library/item-actions.tsx` | Botones de cada tarjeta, confirmación de borrado, copiar el link |
| `apps/web/app/[lang]/library/describe.ts` | `describeCharacter`: «Especie · Clase, nivel N» en el idioma de la página |
| `apps/web/lib/library.ts` | Tipos de las respuestas, `KIND_ROUTES`, `read`, `listLibrary`, `getSharedItem`, `getSavedCharacter`, `getSimilarCharacters` |
| `apps/web/app/[lang]/shared/[token]/page.tsx` | Página pública del link: hoja calculada en el servidor, noindex |
| `apps/web/app/[lang]/shared/[token]/layout.tsx` | Reexporta el layout de `/sheet` |
| `apps/web/app/[lang]/shared/[token]/shared-sheet.tsx` | Hoja de solo lectura, «Ver» de conjuros por el token |
| `apps/web/app/api/shared/[token]/portrait/route.ts` | Retrato del link compartido, sin sesión |
| `apps/web/app/[lang]/_compendium/nav-links.tsx` | Oculta «Biblioteca» sin sesión |
