# Conjuros afines a la historia — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En el paso de conjuros y dotes del generador, mostrarle al modelo primero los conjuros más afines a la historia del personaje, con una línea de descripción, sin cambiar el `enum`.

**Architecture:** Los conjuros de la SRD se embeben una vez en `spell_embeddings` (pgvector, igual que `character_embeddings`). Al generar, se embebe el texto del personaje con `embedding_text`, se ordenan por distancia coseno los ids de cada casillero de conjuros y el mensaje agrupa «Afines a la historia» (con descripción) y «Otros» (solo nombre). Cualquier falla deja el mensaje como hoy.

**Tech Stack:** FastAPI, SQLModel, Alembic, pgvector 0.8 en Neon, `langchain-openai` (`OpenAIEmbeddings`, `text-embedding-3-small`, 1536 dims), pytest.

**Spec:** `docs/superpowers/specs/2026-12-13-spell-choices-rag-design.md`

## Global Constraints

- Código en inglés; comentarios, docstrings, commits y docs en español (`AGENTS.md`).
- El `enum` de `choices_schema` no cambia: mismas opciones, mismo orden `(level, id)`.
- Solo se embeben conjuros de la SRD (`owner_id IS NULL`); las dotes no se tocan.
- Vectores de 1536 dimensiones (`EMBEDDING_DIMENSIONS`), modelo `settings.embedding_model`.
- Afines por casillero: 20 en conjuros con nivel (`spells_*`), 5 en trucos (`cantrips_*`); ninguno si el casillero tiene menos opciones que eso.
- Descripción en el mensaje: primera oración de `descriptions[locale]`, recortada a 140 caracteres.
- Sin embedder, con error o pasado el tope de tiempo: el mensaje es **idéntico** al de hoy, y el paso 2 no falla por eso.
- Los tests nunca llaman a OpenAI: `FakeEmbedder` de `tests/conftest.py`.

## Review Focus

- OpenAI lento: embeber la historia puede tardar hasta ~60 s con los reintentos de `OpenAIEmbedder`, y el paso 2 comparte el tope de 90 s. Se espera como mucho `RELATED_TIMEOUT_SECONDS = 5`; después, el mensaje de siempre (test en Task 4).
- Conjuros recién sembrados y sin vector (no se corrió `db:embed`): `rank_spells` los omite y quedan en «Otros», no desaparecen (tests en Task 2 y Task 4).
- Conjuro sin descripción en el idioma del pedido, o sin descripción: se usa `en` y, si tampoco hay, la línea va sin « — » (test en Task 4).
- Multiclase con dos clases lanzadoras: una sola llamada a OpenAI para los dos casilleros (test en Task 4).
- Hoja con conjuros ya escritos por el usuario (no hay casilleros de conjuros): no se llama a OpenAI (test en Task 4).

---

### Task 0: Commitear lo pendiente

Las tareas siguientes tocan archivos con cambios sin commitear de retratos y de personajes parecidos (`settings.py`, `.env.example`, `conftest.py`, `lib/library.ts`, diccionarios, `docs/api/endpoints.md` mezclan las dos cosas). Separarlos por partes de archivo dejaría commits intermedios que no andan: va **un solo commit** con todo lo pendiente, más uno con el diseño y este plan.

- [ ] **Step 1:** `git add -A -- apps docs packages PRODUCT.md`, **sin** `apps/web/e2e/similar-characters.spec.ts` (todavía no se corrió) ni `docs/superpowers/`. Revisar `git status` antes de commitear: nada de `.env`.
- [ ] **Step 2:** Commit `feat: retratos con referencias y personajes parecidos con pgvector` (cuerpo: retratos con hoja de estilo y referencias; vectores de personajes, `GET /personajes/{id}/parecidos`, publicar personajes y la tira en la hoja).
- [ ] **Step 3:** `git add docs/superpowers && git commit -m "docs: diseño y plan de conjuros afines a la historia"`.

### Task 1: Embedder compartido

**Files:**
- Create: `apps/api/embedder.py`
- Modify: `apps/api/characters/embeddings.py`, `apps/api/characters/models.py`, `apps/api/scripts/embed_characters.py`, `apps/api/tests/conftest.py`, `apps/api/settings.py` (comentario)

