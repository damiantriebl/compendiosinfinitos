# Listado filtrado del Bestiario — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/es/bestiario` pasa a ser un listado de las 332 criaturas (330 de la SRD más la Farolera y el Cenizo) con
filtros en la URL, filas que se expanden y piden su ficha al abrirse, y una página propia por criatura en
`/es/bestiario/<id>-<nombre>`.

**Architecture:** La API (`catalog/bestiary.py`) filtra, ordena y pagina en SQL sobre las columnas de `monsters` y el
`payload` JSONB, y devuelve resúmenes livianos. El servidor de Next arma la página y, para la fila que se abre, un
route handler arma la ficha con `@repo/rules` y le manda al navegador solo el `MonsterStatBlock` (texto). La
Farolera y el Cenizo pasan a un seed escrito a mano con `source = "compendios"`; su relato y su lámina siguen en la web.

**Tech Stack:** FastAPI + SQLModel + Postgres (Neon), pytest; Next.js 16 (App Router) + React 19, Playwright;
`@repo/rules` y `@repo/i18n` con Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-bestiary-listing-design.md`

## Global Constraints

- Código en inglés; comentarios, docs y commits en español; texto de la interfaz en los diccionarios
  `apps/web/app/[lang]/dictionaries/{es,en,pt}.json` (voseo en español, como el resto del sitio).
- Rutas de la API en español (`/bestiario`), claves JSON en inglés. Los parámetros de búsqueda llevan **los mismos
  nombres en la URL de la página y en la API** (`q`, `vd_min`, `vd_max`, `tipo`, `subtipo`, `tamano`,
  `alineamiento`, `ca_min`, `ca_max`, `pg_min`, `pg_max`, `movimiento`, `sentido`, `idioma`, `resistencia`,
  `inmunidad`, `vulnerabilidad`, `inmune_condicion`, `salvacion`, `habilidad`, `legendario`, `guarida`, `fuente`,
  `orden`, `pagina`); la API suma `locale`.
- 20 criaturas por página, fijo (`PAGE_SIZE = 20`).
- Dentro de un filtro repetible, cualquiera de los valores (OR); entre filtros, todos (AND).
- El navegador nunca llama a la API: solo Server Components, el route handler `app/api/bestiary/[id]/route.ts` y
  `apiFetch` (`apps/web/lib/api.ts`). Las llamadas del Bestiario van con `{ anonymous: true }`.
- `@repo/rules` no se importa como valor desde ningún archivo `"use client"`: solo `import type`.
- Antes de escribir código de Next, leer la guía que corresponda en `apps/web/node_modules/next/dist/docs/`
  (`apps/web/CLAUDE.md`).
- Sin migraciones: no hay índices ni columnas nuevas.
- `db:seed` contra `dev` es una regla `ask`: pedirle permiso al usuario antes de correrlo.
- Commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **URL editada a mano con valores inválidos** (`?tipo=dragn&vd_min=1/3&pagina=abc&ca_min=x`): la página ignora lo
   inválido y muestra el listado; nunca un 500 ni el 422 de la API. Test: Task 6, `invalid params are ignored`.
2. **Búsqueda con y sin acentos**: en `es`, `q=dragon` encuentra «Dragón negro joven» y `q=arana` encuentra
   «Araña gigante». Test: Task 4, `test_search_ignores_accents`.
3. **Página más allá de la última** (`pagina=99`): la API devuelve `items: []` con el `total` real y la página
   redirige a la última. Tests: Task 4, `test_page_past_the_end_is_empty_with_total`; Task 6,
   `a page past the end goes to the last page`.
4. **Slugs con ñ, tildes, apóstrofos y paréntesis** (`Araña gigante`, `Dragão de Ouro Adulto`, `Will-o’-Wisp`):
   slug ASCII estable, y un slug equivocado redirige al correcto. Tests: Task 2, `creatureSlug`; Task 8,
   `a wrong slug redirects to the right one`.
5. **La ficha falla o se abre y cierra rápido**: un error muestra «No se pudo cargar la ficha» con «Reintentar» y el
   link a la página sigue ahí; abrir, cerrar y volver a abrir hace un solo pedido. Test: Task 7,
   `a failed stat block can be retried` y `reopening a row does not fetch again`.

---

### Task 1: Tablas de filtros en `@repo/rules` y su JSON para la API

**Files:**

- Modify: `packages/rules/src/tables.ts` (tabla `LANGUAGES`)
- Create: `packages/rules/src/bestiary-filters.ts`, `packages/rules/src/bestiary-filters.test.ts`
- Modify: `packages/rules/src/index.ts` (exportar `bestiary-filters`), `packages/rules/package.json` (script `schema`)
- Create (generado): `apps/api/schemas/bestiary-filters.json`

**Interfaces:**

- Produces:
  - `LANGUAGES: Record<LanguageId, { name: Localized }>` en `tables.ts`, `type LanguageId = keyof typeof LANGUAGES`.
    La clave es el nombre en inglés tal como lo busca el filtro.
  - `bestiaryFiltersJson(): BestiaryFiltersJson` con
    `{ types: string[]; sizes: string[]; alignments: string[]; damage_types: string[]; conditions: string[];
    abilities: string[]; skills: string[]; movements: string[]; senses: string[]; languages: string[];
    challenge_ratings: string[] }`.
  - `apps/api/schemas/bestiary-filters.json`, que la API lee en Task 4.

- [ ] **Step 1: Escribir el test que falla** (`bestiary-filters.test.ts`)

```ts
it("bestiary-filters.json is up to date", async () => {
  await expect(`${JSON.stringify(bestiaryFiltersJson(), null, 2)}\n`).toMatchFileSnapshot(`${API_SCHEMAS}/bestiary-filters.json`);
});
it("lists the ids the bestiary filters accept", () => {
  const json = bestiaryFiltersJson();
  expect(json.movements).toEqual(["burrow", "climb", "fly", "swim", "hover"]);
  expect(json.senses).toEqual(["blindsight", "darkvision", "tremorsense", "truesight"]);
  expect(json.challenge_ratings).toHaveLength(34);
  expect(json.challenge_ratings.slice(0, 4)).toEqual(["0", "1/8", "1/4", "1/2"]);
  expect(json.languages).toContain("Thieves’ Cant");
  expect(json.languages).toContain("telepathy");
  expect(json.languages).not.toContain("Dwarvish");
  expect(json.types).toEqual(Object.keys(CREATURE_TYPES));
});
it("names every language in the three locales", () => {
  expect(LANGUAGES.Druidic.name).toEqual({ es: "Druídico", en: "Druidic", pt: "Druídico" });
  expect(LANGUAGES["Deep Speech"].name).toEqual({ es: "Habla de las profundidades", en: "Deep Speech", pt: "Dialeto Obscuro" });
});
```

`API_SCHEMAS = "../../../apps/api/schemas"`, como en `loot.test.ts`.

- [ ] **Step 2: Correrlo y ver que falla**

Run: `pnpm --filter @repo/rules exec vitest run src/bestiary-filters.test.ts`
Expected: FAIL, no existe `bestiary-filters`.

- [ ] **Step 3: Implementar**

- `LANGUAGES`, en este orden, con `t(es, en, pt)`: Common (Común / Comum), Draconic (Dracónico / Dracônico),
  Primordial (Primordial / Primordial), Abyssal (Abisal / Abissal), Infernal (Infernal / Infernal), Giant (Gigante /
  Gigante), Elvish (Élfico / Élfico), Sylvan (Silvano / Silvestre), Celestial (Celestial / Celestial), Goblin
  (Goblin / Goblin), Aquan (Acuano / Aquano), Ignan (Ígneo / Ignano), Auran (Aurano / Aurano), Terran (Terrano /
  Terrano), Deep Speech (Habla de las profundidades / Dialeto Obscuro), Thieves’ Cant (Jerga de ladrones / Gíria dos
  Ladrões), Druidic (Druídico / Druídico), Undercommon (Infracomún / Subcomum), telepathy (Telepatía / Telepatia).
  Son los nombres de los lotes traducidos (`texts.es.langs`, `texts.pt.langs`) y del glosario.
- `bestiaryFiltersJson()` en `bestiary-filters.ts`: las claves de `CREATURE_TYPES`, `SIZES`, `ALIGNMENTS`,
  `DAMAGE_TYPES`, `CONDITIONS`, `ABILITIES`, `SKILLS`, `SENSES`, `LANGUAGES` y `CHALLENGE_RATINGS`, más
  `movements` = las claves de `SPEEDS` sin `walk`, y `"hover"` al final.
- `package.json`: `"schema": "vitest run src/schema.test.ts src/loot.test.ts src/bestiary-filters.test.ts -u"`.

- [ ] **Step 4: Generar el JSON y correr los tests**

Run: `pnpm --filter @repo/rules schema` y después `pnpm --filter @repo/rules exec vitest run src/bestiary-filters.test.ts`
Expected: se escribe `apps/api/schemas/bestiary-filters.json`; PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/rules/src/tables.ts packages/rules/src/bestiary-filters.ts packages/rules/src/bestiary-filters.test.ts packages/rules/src/index.ts packages/rules/package.json apps/api/schemas/bestiary-filters.json
git commit -m "feat(rules): idiomas y valores de los filtros del Bestiario"
```

