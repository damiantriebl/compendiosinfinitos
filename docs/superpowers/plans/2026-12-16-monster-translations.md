# Traducción de los monstruos de la SRD — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Los 330 monstruos de la SRD con nombres y prosa en español y portugués, guardados en `monsters.texts` y
aplicados sobre el payload con caída al inglés campo por campo.

**Architecture:** Las traducciones viven en 11 lotes versionados (`scripts/srd/monster_texts/monsters-NN.json`). Un
módulo Python (`scripts/srd/monster_texts.py`) los extrae del seed, los valida (`check_texts`) y los vuelca en
`seeds/monsters.json` (`names` y `texts`), que el seed carga en una columna JSONB nueva. En TypeScript,
`applyMonsterTexts` pisa los textos del payload antes de `Monster.fromPayload`. Traducen subagentes, un lote cada uno.

**Tech Stack:** Python 3.13 + uv, SQLModel, Alembic, Neon Postgres (JSONB), pytest; TypeScript, Vitest (`@repo/rules`).

**Spec:** `docs/superpowers/specs/2026-12-16-monster-translations-design.md`

## Global Constraints

- Código en inglés; comentarios, docstrings, commits y docs en español (`AGENTS.md`).
- Los archivos que escribe Python van con `newline="\n"` (sin CRLF).
- Migración solo expand: `monsters.texts` JSONB `NOT NULL DEFAULT '{}'::jsonb`.
- `texts[locale]` = `{ source: "en", source_hash, …campos }`; los nombres traducidos, en `names` (`{ en, es, pt }`).
- Campos traducibles: `tag`, `speed_text`, `langs`, `gear`, `sense_notes`, `res`/`imm`/`vuln`/`cond_imm` (con `null` en
  los ids), `traits`/`actions`/`bonus`/`reactions`/`legendary` (`name`, `desc` y, en las acciones, `reach` si es texto).
- Topes de largo de `fromPayload` (`packages/rules/src/monster.ts`): nombre del monstruo 80, nombre de rasgo 80, de
  acción 60, `tag` 40, `reach` y `speed_text` 200, nota de sentido 80, `desc` 2000.
- Distancias en la prosa: marcadores con metros, `⟦18⟧`, `⟦6/18⟧`; en inglés con forma (`feet`, `ft`, `foot`,
  `mile`), en es/pt sin forma o `mile`; un `+` después del número es «o más» (`⟦6+|feet⟧` → «20+ feet»). Regex:
  `⟦(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)(\+)?(?:\|(feet|ft|foot|mile))?⟧`. Las pulgadas («1 inch», 9 frases) no
  llevan marcador: la traducción las escribe en centímetros («2,5 cm»).
  Metros de un marcador = pies × 0,3 redondeado a 2 decimales; de vuelta, pies = `Math.round(m * 10 / 3)` (exacto).
- **Orden de ejecución:** Task 1, Task 9, Task 10, Task 2, Task 4, Task 3, Task 5, Task 6, Task 7, Task 8 (las 9 y 10
  se agregaron después de aprobar el plan; ver los `Ruling:` del ledger).
- Lotes fijos: `monsters-01` 1–29, `-02` 30–51, `-03` 52–72, `-04` 73–96, `-05` 97–127, `-06` 128–148, `-07` 149–175,
  `-08` 176–195, `-09` 196–214, `-10` 215–256, `-11` 257–330.
- Términos: la tabla del spec, copiada al glosario (Task 5), manda en los 11 lotes.
- `db:migrate` y `db:seed` piden permiso (reglas `ask`); `db:seed` solo contra el branch `dev`.
- Nunca leer archivos `.env`.

## Review Focus

- **Una acción estructurada cuyo `desc` traducido repite el impacto que ya escribe el motor** («Impacto: 12 (2d6 +
  5)…»): la ficha lo mostraría dos veces. Tiene que fallar el chequeo de números (dados de más). El test va en la
  Task 2.
