---
title: Retratos (portraits/)
sidebar_label: Retratos
sidebar_position: 6
description: «Ilustrar personaje» con Gemini (por defecto), MAI-Image-2.7-Flash o un reemplazo sin red, el grafo de nodos de LangGraph que arma el retrato desde la planilla, el estado en character_portraits, el cupo mensual y las rutas /personajes/{id}/retrato.
---

`apps/api/portraits/` dibuja el retrato de un personaje **ya guardado**. Es opcional, lo pide solo el dueño con
«Ilustrar personaje» y se genera una sola vez por personaje (sin ediciones ni variantes). Crear, generar o guardar una
ficha no llama nunca al modelo de imágenes.

El proveedor lo elige `PORTRAITS_BACKEND` (`settings.py`):

- **`gemini`** (por defecto): Nano Banana en la Gemini API, modelo `gemini-3.1-flash-lite-image`
  (`GEMINI_IMAGE_MODEL`), en 1K.
- **`mai`**: **MAI-Image-2.7-Flash** (Microsoft, en preview), llamado directo a **Microsoft Foundry**. Queda como
  alternativa.
- **`mock`**: una imagen fija, sin red ni gasto, para desarrollo y Playwright.

Solo la API habla con el proveedor: las keys no salen del backend. El recorrido de punta a punta, con la web, está en
[el flujo del retrato](../architecture/flow-portrait.md).

## Archivos

| Archivo | Qué tiene |
| --- | --- |
| `portraits/models.py` | Tablas `character_portraits` y `portrait_usage`; modelos de lectura `PortraitRead`, `PortraitQuota`, `PortraitState` |
| `portraits/style.py` | Modelo, tamaño (832×1248), las frases de encuadre y estilo, la guía para las referencias y la lectura de las láminas |
| `portraits/graph.py` | **El grafo de nodos** (LangGraph) que va de la ficha guardada a la imagen guardada |
| `portraits/prompt.py` | Las piezas del prompt (quién es, cómo se ve, qué lleva) y `compose`, que las junta. Funciones puras |
| `portraits/translation.py` | `translate_look`: pasa el aspecto (`look`) al inglés con una llamada corta al LLM (`gpt-6-luna`, `agents/models.py`); si falla, deja el original |
| `portraits/provider.py` | `PortraitProvider` (protocolo), `GeminiProvider` (HTTP a la Gemini API), `MaiProvider` (HTTP a Foundry) y `MockProvider` (una imagen fija, sin red) |
| `portraits/image.py` | `to_portrait`: la salida del modelo (PNG o JPEG) a la lámina WebP de 832×1248, sin recortar; `to_bust`: el busto de 256 px |
| `portraits/storage.py` | `PortraitStorage` (protocolo), `BlobStorage` (Vercel Blob privado) y `LocalStorage` (una carpeta, para desarrollo) |
| `portraits/quota.py` | Cupo mensual: `reserve_portrait`, `release_portrait`, `quota_for` |
| `portraits/service.py` | El estado de cada retrato: `start`, `reconcile`, `finish`, `fail` |
| `portraits/deps.py` | `get_provider` y `get_storage` (las dependencias que los tests pisan), `model_name` y `reference_count` |
| `portraits/routes.py` | Las cinco rutas |
| `portraits/assets/references/` | Las 5 láminas de referencia de estilo, en JPEG (MAI no acepta WebP). La primera es `LEAD_REFERENCE` (`humano-tabernero.jpg`) |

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
| `render` | — | `image`: la salida del proveedor, con las primeras `reference_count()` láminas |
| `encode` | — | `portrait`: WebP de 832×1248, calidad 85 |
| `store` | — | Guarda el archivo (tres intentos) |

- `who`, `looks` y `outfit` corren **en paralelo** y cada uno escribe solo su clave; `compose` espera a los tres.
- **Fuera siempre:** `story`, `chronicle`, `bg`, `align`, rasgos, el nombre y cualquier secreto del máster. El
  trasfondo privado no llega al proveedor de imágenes.
- Un nodo que falla tira `PortraitFailure` con el código que se guarda en `error_code`. El grafo no toca el estado del
  retrato en la base: eso es de `service.py`, que lo corre entre una transición y la otra.
- El grafo se compila una vez por proceso y no guarda estado entre corridas (sin checkpointer).

## Cuántas láminas de referencia