---

### Task 2: Slugs de criatura en `@repo/i18n`

**Files:**

- Modify: `packages/i18n/src/routes.ts`
- Test: `packages/i18n/src/i18n.test.ts`

**Interfaces:**

- Produces:
  - `creatureSlug(name: string): string`: minúsculas, sin diacríticos (NFKD y fuera las marcas), apóstrofos (`'` y
    `’`) eliminados, todo lo que no sea `[a-z0-9]` → `-`, guiones repetidos colapsados y sin guiones en los bordes.
  - `creatureSegment(id: number, name: string): string` → `` `${id}-${creatureSlug(name)}` ``.
  - `parseCreatureSegment(segment: string): { id: number; slug: string } | undefined`: acepta `^(\d{1,7})(?:-(.*))?$`.
    `slug` es `""` si no hay guion.

- [ ] **Step 1: Escribir el test que falla**

```ts
describe("creature segments", () => {
  it("creatureSlug", () => {
    expect(creatureSlug("Araña gigante")).toBe("arana-gigante");
    expect(creatureSlug("Dragão de Ouro Adulto")).toBe("dragao-de-ouro-adulto");
    expect(creatureSlug("Will-o’-Wisp")).toBe("will-o-wisp");
    expect(creatureSlug("Thieves' Guild (Master)")).toBe("thieves-guild-master");
  });
  it("creatureSegment and parseCreatureSegment", () => {
    expect(creatureSegment(204, "Tarasca")).toBe("204-tarasca");
    expect(parseCreatureSegment("204-tarasca")).toEqual({ id: 204, slug: "tarasca" });
    expect(parseCreatureSegment("204")).toEqual({ id: 204, slug: "" });
    expect(parseCreatureSegment("cenizo")).toBeUndefined();
    expect(parseCreatureSegment("12345678-x")).toBeUndefined();
  });
});
```

- [ ] **Step 2: Correrlo y ver que falla**

Run: `pnpm --filter @repo/i18n exec vitest run`
Expected: FAIL, `creatureSlug` no existe.

- [ ] **Step 3: Implementar las tres funciones en `routes.ts`** (exportadas desde `index.ts`, que ya re-exporta `routes`).

- [ ] **Step 4: Correr los tests**

Run: `pnpm --filter @repo/i18n exec vitest run`
Expected: PASS (los 13 de antes más los nuevos).

- [ ] **Step 5: Commit**

```bash
git add packages/i18n/src/routes.ts packages/i18n/src/i18n.test.ts
git commit -m "feat(i18n): segmentos <id>-<nombre> para las criaturas del Bestiario"
```

---

### Task 3: La Farolera y el Cenizo en el seed («Compendios»)

**Files:**

- Create: `apps/api/seeds/monsters-compendios.json`
- Modify: `apps/api/catalog/seed.py`, `apps/api/scripts/srd/build_monster_seed.py`, `apps/api/tests/test_monsters.py`
- Create: `packages/rules/src/compendios-monsters.test.ts`
- Modify: `docs/database.md`, `apps/api/scripts/srd/README.md`

**Interfaces:**

- Produces:
  - Filas `{ id, source: "compendios", names: {en, es, pt}, texts: {es, pt}, payload }`, ids **331**
    (Lamplighter / Farolera) y **332** (Ashwalker / Cenizo).
  - `seed_catalog()` devuelve también `"monsters_compendios": 2`. `"monsters"` sigue siendo 330.
  - `check_reserved_ids(names: list[dict], reserved: set[int]) -> None` en `build_monster_seed.py`: `SystemExit` si
    algún id de `monster_names.tsv` está en `reserved`. `main()` lo llama con los ids de
    `seeds/monsters-compendios.json`.

- [ ] **Step 1: Escribir los tests que fallan**

En `apps/api/tests/test_monsters.py`:

```python
COMPENDIOS = json.loads((SEEDS_DIR / "monsters-compendios.json").read_text(encoding="utf8"))

def test_compendios_seed_has_the_lamplighter_and_the_ashwalker():
    assert [(r["id"], r["names"]["en"], r["source"]) for r in COMPENDIOS] == [
        (331, "Lamplighter", "compendios"), (332, "Ashwalker", "compendios"),
    ]
    assert [validation_errors("monster", r["payload"]) for r in COMPENDIOS] == [[], []]
    assert [monster_columns(r["payload"])["hp"] for r in COMPENDIOS] == [27, 114]

def test_compendios_texts_fit_the_english():
    for row in COMPENDIOS:
        english = english_texts(row["payload"])
        for loc in ("es", "pt"):
            assert check_texts(english, row["texts"][loc], loc) == []
            assert row["texts"][loc]["source_hash"] == source_hash(row["names"]["en"], english)

def test_srd_and_compendios_ids_never_clash():
    tsv_ids = {int(r["id"]) for r in read_names()}
    assert tsv_ids.isdisjoint({r["id"] for r in COMPENDIOS})
    with pytest.raises(SystemExit):
        check_reserved_ids([{"id": "331", "en": "Something New"}], {331, 332})
```

En el test con base que ya existe, `counts["monsters"] == 330` queda, y se agrega
`assert counts["monsters_compendios"] == 2` más
`session.get(Monster, 332).source == "compendios"` y `session.get(Monster, 331).names["es"] == "Farolera"`.

En `packages/rules/src/compendios-monsters.test.ts` (lee el seed y los diccionarios con `readFileSync`, como
`srd-monsters.test.ts`):

- `it("gives the same stat blocks the web builds today")`: para cada criatura y cada idioma, la ficha de
  `Monster.fromPayload(applyMonsterTexts(payload, { ...texts[loc], name: names[loc] })).toStatBlock(loc)` es igual
  (`toEqual`) a la de referencia. La referencia se arma como `creatureStatBlock` de
  `apps/web/app/[lang]/bestiary/creatures.tsx`: los números del payload del seed, con `name`, `langs`, `res`, `imm`,
  `cond_imm`, `traits` y el nombre, `reach` y `desc` de cada acción tomados de
  `dictionaries/<loc>.json` → `bestiary.creatures.<lamplighter|ashwalker>` (`stat`). Este test es temporal: Task 8 lo
  borra junto con `stat`.