- **Coma decimal contra separador de miles:** «4,5 m» es un número; «1,000 feet» en inglés es mil. La extracción de
  números no los puede confundir. El test va en la Task 2.
- **Traducción vieja después de re-parsear el inglés:** el hash no coincide. Tiene que ser un aviso con los ids, no un
  error, y `--write` carga igual. El test va en la Task 3.
- **Un `texts` con tipos raros** (`langs` como string, `traits` que no son objetos, claves desconocidas):
  `applyMonsterTexts` ignora ese campo y no tira error. Es para cuando el script de sincronización o un homebrew traigan
  basura. El test va en la Task 1.
- **Un lote que falta, o una fila sin `texts`:** el seed carga igual, el monstruo se ve en inglés y `_upsert` no se
  rompe porque todas las filas tienen las mismas claves. El test va en la Task 3.

---

### Task 1: `applyMonsterTexts` en `@repo/rules`

**Files:**
- Create: `packages/rules/src/monster-texts.ts`
- Create: `packages/rules/src/monster-texts.test.ts`
- Modify: `packages/rules/src/index.ts` (agregar `export * from "./monster-texts";`)

**Interfaces:**
- Produces:
  ```ts
  export interface EntryText { name: string; desc?: string }
  export interface ActionText extends EntryText { reach?: string }
  export interface MonsterTexts {
    name?: string; source?: string; source_hash?: string;
    tag?: string; speed_text?: string; langs?: string[]; gear?: string[];
    sense_notes?: Partial<Record<SenseKey, string>>;
    res?: (string | null)[]; imm?: (string | null)[]; vuln?: (string | null)[]; cond_imm?: (string | null)[];
    traits?: EntryText[]; actions?: ActionText[]; bonus?: EntryText[]; reactions?: EntryText[]; legendary?: EntryText[];
  }
  export function applyMonsterTexts(payload: MonsterPayload, texts?: MonsterTexts | null): MonsterPayload
  ```
  Recibe `unknown` adentro: no confía en la forma de `texts`. Devuelve un objeto nuevo y no muta el payload.

- [ ] **Step 1: Tests que fallan** (`monster-texts.test.ts`, `describe("applyMonsterTexts")`). Usar un payload chico
  armado en el test, con `tag`, `langs`, un rasgo, una acción con `reach` de texto, una con `reach` numérico, una con
  `desc` que empieza con coma, `res: ["fire", "Damage from magic"]` y `sense_notes`:
  - `without texts returns the same payload`: `toEqual(payload)`, y con `null` igual.
  - `replaces name, tag, langs, traits and text reach`: `name`, `tag`, `langs[0]`, `traits[0].name` y `.desc`, y
    `actions[i].reach` de texto, traducidos. El `reach` numérico, los `dice`, `dmg` y `save` quedan iguales.
  - `keeps English for a list with another length`: `traits` con un elemento de más → `traits` en inglés, `langs`
    traducido.
  - `null keeps the id in res`: `res: [null, "Daño mágico"]` → `["fire", "Daño mágico"]`.
  - `sense notes only for senses the payload has`: una nota de un sentido que el payload no tiene no aparece.
  - `ignores fields with the wrong type`: `langs: "x"`, `traits: [1]`, `tag: 3` y `foo: 1` → esos campos en inglés,
    sin excepción.
  - `does not mutate the payload`: `structuredClone` antes y `toEqual` después.
  - `the result reads without warnings`: `Monster.fromPayload(applyMonsterTexts(p, t)).warnings` es `[]`.
- [ ] **Step 2:** `pnpm --filter @repo/rules exec vitest run src/monster-texts.test.ts` → FAIL (no existe el módulo).
- [ ] **Step 3: Implementar `applyMonsterTexts`.**
  - Un string reemplaza solo si el original existe y el traducido es string no vacío.
  - Una lista, solo si tiene el mismo largo y cada elemento tiene el tipo esperado.
  - En las entradas: `name` siempre que sea string no vacío; `desc` y `reach` solo si el original los tiene como string.
  - `res`/`imm`/`vuln`/`cond_imm`: `null` conserva el original.
