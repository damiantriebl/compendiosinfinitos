---
title: Vectores (embeddings) y conjuros afines a la historia
sidebar_label: Vectores y RAG
sidebar_position: 8
description: Cómo se calculan y guardan los vectores de personajes y de conjuros de la SRD (embedder común, text-embedding-3-small, pgvector, db:embed), para qué se usan y cómo el paso 2 del generador ordena los conjuros por cercanía a la historia (RAG).
---

La API guarda **vectores** (embeddings) de dos cosas: de los personajes, para «personajes parecidos», y de los
conjuros de la SRD, para que el paso 2 del generador le muestre al modelo primero los conjuros que encajan con la
historia del personaje. Los dos usan el mismo embedder (`apps/api/embedder.py`), el mismo modelo
(`text-embedding-3-small`, 1536 dimensiones) y el mismo patrón para no volver a pagar lo que ya está al día.

:::note Estado al 2026-12-14
Los dos usos funcionan de punta a punta: «personajes parecidos» y los conjuros afines en el paso 2 (`f8b845e`), que
están prendidos. Las mediciones con el modelo real mostraron que los afines no hacen las elecciones más temáticas, y
está pendiente decidir si se apagan ([más abajo](#el-rag-de-conjuros-qué-está-hecho-y-qué-falta)).
:::

## Cómo se usa

| Qué | Cómo |
| --- | --- |
| Llenar o poner al día todos los vectores | `pnpm --filter @repo/api db:embed` (opcional `--batch 100`, filas por pedido a OpenAI) |
| Vector de un personaje | Solo: `POST` y `PUT /personajes` lo calculan en una tarea de fondo después de responder |
| Buscar parecidos | `GET /personajes/{id}/parecidos` ([el flujo](../architecture/flow-similar-characters.md)) |
| Conjuros afines en la generación | Solo: `add_choices` → `related_spells` en `agents/choices.py`, en cada `POST /personajes/generar` con conjuros por elegir |

`db:embed` corre contra la base de `DATABASE_URL`; para otro branch de Neon, sobrescribila en el comando. Imprime la
base y el modelo, y después cuántos revisó y cuántos embebió de cada tabla (números de ejemplo):

```text
Base: <host> · modelo: text-embedding-3-small
Personajes:
  100 revisados, 3 embebidos
Conjuros de la SRD:
  100 revisados, 0 embebidos
  ...
Listo: 3 de 120 personajes y 0 de 338 conjuros necesitaban vector.
```

Hay que correrlo **después de `db:seed`** (los conjuros recién sembrados no tienen vector) y **después de cambiar
`EMBEDDING_MODEL`** (cambia el modelo guardado en cada fila, así que se reembebe todo).

## El flujo paso a paso

```mermaid
flowchart TD
    subgraph P["Personajes"]
        SAVE["POST / PUT /personajes"] -->|"BackgroundTasks"| TASK["refresh_embedding_task"]
        TASK --> RC["refresh_embeddings"]
    end
    subgraph S["Conjuros de la SRD"]
        SEED["db:seed"] -.->|"después: a mano o en migrate-production.yml"| EMB["db:embed (scripts/embed.py)"]
    end
    subgraph G["Generación, paso 2"]
        CH["add_choices"] --> REL["related_spells<br/>1 embed del personaje, tope 5 s"]
        REL --> RBS["rank_by_slot → rank_spells<br/>por casillero"]
        RBS --> MSG["build_choices_message<br/>afines primero, el resto en «Otros»"]
    end
    EMB -->|"embed_in_batches"| RC
    EMB -->|"embed_in_batches, solo owner_id IS NULL"| RS["refresh_spell_embeddings"]
    RC --> H{"¿Cambió el hash del texto o el modelo?"}
    RS --> H
    H -->|"no"| SKIP["No se pide nada"]
    H -->|"sí"| OAI["OpenAIEmbedder.embed<br/>(un pedido por lote)"]
    OAI --> UP["Upsert ON CONFLICT en<br/>character_embeddings / spell_embeddings"]
    UP --> SIM["GET /personajes/{id}/parecidos<br/>(HNSW, distancia coseno)"]
    UP --> RBS
```

1. **El texto.** Cada tabla tiene su función: `embedding_text(payload)` en `characters/embeddings.py` (especie,
   clases, subclases, trasfondo, alineamiento, rasgos, aspecto e historia; sin nombre, números ni equipo) y
   `spell_embedding_text(spell)` en `catalog/embeddings.py` (nombre, escuela, nivel y descripción, en inglés,
   recortada a 2000 caracteres).
2. **El hash.** `content_hash` (sha256 del texto, en `embedder.py`) y el `model` se guardan con el vector.
   `refresh_embeddings` y `refresh_spell_embeddings` comparan los dos y solo piden lo que cambió.
3. **El pedido.** Todo lo pendiente de un lote va en **un solo** `embedder.embed(texts)`. `OpenAIEmbedder` usa
   `OpenAIEmbeddings` de `langchain-openai` con `dimensions=1536`, `request_timeout=20` y `max_retries=2`.
4. **El costo en la traza.** `embed` es un `@traceable(run_type="embedding")`. Como `embed_documents` no devuelve el
   uso, cuenta los tokens con `tiktoken` (el tokenizador del modelo, o `cl100k_base` si no lo conoce) y los carga
   como `usage_metadata` junto con `ls_provider` y `ls_model_name`: así LangSmith calcula el costo
   ([trazas](observability.md#costo)).
5. **El guardado.** Upsert con `ON CONFLICT ... DO UPDATE` sobre `character_id` o `spell_id`, y `commit`.
6. **El uso.** Los personajes se comparan con `cosine_distance` sobre el índice HNSW (`characters/similar.py`). Los
   conjuros, con `rank_spells`: ordena por distancia coseno solo los ids que le pasan, y los que no tienen vector no
   aparecen. El paso 2 lo usa como se cuenta en [el RAG de conjuros](#el-rag-de-conjuros-qué-está-hecho-y-qué-falta).

## Por qué así

### Un embedder común

- **Por qué:** personajes y conjuros necesitan lo mismo (modelo, dimensiones, clave, traza con costo). `embedder.py`
  tiene `Embedder` (un `Protocol` con `model` y `embed`), `OpenAIEmbedder`, `get_embedder`, `content_hash` y
  `EMBEDDING_DIMENSIONS`. No importa ningún módulo de modelos: `characters.models` importa `EMBEDDING_DIMENSIONS` de
  ahí, y al revés habría un ciclo.
- **Qué se descartó:** dejarlo en `characters/embeddings.py`, donde nació, y que los conjuros lo importaran de ahí.
- **Consecuencia o costo:** `get_embedder()` devuelve `None` sin `OPENAI_API_KEY`: guardar personajes anda igual, sin
  vector y sin sugerencias. En los tests, `FakeEmbedder` (`tests/conftest.py`) lo reemplaza.

### 1536 dimensiones fijas

- **Por qué:** las columnas son `vector(1536)`. `text-embedding-3-small` da 1536, y un modelo más grande se puede pedir
  con `dimensions=1536` (comentario de `embedder.py`).
- **Qué se descartó:** que la dimensión siguiera al modelo.
- **Consecuencia o costo:** cambiar `EMBEDDING_DIMENSIONS` pide una migración; cambiar `EMBEDDING_MODEL` no, pero sí
  reembeber todo con `db:embed` (comentario de `settings.py`).

### Hash del texto y modelo en cada fila

- **Por qué:** guardar un personaje al que solo se le cambió el equipo no tiene que volver a pagar el vector, y
  `db:embed` se tiene que poder correr las veces que haga falta. Solo se pide lo que no tiene vector o cuyo texto o
  modelo cambió.
- **Qué se descartó:** recalcular siempre.
- **Consecuencia o costo:** lo que no entra en el texto (el nombre, el equipo) no cambia el vector, a propósito.

### Conjuros en inglés y solo de la SRD

- **Por qué:** el texto de la SRD en inglés es el más completo, y el modelo de embeddings es multilingüe: una historia
  en español o portugués encuentra igual los conjuros (docstring de `catalog/embeddings.py`). Las tarjetas de usuario
  no son de la SRD y el modelo nunca las elige (`load_candidates` filtra `owner_id IS NULL`), así que no se embeben.
- **Qué se descartó:** un vector por idioma.
- **Consecuencia o costo:** `refresh_spell_embeddings` ignora los conjuros con `owner_id`, y `db:embed` ni los recorre.

### Sin índice HNSW en `spell_embeddings`

- **Por qué:** `rank_spells` compara contra los pocos conjuros que ya filtraron la clase y el nivel (como mucho unos
  200), así que alcanza con ordenar esas filas (docstring de `SpellEmbedding`). `character_embeddings` sí tiene HNSW:
  ahí se busca entre todos los personajes.
- **Qué se descartó:** el mismo índice que en personajes.
- **Consecuencia o costo:** si algún día se busca entre todos los conjuros (un buscador por descripción), hace falta
  el índice.

### Vectores de personajes en una tabla aparte

- **Por qué:** para que los listados de `characters` no carguen 6 KB por fila (docstring de `CharacterEmbedding`).
- **Qué se descartó:** una columna en `characters`.
- **Consecuencia o costo:** un `JOIN` más al buscar parecidos.

## El RAG de conjuros: qué está hecho y qué falta

**Para qué.** El paso 2 (`agents/choices.py`) le mostraba al modelo solo `id:nombre(nivel)` de cada conjuro legal: un
mago de nivel alto veía hasta 202 nombres sin descripción y terminaba eligiendo los famosos. Ahora ve primero los que
encajan con la historia. Es el primer RAG del proyecto: buscar en la base lo que viene al caso y dárselo al modelo
como contexto. Diseño en `docs/superpowers/specs/2026-12-13-spell-choices-rag-design.md`; plan en
`docs/superpowers/plans/2026-12-13-spell-choices-rag.md`.

**Cómo funciona** (`add_choices`, con los casilleros ya armados por `build_slots`):

1. `related_spells(payload, slots, session)` pide el embedder con `get_embedder()`. Si no hay (sin `OPENAI_API_KEY`) o
   ningún casillero lleva afines, devuelve `{}`.
2. `related_limit(slot)` decide cuántos afines lleva cada casillero: `RELATED_SPELLS = 20` en los de conjuros con
   nivel, `RELATED_CANTRIPS = 5` en los de trucos, y **ninguno** en las dotes o si el casillero tiene menos opciones
   que eso.
3. Embebe el texto del personaje recién generado (`embedding_text(payload)`, el mismo de «personajes parecidos») con
   **una sola** llamada a OpenAI, aunque haya varias clases lanzadoras. Solo la espera `RELATED_TIMEOUT_SECONDS = 5`.
4. Si llegó el vector, `rank_by_slot` (en el threadpool, aparte) llama a `rank_spells` por casillero y se queda con
   los primeros N.
5. `spell_summary` saca la primera oración de la descripción en el idioma del pedido (o en inglés), recortada a
   `SUMMARY_LIMIT = 140` caracteres.
6. `build_choices_message` lista primero los afines, uno por línea con su descripción, y después el resto en «Otros»,
   solo con el nombre. Un casillero sin afines sale en una sola línea, igual que antes:

   ```text
   spells_wizard — Conjuros de mago (elegí 6):
   Afines a la historia:
   8:Proyectil mágico(1) — Creás tres dardos brillantes de fuerza mágica.
   …
   Otros: 26:Alarma(1) 57:Manos ardientes(1) …
   ```

7. El esquema (`choices_schema`) **no cambia**: el `enum` sigue teniendo todos los conjuros legales.

### Por qué enriquecer y no recortar

- **Por qué:** la búsqueda por significado no sabe de táctica. Si el modelo solo viera los más afines, un mago
  astrónomo podría quedarse sin *Shield* ni *Misty Step*. Los afines son una sugerencia, no un filtro (enfoque «A» de
  la spec, elegido por el usuario).
- **Qué se descartó:** el enfoque «B», que el modelo solo vea los ~40 más afines (prompt más corto). Tampoco se hace
  para dotes: la SRD tiene 17.
- **Consecuencia o costo:** unos tokens más por pedido y una llamada a embeddings por generación con conjuros.

### Por qué el tope de 5 s y la consulta aparte

- **Por qué:** con los reintentos de `OpenAIEmbedder` (`max_retries=2`, `request_timeout=20`), embeber puede tardar
  hasta ~60 s, y el paso 2 comparte el tope de 80 s de la generación. Pasados 5 s, el mensaje sale sin afines. El hilo
  que quedó esperando a OpenAI sigue hasta que conteste, pero **no usa la sesión**: la consulta a la base
  (`rank_by_slot`) corre después y aparte, solo si llegó el vector. Si no, habría dos hilos con la misma `Session`,
  que la ruta sigue usando (comentario de `related_spells`).
- **Qué se descartó:** embeber y consultar en una sola tarea con un tope común.
- **Consecuencia o costo:** cualquier falla (OpenAI caído o lento, error en la base) se loguea como advertencia
  (sin clave ni siquiera se intenta: devuelve `{}` antes, sin loguear) y el mensaje sale **idéntico** al de sin RAG. No cuenta como falla del paso 2.

**Hecho:**

- `embedder.py` común (`f7ee391`).
- `catalog/embeddings.py` con `spell_embedding_text`, `refresh_spell_embeddings` y `rank_spells`; la tabla
  `spell_embeddings` (modelo `SpellEmbedding`, migración `92598f385d14`, después de `d62bec814aa5`) (`c2c9794`).
- `scripts/embed.py` / `db:embed`, que embebe personajes y conjuros (`4563cc5`).
- Los afines en el mensaje del paso 2 (`f8b845e`). Los cuatro commits están en la rama `feat/forge`, todavía no en
  `main`.

**Pendiente:**

- `migrate-production.yml` corre `db:embed` después del seed, pero solo si el environment `production` tiene
  `OPENAI_API_KEY` (ver [CI/CD](../operations/ci-cd.md#vectores-dbembed-después-del-seed)). Sin el secreto, los
  conjuros quedan sin vector: no salen como afines, pero siguen en «Otros».
- Decidir qué hacer con lo que mostró la medición (abajo): el modelo ve bien los afines, pero no los prefiere.

### Medición (Tarea 5, 2026-12-14)

Seis personajes generados con el modelo real contra la base de `dev`. A cada uno se le corrió el paso 2 dos veces:
sin afines (`get_embedder` reemplazado por `None`) y con afines. Hubo una sola corrida por caso, así que la
variación propia del modelo pesa tanto como el cambio. Los personajes con afines quedaron guardados en la cuenta del
dueño del proyecto.

| Personaje | Afines que trajo la búsqueda (de 20) | Elegidos de los afines | Qué cambió frente a sin afines |
| --- | --- | --- | --- |
| Maga 9, astrónoma | Augurio, Conocer las leyendas, Escudriñar, Clarividencia, Ojo arcano… | 6 de 14 | Casi igual. Cambió Descarga de fuego, Paso brumoso y Mensaje por Luz, Luces danzantes y Muro de fuerza |
| Maga 9, nigromante | Hablar con los muertos, Animar a los muertos, Falsa vida, Toque vampírico, Dulce descanso… | 6 de 14 | **Peor:** perdió Animar a los muertos, Toque helado y Detectar pensamientos, y sumó Escudo, Armadura de mago y Paso brumoso |
| Maga 9, curandera | Conjurar elemental, Inmovilizar persona, Hechizar persona, Dominar persona… | 2 de 14 | Ni mejor ni peor. Los afines no tienen nada de curación: la lista de mago no trae conjuros de curar |
| Clérigo 7, santuario de tormentas | Guardián de la fe, Auxilio, Espíritus guardianes, Escudo de fe… | 5 de 11 | Algo mejor: sumó Guardián de la fe y Moldear la piedra |
| Druida 6, bosque quemado | Fuego feérico, Localizar animales o plantas, Hablar con las plantas, Crecimiento vegetal… | 6 de 10 | Casi igual: dos cambios |
| Brujo 8, archihada | Maleficio, Embelesar, Destierro, Terreno alucinatorio, Risa horrible… | 6 de 9 | Mixto: perdió Hechizar persona y Risa horrible (muy de hadas) y sumó Destierro y Terreno alucinatorio |

**Lectura:**

- **La búsqueda funciona.** En casi todos los casos los afines son los conjuros que elegiría una persona: la
  nigromante es el mejor ejemplo.
- **El modelo no los prefiere.** `CHOICES_PROMPT` no dice qué es la sección «Afines a la historia»: solo pide «los
  que mejor encajen con su clase, su nivel y su historia». El modelo trata la lista como una más y equilibra hacia
  conjuros genéricos de supervivencia (Escudo, Armadura de mago).
- **Cuando la clase no tiene el tema, la búsqueda devuelve lo más cercano, que puede no tener nada que ver** (la
  curandera maga). No es un bug: es el límite de ordenar dentro de una lista fija.
- **`RELATED_SPELLS = 20` no es el problema.** Los afines buenos aparecen arriba, así que achicar o agrandar la lista
  no cambiaría lo que elige el modelo.

### Medición repetida (45 corridas, 2026-12-14)

Una segunda medición, hecha en otra sesión, repitió el caso de las magas con más rigor: tres historias, 5
repeticiones por caso y tres variantes, contra la base de `dev` con el modelo real. Las variantes fueron:

- **A**, sin RAG;
- **B**, el RAG actual: `embedding_text` completo y 20 afines;
- **C**, embebiendo solo la historia, con 10 afines.

Los resultados, por historia (astrónoma / nigromante / curandera):

| Métrica (promedio) | A | B | C |
| --- | --- | --- | --- |
| Conjuros temáticos, de 18 | 10,2 / 7,4 / 6,6 | 10,2 / 7,6 / 6,8 | 10,4 / 7,8 / 6,4 |
| Conjuros del «kit básico» (Escudo, Paso brumoso, Armadura de mago, Contrahechizo, Bola de fuego…) | 5,0 / 4,8 / 4,4 | 4,4 / 3,4 / 4,0 | 5,8 / 5,2 / 4,4 |
| Largo del mensaje del paso 2 | ~4.000 caracteres | ~6.600 (+65 %) | ~5.550 (+40 %) |

- **Las diferencias en lo temático son ruido**: 0,4 como mucho, con rangos que se superponen. El Jaccard entre corridas
  da 0,53–0,75 y no muestra ninguna tendencia. El modelo ya lee la historia y conoce la SRD, así que el RAG no
  agrega tema.
- **B baja un poco la jugabilidad**: menos conjuros del kit básico. Coincide con la primera medición.
- **Embeber solo la historia (C) da mejores afines.** En la astrónoma trae Ojo arcano, Clarividencia, Conocer las
  leyendas, Augurio, Escudriñar y Localizar objeto, en vez de Inmovilizar persona o Geas.

**Decisión pendiente del dueño del proyecto:** apagar el RAG con un setting (por ejemplo,
`RELATED_SPELLS_ENABLED=false` por defecto), pasar a embeber solo la historia y dejar la infraestructura armada para
cuando haya un uso que sí lo aproveche. La idea de explicar los afines en `CHOICES_PROMPT`, que salía de la primera
medición, quedaría para probarla con este mismo método de corridas repetidas.

**Costo mientras siga prendido:** con la tabla vacía (producción sin `OPENAI_API_KEY` en el workflow), cada generación
igual paga el embedding de la historia y puede esperar hasta 5 s para terminar con el mismo mensaje de siempre.

**Diferencias entre los documentos de diseño y el código:**

- **De dónde sale el embedder.** La spec lo inyectaba desde la ruta («como en personajes»); el plan, y el código,
  hacen que `choices.py` llame a `get_embedder()` directo (así los tests lo reemplazan con `monkeypatch`).
- **El tope de tiempo.** El plan dice que el paso 2 comparte «el tope de 90 s». El tope real de la API es de **80 s**
  (`GENERATION_TIMEOUT_SECONDS`); 90 s es el corte de la web ([reglas del modelo](model-rules.md#7-presupuesto-de-80-s-por-debajo-de-los-90-s-de-la-web)).

## Qué se hizo

- `ab95e76` (2026-12-13): «personajes parecidos» con `character_embeddings` (migración `d62bec814aa5`), la tarea de
  fondo y el backfill (`scripts/embed_characters.py`, que después pasó a ser `scripts/embed.py`).
- `89febb5`: diseño y plan de conjuros afines a la historia.
- `f7ee391`: el embedder pasa a un módulo común.
- `c2c9794`: vectores de conjuros de la SRD.
- `4563cc5`: `db:embed` también embebe los conjuros.
- `f8b845e`: conjuros afines a la historia en el paso de conjuros y dotes.

## Trampas

| Si… | Qué pasa | Qué lo protege |
| --- | --- | --- |
| Cambiás `EMBEDDING_DIMENSIONS` | Las columnas `vector(1536)` no coinciden | Nada automático: hace falta una migración |
| Cambiás `EMBEDDING_MODEL` y no corrés `db:embed` | Vectores de dos modelos mezclados: las distancias no significan nada | El campo `model` de cada fila, que `db:embed` usa para reembeber |
| Sembrás conjuros y no corrés `db:embed` | No salen como afines (siguen en «Otros») | En producción, `migrate-production.yml` lo corre después del seed si el environment tiene `OPENAI_API_KEY`; en los demás branches, nada |
| Usás la `Session` del pedido dentro del hilo que espera a OpenAI | Dos hilos con la misma sesión si se pasa el tope | La consulta separada en `related_spells` |
| El RAG falla o tarda | Nada: el mensaje sale como sin RAG | `test_slow_or_failing_embedder_falls_back_to_the_plain_message`, `test_failing_ranking_falls_back_to_the_plain_message` |
| El RAG cambia el esquema | El modelo dejaría de poder elegir conjuros legales | `test_schema_enum_does_not_change_with_related` |
| `embedder.py` importa un módulo de modelos | Import circular con `characters.models` | El docstring de `embedder.py` |
| Embebés tarjetas de usuario | Texto ajeno en el catálogo común | `test_refresh_embeds_once_and_skips_user_cards` |
| Borrás un conjuro | Su vector se borra solo (`ON DELETE CASCADE`) | `test_deleting_a_spell_deletes_its_vector` |
| Cambiás cómo se cuenta el costo | LangSmith deja de mostrar el costo de los embeddings | `test_embeddings_record_the_tokens_they_bill` (`tests/test_observability.py`) |

Los tests de `tests/test_spell_embeddings.py` usan la base: sin `TEST_DATABASE_URL` se saltean (ver
[tests y evals](testing-and-evals.md)).

## Archivos

| Archivo | Rol |
| --- | --- |
| `apps/api/embedder.py` | `Embedder`, `OpenAIEmbedder` (con la traza y el conteo de tokens), `get_embedder`, `EmbedderDep`, `content_hash`, `EMBEDDING_DIMENSIONS` |
| `apps/api/characters/embeddings.py` | `embedding_text`, `refresh_embeddings`, `refresh_embedding_task` |
| `apps/api/characters/similar.py` | La búsqueda de parecidos con HNSW |
| `apps/api/catalog/embeddings.py` | `spell_embedding_text`, `refresh_spell_embeddings`, `rank_spells` |
| `apps/api/agents/choices.py` | `related_limit`, `related_spells`, `rank_by_slot`, `spell_summary` y `build_choices_message` con afines |
| `apps/api/catalog/models.py` | `SpellEmbedding` (tabla `spell_embeddings`) |
| `apps/api/characters/models.py` | `CharacterEmbedding` (tabla `character_embeddings`, índice HNSW) |
| `apps/api/scripts/embed.py` | `db:embed`: backfill por lotes de personajes y conjuros |
| `apps/api/migrations/versions/92598f385d14_spell_embeddings.py` | Crea `spell_embeddings` |
| `apps/api/tests/test_spell_embeddings.py` | Texto, refresco, ranking y borrado en cascada |
| `apps/api/tests/test_choices.py` | Los afines en el mensaje, una sola llamada al embedder y las caídas al mensaje de siempre |
| `apps/api/settings.py` | `EMBEDDING_MODEL` (`text-embedding-3-small`), con la misma `OPENAI_API_KEY` |