- `it("keeps the numbers of today")`: los campos numéricos del payload del seed son los de `CREATURES` en
  `creatures.tsx` (`size`, `type`, `align`, `cr`, `ac`, `hd`, `abilities`, `prof`, `saves`, `speed`, `senses` y las
  reglas de cada acción), copiados en el test como literal. Y además:
  `es` Farolera: `hp` contiene `"27 (6d8)"` y alguna acción dice
  `"Tirada de salvación de Sabiduría: CD 13, una criatura a 18 m o menos."`; `en` Cenizo: `speed` es
  `"40 ft., Burrow 20 ft."` (comparar con lo que imprime hoy la ficha: «Speed 40 ft., Burrow 20 ft.»).

- [ ] **Step 2: Correrlos y ver que fallan**

Run: `cd apps/api; uv run pytest tests/test_monsters.py -q` y `pnpm --filter @repo/rules exec vitest run src/compendios-monsters.test.ts`
Expected: FAIL, no existe `monsters-compendios.json`.

- [ ] **Step 3: Escribir `monsters-compendios.json`**

- `payload` en inglés: los números de `CREATURES` (`creatures.tsx`) y el texto de `en.json` → `bestiary.creatures.*.stat`
  y `.name`. Daños y condiciones como ids (`"fire"`, `"charmed"`, `"blinded"`), no como texto. Las distancias de la
  prosa con marcadores `⟦…⟧`, como en `monsters.json` (por ejemplo, el alcance de «Crooked Road» y el de «Salt
  Cloud»). Agregar `"v"` con el mismo valor que usan las filas de `monsters.json`.
- `names`: `en` del payload, `es` y `pt` de `es.json`/`pt.json` → `bestiary.creatures.*.name`.
- `texts.es` y `texts.pt`: forma `MonsterTexts` (`packages/rules/src/monster-texts.ts`), desde `stat` de cada
  diccionario, con `source: "en"` y `source_hash = source_hash(names.en, english_texts(payload))`
  (`scripts/srd/monster_texts.py`).

- [ ] **Step 4: Cargarlo y proteger sus ids**

- `catalog/seed.py`: `_load("monsters-compendios.json")` con su **propia** llamada a `_upsert` (las filas de la SRD
  no traen `source` y `_upsert` arma las columnas desde la primera fila). Devuelve `"monsters_compendios"`.
- `build_monster_seed.py`: `check_reserved_ids` y la llamada en `main()` justo después de `read_names()`, con
  mensaje «monster_names.tsv usa ids reservados por seeds/monsters-compendios.json: …».

- [ ] **Step 5: Correr los tests**

Run: `cd apps/api; uv run pytest tests/test_monsters.py tests/test_monster_texts.py -q` y `pnpm --filter @repo/rules exec vitest run`
Expected: PASS. `test_the_seed_matches_the_lots` sigue verde (no se tocó `monsters.json`).

- [ ] **Step 6: Docs**

`docs/database.md` (sección del catálogo, `monsters`): el seed de «Compendios» (`monsters-compendios.json`, escrito
a mano, ids 331 y 332, `source = "compendios"`). `apps/api/scripts/srd/README.md` (sección de monstruos): los ids
reservados y el chequeo de `check_reserved_ids`.

- [ ] **Step 7: Commit**

```bash
git add apps/api/seeds/monsters-compendios.json apps/api/catalog/seed.py apps/api/scripts/srd/build_monster_seed.py apps/api/tests/test_monsters.py packages/rules/src/compendios-monsters.test.ts docs/database.md apps/api/scripts/srd/README.md
git commit -m "feat: la Farolera y el Cenizo en el seed del Bestiario"
```

---

### Task 4: API — `GET /bestiario` (filtros por columna, orden, páginas) y `GET /bestiario/{id}`

**Files:**

- Create: `apps/api/catalog/bestiary.py`
- Modify: `apps/api/catalog/models.py` (modelos de lectura), `apps/api/catalog/lookup.py` (tipos `Card`/`CardModel`),
  `apps/api/app.py` (registrar el router)
- Test: `apps/api/tests/test_bestiary_api.py`
- Modify: `docs/api/endpoints.md`, `docs/api/catalog.md`, `CLAUDE.md`

**Interfaces:**

- Consumes: `apps/api/schemas/bestiary-filters.json` (Task 1); las filas 331 y 332 (Task 3).
- Produces (en `catalog/models.py`):

```python
class MonsterSummary(SQLModel):
    id: int
    name: str
    cr: str
    type: str
    tag: str | None
    size: str
    alignment: str
    ac: int
    hp: int
    source: str

class MonsterPage(SQLModel):
    items: list[MonsterSummary]
    total: int

class MonsterRead(MonsterSummary):
    names: dict[str, str]
    payload: dict[str, Any]
    # Solo `texts[locale]`, o `{}`.
    texts: dict[str, Any]
```

- Produces (en `catalog/bestiary.py`): `bestiary_router = APIRouter(prefix="/bestiario", tags=["catalog"])`,
  `PAGE_SIZE = 20`, `BESTIARY_FILTERS: dict[str, list[str]]` (leído de `schemas/bestiary-filters.json`, como
  `agents/loot.py` lee `loot-tables.json`), `MONSTER_NOT_FOUND = "Criatura no encontrada."`.
- `lookup.py`: `Card` y `CardModel` suman `Monster` / `type[Monster]`, para usar `visible_to` y `_name_matches`
  (importado de `catalog.routes`).

- [ ] **Step 1: Escribir los tests que fallan** (`tests/test_bestiary_api.py`, fixture `seeded` como en
  `test_catalog_api.py`)