- [ ] **Step 4:** el mismo comando → PASS. `pnpm --filter @repo/rules check-types` y `lint` sin errores.
- [ ] **Step 5:** commit `feat(rules): applyMonsterTexts, traducciones de monstruos con caída al inglés`.

### Task 2: Extraer y validar textos: `monster_texts.py`

**Files:**
- Create: `apps/api/scripts/srd/monster_texts.py`
- Create: `apps/api/tests/test_monster_texts.py`

**Interfaces:**
- Produces (todas en `scripts/srd/monster_texts.py`, importable desde `tests/` agregando `scripts/srd` a `sys.path`,
  como hace `test_monsters.py` con lo que necesita):
  - `LOTS: dict[str, tuple[int, int]]` (los rangos de Global Constraints); `lot_of(monster_id: int) -> str`.
  - `english_texts(payload: dict) -> dict`: los campos traducibles del payload con la forma de `MonsterTexts`, sin
    `name` y con `null` en los ids de `res`/`imm`/`vuln`/`cond_imm`. Los ids de daño y de condición, en constantes
    `DAMAGE_IDS` y `CONDITION_IDS`, copia de `DAMAGE_TYPES` y `CONDITIONS` de `packages/rules/src/tables.ts`.
  - `source_hash(name: str, english: dict) -> str`: sha256 hex de
    `json.dumps({"name": name, **english}, sort_keys=True, ensure_ascii=False, separators=(",", ":"))`.
  - `check_texts(english: dict, translated: dict, locale: Literal["es", "pt"]) -> list[str]`: los errores (lista
    vacía = pasa). Cada mensaje nombra el campo («actions[2].desc: …»).
  - `check_name(name: str) -> list[str]`.

- [ ] **Step 1: Tests que fallan** (`test_monster_texts.py`). Fixture: el Aboleth de `seeds/monsters.json` y una
  traducción española mínima válida, armada a mano en el test, para algunos rasgos. Tests:
  - `test_english_texts_of_the_aboleth`: tiene `langs`, `traits` y `actions`; una acción con `reach` de texto lo
    incluye; ninguna con `reach` numérico; no hay `name` en la raíz.
  - `test_source_hash_changes_with_the_text`: mismo texto → mismo hash; un `desc` cambiado → otro hash.
  - `test_a_good_translation_passes`: `check_texts(...) == []`.
  - Un error por cada regla del spec, con el texto que se espera en el mensaje:
    - `test_dice_must_match`: «2d6» → «2d8».
    - `test_dc_must_match`: «DC 14» → «CD 15».
    - `test_bonus_and_uses_must_match`: «+9» y «3/Day».
    - `test_distances_use_the_same_markers`: inglés «a ⟦18|foot⟧ Cone» → «un cono de ⟦18⟧» pasa; «⟦17⟧» falla; «un
      cono de 18 m» (a mano) falla; «⟦18|foot⟧» en español falla (forma solo del inglés).
    - `test_marker_numbers_are_not_counted`: los números de adentro de los marcadores no entran en la comparación de
      números («⟦4.5⟧» no es un 4 ni un 5 sueltos).
    - `test_paragraphs_must_match`: un `\n` de menos.
    - `test_leading_comma_is_kept`.
    - `test_list_lengths_must_match`.
    - `test_english_words_are_errors`: «the creature» en la traducción.
    - `test_spell_names_are_translated`: un `desc` de Spellcasting con «Detect Magic» → tiene que aparecer el nombre
      en español de `seeds/spells.json` (sin distinguir mayúsculas).
    - `test_conditions_are_translated`: «has the Prone condition» → «Derribad» (por raíz: se aceptan género y número).
    - `test_gear_uses_forge_names`: «Shortsword» en `gear` → el nombre de la Forja en el idioma.
    - `test_lengths_respect_the_engine_caps`: un nombre de acción de 61 caracteres falla.
    - `test_structured_desc_cannot_repeat_the_hit`: un `desc` de acción estructurada con «Impacto: 12 (2d6 + 5)»
      falla por los dados.
  - `test_check_name`: vacío, con `;` o con salto de línea → error.