**Interfaces:**
- Produces (`embedder.py`): `EMBEDDING_DIMENSIONS = 1536`; `content_hash(text: str) -> str`; `class Embedder(Protocol)` con `model: str` y `embed(texts: list[str]) -> list[list[float]]`; `class OpenAIEmbedder(model: str, api_key)`; `get_embedder() -> Embedder | None` (con `@lru_cache`); `EmbedderDep`.
- `embedder.py` importa solo `settings` y `langchain_openai`: nunca modelos (si no, hay ciclo con `characters.models`).

- [ ] **Step 1:** Mover esos nombres de `characters/embeddings.py` (y `EMBEDDING_DIMENSIONS` de `characters/models.py`) a `embedder.py`, sin cambiar el comportamiento. `characters/embeddings.py` y `characters/models.py` los importan de `embedder`; no dejar reexportaciones.
- [ ] **Step 2:** Actualizar los imports de `conftest.py` (`from embedder import get_embedder, EMBEDDING_DIMENSIONS`; `get_session_factory` sigue en `characters.embeddings`) y del script.
- [ ] **Step 3:** `cd apps/api && uv run pytest tests/test_similar_characters.py tests/test_characters_api.py -q`. Esperado: todo PASS.
- [ ] **Step 4:** Commit `refactor(api): el embedder pasa a un módulo común`.

### Task 2: Vectores de conjuros

**Files:**
- Modify: `apps/api/catalog/models.py` (modelo `SpellEmbedding`)
- Create: `apps/api/catalog/embeddings.py`, migración en `apps/api/migrations/versions/`, `apps/api/tests/test_spell_embeddings.py`
- Modify: `docs/database.md` (tabla nueva bajo «Catálogo»)

**Interfaces:**
- Consumes: `Embedder`, `content_hash`, `EMBEDDING_DIMENSIONS` de `embedder.py`.
- Produces:
  - `SpellEmbedding` (`__tablename__ = "spell_embeddings"`): `spell_id: int` PK con FK a `spells.id` `ON DELETE CASCADE`; `embedding: list[float]` (`Vector(EMBEDDING_DIMENSIONS)`); `content_hash: str` (64); `model: str` (64); `updated_at: datetime` (tz). **Sin índice HNSW.**
  - `spell_embedding_text(spell: Spell) -> str`: líneas `name: {names.en}`, `school: {school}`, `level: {level}` y la descripción `en` recortada a `SPELL_DESCRIPTION_LIMIT = 2000`. Si falta `en`, el primer idioma que haya.
  - `refresh_spell_embeddings(session: Session, embedder: Embedder, spells: Sequence[Spell]) -> int`: mismo patrón que `refresh_embeddings` de personajes (hash + modelo, un solo pedido, upsert `ON CONFLICT`). Ignora conjuros con `owner_id`.
  - `rank_spells(session: Session, query: list[float], spell_ids: Sequence[int]) -> list[int]`: los ids **con vector**, del más cercano al más lejano (`ORDER BY embedding <=> query`). Lista vacía si `spell_ids` está vacía.

- [ ] **Step 1: Tests que fallan** en `tests/test_spell_embeddings.py`, con `session` y `embedder` de `conftest.py`; cada test crea sus `Spell` de la SRD (`owner_id=None`) y hace `flush`:

```python
def test_text_is_english_and_drops_other_locales():
    spell = Spell(level=1, school="evocation", names={"en": "Guiding Bolt", "es": "Saeta guía"},
                  descriptions={"en": "A flash of light streaks toward a creature.", "es": "Un destello…"},
                  casting_time={}, range={})
    text = spell_embedding_text(spell)
    assert "name: Guiding Bolt" in text and "level: 1" in text and "A flash of light" in text
    assert "Saeta" not in text

def test_refresh_embeds_once_and_skips_user_cards(session, embedder): ...
    # 2 de la SRD + 1 con owner_id: refresh → devuelve 2; segunda llamada → 0 y len(embedder.calls) == 2.

def test_rank_orders_by_closeness_and_omits_unembedded(session, embedder): ...
    # «stars sky map», «stars night», «fire burn» embebidos; un cuarto sin vector.
    # query = embedder.embed(["stars sky"])[0] → rank_spells(...) == [stars_sky_map, stars_night, fire_burn]; el cuarto no está.

def test_deleting_a_spell_deletes_its_vector(session, embedder): ...
```