```python
def test_list_defaults_to_cr_then_name_with_total(client, seeded):
    body = client.get("/bestiario", params={"locale": "es"}).json()
    assert body["total"] == 332
    assert len(body["items"]) == 20
    assert [m["name"] for m in body["items"][:3]] == ["Águila", "Araña", "Arbusto despertado"]
    assert set(body["items"][0]) == {"id", "name", "cr", "type", "tag", "size", "alignment", "ac", "hp", "source"}

def test_page_past_the_end_is_empty_with_total(client, seeded):
    assert len(client.get("/bestiario", params={"pagina": 17}).json()["items"]) == 12
    assert client.get("/bestiario", params={"pagina": 18}).json() == {"items": [], "total": 332}

def test_filters_by_type_and_cr(client, seeded):
    body = client.get("/bestiario", params={"tipo": "dragon", "vd_min": "17", "vd_max": "17", "locale": "en"}).json()
    assert [m["name"] for m in body["items"]] == ["Adult Gold Dragon", "Adult Red Dragon", "Dragon Turtle"]
    assert client.get("/bestiario", params={"tipo": "dragon"}).json()["total"] == 45
    assert [m["name"] for m in client.get("/bestiario", params={"vd_min": "30", "locale": "es"}).json()["items"]] == ["Tarasca"]

def test_size_counts_the_second_size(client, seeded):
    assert client.get("/bestiario", params={"tamano": "S"}).json()["total"] == 59

def test_ac_hp_and_source(client, seeded):
    names = [m["name"] for m in client.get("/bestiario", params={"ca_min": 22, "locale": "en"}).json()["items"]]
    assert sorted(names) == ["Ancient Black Dragon", "Ancient Blue Dragon", "Ancient Bronze Dragon",
                             "Ancient Gold Dragon", "Ancient Red Dragon", "Ancient Silver Dragon", "Tarrasque"]
    body = client.get("/bestiario", params={"fuente": "compendios", "locale": "es"}).json()
    assert [m["name"] for m in body["items"]] == ["Farolera", "Cenizo"]  # VD 1 y VD 5

def test_order_by_hp_descending(client, seeded):
    items = client.get("/bestiario", params={"orden": "-pg", "locale": "en"}).json()["items"]
    assert [(m["name"], m["hp"]) for m in items[:3]] == [("Tarrasque", 697), ("Ancient Gold Dragon", 546), ("Ancient Red Dragon", 507)]

def test_search_ignores_accents(client, seeded):
    wyrmlings = [m["name"] for m in client.get("/bestiario", params={"q": "dragon", "vd_max": "1", "locale": "es"}).json()["items"]]
    assert wyrmlings == ["Pseudodragón", "Cría de dragón de cobre", "Cría de dragón de oropel"]
    spiders = [m["name"] for m in client.get("/bestiario", params={"q": "arana", "locale": "es"}).json()["items"]]
    assert "Araña gigante" in spiders

@pytest.mark.parametrize("params", [
    {"tipo": "dragn"}, {"vd_min": "1/3"}, {"tamano": "X"}, {"alineamiento": "XX"}, {"orden": "foo"}, {"pagina": 0},
])
def test_unknown_values_are_422(client, seeded, params):
    assert client.get("/bestiario", params=params).status_code == 422

def test_detail_has_payload_and_one_locale_of_texts(client, seeded):
    body = client.get("/bestiario/204", params={"locale": "es"}).json()
    assert body["name"] == "Tarasca"
    assert body["names"] == {"en": "Tarrasque", "es": "Tarasca", "pt": "Tarrasque"}
    assert body["payload"]["cr"] == "30"
    assert body["texts"]["source"] == "en"
    assert client.get("/bestiario/204", params={"locale": "en"}).json()["texts"] == {}
    assert client.get("/bestiario/9999").status_code == 404

def test_tag_is_translated(client, seeded):
    items = client.get("/bestiario", params={"tipo": "dragon", "vd_max": "1", "locale": "es"}).json()["items"]
    assert [m["tag"] for m in items] == [None, None, "Metálico", "Metálico"]
    assert client.get("/bestiario", params={"tipo": "dragon", "vd_max": "1", "locale": "en"}).json()["items"][2]["tag"] == "Metallic"
```

Con `vd_max=1` los dragones son el guerrero kobold (1/8), el pseudodragón (1/4) y las dos crías de VD 1 (cobre y
oropel); los dos primeros no tienen subtipo.

- [ ] **Step 2: Correrlos y ver que fallan**

Run: `cd apps/api; uv run pytest tests/test_bestiary_api.py -q`
Expected: FAIL con 404 en `/bestiario`.

- [ ] **Step 3: Implementar**

- `GET /bestiario` → `MonsterPage`, `GET /bestiario/{monster_id}` → `MonsterRead`. Ambas con `OptionalUser` y
  `visible_to(Monster, _owner_of(user))`. `LocaleQuery = Locale.es` por defecto.
- Parámetros de esta tarea: `q`, `vd_min`, `vd_max`, `tipo`, `tamano`, `alineamiento`, `ca_min`, `ca_max`,
  `pg_min`, `pg_max`, `fuente`, `orden`, `pagina` (`Query(ge=1)`, por defecto 1). Repetibles como
  `Annotated[list[str] | None, Query()]`.
- Los ids válidos salen de `schemas/bestiary-filters.json`, que genera `@repo/rules` (Task 1), y no de copias a mano
  en Python. El spec pedía copias con un test que las compare, «por ejemplo, leyendo un JSON que genere `pnpm
  --filter @repo/rules schema`»: leer ese JSON directamente es lo mismo sin la copia, como hace `agents/loot.py` con
  `loot-tables.json`, y el snapshot de Task 1 falla si el JSON queda viejo.
- Validación: cada valor con id contra `BESTIARY_FILTERS` (`types`, `sizes`, `alignments`, `challenge_ratings`);
  `fuente` contra `{"srd-5.2", "compendios"}`; `orden` contra `{"vd", "-vd", "nombre", "-nombre", "ca", "-ca", "pg",
  "-pg"}`. Desconocido → `HTTPException(422, detail="<parámetro>: valor desconocido «<valor>».")`.
- `tamano`: `col(Monster.size).in_(v) | Monster.payload["size_alt"].astext.in_(v)`.
- `vd_min`/`vd_max`: `cr_value(v)` contra `Monster.cr_value`.
- Orden: `vd` = `cr_value`, después el nombre; `nombre` = `lower(unaccent(coalesce(names->>locale, names->>'en')))`;
  `ca`/`pg` = la columna, después el nombre. Siempre `id` al final. `-` invierte solo la primera clave.
- `total` con `select(func.count()).select_from(...)` y los mismos filtros. `offset((pagina - 1) * PAGE_SIZE)`.
- `tag` del resumen: `(texts.get(locale) or {}).get("tag") or payload.get("tag")`.
- `MonsterRead.texts` = `texts.get(locale, {})`; con `locale=en`, `{}`.
- Registrar `bestiary_router` en `app.py`.

- [ ] **Step 4: Correr los tests**

Run: `cd apps/api; uv run pytest tests/test_bestiary_api.py tests/test_catalog_api.py -q`
Expected: PASS.

- [ ] **Step 5: Docs**

`docs/api/endpoints.md` y `docs/api/catalog.md`: `GET /bestiario` (parámetros de esta tarea y de la siguiente, con
el OR/AND), `GET /bestiario/{id}`, `GET /bestiario/subtipos`. `catalog.md`, tabla de archivos: `catalog/bestiary.py`
y `tests/test_bestiary_api.py`. `CLAUDE.md`: «330 monstruos sin rutas todavía» → «332 criaturas (330 de la SRD y 2
de «Compendios») en `/bestiario`».

- [ ] **Step 6: Commit**

```bash
git add apps/api/catalog/bestiary.py apps/api/catalog/models.py apps/api/catalog/lookup.py apps/api/app.py apps/api/tests/test_bestiary_api.py docs/api/endpoints.md docs/api/catalog.md CLAUDE.md
git commit -m "feat(api): /bestiario, el listado y la lectura de una criatura"
```

---

### Task 5: API — filtros sobre el payload y `GET /bestiario/subtipos`

**Files:**

- Modify: `apps/api/catalog/bestiary.py`
- Test: `apps/api/tests/test_bestiary_api.py`

**Interfaces:**

- Consumes: el router y la validación de Task 4.
- Produces: los parámetros `subtipo`, `movimiento`, `sentido`, `idioma`, `resistencia`, `inmunidad`,
  `vulnerabilidad`, `inmune_condicion`, `salvacion`, `habilidad`, `legendario`, `guarida`; y
  `GET /bestiario/subtipos?locale=` → `list[SubtypeOption]`, con `class SubtypeOption(SQLModel): value: str; label: str`
  en `models.py`. Se declara **antes** que `/{monster_id}`.

- [ ] **Step 1: Escribir los tests que fallan**

