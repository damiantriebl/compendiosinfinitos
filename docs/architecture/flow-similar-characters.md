---
title: "Flujo: personajes parecidos"
sidebar_label: Personajes parecidos
sidebar_position: 10
description: Cómo se calcula el vector de cada personaje al guardarlo, qué texto se embebe y por qué, cómo busca pgvector los más cercanos entre los míos y los publicados, y cómo se rellenan los que faltan con db:embed.
---

Este flujo sigue un personaje desde que se guarda hasta que aparece en la tira «Personajes parecidos» de otra ficha.
Usa embeddings de OpenAI y pgvector en Neon. Los vectores de **conjuros** usan el mismo embedder y se cuentan en
[Embeddings y RAG](../ai/embeddings-and-rag.md).

## Qué es y para qué

Debajo de la hoja de un personaje guardado aparecen hasta seis personajes con un concepto parecido (especie, clase,
trasfondo, aspecto, historia): míos, que se abren en su hoja, o publicados por otros usuarios, que se abren por su
link compartido. Sirve para encontrar inspiración y para reusar lo que ya se generó.

## Cómo se usa

- **Pantalla:** `/es/personajes/{id}`, debajo de la hoja. Sin sugerencias, la tira no aparece.
- **HTTP:** `GET /personajes/{id}/parecidos?limite=6` (1 a 12) → lista de `SimilarCharacter`.
- **Publicar para otros:** «Publicar» en la biblioteca (`POST /personajes/{id}/publicar`). Ver
  [Biblioteca y compartir](./flow-library-and-sharing.md).
- **Rellenar vectores** (personajes viejos, fallos de OpenAI, cambio de modelo, conjuros recién sembrados):

  ```bash
  pnpm --filter @repo/api db:embed            # lotes de 100
  pnpm --filter @repo/api db:embed --batch 50
  ```

  Corre contra la base de `DATABASE_URL`; para otro branch, sobrescribila en el comando.

## El flujo paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant W as Server Action / página
  participant CR as characters/routes.py
  participant BG as refresh_embedding_task
  participant E as embedder.py (OpenAI)
  participant DB as Postgres + pgvector
  participant SI as characters/similar.py

  W->>CR: POST o PUT /personajes
  CR->>DB: guarda el personaje (commit)
  CR-->>W: 201 / 200 (sin esperar a OpenAI)
  CR->>BG: tarea de fondo con sesión propia
  BG->>BG: embedding_text(payload) y content_hash
  alt el hash o el modelo cambiaron
    BG->>E: embed([texto])
    E-->>BG: vector de 1536
    BG->>DB: upsert en character_embeddings
  end
  W->>CR: GET /personajes/{id}/parecidos
  CR->>SI: similar_characters(session, id, user, limite)
  SI->>DB: SET LOCAL hnsw.iterative_scan = relaxed_order
  SI->>DB: ORDER BY distancia coseno, WHERE mío o (publicado y con link)
  DB-->>SI: filas
  SI->>SI: reordena por distancia en Python
  SI-->>W: SimilarCharacter[] (o [] y calcula el vector en segundo plano)