- [ ] **Step 2:** `uv run pytest tests/test_spell_embeddings.py -q`. Esperado: FAIL por import.
- [ ] **Step 3:** Agregar `SpellEmbedding` y generar la migración con `pnpm --filter @repo/api db:revision "spell embeddings"`. Revisarla con la skill `alembic-neon`: `down_revision = 'd62bec814aa5'`, sin índice, sin `CREATE EXTENSION` (ya existe), y el downgrade solo borra la tabla. Docstring en español como la de `d62bec814aa5`.
- [ ] **Step 4:** Implementar `catalog/embeddings.py`. Los tests aplican la migración solos (`conftest.py` corre `alembic upgrade head` contra `TEST_DATABASE_URL`).
- [ ] **Step 5:** `uv run pytest tests/test_spell_embeddings.py -q`. Esperado: PASS.
- [ ] **Step 6:** `pnpm --filter @repo/api db:rehearse` y después `pnpm --filter @repo/api db:migrate` (base de dev). Esperado: `alembic current` en la revisión nueva.
- [ ] **Step 7:** Commit `feat(api): vectores de conjuros de la SRD`.

### Task 3: Backfill de personajes y conjuros

**Files:**
- Rename: `apps/api/scripts/embed_characters.py` → `apps/api/scripts/embed.py`
- Modify: `apps/api/package.json` (`db:embed`), `apps/api/settings.py` y `apps/api/.env.example` (comentarios), `docs/api/endpoints.md`, docstrings de `characters/embeddings.py` y la migración `d62bec814aa5` donde nombran el script viejo; `docs/database.md` (cuándo correrlo: después de `db:seed`)

**Interfaces:**
- Consumes: `refresh_embeddings` (personajes), `refresh_spell_embeddings` (Task 2), `get_embedder`.

- [ ] **Step 1:** El script recorre personajes como hoy y después los conjuros de la SRD, en lotes por id (mismo `--batch`), e imprime los dos conteos.
- [ ] **Step 2:** `rg "embed_characters" apps docs` no devuelve nada.
- [ ] **Step 3:** `pnpm --filter @repo/api db:embed` contra dev. Esperado: «Listo» con todos los conjuros de la SRD embebidos; una segunda corrida embebe 0 de los dos.
- [ ] **Step 4:** Commit `feat(api): db:embed también embebe los conjuros`.

### Task 4: Afines en el mensaje del paso 2

**Files:**
- Modify: `apps/api/agents/choices.py`, `apps/api/tests/test_choices.py`, `docs/ai/stages.md` (Etapa 2: un párrafo y una caja en el diagrama)

**Interfaces:**
- Consumes: `get_embedder` (`embedder.py`), `embedding_text` (`characters/embeddings.py`), `rank_spells` (Task 2).
- Produces (en `agents/choices.py`; `choices.py` importa `get_embedder` y `rank_spells` por nombre, para que los tests los reemplacen con `monkeypatch.setattr(agents.choices, ...)`):
  - Constantes `RELATED_SPELLS = 20`, `RELATED_CANTRIPS = 5`, `RELATED_TIMEOUT_SECONDS = 5`, `SUMMARY_LIMIT = 140`.
  - `spell_summary(spell: Spell, locale: str) -> str`: `descriptions[locale]`, si no `en`, si no `""`; saltos de línea a espacios; hasta el primer `". "` inclusive del punto; más de 140 caracteres → 139 + `"…"`.
  - `related_spells(session: Session, payload: dict, slots: list[Slot]) -> dict[str, list[int]]` (sincrónica): `{}` si `get_embedder()` es None o no hay casilleros `field == "spells"` con al menos K opciones; si no, **un** `embed([embedding_text(payload)])` y, por casillero, los primeros K de `rank_spells(session, vector, ids del casillero)`.
  - `build_choices_message(payload, slots, related: Mapping[str, list[int]] | None = None, summaries: Mapping[int, str] | None = None) -> str`. Un casillero sin afines sale con la línea de hoy, carácter por carácter. Uno con afines:
    ```
    spells_wizard — Conjuros de mago (elegí 9):
    Afines a la historia:
    117:Conjuro 17(3) — Primera oración.
    …
    Otros: 106:Conjuro 6(1) 107:Conjuro 7(1) …
    ```
    Afines en el orden de `related`; «Otros» en el orden de `slot.options`; un afín sin resumen va sin « — ».
  - En `add_choices`: `summaries` desde `spells_by_class` con `request.locale`; `related = await asyncio.wait_for(run_in_threadpool(related_spells, session, payload, slots), RELATED_TIMEOUT_SECONDS)`. Cualquier `Exception` (incluido el `TimeoutError`) → `logger.warning(..., exc_info=True)` y `related = {}`.