```python
def total(client, **params):
    return client.get("/bestiario", params=params).json()["total"]

def names_en(client, **params):
    return sorted(m["name"] for m in client.get("/bestiario", params={**params, "locale": "en"}).json()["items"])

def test_movement_and_senses(client, seeded):
    assert total(client, movimiento="hover") == 16
    assert total(client, movimiento="burrow") == 22  # 21 de la SRD + el Cenizo
    assert names_en(client, sentido="tremorsense") == ["Ankheg", "Ashwalker", "Bulette", "Earth Elemental", "Purple Worm", "Remorhaz", "Xorn"]

def test_or_within_a_filter_and_across_filters(client, seeded):
    assert total(client, tipo=["dragon", "undead"], movimiento="fly") == 46

def test_languages_count_all_and_understands(client, seeded):
    assert names_en(client, idioma="Druidic") == ["Couatl", "Deva", "Druid", "Lich", "Planetar", "Solar", "Treant"]
    assert names_en(client, idioma="Undercommon") == ["Cloaker", "Couatl", "Deva", "Drider", "Lich", "Planetar", "Solar"]
    assert total(client, idioma="telepathy") == 25
    assert total(client, idioma="Thieves’ Cant") == 8  # 3 con «Thieves’ Cant» y las 5 de «All»

def test_every_filter_language_is_spoken_by_some_creature(client, seeded):
    # Las 5 que hablan «All» entran en todos los idiomas salvo telepatía: hace falta alguna más.
    for language in BESTIARY_FILTERS["languages"]:
        assert total(client, idioma=language) > (0 if language == "telepathy" else 5), language

def test_damage_and_conditions(client, seeded):
    assert names_en(client, vulnerabilidad="fire") == ["Awakened Shrub", "Awakened Tree", "Dust Mephit", "Ice Mephit", "Mummy", "Mummy Lord", "Treant"]
    assert names_en(client, inmune_condicion="incapacitated") == ["Swarm of Crawling Claws"]
    assert "Lamplighter" in names_en(client, resistencia="fire", vd_max="1")

def test_saves_skills_legendary_lair_and_subtype(client, seeded):
    assert total(client, legendario="true") == 30
    assert total(client, guarida="true") == 27
    assert total(client, subtipo="Metallic") == 20
    assert total(client, salvacion="INT") == 11
    assert total(client, habilidad="STE") == 123  # 122 de la SRD + el Cenizo

def test_subtypes_are_translated(client, seeded):
    options = client.get("/bestiario/subtipos", params={"locale": "es"}).json()
    assert {"value": "Metallic", "label": "Metálico"} in options
    # Los lotes traducen «Chromatic» como «cromático» (8) y «Cromático» (12): la etiqueta es una sola, con mayúscula.
    assert [o for o in options if o["value"] == "Chromatic"] == [{"value": "Chromatic", "label": "Cromático"}]
    assert [o["label"] for o in options] == sorted(o["label"] for o in options)

@pytest.mark.parametrize("params", [
    {"idioma": "Klingon"}, {"movimiento": "walk"}, {"sentido": "smell"}, {"resistencia": "fuego"},
    {"inmune_condicion": "sleepy"}, {"salvacion": "LCK"}, {"habilidad": "XYZ"},
])
def test_unknown_payload_values_are_422(client, seeded, params):
    assert client.get("/bestiario", params=params).status_code == 422
```

`BESTIARY_FILTERS` se importa de `catalog.bestiary`. Si un conteo con el Cenizo o la Farolera no coincide (por ejemplo,
si el Cenizo no tiene Sigilo), corregir el número del test mirando el payload de `monsters-compendios.json`, no el
filtro.

- [ ] **Step 2: Correrlos y ver que fallan**

Run: `cd apps/api; uv run pytest tests/test_bestiary_api.py -q`
Expected: FAIL (422 por parámetros que la ruta no conoce, o conteos sin filtrar).

- [ ] **Step 3: Implementar**

- Cada repetible es un OR de condiciones; el filtro entra al AND solo si viene.
- `movimiento`: `Monster.payload["speed"].has_key(v)`; `hover` → `Monster.payload["hover"].astext == "true"`.
- `sentido`: `payload["senses"].has_key(v)`. `resistencia`/`inmunidad`/`vulnerabilidad`/`inmune_condicion`/
  `salvacion`: `payload[<clave>].contains([v])` (`res`, `imm`, `vuln`, `cond_imm`, `saves`). `habilidad`: en `prof`
  o en `expertise`.
- `legendario=true`: `payload.has_key("legendary")`. `guarida=true`: `payload["lair"].astext == "true"`.
- `subtipo`: `payload["tag"].astext.in_(v)` (valores en inglés, validados contra `GET /bestiario/subtipos`, no
  contra el JSON: un subtipo desconocido no es un error, devuelve 0).
- `idioma`: sobre `translate(payload->'langs'::text, '’', '''')`, `~*` con `\m<valor escapado>\M` (el valor ya pasó
  por `BESTIARY_FILTERS["languages"]` y se escapa con `re.escape` en el parámetro ligado, con el `’` del valor
  pasado a `'`). Salvo `telepathy`, también entra si alguna entrada empieza con «All» (`~ '"All\M'`).
- `GET /bestiario/subtipos`: de las visibles con tag, por cada `payload->>'tag'` la traducción más frecuente
  (`texts->locale->>'tag'`, o el tag en inglés si no hay), con la primera letra en mayúscula; ordenado por `label` en
  Python. Los lotes no escriben igual todas las traducciones de un mismo tag (ver el test), y el filtro tiene que
  mostrar una sola opción por tag.

- [ ] **Step 4: Correr los tests**

Run: `cd apps/api; uv run pytest tests/test_bestiary_api.py -q`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/catalog/bestiary.py apps/api/catalog/models.py apps/api/tests/test_bestiary_api.py
git commit -m "feat(api): filtros del Bestiario sobre el payload y subtipos"
```

---

### Task 6: Web — el listado con filtros

**Files:**

- Create: `apps/web/lib/bestiary.ts`, `apps/web/app/[lang]/bestiary/bestiary-filters.tsx`,
  `apps/web/app/[lang]/bestiary/creature-table.tsx`
- Modify: `apps/web/app/[lang]/bestiary/page.tsx` (listado), `apps/web/app/[lang]/globals.css` (filas y grilla),
  `apps/web/app/[lang]/dictionaries/{es,en,pt}.json`
- Test: `apps/web/e2e/bestiary.spec.ts` (se reescribe entero; los tests viejos de la doble página vuelven en Task 8)

**Interfaces:**

- Consumes: la API de Tasks 4 y 5; `creatureSegment` (Task 2); `LANGUAGES` y las tablas (Task 1).
- Produces (en `lib/bestiary.ts`, solo para el servidor):
  - Tipos `MonsterSummary`, `MonsterPage`, `MonsterRead`, `SubtypeOption` (los de la API).
  - `type BestiaryFilters = Record<FilterParam, string[]>` con `FilterParam` = los nombres de parámetro de Global
    Constraints menos `pagina`, más `page: number`.
  - `parseBestiaryFilters(search: Record<string, string | string[] | undefined>): BestiaryFilters`: se queda solo
    con los valores válidos (ids de las tablas de `@repo/rules`, `CHALLENGE_RATINGS`, números enteros ≥ 0 en
    CA/PG, `true` en `legendario`/`guarida`, `orden` conocido, `pagina` entero ≥ 1; `q` recortado a 80). Lo demás
    se ignora sin error.
  - `bestiarySearch(filters: BestiaryFilters, overrides?: { page?: number }): URLSearchParams` (los mismos nombres
    para la página y para la API).
  - `listMonsters(filters, locale): Promise<MonsterPage | null>` (`null` = la API no responde),
    `listSubtypes(locale): Promise<SubtypeOption[]>` (`[]` si falla),
    `readMonster(id: number, locale): Promise<MonsterRead | undefined>` (`undefined` = 404; `ApiUnreachable` si no
    responde). Todas con `apiFetch(..., { anonymous: true })`.
  - `creaturePath(id: number, name: string): string` → `` `/bestiary/${creatureSegment(id, name)}` `` (canónica;
    se pasa por `href(locale, …)`).

- [ ] **Step 1: Escribir los tests e2e que fallan** (`e2e/bestiary.spec.ts`)

```ts
test("the bestiary lists every creature by CR, 20 per page", async ({ page }) => {
  await page.goto("/es/bestiario");
  await expect(page.getByRole("heading", { level: 1, name: "Bestiario" })).toBeVisible();
  await expect(page.getByText("332 criaturas")).toBeVisible();
  await expect(page.getByText("Página 1 de 17")).toBeVisible();
  await expect(page.locator(".ci-bestiary-row")).toHaveCount(20);
  await expect(page.getByRole("heading", { name: "VD 0" })).toBeVisible();
});

