---
title: Retratos (portraits/)
sidebar_label: Retratos
sidebar_position: 6
description: «Ilustrar personaje» con Replicate flux-schnell, la máquina de estados de character_portraits, el cupo mensual, el almacenamiento privado y las rutas /personajes/{id}/retrato.
---

`apps/api/portraits/` dibuja el retrato de un personaje **ya guardado**. Es opcional, lo pide solo el dueño con
«Ilustrar personaje» y se genera una sola vez por personaje (sin ediciones ni variantes). Crear, generar o guardar una
ficha no llama nunca al modelo de imágenes.

El modelo es `black-forest-labs/flux-schnell` en Replicate. Solo la API habla con Replicate: el token no sale del
backend.

## Archivos

| Archivo | Qué tiene |
| --- | --- |
| `portraits/models.py` | Tablas `character_portraits` y `portrait_usage`; modelos de lectura `PortraitRead`, `PortraitQuota`, `PortraitState` |
| `portraits/style.py` | Modelo, parámetros de Replicate y las frases fijas de encuadre y estilo. **Es lo único que toca un cambio de estilo o un LoRA** |
| `portraits/prompt.py` | `build_prompt`: función pura que arma el prompt desde el payload guardado |
| `portraits/translation.py` | `translate_look`: pasa el aspecto (`look`) al inglés con una llamada corta al LLM; si falla, deja el original |
| `portraits/provider.py` | `PortraitProvider` (protocolo), `ReplicateProvider` y `MockProvider` (una imagen fija, sin red) |
| `portraits/storage.py` | `PortraitStorage` (protocolo), `BlobStorage` (Vercel Blob privado) y `LocalStorage` (una carpeta, para desarrollo) |
| `portraits/quota.py` | Cupo mensual: `reserve_portrait`, `release_portrait`, `quota_for` |
| `portraits/service.py` | La máquina de estados: `start`, `reconcile`, `fail` |
| `portraits/deps.py` | `get_provider` y `get_storage`, las dependencias que los tests pisan |
| `portraits/routes.py` | Las cuatro rutas |

## Rutas

| Método | Ruta | Sesión | Qué hace |
| --- | --- | --- | --- |
| `POST` | `/personajes/{id}/retrato` | Dueño | Pide el retrato. Reserva 1 del cupo, crea la predicción y espera hasta ~12 s. Devuelve `PortraitState` |
| `GET` | `/personajes/{id}/retrato/estado` | Dueño | `PortraitState`. **Hace avanzar la generación**: consulta la predicción y, si terminó, guarda la imagen |
| `GET` | `/personajes/{id}/retrato` | Dueño | Los bytes (`image/webp`). `Cache-Control: private, max-age=31536000, immutable` |
| `GET` | `/compartidos/{token}/retrato` | No | Los bytes, para quien tiene el link. `Cache-Control: private, no-cache` + `ETag`; 404 si se dejó de compartir |

`PortraitState` es `{ portrait: { status, version, error_code } | null, quota: { limit, used, remaining, resets_at } }`.

Errores propios del `POST`:

- **503** si falta `REPLICATE_API_TOKEN` o el almacenamiento no está configurado. Sale **antes** de reservar cupo.
- **429** con `detail.code = "monthly_portrait_limit_reached"`, `limit` y `resets_at`, sin llamar al proveedor.
- **404** si el personaje no existe o es de otro usuario (igual que el resto de `/personajes`).

El estado del retrato viaja también en `GET /personajes/{id}` (`portrait`), en `GET /biblioteca` (por ítem) y en
`GET /compartidos/{token}` (solo si está listo). `GET /cuenta` suma `monthly_portrait_limit`, `portraits_used`,
`portraits_remaining` y `portraits_reset_at`.

## Estados

Una fila por personaje en `character_portraits` (la clave primaria es `character_id`, y hace de candado):

```
(sin fila) ──POST──▶ pending ──id de predicción──▶ processing ──imagen guardada──▶ ready
                        │                              │
                        └──────────── failed ◀─────────┘      failed ──POST──▶ pending (attempt + 1)
```

1. **Reclamo y reserva, en una transacción.** Un `INSERT … ON CONFLICT (character_id) DO UPDATE … WHERE status = 'failed'`
   reclama el retrato; si devuelve fila, se reserva el cupo con el mismo patrón atómico que `consume_generation`. Sin
   cupo, `rollback()` y 429. Si el reclamo no devuelve fila, ya hay una generación: se responde su estado. Doble clic,
   dos pestañas o recargar caen en la misma fila: **un cobro, una predicción**.
2. **Crear la predicción** sin `Prefer: wait`, para que el id vuelva enseguida, y guardarlo (`processing`) antes de
   esperar nada. Si el pedido se corta, el siguiente retoma **ese** id en vez de crear otra predicción.
3. **Reconciliar** (`reconcile`): consulta `GET /v1/predictions/{id}`; si terminó, descarga la salida, la guarda en
   `portraits/{character_id}/{prediction_id}.webp` y pasa a `ready`. Si la descarga falla, la fila queda en
   `processing` y la próxima lectura vuelve a bajar **la misma salida**.