- [ ] **Step 2:** `cd apps/api; uv run pytest tests/test_monster_texts.py -q` → FAIL (ImportError).
- [ ] **Step 3: Implementar.**
  - **Marcadores:** el multiconjunto de valores (`18`, `6/18`) del inglés tiene que ser igual al de la traducción; las
    formas en es/pt, vacías o `mile`. Una distancia a mano (`\d+(?:[.,]\d+)?\s?(?:m|km)\b`) es error.
  - **Números:** quitar primero los marcadores y los dados (`\d+d\d+`; los dados se comparan aparte). Después se
    compara el multiconjunto de números que quedan. En inglés la coma es de miles; en es/pt el punto es de miles y la
    coma, decimal.
  - **Palabras prohibidas**, con límite de palabra y respetando mayúsculas: `the`, `and`, `creature`, `creatures`,
    `damage`, `target`, `its`, `with`, `that`, `feet`, `foot`, `ft`, `Saving Throw`, `Attack Roll`, `Hit Points`.
    Además «pies», «pés», «lb» y «libras».
  - **Conjuros:** solo en las entradas cuyo inglés tiene «spell save DC», «At Will» o «/Day». Nombres de
    `seeds/spells.json`, con caché.
  - **Equipo:** nombres de `seeds/forge.json`, con caché.
  - **Condiciones:** `CONDITION_NAMES` (id → `{en, es, pt}`, copia de `CONDITIONS`), comparando la raíz del nombre (sin
    la última letra) sin distinguir mayúsculas.
- [ ] **Step 4:** el mismo comando → PASS.
- [ ] **Step 5:** commit `feat(api): extraer y validar las traducciones de los monstruos`.

### Task 3: Lotes, `--dump`/`--check`/`--write` y el seed

**Files:**
- Modify: `apps/api/scripts/srd/monster_texts.py` (CLI y lotes)
- Modify: `apps/api/scripts/srd/build_monster_seed.py` (`read_names` sin `es`/`pt`; aplicar los lotes al final)
- Modify: `apps/api/scripts/srd/monster_names.tsv` (quedan las columnas `id` y `en`)
- Modify: `apps/api/seeds/monsters.json` (toda fila con `texts`, aunque sea `{}`)
- Test: `apps/api/tests/test_monster_texts.py`

**Interfaces:**
- Consumes: `english_texts`, `source_hash`, `check_texts`, `check_name`, `LOTS` (Task 2).
- Produces:
  - `TEXTS_DIR = HERE / "monster_texts"`; `load_lot(lot: str) -> dict[str, dict] | None` (None si el archivo no
    existe).
  - `dump_lot(rows: list[dict], lot: str) -> dict`: `{ "<id>": {"_en", "_source_hash", "en": english_texts(...)} }`.
  - `check_lot(rows: list[dict], lot: str, data: dict) -> tuple[list[str], list[str]]` (errores, avisos):
    - errores: ids exactos del lote, `_en`, `check_name` de `names.es`/`names.pt` y nombres repetidos en el idioma
      contra los demás lotes; `check_texts` de `es` y `pt`;
    - aviso: «viejo» si `_source_hash` no coincide con el actual.
  - `merge_texts(rows: list[dict]) -> list[dict]`: devuelve las filas con `names.es`/`names.pt` y
    `texts = {loc: {"source": "en", "source_hash": _source_hash, **data[loc]}}` de los lotes que existen; sin lote,
    `texts = {}`. Orden de claves de cada fila: `id`, `names`, `texts`, `payload`. Si un lote tiene errores, lanza
    `SystemExit` con todos los errores.
  - CLI: `uv run python scripts/srd/monster_texts.py --dump monsters-01` (imprime el JSON), `--check [lote]` (sin lote:
    todos los que existen; sale con 1 si hay errores; imprime los avisos) y `--write` (`merge_texts` sobre
    `seeds/monsters.json`, reescrito con `indent=1` y LF, como `build_monster_seed.py`).