test("filters live in the URL and narrow the list", async ({ page }) => {
  await page.goto("/es/bestiario");
  await page.getByLabel("Tipo", { exact: true }).selectOption("dragon");
  await page.getByLabel("VD desde").selectOption("17");
  await page.getByLabel("VD hasta").selectOption("17");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page).toHaveURL(/tipo=dragon/);
  await expect(page.getByText("3 criaturas")).toBeVisible();
  await expect(page.getByText("Dragón rojo adulto")).toBeVisible();
});

test("more filters open when one of them is set", async ({ page }) => {
  await page.goto("/es/bestiario?sentido=tremorsense");
  await expect(page.locator("details.ci-more-filters")).toHaveAttribute("open", "");
  await expect(page.getByText("7 criaturas")).toBeVisible();
});

test("invalid params are ignored", async ({ page }) => {
  const response = await page.goto("/es/bestiario?tipo=dragn&vd_min=1/3&pagina=abc&ca_min=x");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("332 criaturas")).toBeVisible();
});

test("a page past the end goes to the last page", async ({ page }) => {
  await page.goto("/es/bestiario?pagina=99");
  await expect(page).toHaveURL(/pagina=17/);
});

test("no results offers to clear the filters", async ({ page }) => {
  await page.goto("/es/bestiario?vd_min=30&tipo=fey");
  await expect(page.getByText("Ninguna criatura cumple estos filtros.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Limpiar" })).toHaveAttribute("href", "/es/bestiario");
});

test("without JavaScript a row shows the link to its page", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/es/bestiario?vd_min=30");
  await page.locator(".ci-bestiary-row summary", { hasText: "Tarasca" }).click();
  await expect(page.getByRole("link", { name: "Ver página completa" })).toHaveAttribute("href", "/es/bestiario/204-tarasca");
  await context.close();
});
```

Para abrir una fila, los tests usan siempre el `<summary>` (`page.locator(".ci-bestiary-row summary", { hasText })`):
una vez cargada la ficha, el nombre aparece dos veces y `getByText` sería ambiguo.

- [ ] **Step 2: Correrlos y ver que fallan**

Requisitos: API local con las rutas nuevas (`pnpm --filter @repo/api dev`) contra `dev` con el seed de Task 3
(`pnpm --filter @repo/api db:seed`, regla `ask`: pedir permiso).
Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts`
Expected: FAIL (la página sigue siendo la Farolera).

- [ ] **Step 3: Implementar**

- `page.tsx` (Server Component): lee `searchParams` → `parseBestiaryFilters`; pide `listMonsters` y `listSubtypes` en
  paralelo; si `page > ceil(total / 20)` y `total > 0`, `redirect` a la última conservando los filtros. Arriba,
  `TomeHero id="bestiary"` con el `lede` nuevo; sin `TomeTabs`. `generateMetadata` con `pageMetadata("/bestiary",
  { title: tomes.bestiary.name, description: tomes.bestiary.description })`.
- `bestiary-filters.tsx`: formulario GET a `href(locale, "/bestiary")` con `role="search"`, con los componentes de
  Arcana (`Input`, `NativeSelect`, `Label`, `Button`). A la vista: nombre (`q`), VD desde/hasta (selects con los 34
  VD y «Cualquiera»), tipo y tamaño (selects de un valor), orden, Aplicar y Limpiar (solo si hay filtros). «Más
  filtros»: `<details class="ci-more-filters">`, abierto si hay alguno de sus filtros, con subtipo (select con
  `listSubtypes`), alineamiento, CA y PG (pares `min`/`max` numéricos), y casillas para movimiento, sentidos,
  idiomas, resistencias, inmunidades, vulnerabilidades, inmune a condiciones, salvaciones, habilidades, legendaria,
  con guarida y fuente. Las etiquetas de las opciones salen de las tablas de `@repo/rules` en el idioma de la página.
- `creature-table.tsx` (Server Component): encabezado visual de columnas (`aria-hidden`), un `<h3>` «VD n» cada vez
  que cambia el VD (solo con orden `vd`/`-vd`), y por criatura un `<details class="ci-bestiary-row">` con
  `<summary>` = la fila (VD, nombre, tipo con subtipo entre paréntesis, tamaño, CA, PG; con un texto solo para lector
  de pantalla según `bestiary.rowSummary`). El contenido trae, desde el servidor, el link «Ver página completa» a
  `href(locale, creaturePath(id, name))`. En esta tarea la fila todavía no pide la ficha (Task 7). En pantallas
  angostas se ocultan tamaño, CA y PG.
- Paginación: «Anterior» y «Siguiente» como links con `bestiarySearch(filters, { page })`, «Página N de M» y
  «n criaturas». Sin resultados: el texto y el link para limpiar. API caída: `ApiDownNotice` de Arcana.
- `globals.css`: `.ci-bestiary-row` y la grilla de columnas, dentro del estilo del tomo (clases `ci-*`).
- Diccionarios, bajo `bestiary` (es; en y pt con la misma forma):
  `lede` «Las criaturas de la SRD y las del compendio, con filtros para encontrar la que buscás.»,
  `searchLabel` «Nombre», `searchPlaceholder` «Aboleth, dragón, lobo…», `crFrom` «VD desde», `crTo` «VD hasta»,
  `any` «Cualquiera», `typeLabel` «Tipo», `subtypeLabel` «Subtipo», `sizeLabel` «Tamaño», `alignmentLabel`
  «Alineamiento», `acLabel` «CA», `hpLabel` «PG», `min` «mín.», `max` «máx.», `movementLabel` «Movimiento»,
  `movements` {burrow «Excavar», climb «Trepar», fly «Volar», swim «Nadar», hover «Vuelo estático»}, `sensesLabel`
  «Sentidos», `languagesLabel` «Idiomas», `resistancesLabel` «Resistencias», `immunitiesLabel` «Inmunidades»,
  `vulnerabilitiesLabel` «Vulnerabilidades», `conditionImmunitiesLabel` «Inmune a condiciones», `savesLabel`
  «Salvaciones», `skillsLabel` «Habilidades», `legendary` «Legendaria», `lair` «Con guarida», `sourceLabel`
  «Fuente», `sources` {`srd-5.2` «SRD 5.2», `compendios` «Compendios»}, `moreFilters` «Más filtros», `apply`
  «Aplicar», `clear` «Limpiar», `orderLabel` «Orden», `orders` {vd «VD, de menor a mayor», `-vd` «VD, de mayor a
  menor», nombre «Nombre, A–Z», `-nombre` «Nombre, Z–A», ca «CA, de menor a mayor», `-ca` «CA, de mayor a menor», pg
  «PG, de menor a mayor», `-pg` «PG, de mayor a menor»}, `columns` {cr «VD», name «Nombre», type «Tipo», size
  «Tamaño», ac «CA», hp «PG»}, `crGroup` «VD {cr}», `count` «{n} criaturas», `countOne` «1 criatura», `pageOf`
  «Página {page} de {pages}», `previousPage` «Anterior», `nextPage` «Siguiente», `paginationLabel` «Páginas del
  listado», `empty` «Ninguna criatura cumple estos filtros.», `apiDown` «El bestiario no responde ahora.», `retry`
  «Reintentar», `fullPage` «Ver página completa», `rowSummary` «{name}, VD {cr}, {type} {size}, CA {ac}, PG {hp}».
  Se borran `indexLabel`, `pagerLabel`, `previous` y `next` cuando Task 8 deje de usarlos.