4. **Falla definitiva** (`fail`): la predicción falló o se canceló, lleva más de 10 minutos, la descarga sigue fallando
   a los 55 minutos, o quedó `pending` sin id más de 120 s. Un solo `UPDATE … WHERE status IN ('pending','processing')
   … RETURNING` marca `failed` y, solo si devolvió fila, libera la reserva. **Se libera una vez**, aunque dos lecturas
   lleguen juntas. Después se puede pedir de nuevo.

Las funciones de Vercel no siguen corriendo después de responder: por eso el progreso vive en la fila y avanza con
cada lectura de estado, no en una tarea de fondo.

`error_code` puede ser `content_rejected` (el filtro de Replicate), `generation_failed`, `canceled`, `provider_error`,
`provider_timeout`, `start_timeout` o `download_failed`.

## Cupo

- **100 retratos por cuenta por mes calendario (UTC)**, en `portrait_usage` (`user_id`, `period`). Es independiente
  del cupo diario de planillas y no hay cobro.
- `MONTHLY_PORTRAITS` lo cambia sin migración.
- **Tope de devoluciones** (`MONTHLY_PORTRAIT_REFUNDS`, 10 por mes): una falla devuelve el retrato al cupo, pero no más
  de 10 veces por mes. Sin el tope, una descripción que dispare siempre el filtro de contenido permitiría reintentar
  sin fin.

## Prompt

Se arma en `build_prompt` con la **ficha guardada**, en este orden: sujeto y aspecto, equipo, encuadre, estilo.

- **Sujeto y aspecto.** Si el payload trae `portrait` (la descripción visual en inglés que escribe el generador, con
  `{gender}`, `{species}` y `{class}`), se resuelve con la ficha de ahora y se usa tal cual. Si no (fichas viejas):
  `a {species} {class}` con los ids, más `look` traducido al inglés cuando la ficha no está en inglés.
- **Equipo visible.** Armadura, escudo y hasta dos armas; los objetos de la Forja se resuelven por id en inglés.
- **Fuera siempre:** `story`, `chronicle`, `bg`, `align`, rasgos, notas y cualquier secreto del máster. El trasfondo
  privado no llega al proveedor.
- **Encuadre y estilo** son frases fijas de `style.py`: cuerpo entero, una sola figura, fondo liso marfil, línea limpia
  y sombreado plano. `flux-schnell` no acepta imágenes de entrada, así que el estilo va solo por texto. Las láminas de
  referencia de las que salió están en `docs/art/portrait-reference/`.

Parámetros de Replicate: `aspect_ratio "2:3"`, `megapixels "1"`, `num_outputs 1`, `num_inference_steps 4`,
`output_format "webp"`, `output_quality 85`.

## Almacenamiento y visibilidad

- La imagen se guarda en **Vercel Blob privado** y la sirve la API: no hay URL pública del archivo.
- La ruta del dueño va versionada (`?v=attempt` en la web) y se cachea para siempre. La compartida revisa el
  `share_token` **en cada pedido**: dejar de compartir corta el acceso al instante.
- Borrar el personaje borra la fila (`ON DELETE CASCADE`) y el archivo.
- Ficha, biblioteca, link compartido e impresión usan el mismo archivo; ninguno vuelve a generar.

## Configuración

| Variable | Para qué |
| --- | --- |
| `REPLICATE_API_TOKEN` | Token de Replicate. Sin él, pedir un retrato responde 503 |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob fuera de Vercel. En Vercel alcanza con conectar el store al proyecto (`BLOB_STORE_ID` + OIDC) |
| `PORTRAIT_STORAGE_DIR` | Desarrollo: guarda en una carpeta local (por ejemplo `.portraits`) en vez de Blob |
| `PORTRAITS_BACKEND` | `replicate` (por defecto) o `mock`: una imagen fija, sin red ni gasto. `/health` informa cuál está activo |
| `MONTHLY_PORTRAITS` | Cupo mensual (100) |
| `MONTHLY_PORTRAIT_REFUNDS` | Tope mensual de devoluciones (10) |

## Tests

`tests/test_portraits.py` usa un proveedor y un almacenamiento falsos (un fixture `autouse` los pisa siempre): ningún
test llama a Replicate. Cubre, entre otros: cero llamadas de imagen al crear una ficha, dos pedidos simultáneos que
dan una sola generación, cuenta sin cupo, ficha vieja, retomar por id de predicción, reintento de descarga, falla
liberada una sola vez y link compartido.

En la web, `e2e/portrait.spec.ts` recorre el flujo completo y **se saltea** salvo que la API esté levantada con
`PORTRAITS_BACKEND=mock`.

## Trampas

- **Previews contra producción.** Las previews de la web llaman a la API de producción: ilustrar desde una preview
  gasta saldo y cupo reales.
- **Predicción huérfana.** Si la función muere entre crear la predicción y guardar su id, esa imagen se pierde y la
  reserva se libera a los 120 s. Replicate no ofrece clave de idempotencia.
- **El retrato no se actualiza solo.** Se dibuja con la ficha guardada en ese momento; editarla después no lo regenera.
- **Las miniaturas cargan la imagen completa.** No hay redimensionado en el servidor.