- [ ] **Step 1: Tests que fallan:**
  - `test_dump_has_the_lot_ids`: `dump_lot(rows, "monsters-01")` tiene los ids 1..29, con `_en` y `_source_hash`.
  - `test_check_lot_reports_missing_and_extra_ids`.
  - `test_stale_hash_is_a_warning`: con un `_source_hash` cambiado, `errors == []` y hay un aviso que nombra el id.
  - `test_merge_without_lots_keeps_english`: con `TEXTS_DIR` apuntando a un `tmp_path` vacío (monkeypatch), cada fila
    tiene `texts == {}` y `names == {"en": …}`.
  - `test_merge_with_a_lot`: un lote de un solo monstruo en `tmp_path` (y el resto vacío) → esa fila con `names.es` y
    `texts.es.source_hash`, y las demás con `texts == {}`.
  - `test_every_seed_row_has_texts`: en `seeds/monsters.json`, las claves de cada fila son `["id", "names", "texts",
    "payload"]`.
  - `test_committed_lots_pass` (parametrizado por los lotes que existan en `TEXTS_DIR`; si no hay, `skip`):
    `check_lot(...)[0] == []`.
- [ ] **Step 2:** `uv run pytest tests/test_monster_texts.py -q` → los nuevos fallan.
- [ ] **Step 3:** implementar el CLI y los lotes.
  - Sacar `es` y `pt` de `monster_names.tsv` (y de `read_names`).
  - Al final de `main()` de `build_monster_seed.py`, `seed = merge_texts(seed)` antes de escribir.
  - Correr `uv run python scripts/srd/monster_texts.py --write`, para que `seeds/monsters.json` tenga `texts: {}` en
    todas las filas.
- [ ] **Step 4:** `uv run pytest tests/test_monster_texts.py tests/test_monsters.py -q` → PASS.
- [ ] **Step 5:** commit `feat(api): lotes de traducción de monstruos y su volcado en el seed`.

### Task 4: Columna `monsters.texts`

**Files:**
- Modify: `apps/api/catalog/models.py` (`Monster.texts`, como `ForgeItem.stats`)
- Create: `apps/api/migrations/versions/<rev>_monster_texts.py` (autogenerada y revisada)
- Test: `apps/api/tests/test_monsters.py`

**Interfaces:**
- Consumes: filas del seed con `texts` (Task 3). `catalog/seed.py` no cambia: `_upsert` toma las columnas de la
  primera fila, y todas tienen `texts`.
- Produces: `Monster.texts: dict[str, Any]`, una columna `JSONB NOT NULL DEFAULT '{}'::jsonb`. El docstring del modelo
  explica `{ locale: { source, source_hash, …campos } }`.

- [ ] **Step 1: Test que falla:** `test_seed_loads_the_texts(session)`. Después de `seed_catalog(session)`, el `texts`
  de la fila 1 es igual al del seed y `localized(row.names, "es")` da `names["es"]` si está, o `names["en"]`.
- [ ] **Step 2:** `uv run pytest tests/test_monsters.py -q` contra `TEST_DATABASE_URL` → falla, porque la columna no
  existe.
- [ ] **Step 3:** agregar la columna al modelo.
  - `pnpm --filter @repo/api db:revision "monster texts"`.
  - Revisar el script: solo `add_column` con `server_default=sa.text("'{}'::jsonb")`, y `downgrade` = `drop_column`.
  - Docstring en español: «expand puro; el downgrade borra las traducciones».
- [ ] **Step 4:**
  - `pnpm --filter @repo/api db:rehearse`: upgrade, check, downgrade -1, upgrade. Tiene que dar todo OK.
  - Después, `uv run pytest -q` completo con la base de test: PASS.