- [ ] **Step 4: Correr los tests**

Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts` y `pnpm --filter web check-types` y `pnpm --filter web lint`
Expected: PASS los 7 tests; tipos y lint sin errores.

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/bestiary.ts apps/web/app/[lang]/bestiary/ apps/web/app/[lang]/globals.css apps/web/app/[lang]/dictionaries/ apps/web/e2e/bestiary.spec.ts
git commit -m "feat(web): el Bestiario como listado con filtros"
```

---

### Task 7: Web — la ficha al abrir una fila

**Files:**

- Create: `apps/web/app/api/bestiary/[id]/route.ts`, `apps/web/app/[lang]/bestiary/creature-row.tsx`
- Modify: `apps/web/app/[lang]/bestiary/stat-block.tsx`, `creature-table.tsx`, `apps/web/lib/bestiary.ts`,
  diccionarios
- Test: `apps/web/e2e/bestiary.spec.ts`

**Interfaces:**

- Consumes: `readMonster` y `creaturePath` (Task 6).
- Produces:
  - `monsterStatBlock(monster: MonsterRead, locale: Locale): MonsterStatBlock` en `lib/bestiary.ts`:
    `Monster.fromPayload(applyMonsterTexts(monster.payload, { ...monster.texts, name: monster.name })).toStatBlock(locale)`.
  - `abilityAbbreviations(locale: Locale): Record<Ability, string>` en `lib/bestiary.ts` (de `ABILITY_INFO`).
  - `StatBlock` recibe una prop nueva `abilities: Record<Ability, string>` y deja de importar `ABILITY_INFO`; de
    `@repo/rules` solo importa tipos.
  - `GET /api/bestiary/{id}?lang=es|en|pt` → `200 { block: MonsterStatBlock; path: string }`; `404` si no existe o el
    id no es `^\d{1,7}$`; `502` si la API no responde. `Cache-Control: public, s-maxage=3600,
    stale-while-revalidate=86400` si `source` es `srd-5.2` o `compendios`; si no, `private, no-store`. Un comentario
    dice que las criaturas privadas de usuarios van a necesitar la sesión.
  - `CreatureRow` (`"use client"`): props `{ id: number; locale: Locale; labels: …; abilities: Record<Ability,
    string>; summary: ReactNode; children: ReactNode }` (`children` = el link del servidor). Escucha `onToggle` del
    `<details>`; al abrir por primera vez pide la ficha. Un `Map` a nivel de módulo, por `${locale}:${id}`, guarda la
    promesa: un segundo `toggle` mientras carga o después no vuelve a pedir. Estados: cargando (`aria-busy`, texto
    `bestiary.loading`), cargada (el `StatBlock` dentro de la hoja con papel y marco, encima del link), error
    (`bestiary.loadError` y un botón `bestiary.retry` que borra la entrada del `Map` y vuelve a pedir).

- [ ] **Step 1: Escribir los tests e2e que fallan**

```ts
const row = (page: Page, name: string) => page.locator(".ci-bestiary-row summary", { hasText: name });

test("opening a row shows its stat block; two can be open", async ({ page }) => {
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toContainText("PG 697");
  await page.goto("/es/bestiario?fuente=compendios");
  await row(page, "Farolera").click();
  await row(page, "Cenizo").click();
  await expect(page.getByRole("region", { name: "Ficha de Farolera" })).toContainText("PG 27 (6d8)");
  await expect(page.getByRole("region", { name: "Ficha de Cenizo" })).toBeVisible();
});

test("reopening a row does not fetch again", async ({ page }) => {
  let calls = 0;
  page.on("request", (r) => { if (r.url().includes("/api/bestiary/204")) calls++; });
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await row(page, "Tarasca").click();
  await row(page, "Tarasca").click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toBeVisible();
  expect(calls).toBe(1);
});

test("a failed stat block can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/api/bestiary/204**", (route) => (fail ? route.fulfill({ status: 502 }) : route.continue()));
  await page.goto("/es/bestiario?vd_min=30");
  await row(page, "Tarasca").click();
  await expect(page.getByText("No se pudo cargar la ficha.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver página completa" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toBeVisible();
});

test("the stat block route is cached for SRD creatures", async ({ request }) => {
  const response = await request.get("/api/bestiary/204?lang=en");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("s-maxage=3600");
  expect((await response.json()).path).toBe("/en/bestiary/204-tarrasque");
  expect((await request.get("/api/bestiary/9999999?lang=es")).status()).toBe(404);
  expect((await request.get("/api/bestiary/abc")).status()).toBe(404);
});
```

- [ ] **Step 2: Correrlos y ver que fallan**

Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts`
Expected: FAIL los 4 nuevos (la fila solo muestra el link).

- [ ] **Step 3: Implementar** el route handler, `monsterStatBlock`, `abilityAbbreviations`, el cambio de `StatBlock`
  (y el de su único llamador actual, `bestiary-page.tsx`), `CreatureRow` y su uso en `creature-table.tsx`.
  Diccionarios: `loading` «Cargando la ficha…», `loadError` «No se pudo cargar la ficha.».

- [ ] **Step 4: Correr los tests y comprobar el bundle**

Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts`, `pnpm --filter web check-types`, `pnpm --filter web lint`
Expected: PASS.

Run: `grep -n "from \"@repo/rules\"" apps/web/app/[lang]/bestiary/creature-row.tsx apps/web/app/[lang]/bestiary/stat-block.tsx`
Expected: solo líneas `import type`.

Run: `pnpm --filter web build` y buscar en `apps/web/.next/static/chunks` un texto que solo está en el motor, por
ejemplo `grep -rl "Muerto viviente" apps/web/.next/static/chunks`.
Expected: ningún archivo (o solo chunks que ya lo traían antes de este cambio: comparar con `git stash` si aparece).

- [ ] **Step 5: Medir**

