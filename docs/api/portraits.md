---
title: Retratos (portraits/)
sidebar_label: Retratos
sidebar_position: 6
description: «Ilustrar personaje» con MAI-Image-2.7-Flash (Microsoft Foundry), el grafo de nodos de LangGraph que arma el retrato desde la planilla, el estado en character_portraits, el cupo mensual y las rutas /personajes/{id}/retrato.
---

`apps/api/portraits/` dibuja el retrato de un personaje **ya guardado**. Es opcional, lo pide solo el dueño con
«Ilustrar personaje» y se genera una sola vez por personaje (sin ediciones ni variantes). Crear, generar o guardar una
ficha no llama nunca al modelo de imágenes.

El modelo es **MAI-Image-2.7-Flash** (Microsoft, en preview), llamado directo a **Microsoft Foundry**. Solo la API
habla con Foundry: la key no sale del backend.

## Archivos

| Archivo | Qué tiene |
| --- | --- |
| `portraits/models.py` | Tablas `character_portraits` y `portrait_usage`; modelos de lectura `PortraitRead`, `PortraitQuota`, `PortraitState` |
| `portraits/style.py` | Modelo, tamaño (832×1248), las frases de encuadre y estilo, la guía para las referencias y la lectura de las láminas |
| `portraits/graph.py` | **El grafo de nodos** (LangGraph) que va de la ficha guardada a la imagen guardada |
| `portraits/prompt.py` | Las piezas del prompt (quién es, cómo se ve, qué lleva) y `compose`, que las junta. Funciones puras |
| `portraits/translation.py` | `translate_look`: pasa el aspecto (`look`) al inglés con una llamada corta al LLM; si falla, deja el original |
| `portraits/provider.py` | `PortraitProvider` (protocolo), `MaiProvider` (HTTP a Foundry) y `MockProvider` (una imagen fija, sin red) |
| `portraits/image.py` | `to_portrait`: la salida del modelo (PNG) a la lámina WebP de 832×1248, sin recortar |
| `portraits/storage.py` | `PortraitStorage` (protocolo), `BlobStorage` (Vercel Blob privado) y `LocalStorage` (una carpeta, para desarrollo) |
| `portraits/quota.py` | Cupo mensual: `reserve_portrait`, `release_portrait`, `quota_for` |
| `portraits/service.py` | El estado de cada retrato: `start`, `reconcile`, `finish`, `fail` |
| `portraits/deps.py` | `get_provider` y `get_storage`, las dependencias que los tests pisan |
| `portraits/routes.py` | Las cuatro rutas |
| `portraits/assets/references/` | Las 4 láminas de referencia de estilo, en JPEG (el endpoint no acepta WebP) |

## El grafo

```text
                    ┌─▶ who ────┐   especie, clase y género
START ─▶ read_sheet ─┼─▶ looks ───┼─▶ compose ─▶ render ─▶ encode ─▶ store ─▶ END
                    └─▶ outfit ──┘   armadura, escudo y armas (la Forja, por id)
```

| Nodo | Lee de la planilla | Escribe |
| --- | --- | --- |
| `read_sheet` | Los objetos de la Forja que la ficha nombra por id (consulta a la base, en inglés) | `forge_names` |
| `who` | `species`, `cls` (la clase inicial), `gender` | `identity`: `A female dwarf fighter` |
| `looks` | `portrait` (descripción en inglés con `{gender}`, `{species}`, `{class}`) o, si no hay, `look` traducido | `description` o `look` |
| `outfit` | `armor`, `shield`, `weapons` (hasta dos) | `gear`: `Wearing chain mail, carrying a battleaxe.` |
| `compose` | — | `prompt`: quién es, cómo se ve, qué lleva, encuadre, estilo y la guía de referencias |
| `render` | — | `image`: la salida de MAI (PNG) |
| `encode` | — | `portrait`: WebP de 832×1248, calidad 85 |
| `store` | — | Guarda el archivo (tres intentos) |

- `who`, `looks` y `outfit` corren **en paralelo** y cada uno escribe solo su clave; `compose` espera a los tres.
- **Fuera siempre:** `story`, `chronicle`, `bg`, `align`, rasgos, el nombre y cualquier secreto del máster. El
  trasfondo privado no llega a Microsoft.
- Un nodo que falla tira `PortraitFailure` con el código que se guarda en `error_code`. El grafo no toca el estado del
  retrato en la base: eso es de `service.py`, que lo corre entre una transición y la otra.
- El grafo se compila una vez por proceso y no guarda estado entre corridas (sin checkpointer).

## MAI-Image-2.7-Flash

- **Con referencias** (por defecto): `POST {MAI_ENDPOINT}/mai/v1/images/edits`, multipart con `model` (el nombre del
  deployment), `prompt` y un `image` por lámina (hasta 5; mandamos 4). El prompt termina con `REFERENCE_GUIDE`, que
  pide copiar el estilo y no a los personajes de las láminas.