- [ ] **Step 5:**
  - Commit `feat(api): columna texts en monsters`.
  - `pnpm --filter @repo/api db:migrate` en `dev`, con permiso.

### Task 5: Glosario y nombres de la SRD 5.1

**Files:**
- Modify: `docs/glossary.md` (sección «Bloque de estadísticas (monstruos)», después de «Enumeraciones»)
- Create: `apps/api/scripts/srd/parse_monster_names_es.py`

**Interfaces:**
- Produces:
  - la tabla de términos que leen los traductores;
  - `C:/tmp/srd/es_monster_names.txt`, con un nombre por línea y el tipo de la 5.1 al lado, para elegir los nombres
    oficiales.

- [ ] **Step 1:** copiar al glosario la tabla de términos del spec, con columnas Inglés | Español | Portugués.
- [ ] **Step 2:** sumar los nombres de rasgos y acciones que se repiten en 2 lotes o más y no están en la tabla.
  - Para listarlos: los `name` de `english_texts` de todas las filas, sin lo que va entre paréntesis, agrupados por
    `lot_of(id)`.
  - Cada uno con su traducción, con el mismo criterio que la tabla.
- [ ] **Step 3:** `parse_monster_names_es.py es.txt out.txt`.
  - En la SRD 5.1 en español, el nombre es la línea anterior a «Tipo Tamaño, alineamiento» (`Aberración Grande, legal
    malvada`).
  - Verificar a mano que saque más de 250 nombres y que incluya «Aboleth» y «Acechador invisible».
- [ ] **Step 4:** `pnpm --filter docs build` → OK. Commit `docs: términos del bloque de estadísticas en el glosario`.

### Task 6: Traducir los 11 lotes

Un subagente por lote, en paralelo (los lotes no se pisan).

**Lo que recibe cada traductor:**
- el `--dump` de su lote;
- la sección de términos del glosario;
- los criterios del spec («Criterios de traducción»);
- `C:/tmp/srd/es_monster_names.txt`;
- la tabla de nombres de conjuros (`spell_names.tsv`) y de condiciones, y los nombres de la Forja de su equipo.

**Lo que escribe:** `apps/api/scripts/srd/monster_texts/monsters-NN.json`, con la forma del spec: `_en` y
`_source_hash` copiados del dump, `names`, `es` y `pt` con las mismas claves que `en`. La clave `en` del dump no se
guarda (el inglés ya está en el seed).

**Reglas del traductor:**
- En `desc` de acciones estructuradas, solo lo que sigue al daño.
- Respetar la coma inicial.
- Los `\n` iguales.
- `reach` de texto traducido.
- Las distancias, con el marcador del inglés sin la forma (`⟦9|feet⟧` → `⟦9⟧`; `⟦1500|mile⟧` queda igual).
- Voseo.
- No inventa ni saca reglas.

**Definición de hecho por lote:** `uv run python scripts/srd/monster_texts.py --check monsters-NN` sin errores.

- [ ] **Step 1:** despachar los 11 traductores, con el lote como único archivo que pueden escribir.
- [ ] **Step 2:** con cada lote que vuelve:
  - correr `--check`;
  - si hay errores, devolvérselos al mismo subagente (máximo 2 vueltas) o corregirlos a mano;
  - leer al azar 3 monstruos por lote, en los dos idiomas, mirando el sentido, no solo el chequeo.
- [ ] **Step 3:** commit por lote o por tanda: `feat: traducción de los monstruos NN–MM (es, pt)`.

### Task 7: Volcar, probar en los tres idiomas y cargar

**Files:**
- Modify: `apps/api/seeds/monsters.json` (`--write`)
- Modify: `packages/rules/src/srd-monsters.test.ts`

**Interfaces:**
- Consumes: `applyMonsterTexts` (Task 1); `names` y `texts` del seed (Task 3).