Con la API y la web locales, abrir una fila en el navegador y anotar el tiempo de `GET /api/bestiary/{id}` (pestaña
de red o `performance.getEntriesByType("resource")`), la primera vez y la segunda. Anotarlo en el ledger para el PR.
En producción se mide después del merge (las previews llaman a la API de producción).

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/api/bestiary apps/web/app/[lang]/bestiary/ apps/web/lib/bestiary.ts apps/web/app/[lang]/dictionaries/ apps/web/e2e/bestiary.spec.ts
git commit -m "feat(web): la ficha de una criatura se pide al abrir su fila"
```

---

### Task 8: Web — la página de cada criatura y los links viejos

**Files:**

- Modify: `apps/web/app/[lang]/bestiary/[creature]/page.tsx`, `bestiary-page.tsx` (pasa a ser la doble página
  `creature-spread.tsx`), `creatures.tsx`, `apps/web/app/[lang]/page.tsx` (portada), `packages/i18n/src/routes.ts`
  (sacar `ashwalker` de `SEGMENTS`), diccionarios
- Create: `apps/web/app/[lang]/bestiary/creature-sheet.tsx` (hoja sola)
- Modify: `packages/rules/src/compendios-monsters.test.ts` (borrar el test temporal de Task 3)
- Test: `apps/web/e2e/bestiary.spec.ts`
- Modify: `docs/web/pages.md`

**Interfaces:**

- Consumes: `readMonster`, `monsterStatBlock`, `abilityAbbreviations`, `creaturePath` (Tasks 6 y 7);
  `parseCreatureSegment`, `creatureSegment`, `creatureSlug` (Task 2).
- Produces:
  - `CREATURE_LORE: Record<number, { key: "lamplighter" | "ashwalker"; plate: { src: string; width: number; height:
    number } }>` en `creatures.tsx`, con 331 y 332. Se borran `CREATURE_IDS`, `CREATURES`, `isCreatureId`,
    `creaturePath` (el viejo), `creatureStatBlock` y los íconos.
  - `LEGACY_CREATURE_SEGMENTS: Record<string, number> = { cenizo: 332, ashwalker: 332, cinzento: 332 }`.

- [ ] **Step 1: Escribir los tests e2e que fallan**

```ts
test("an SRD creature has a single sheet with the book look", async ({ page }) => {
  await page.goto("/es/bestiario/204-tarasca");
  await expect(page.getByRole("heading", { level: 2, name: "Tarasca" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ficha de Tarasca" })).toContainText("PG 697");
  await expect(page.locator(".ci-spread__page")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Bestiario" }).first()).toHaveAttribute("href", "/es/bestiario");
});

test("the Lamplighter keeps her double page, with numbers from the database", async ({ page }) => {
  await page.goto("/es/bestiario/331-farolera");
  await expect(page.locator(".ci-spread__page")).toHaveCount(2);
  const block = page.getByRole("region", { name: "Ficha de Farolera" });
  await expect(block).toContainText("PG 27 (6d8)");
  await expect(block).toContainText("Tirada de salvación de Sabiduría: CD 13, una criatura a 18 m o menos.");
});

test("a wrong slug redirects to the right one", async ({ page }) => {
  await page.goto("/en/bestiary/204-tarasca");
  await expect(page).toHaveURL(/\/en\/bestiary\/204-tarrasque$/);
  await page.goto("/es/bestiario/204");
  await expect(page).toHaveURL(/\/es\/bestiario\/204-tarasca$/);
});

test("old links still reach their creature", async ({ page }) => {
  await page.goto("/es/bestiario/cenizo");
  await expect(page).toHaveURL(/\/es\/bestiario\/332-cenizo$/);
  await page.goto("/en/bestiary/ashwalker");
  await expect(page.getByRole("region", { name: "Ashwalker stat block" })).toContainText("Speed 40 ft., Burrow 20 ft.");
});

test("an unknown creature is a 404", async ({ page }) => {
  expect((await page.goto("/es/bestiario/9999-nadie"))?.status()).toBe(404);
  expect((await page.goto("/es/bestiario/farolera"))?.status()).toBe(404);
});

test("the home page links to each creature's page", async ({ page }) => {
  await page.goto("/es");
  await expect(page.locator('a[href="/es/bestiario/331-farolera"]').first()).toBeVisible();
  await expect(page.locator('a[href="/es/bestiario/332-cenizo"]').first()).toBeVisible();
});

test("creature pages point hreflang at each locale's slug", async ({ page }) => {
  await page.goto("/es/bestiario/204-tarasca");
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/bestiary\/204-tarrasque$/);
});
```

- [ ] **Step 2: Correrlos y ver que fallan**

Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts`
Expected: FAIL los 7 nuevos.

- [ ] **Step 3: Implementar**

- `[creature]/page.tsx`: sin `dynamicParams = false` ni `generateStaticParams`. Si el segmento está en
  `LEGACY_CREATURE_SEGMENTS`, `permanentRedirect` a su página. Si no, `parseCreatureSegment`; sin id → `notFound()`.
  `readMonster(id, locale)`; `undefined` → `notFound()`. Si el slug no es `creatureSlug(monster.name)`,
  `permanentRedirect` a `href(locale, creaturePath(id, monster.name))`. Con `CREATURE_LORE[id]` → doble página; si
  no → hoja sola. La API caída → `ApiDownNotice`.
- `generateMetadata`: título `«{name}» — {tomes.bestiary.name}`; descripción, el primer párrafo del relato o
  `«{línea del bloque} · VD {cr}»`; `alternates.canonical` y `alternates.languages` armados con `monster.names`
  (`href(l, creaturePath(id, names[l] ?? names.en))` para cada idioma, más `x-default` en `es`), no con
  `pageMetadata`.
- `creature-sheet.tsx`: `Card surface="torn"` con una sola `.ci-spread__page` (sin la canaleta), el nombre como `<h2>`,
  la línea del bloque y `StatBlock`. Arriba de la hoja, un link «← Bestiario» (`bestiary.back` = «Bestiario») a
  `href(locale, "/bestiary")`.
- `creature-spread.tsx`: la doble página de hoy, que recibe la ficha ya calculada (`monsterStatBlock`) y el relato
  del diccionario; sin índice (`TomeTabs`) ni paso de página. El mismo link «← Bestiario» arriba.
- `creatures.tsx`: `CREATURE_LORE` y `LEGACY_CREATURE_SEGMENTS`. Diccionarios: se borran
  `bestiary.creatures.*.stat`, `bestiary.creatures.*.kind`, `indexLabel`, `pagerLabel`, `previous` y `next`; se suma
  `back`.
- `packages/i18n/src/routes.ts`: fuera la entrada `ashwalker` de `SEGMENTS` (y su comentario).
- El selector de idioma (`_compendium/language-switcher.tsx`) arma el link desde la ruta, así que en
  `/es/bestiario/204-tarasca` lleva a `/en/bestiary/204-tarasca`, que redirige (308) a `204-tarrasque`. No se toca:
  llega a la página correcta con un salto, y darle los slugs exactos pediría pasarle datos de la página a un
  componente del layout. Anotarlo como `Ruling:` en el ledger.
- Portada (`app/[lang]/page.tsx`): los links del bloque «Del bestiario» van a
  `href(locale, creaturePath(331, t.lamplighter.name))` y `href(locale, creaturePath(332, t.ashwalker.name))`; el
  link «Ver todas las criaturas», a `href(locale, "/bestiary")`.
- `packages/rules/src/compendios-monsters.test.ts`: borrar `it("gives the same stat blocks the web builds today")`
  (lee `stat`, que ya no existe). Queda `it("keeps the numbers of today")`.

- [ ] **Step 4: Correr todo**

Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts`, `pnpm --filter @repo/i18n exec vitest run`,
`pnpm --filter @repo/rules exec vitest run`, `pnpm lint`, `pnpm check-types`
Expected: PASS.

- [ ] **Step 5: Docs**

`docs/web/pages.md`: la tabla de rutas (`bestiary/page.tsx` = listado dinámico con filtros;
`bestiary/[creature]/page.tsx` = `/es/bestiario/204-tarasca`, dinámica, con las redirecciones) y la sección
«Bestiario» reescrita (listado, fila que se expande con el route handler, hoja sola y doble página, `CREATURE_LORE`).
La fila de la portada «Del bestiario»: los links van a la página de cada criatura.

Run: `pnpm --filter docs build`
Expected: sin enlaces rotos.

- [ ] **Step 6: Commit**

```bash
git add apps/web packages/i18n/src/routes.ts packages/rules/src/compendios-monsters.test.ts docs/web/pages.md
git commit -m "feat(web): página propia para cada criatura del Bestiario"
```

---

## Al terminar

- pytest completo (`cd apps/api; uv run pytest -q`, con `TEST_DATABASE_URL`), `pnpm test`, `pnpm lint`,
  `pnpm check-types`, `pnpm --filter docs build` y el e2e del Bestiario.
- El PR dice que al mergear `migrate-production.yml` corre el seed en producción (carga 331 y 332) y que no hay
  migración. El merge pide la confirmación del usuario.
- Después del merge: medir abrir una fila en producción (primera vez y con la CDN caliente) e informarlo.