- **Sin referencias** (`PORTRAIT_REFERENCES=false`): `POST {MAI_ENDPOINT}/mai/v1/images/generations`, JSON con
  `model`, `prompt`, `width: 832` y `height: 1248`.
- Autenticación con la cabecera `api-key`. La respuesta trae la imagen en `data[0].b64_json`, **siempre en PNG**.
- **Sin confirmar en la documentación de Microsoft** (al 2026-12-08): que el endpoint de edición acepte `width` y
  `height` (se mandan igual), el límite de píxeles exacto del 2.7-Flash y su límite de pedidos por minuto. Por eso
  `to_portrait` encaja cualquier proporción en 2:3 **rellenando** con el color del fondo, sin recortar cabeza ni pies.

Errores de Foundry y su código:

| Respuesta | `error_code` | ¿Cuenta para el tope de devoluciones? |
| --- | --- | --- |
| 400 con «content filter», «policy», «moderation» o «safety» | `content_rejected` | Sí |
| Salida vacía o que no es una imagen | `generation_failed` | Sí |
| 429 | `provider_busy` | No |
| Sin respuesta a tiempo (120 s) | `provider_timeout` | No |
| Otro 4xx o 5xx, sin conexión | `provider_error` | No |
| No se pudo guardar el archivo | `storage_failed` | No |

## Rutas

| Método | Ruta | Sesión | Qué hace |
| --- | --- | --- | --- |
| `POST` | `/personajes/{id}/retrato` | Dueño | Reserva 1 del cupo, **dibuja en el mismo pedido** y devuelve `PortraitState` |
| `GET` | `/personajes/{id}/retrato/estado` | Dueño | `PortraitState`. Si hay una generación abandonada, la da por fallida y devuelve la reserva |
| `GET` | `/personajes/{id}/retrato` | Dueño | Los bytes (`image/webp`). `Cache-Control: private, max-age=31536000, immutable` |
| `GET` | `/personajes/{id}/retrato/busto` | Dueño | El busto: un cuadrado de 256 px (`image/webp`) recortado de la lámina sobre la cabeza, para la miniatura de la biblioteca. Se recorta al vuelo con Pillow (`portraits/image.py`, `to_bust`), sin modelo ni servicio externo; mismo caché que la lámina |
| `GET` | `/compartidos/{token}/retrato` | No | Los bytes, para quien tiene el link. `Cache-Control: private, no-cache` + `ETag`; 404 si se dejó de compartir |

`PortraitState` es `{ portrait: { status, version, error_code } | null, quota: { limit, used, remaining, resets_at } }`.

Errores propios del `POST`:

- **503** si falta `MAI_ENDPOINT`, `MAI_API_KEY` o `MAI_DEPLOYMENT`, o el almacenamiento no está configurado. Sale
  **antes** de reservar cupo.
- **429** con `detail.code = "monthly_portrait_limit_reached"`, `limit` y `resets_at`, sin llamar a Microsoft.
- **404** si el personaje no existe o es de otro usuario (igual que el resto de `/personajes`).

El estado del retrato viaja también en `GET /personajes/{id}` (`portrait`), en `GET /biblioteca` (por ítem) y en
`GET /compartidos/{token}` (solo si está listo). `GET /cuenta` suma `monthly_portrait_limit`, `portraits_used`,
`portraits_remaining` y `portraits_reset_at`.

## Estados

Una fila por personaje en `character_portraits` (la clave primaria es `character_id`, y hace de candado):

```text
(sin fila) ──POST──▶ pending ──arranca el grafo──▶ processing ──imagen guardada──▶ ready
                        │                              │
                        └──────────── failed ◀─────────┘      failed ──POST──▶ pending (attempt + 1)
```

1. **Reclamo y reserva, en una transacción.** Un `INSERT … ON CONFLICT (character_id) DO UPDATE … WHERE status = 'failed'`
   reclama el retrato; si devuelve fila, se reserva el cupo con el mismo patrón atómico que `consume_generation`. Sin
   cupo, `rollback()` y 429. Si el reclamo no devuelve fila, ya hay una generación: se responde su estado sin llamar a
   Microsoft. Doble clic, dos pestañas o recargar caen en la misma fila: **un cobro, una imagen**.
2. **`processing`** con un id de generación nuevo (`prediction_id`; el nombre de la columna viene del proveedor
   anterior). El id nombra el archivo: `portraits/{character_id}/{id}.webp`.
3. **El grafo corre** dentro del pedido. Si termina, `finish` pasa a `ready`; si un nodo falla, `fail`.
4. **Falla** (`fail`): un solo `UPDATE … WHERE status IN ('pending','processing') … RETURNING` marca `failed` y, solo si
   devolvió fila, libera la reserva. **Se libera una vez**, aunque dos pedidos lleguen juntos.