- [ ] **Step 1: Tests nuevos** en `srd-monsters.test.ts`. `SeedRow` suma `texts: Partial<Record<"es" | "pt",
  MonsterTexts>>`.
  - `translated blocks read without warnings`: para `es` y `pt`, cada fila con
    `applyMonsterTexts(payload, { ...texts[loc], name: names[loc] })` → `warnings` vacío, y el bloque se arma.
  - `translated blocks have no feet`: en esos bloques (unidad por defecto), ningún string tiene `/\b(feet|foot|ft)\b/`
    ni `⟦`.
  - `the unit can be switched`: el Aboleth en `es` con `{ unit: "ft" }` tiene «pies» y no «m»; en `en` con
    `{ unit: "m" }`, «36 m» en los idiomas.
  - `a monster without texts stays in English`: una fila con `texts: {}` → `name` igual al inglés.
- [ ] **Step 2:**
  - `uv run python scripts/srd/monster_texts.py --write`, que valida todo y reescribe el seed;
  - `pnpm --filter @repo/rules exec vitest run` → PASS;
  - `uv run pytest -q` → PASS, con `test_committed_lots_pass` en los 11.
- [ ] **Step 3:** `pnpm --filter @repo/api db:seed` en `dev`, con permiso.
  - Comprobar con SQL: `SELECT count(*) FROM monsters WHERE texts ? 'es'` → 330.
  - Y `SELECT names->>'es' FROM monsters WHERE id = 204` → el nombre de la Tarrasca.
- [ ] **Step 4:** commit `feat: monstruos traducidos en el seed`.

### Task 8: Docs y PR

**Files:**
- Modify:
  - `apps/api/scripts/srd/README.md` (sección «Monstruos»: lotes, comandos, chequeo, criterios);
  - `docs/packages/rules-monsters.md` (`applyMonsterTexts`, archivos);
  - `docs/database.md` (columna `texts`);
  - `docs/api/database-and-migrations.md` (fila de la migración).

- [ ] **Step 1:** escribir los docs. En `rules-monsters.md`, quitar «Los nombres y textos están solo en inglés».
- [ ] **Step 2:** verificar:
  - `pnpm --filter docs build`;
  - `pnpm lint`, `pnpm check-types` y `pnpm test`;
  - todo tiene que pasar.
- [ ] **Step 3:** commit de docs.
  - Push de `feat/monster-translations` y PR con el template.
  - Avisar en el PR que al mergear `migrate-production.yml` aplica la columna y el seed en `main`.

### Task 9: Unidad de distancia en el motor (va después de la Task 1)

**Files:**
- Modify: `packages/rules/src/format.ts`
- Modify: `packages/rules/src/monster.ts` (`toStatBlock`, `resolveAction`)
- Test: `packages/rules/src/distance.test.ts` (nuevo); `i18n.test.ts` y `rules.test.ts` siguen pasando sin cambios

**Interfaces:**
- Produces (en `format.ts`):
  - `export type DistanceUnit = "m" | "ft"`; `export const defaultUnit = (locale: Locale): DistanceUnit` («ft» en
    inglés, «m» en es/pt).
  - `distanceValue`, `distanceUnit` y `formatDistance` suman `unit?: DistanceUnit` (el último parámetro u opción),
    sin cambiar lo que devuelven sin él.
  - `export function renderDistances(text: string, locale: Locale, unit?: DistanceUnit): string`: reemplaza cada
    marcador. Un texto sin marcadores vuelve igual.
- Produces (en `monster.ts`): `toStatBlock(locale?: Locale, options?: { unit?: DistanceUnit })` y
  `resolveAction(a, locale, unit?)`. Todo string de prosa del bloque pasa por `renderDistances`: rasgos, acciones,
  `reach` de texto, idiomas, `speed_text`, notas de sentidos, listas de texto libre y descripción.