- [ ] **Step 1: Tests que fallan** en `tests/test_choices.py`. Primero, un fixture autouse que ponga `agents.choices.get_embedder` en `lambda: None`, para que ningún test existente llame a OpenAI. Los catálogos sintéticos de `spells_of` llevan `descriptions={"es": f"Descripción {i}. Más texto."}`.

```python
def test_message_without_related_is_unchanged():
    _, slots = slots_for(payload())
    before = build_choices_message(payload(), list(slots.values()))
    assert build_choices_message(payload(), list(slots.values()), related={}, summaries={}) == before

def test_related_come_first_with_summary_and_the_rest_by_name():
    # related={"spells_wizard": [117, 112]}, summaries={117: "Descripción 17.", 112: ""}
    # → "Afines a la historia:\n117:Conjuro 17(3) — Descripción 17.\n112:Conjuro 12(2)\nOtros: 106:Conjuro 6(1)"
    #   y ni 117 ni 112 aparecen después de "Otros:".

def test_schema_enum_does_not_change_with_related(monkeypatch, embedder): ...
    # choices_schema(slots) idéntico con y sin embedder.

def test_add_choices_uses_one_embedding_for_every_spell_slot(monkeypatch, embedder): ...
    # Multiclase wizard 5 + cleric 5; get_embedder → embedder; rank_spells → lambda s, q, ids: list(reversed(ids)).
    # len(embedder.calls) == 1 y el mensaje de FakeAgent tiene dos "Afines a la historia:".

def test_no_embedding_when_the_sheet_already_has_spells(monkeypatch, embedder): ...
    # sheet={"cantrips_and_spells.0.name": "x"} → embedder.calls == [].

def test_slow_or_failing_embedder_falls_back_to_the_plain_message(monkeypatch): ...
    # (a) embedder.embed hace time.sleep(1) con RELATED_TIMEOUT_SECONDS = 0.05; (b) embed tira RuntimeError.
    # En los dos, el mensaje de FakeAgent == build_choices_message(payload, slots) y add_choices devuelve conjuros.

def test_spell_summary():
    # primera oración; fallback a "en"; "" sin descripciones; 300 caracteres sin punto → len 140 y termina en "…".
```

- [ ] **Step 2:** `uv run pytest tests/test_choices.py -q`. Esperado: FAIL en los nuevos y PASS en los viejos.
- [ ] **Step 3:** Implementar lo de Interfaces en `choices.py`.
- [ ] **Step 4:** `uv run pytest tests/test_choices.py tests/test_generation_route.py tests/test_observability.py -q`. Esperado: PASS.
- [ ] **Step 5:** Actualizar `docs/ai/stages.md` (Etapa 2): qué se ordena, por qué no se recorta y qué pasa si falla.
- [ ] **Step 6:** Commit `feat(api): conjuros afines a la historia en el paso de conjuros y dotes`.

### Task 5: Verificación y medición

- [x] **Step 1:** `cd apps/api && uv run pytest -q`. Esperado: todo PASS (antes de este plan: 390).
- [x] **Step 2:** Medición con el modelo real. Script descartable en el scratchpad, sin commitear: tres historias para la misma maga humana de nivel 9 (astrónoma que cartografía el cielo, nigromante que habla con los muertos de su familia, curandera de pueblo). Llamar a `add_choices` con la sesión de dev, primero con `agents.choices.get_embedder = lambda: None` y después con el embedder real; imprimir los nombres de los conjuros elegidos de cada corrida y el mensaje con afines de la astrónoma.
- [x] **Step 3:** Mostrarle al usuario la tabla antes/después. Juzgar con él si las elecciones son más temáticas y siguen siendo jugables, y si hay que ajustar `RELATED_SPELLS`.

> **Resultado (2026-12-14):** 426 tests pasan. La medición se hizo con seis personajes (las tres magas, más un
> clérigo, una druida y un brujo): la búsqueda trae buenos afines, pero el modelo no los prefiere, porque
> `CHOICES_PROMPT` no explica la sección «Afines a la historia». `RELATED_SPELLS` no se tocó. La tabla y la lectura
> están en `docs/ai/embeddings-and-rag.md` → «Medición (Tarea 5, 2026-12-14)».