5. **Generación abandonada** (`reconcile`, en cada consulta de estado): si la función murió a mitad de camino, la fila
   quedaría en curso para siempre. Pasados 120 s en `pending` o 6 minutos en `processing`, se da por fallida
   (`start_timeout` o `provider_timeout`) y se devuelve la reserva. Una generación viva no se toca.

**Lo que se perdió respecto de Replicate:** MAI responde en el mismo pedido y no hay un trabajo que consultar después.
Si el pedido se corta mientras MAI dibuja, esa imagen se pierde (y Microsoft la cobra igual); lo que se recupera es el
cupo del usuario, y puede pedirla de nuevo.

## Cupo

- **100 retratos por cuenta por mes calendario (UTC)**, en `portrait_usage` (`user_id`, `period`). Es independiente
  del cupo diario de planillas y no hay cobro.
- `MONTHLY_PORTRAITS` lo cambia sin migración.
- **Tope de devoluciones** (`MONTHLY_PORTRAIT_REFUNDS`, 10 por mes), solo para las fallas que puede provocar el
  usuario (`content_rejected`, `generation_failed`): sin él, un aspecto que dispare siempre el filtro permitiría
  reintentar sin fin. Las fallas del servicio se devuelven siempre y no gastan el tope (`released` no sube).

## Almacenamiento y visibilidad

- La imagen se guarda en **Vercel Blob privado**, en WebP, y la sirve la API: no hay URL pública del archivo.
- La ruta del dueño va versionada (`?v=attempt` en la web) y se cachea para siempre. La compartida revisa el
  `share_token` **en cada pedido**: dejar de compartir corta el acceso al instante.
- Borrar el personaje borra la fila (`ON DELETE CASCADE`) y el archivo.
- Ficha, biblioteca, link compartido e impresión usan el mismo archivo; ninguno vuelve a generar.

## Configuración

| Variable | Para qué |
| --- | --- |
| `MAI_ENDPOINT` | El endpoint del recurso de Foundry: `https://<recurso>.services.ai.azure.com` |
| `MAI_API_KEY` | La key del recurso (sensible) |
| `MAI_DEPLOYMENT` | El nombre del deployment de MAI-Image-2.7-Flash |
| `PORTRAIT_REFERENCES` | `true` (por defecto): manda las láminas de referencia. `false`: solo texto |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob fuera de Vercel. En Vercel alcanza con conectar el store al proyecto (`BLOB_STORE_ID` + OIDC) |
| `PORTRAIT_STORAGE_DIR` | Desarrollo: guarda en una carpeta local (por ejemplo `.portraits`) en vez de Blob |
| `PORTRAITS_BACKEND` | `mai` (por defecto) o `mock`: una imagen fija, sin red ni gasto. `/health` informa cuál está activo |
| `MONTHLY_PORTRAITS` | Cupo mensual (100) |
| `MONTHLY_PORTRAIT_REFUNDS` | Tope mensual de devoluciones por fallas del usuario (10) |

Para crear el deployment: en [ai.azure.com](https://ai.azure.com), un recurso de Foundry, el modelo
`MAI-Image-2.7-Flash` (deployment Global Standard) y, en «Keys and Endpoint», el endpoint y la key. Documentación de
Microsoft: [Deploy and use MAI image models](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-mai-image).

## Tests

`tests/test_portraits.py` reemplaza MAI, el almacenamiento y el traductor en todos los tests (un fixture `autouse`):
ninguno llama a Microsoft. El cliente HTTP de MAI se prueba con un transporte simulado de httpx (la forma de cada
pedido y el mapeo de errores). Cubre, entre otros: cero llamadas de imagen al crear una ficha, lo que pone cada nodo
en el prompt, las referencias, el paso a WebP sin recortar, ocho pedidos simultáneos que dan una sola generación, la
cuenta sin cupo, la ficha vieja, la falla liberada una sola vez, la generación abandonada y el link compartido.

En la web, `e2e/portrait.spec.ts` recorre el flujo completo y **se saltea** salvo que la API esté levantada con
`PORTRAITS_BACKEND=mock`.

## Trampas

- **Previews contra producción.** Las previews de la web llaman a la API de producción: ilustrar desde una preview
  gasta saldo y cupo reales.
- **Imagen pagada y perdida.** Si la función se corta mientras MAI dibuja, la imagen se cobra y no se guarda.
- **El retrato no se actualiza solo.** Se dibuja con la ficha guardada en ese momento; editarla después no lo regenera.
- **Las referencias pueden contagiar personajes.** Si MAI copia caras o ropa de las láminas en vez de solo el estilo,
  `PORTRAIT_REFERENCES=false` vuelve a solo texto sin tocar código.
- **Modelo en preview.** La API de MAI puede cambiar; las pruebas con el transporte simulado fijan la forma que
  documenta Microsoft hoy.