- [ ] **Step 1: Tests que fallan** (`distance.test.ts`):
  - `renderDistances` en `en` con pies: «⟦9|feet⟧» → «30 feet»; «⟦0.6|feet⟧» → «2 feet»; «⟦18|foot⟧ Cone» →
    «60-foot Cone»; «⟦36|ft⟧.» → «120 ft.»; «⟦6/18|ft⟧.» → «20/60 ft.»; «⟦1500|mile⟧» → «1 mile».
  - En `en` con metros: «⟦9|feet⟧» → «9 meters»; «⟦18|foot⟧» → «18-meter»; «⟦4.5|ft⟧» → «4.5 m»; «⟦1500|mile⟧» →
    «1.5 km».
  - En `es`: «⟦4.5⟧» → «4,5 m»; con pies, «15 pies»; «⟦0.3⟧» con pies → «1 pie». En `pt` con pies, «15 pés».
  - Un texto sin marcadores vuelve igual; un marcador mal formado (`⟦x⟧`) queda tal cual.
  - `toStatBlock("en", { unit: "m" })` del monstruo de `rules.test.ts`: velocidad y sentidos en metros, ataque «reach
    1.5 m»; `toStatBlock("es", { unit: "ft" })`: «pies».
- [ ] **Step 2:** `pnpm --filter @repo/rules exec vitest run src/distance.test.ts` → FAIL.
- [ ] **Step 3:** implementar. La unidad de los bloques en pies sigue siendo «ft.» en inglés.
- [ ] **Step 4:** `pnpm --filter @repo/rules exec vitest run` → PASS (incluidos `i18n.test.ts` y `rules.test.ts`
  sin cambios), y `check-types` y `lint`.
- [ ] **Step 5:** commit `feat(rules): unidad de distancia elegible y marcadores en la prosa de los monstruos`.

### Task 10: Marcadores en el inglés del seed (va después de la Task 9)

**Files:**
- Modify: `apps/api/scripts/srd/parse_monsters_en.py` (corregir «N-footwide» → «N-foot-wide» y «Nfoot» → «N-foot»)
- Modify: `apps/api/scripts/srd/build_monster_seed.py` (`mark_distances(text: str) -> str`, aplicada a los campos de
  prosa del payload al final de `build()`)
- Modify: `apps/api/seeds/monsters.json` (regenerado)
- Test: `apps/api/tests/test_monsters.py`; `packages/rules/src/srd-monsters.test.ts` (gated con `SRD_MONSTERS`)

**Interfaces:**
- Produces:
  - `mark_distances(text)`, que pasa «30 feet» → «⟦9|feet⟧», «60-foot» → «⟦18|foot⟧», «120 ft» → «⟦36|ft⟧» (el
    punto queda afuera), «20/60 ft» → «⟦6/18|ft⟧» y «1 mile» → «⟦1500|mile⟧»;
  - el seed con marcadores en la prosa inglesa. `english_texts` (Task 2) los ve tal cual.

- [ ] **Step 1: Tests que fallan:**
  - `test_mark_distances`: un caso por forma, con los de arriba, y un texto sin distancias que vuelve igual.
  - `test_seed_prose_has_no_raw_distances`: ningún campo de prosa del seed tiene `\b(feet|foot|ft|miles?)\b` fuera de
    un marcador.
- [ ] **Step 2:** `uv run pytest tests/test_monsters.py -q` → FAIL.
- [ ] **Step 3:**
  - Implementar `mark_distances` y aplicarla.
  - Corregir el parser.
  - Regenerar el crudo: `python -X utf8 scripts/srd/parse_monsters_en.py C:/tmp/srd/en.txt C:/tmp/srd/monsters_en.json`.
  - Regenerar el seed: `uv run python -X utf8 scripts/srd/build_monster_seed.py`. Tienen que seguir saliendo 503
    acciones estructuradas y 304 de texto.
- [ ] **Step 4:**
  - `uv run pytest tests/test_monsters.py -q` → PASS.
  - `SRD_MONSTERS=C:/tmp/srd/monsters_en.json pnpm --filter @repo/rules exec vitest run src/srd-monsters.test.ts` →
    PASS: el bloque inglés con pies sigue igual al PDF, letra por letra.
- [ ] **Step 5:** commit `feat: marcadores de distancia en el inglés de los monstruos`.