`deps.py` → `reference_count()` decide cuántas láminas acompañan al prompt:

| Situación | Láminas |
| --- | --- |
| `PORTRAIT_REFERENCES=false` | 0 (solo texto) |
| `gemini` | `GEMINI_REFERENCES` (1 por defecto, de 0 a 5): `LEAD_REFERENCE` primero |
| `mai` | Hasta 5 (`MAX_REFERENCES`), el máximo del endpoint de edición |
| `mock` | 0 |

- **Por qué:** en Gemini cada lámina se cobra como tokens de entrada en cada retrato y el modelo lite no está pensado
  para varias; una alcanza para fijar el estilo (comentarios de `settings.py` y `style.py`). Con MAI se mandan las
  cinco que acepta su endpoint de edición.
- **Qué se descartó:** mandar siempre las cinco.
- **Consecuencia o costo:** el orden de las láminas importa (`reference_images` pone `LEAD_REFERENCE` primero y el
  resto por nombre). Lo prueban `test_gemini_gets_only_the_lead_reference` y
  `test_gemini_without_references_goes_text_only`.

## Gemini

- `POST https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent` con la cabecera `x-goog-api-key`. Las
  láminas van como partes `inlineData` **antes** del texto; el prompt es la última parte.
- `generationConfig`: `responseModalities: ["IMAGE"]`, `aspectRatio: "2:3"`, `imageSize: "1K"` (el tamaño más chico y
  barato) y `thinkingLevel: "MINIMAL"` (el razonamiento no se puede apagar y se cobra).
- La imagen vuelve en base64 en `candidates[0].content.parts[].inlineData` (JPEG o PNG). Una lámina de referencia
  rota es `provider_error` antes de llamar.
- Los errores HTTP se mapean igual que los de Foundry (tabla de abajo). Los tokens, incluidos los de imagen y
  razonamiento, se anotan en la traza de LangSmith para el costo.

## MAI-Image-2.7-Flash

- **Con referencias** (por defecto): `POST {MAI_ENDPOINT}/mai/v1/images/edits`, multipart con `model` (el nombre del
  deployment), `prompt` y un `image` por lámina (hasta 5, las cinco de la carpeta). El prompt termina con `REFERENCE_GUIDE`, que
  pide copiar el estilo y no a los personajes de las láminas.
- **Sin referencias** (`PORTRAIT_REFERENCES=false`): `POST {MAI_ENDPOINT}/mai/v1/images/generations`, JSON con
  `model`, `prompt`, `width: 832` y `height: 1248`.
- Autenticación con la cabecera `api-key`. La respuesta trae la imagen en `data[0].b64_json`, **siempre en PNG**.
- **Sin confirmar en la documentación de Microsoft** (al 2026-12-08): que el endpoint de edición acepte `width` y
  `height` (se mandan igual), el límite de píxeles exacto del 2.7-Flash y su límite de pedidos por minuto. Por eso
  `to_portrait` encaja cualquier proporción en 2:3 **rellenando** con el color del fondo, sin recortar cabeza ni pies.

Errores del proveedor (Foundry o Gemini) y su código:

| Respuesta | `error_code` | ¿Cuenta para el tope de devoluciones? |
| --- | --- | --- |
| 400 con «content filter», «content policy» (o con guion bajo), «moderation» o «safety» | `content_rejected` | Sí |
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

- **503** si faltan las claves del backend elegido (`GEMINI_API_KEY` con `gemini`; `MAI_ENDPOINT`, `MAI_API_KEY` y
  `MAI_DEPLOYMENT` con `mai`), con el `detail` `"Falta configurar el proveedor de imágenes (GEMINI_API_KEY, o las
  MAI_* con PORTRAITS_BACKEND=mai)."`; o si el almacenamiento no está configurado. Sale **antes** de reservar cupo.
- **429** con `detail.code = "monthly_portrait_limit_reached"`, `limit` y `resets_at`, sin llamar al proveedor.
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
   proveedor. Doble clic, dos pestañas o recargar caen en la misma fila: **un cobro, una imagen**.
2. **`processing`** con un id de generación nuevo (`prediction_id`; el nombre de la columna viene del proveedor
   anterior). El id nombra el archivo: `portraits/{character_id}/{id}.webp`.