```

### Al guardar

1. **`characters/routes.py` → `create_character` / `replace_character`.** Guardan, hacen `commit` y agregan
   `refresh_embedding_task(character.id, open_session, embedder)` como `BackgroundTasks`: corre después de responder.
2. **`characters/embeddings.py` → `refresh_embedding_task`.** Sin embedder (no hay `OPENAI_API_KEY`) no hace nada.
   Si no, abre **su propia sesión** con `open_session()` (`get_session_factory` → `Session(engine)`), lee el
   personaje y llama a `refresh_embeddings` dentro de `ai_trace("embedding", …)`. Cualquier error se loguea y no sube.
3. **`refresh_embeddings`.** Para cada personaje calcula `embedding_text(payload)` y su `content_hash` (sha256). Si la
   fila guardada tiene el mismo hash **y** el mismo modelo, no pide nada. Si no, manda todos los textos pendientes en
   **un** pedido y hace un upsert en `character_embeddings` (`embedding`, `content_hash`, `model`, `updated_at`).
4. **`embedding_text`.** Arma líneas `species:`, `classes:`, `subclasses:`, `background:`, `alignment:`, `traits:`
   (solo los nombres), `appearance:` (`look`) y `story:` (recortada a 6000 caracteres). Los ids van en inglés; el texto
   libre, en el idioma del personaje.
5. **`embedder.py` → `OpenAIEmbedder.embed`.** `OpenAIEmbeddings` de `langchain-openai` con
   `text-embedding-3-small`, `dimensions=1536`, `request_timeout=20` y `max_retries=2`. Con una traza en curso, cuenta
   los tokens con `tiktoken` y los anota como `usage_metadata` con `ls_provider` y `ls_model_name`.

### Al pedir parecidos

1. **La web.** `app/[lang]/characters/[id]/page.tsx` pide en paralelo el personaje (`getSavedCharacter`) y los
   parecidos (`getSimilarCharacters` de `lib/library.ts`); si los parecidos fallan, la tira no aparece. El componente
   `characters/similar-characters.tsx` → `SimilarCharacters` muestra cada uno con su busto (mío:
   `portraitBustUrl`; ajeno: `sharedPortraitUrl(token)`, la lámina entera recortada arriba con CSS), «Tuyo» o
   «Publicado» y la línea de `describeCharacter`. Los míos linkean a `/personajes/{id}`; los ajenos, a
   `/compartido/{token}`.
2. **`characters/routes.py` → `list_similar`.** Verifica que el personaje sea del usuario (404 si no) y llama a
   `similar_characters`. Si devuelve `None` (no tiene vector todavía), encola `refresh_embedding_task` y responde `[]`:
   aparece en la próxima visita.
3. **`characters/similar.py` → `similar_characters`.**
   - Lee el vector de origen; sin él, `None`.
   - `SET LOCAL hnsw.iterative_scan = relaxed_order` (dura lo que la transacción del pedido).
   - Consulta `Character` + distancia coseno (`cosine_distance`, el operador `<=>`) + retrato (outer join), sin el
     propio personaje, con el filtro de visibilidad: `owner_id = yo` **o** (`published_at IS NOT NULL` **y**
     `share_token IS NOT NULL`), `ORDER BY distance LIMIT limite`.
   - Reordena en Python por distancia y arma cada `SimilarCharacter` con `_to_similar`: si es mío, `id` y
     `share_token: null`; si es ajeno, `id: null` y su `share_token`. `similarity = 1 − distancia`, redondeado a 4
     decimales. El retrato solo viaja si está `ready`.

### El backfill

1. **`scripts/embed.py` (`db:embed`) → `embed_in_batches`.** Recorre `Character` por `id` en lotes
   (`WHERE id > último ORDER BY id LIMIT batch`) y llama a `refresh_embeddings` con cada lote; después hace lo mismo
   con los conjuros de la SRD (`owner_id IS NULL`) y `refresh_spell_embeddings`. Lo que ya está al día no se pide.
   Imprime cuántos revisó y cuántos embebió.

## Por qué así

### Qué se embebe: el concepto, sin nombre ni equipo

- **Por qué:** dos «Brunilda» no son parecidas por llamarse igual, y dos guerreros no son distintos por llevar otra
  espada. El texto tiene solo lo que hace al concepto: especie, clases y subclases, trasfondo, alineamiento, rasgos,
  aspecto e historia. Así, cambiar el equipo no cambia el hash y no gasta un pedido; tampoco lo cambian los payloads
  que `catalog/routes.py` reescribe al borrar una tarjeta.
- **Qué se descartó:** embeber el payload entero (números e ids de equipo meten ruido) o la hoja calculada.
- **Consecuencia o costo:** dos personajes con la misma historia y distinto nombre salen casi iguales. Lo protegen
  `test_embedding_text_keeps_concept_and_drops_name_and_gear` y `test_changing_gear_keeps_the_hash`.

### El vector se calcula en una tarea de fondo con sesión propia

- **Por qué:** guardar no puede esperar a OpenAI (ni fallar si OpenAI está caído). La tarea corre después de
  responder, cuando la sesión del pedido ya se cerró: por eso abre la suya con `get_session_factory`, que los tests
  reemplazan por la sesión del test.
- **Qué se descartó:** calcular el vector dentro del pedido, o una cola externa.
- **Consecuencia o costo:** un personaje recién guardado no tiene parecidos hasta que termina la tarea; si OpenAI
  falla, queda sin vector hasta el próximo guardado, la próxima visita a la tira o el próximo `db:embed`. Lo protege
  `test_without_vector_returns_empty_and_computes_it`.

### `content_hash` + `model` deciden si hay que pedir

- **Por qué:** cada pedido a OpenAI cuesta. Si el texto embebido no cambió (sha256 igual) y el modelo es el mismo, no
  se pide. Guardar el modelo permite que, al cambiar `EMBEDDING_MODEL`, `db:embed` reembeba todo sin tocar nada más.
- **Qué se descartó:** recalcular en cada guardado.
- **Consecuencia o costo:** un cambio en `embedding_text` (otra línea, otro recorte) cambia todos los hashes, y el
  próximo `db:embed` reembebe todo. Lo protege `test_saving_stores_the_vector_once`.

### 1536 dimensiones fijas

- **Por qué:** la columna es `vector(1536)` y el índice HNSW depende de esa dimensión. `text-embedding-3-small` da
  1536, y un modelo más grande se puede pedir con `dimensions=1536`. Así, cambiar de modelo obliga a **reembeber**,
  pero no a **migrar**.
- **Qué se descartó:** la dimensión nativa de cada modelo.
- **Consecuencia o costo:** cambiar `EMBEDDING_DIMENSIONS` pide una migración expand/contract de las columnas
  `vector` (ver [Migraciones](../operations/migrations.md)). La tabla está aparte de `characters` para que los
  listados no carguen unos 6 KB por fila.

### `tiktoken` para que LangSmith calcule el costo

- **Por qué:** `embed_documents` no devuelve el uso. Contando los tokens con el mismo tokenizador con el que cobra
  OpenAI (`cl100k_base` si `tiktoken` no conoce el modelo), LangSmith puede calcular el costo de cada traza. Ver
  [Observabilidad](../ai/observability.md).
- **Qué se descartó:** dejar las trazas de embeddings sin costo.
- **Consecuencia o costo:** solo se cuenta si hay traza en curso; sin `LANGSMITH_TRACING` no hay costo extra.

### `hnsw.iterative_scan = relaxed_order` y reordenar en Python

- **Por qué:** con un `WHERE`, el índice HNSW primero trae los más cercanos y después el filtro descarta: si la mayoría
  de los vecinos son ajenos sin publicar, la lista quedaría corta. Con el escaneo iterativo de pgvector 0.8 sigue
  buscando hasta completar el `LIMIT`. Con `relaxed_order` pueden volver apenas desordenados: se reordenan en Python.
- **Qué se descartó:** `strict_order` y pedir más filas de las necesarias para filtrar después.
- **Consecuencia o costo:** el `SET LOCAL` vive en la transacción del pedido; si alguien mueve la consulta a otra
  sesión, se pierde. Lo protege `test_similar_are_ordered_by_closeness_and_skip_itself`.

### Un ajeno solo aparece publicado, con link y sin `id`

- **Por qué:** lo privado no se filtra. Publicar crea el link, pero la consulta vuelve a exigir las dos cosas por si
  algún día se desacoplan. Un ajeno viaja sin `id` ni dueño, solo con `share_token`: se abre por
  `/compartido/{token}`, en solo lectura, igual que si alguien hubiera mandado el link.
- **Qué se descartó:** mostrar cualquier personaje parecido, o abrir los ajenos por `id`.
- **Consecuencia o costo:** dejar de compartir despublica, y un ajeno sin link desaparece de las sugerencias. Lo
  protegen `test_others_characters_appear_only_when_published` y `test_similar_of_someone_elses_character_is_404`.

### `db:embed` recorre por `id`, no con `offset`

- **Por qué:** si se guardan personajes mientras corre, un `offset` se corre y saltea filas. Paginar por `id > último`
  no se saltea nada. Es idempotente: lo que está al día no se vuelve a pedir.
- **Qué se descartó:** `OFFSET n LIMIT batch`.
- **Consecuencia o costo:** en local y en `dev` hay que correrlo a mano después de `db:seed` (para los conjuros) o de
  cambiar de modelo. En `main` lo corre `migrate-production.yml` después del seed, pero solo si el environment
  `production` tiene `OPENAI_API_KEY` (si no, el paso se saltea).

## Qué se hizo

| Commit | Qué introdujo |
| --- | --- |
| `ab95e76` | `character_embeddings` con pgvector (migración `d62bec814aa5`), `published_at`, `GET /personajes/{id}/parecidos`, publicar y la tira en la hoja |
| `f7ee391` | El embedder pasa a un módulo común (`embedder.py`) para usarlo también con conjuros |
| `c2c9794` | Vectores de conjuros de la SRD |
| `4563cc5` | `db:embed` también embebe los conjuros |
| `f8b845e` | El paso 2 del generador ordena los conjuros por cercanía a la historia con esos vectores |

## Trampas

| Si cambiás… | Se rompe… | Lo protege |
| --- | --- | --- |
| Meter el nombre o el equipo en `embedding_text` | Sugerencias por nombre y pedidos de más al tocar el equipo | `test_embedding_text_keeps_concept_and_drops_name_and_gear` |
| `EMBEDDING_DIMENSIONS` | Las columnas `vector(1536)` y el índice: hace falta migración | — |
| `EMBEDDING_MODEL` sin correr `db:embed` | Vectores de dos modelos mezclados (distancias sin sentido) hasta que cada uno se vuelva a guardar | — |
| El filtro de visibilidad | Aparecen personajes privados de otros | `test_others_characters_appear_only_when_published` |
| El `SET LOCAL` o el reordenamiento | Listas cortas o desordenadas | `test_similar_are_ordered_by_closeness_and_skip_itself` |
| La tarea de fondo con la sesión del pedido | Sesión cerrada al correr la tarea | `test_saving_stores_the_vector_once` |
| El borrado de personajes | El `ON DELETE CASCADE` se lleva el vector | `test_deleting_the_character_deletes_its_vector` |

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/embedder.py` | `OpenAIEmbedder`, `EMBEDDING_DIMENSIONS`, `content_hash`, conteo con `tiktoken` |
| `apps/api/characters/embeddings.py` | `embedding_text`, `refresh_embeddings`, `refresh_embedding_task` |
| `apps/api/characters/similar.py` | `similar_characters` con pgvector y `SimilarCharacter` |
| `apps/api/characters/routes.py` | Tareas de fondo al guardar y `GET /personajes/{id}/parecidos` |
| `apps/api/characters/models.py` | `CharacterEmbedding` (índice HNSW coseno) y `published_at` |
| `apps/api/scripts/embed.py` | `db:embed`: backfill por lotes de personajes y conjuros |
| `apps/web/app/[lang]/characters/similar-characters.tsx` | La tira debajo de la hoja |
| `apps/web/app/[lang]/characters/[id]/page.tsx` | Pide personaje y parecidos en paralelo |
| `apps/web/lib/library.ts` | `getSimilarCharacters` y el tipo `SimilarCharacter` |
| `apps/api/tests/test_similar_characters.py` | Texto, hash, visibilidad, orden y backfill en segundo plano |