3. **El grafo corre** dentro del pedido. Si termina, `finish` pasa a `ready`; si un nodo falla, `fail`.
4. **Falla** (`fail`): un solo `UPDATE … WHERE status IN ('pending','processing') … RETURNING` marca `failed` y, solo si
   devolvió fila, libera la reserva. **Se libera una vez**, aunque dos pedidos lleguen juntos.
5. **Generación abandonada** (`reconcile`, en cada consulta de estado): si la función murió a mitad de camino, la fila
   quedaría en curso para siempre. Pasados 120 s en `pending` o 6 minutos en `processing`, se da por fallida
   (`start_timeout` o `provider_timeout`) y se devuelve la reserva. Una generación viva no se toca.

**Lo que se perdió respecto de Replicate:** Gemini y MAI responden en el mismo pedido y no hay un trabajo que
consultar después. Si el pedido se corta mientras el modelo dibuja, esa imagen se pierde (y el proveedor la cobra
igual); lo que se recupera es el cupo del usuario, y puede pedirla de nuevo.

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
| `PORTRAITS_BACKEND` | `gemini` (por defecto), `mai` o `mock`: una imagen fija, sin red ni gasto. `/health` informa cuál está activo |
| `GEMINI_API_KEY` | Clave de Google AI Studio con facturación (la API de imágenes no tiene capa gratuita) |
| `GEMINI_IMAGE_MODEL` | `gemini-3.1-flash-lite-image` por defecto |
| `GEMINI_REFERENCES` | Cuántas láminas recibe Gemini (1; de 0 a 5) |
| `MAI_ENDPOINT` | El endpoint del recurso de Foundry: `https://<recurso>.services.ai.azure.com` |
| `MAI_API_KEY` | La key del recurso (sensible) |
| `MAI_DEPLOYMENT` | El nombre del deployment de MAI-Image-2.7-Flash |
| `PORTRAIT_REFERENCES` | `true` (por defecto): manda las láminas de referencia. `false`: solo texto |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob fuera de Vercel. En Vercel alcanza con conectar el store al proyecto (`BLOB_STORE_ID` + OIDC) |
| `PORTRAIT_STORAGE_DIR` | Desarrollo: guarda en una carpeta local (por ejemplo `.portraits`) en vez de Blob |
| `MONTHLY_PORTRAITS` | Cupo mensual (100) |
| `MONTHLY_PORTRAIT_REFUNDS` | Tope mensual de devoluciones por fallas del usuario (10) |

Para crear el deployment: en [ai.azure.com](https://ai.azure.com), un recurso de Foundry, el modelo
`MAI-Image-2.7-Flash` (deployment Global Standard) y, en «Keys and Endpoint», el endpoint y la key. Documentación de
Microsoft: [Deploy and use MAI image models](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-mai-image).

## Tests

`tests/test_portraits.py` reemplaza el proveedor, el almacenamiento y el traductor en todos los tests (un fixture
`autouse`): ninguno llama a Google ni a Microsoft. Los clientes HTTP de Gemini y de MAI se prueban con un transporte
simulado de httpx (la forma de cada pedido y el mapeo de errores). Cubre, entre otros: cero llamadas de imagen al crear una ficha, lo que pone cada nodo
en el prompt, las referencias, el paso a WebP sin recortar, ocho pedidos simultáneos que dan una sola generación, la
cuenta sin cupo, la ficha vieja, la falla liberada una sola vez, la generación abandonada y el link compartido.

En la web, `e2e/portrait.spec.ts` recorre el flujo completo y **se saltea** salvo que la API esté levantada con
`PORTRAITS_BACKEND=mock`.

## Trampas

- **Previews contra producción.** Las previews de la web llaman a la API de producción: ilustrar desde una preview
  gasta saldo y cupo reales.
- **Imagen pagada y perdida.** Si la función se corta mientras el modelo dibuja, la imagen se cobra y no se guarda.
- **El retrato no se actualiza solo.** Se dibuja con la ficha guardada en ese momento; editarla después no lo regenera.
- **Las referencias pueden contagiar personajes.** Si el modelo copia caras o ropa de las láminas en vez de solo el estilo,
  `PORTRAIT_REFERENCES=false` vuelve a solo texto sin tocar código.
- **Modelo en preview.** La API de MAI puede cambiar; las pruebas con el transporte simulado fijan la forma que
  documenta Microsoft hoy.
