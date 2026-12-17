# La línea del bloque con concordancia: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En español y portugués, la línea del bloque de una criatura empieza por el tipo y el tamaño y el alineamiento
concuerdan con él; la frase de cada fila del Bestiario para lectores de pantalla usa lo mismo.

**Architecture:** Las tablas de `@repo/rules` suman el género de cada tipo y la forma femenina de cada tamaño y
alineamiento. `creatureKind` (en `monster.ts`) arma tipo, tamaño y subtipo en el orden de cada idioma y devuelve el
género; `toStatBlock` le agrega el alineamiento concordado y la web la usa en `rowSummary`.

**Tech Stack:** TypeScript, Vitest (`@repo/rules`), Next 16 (Server Component), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-17-stat-block-line-gender-design.md`

## Global Constraints

- Inglés sin cambios: «Large Aberration, Lawful Evil», «Large Swarm of Tiny Beasts, Unaligned», «Medium or Small
  Humanoid (Wizard), Neutral».
- `es`/`pt`: `<Tipo> <tamaño>[ o|ou <tamaño>][ de <plural> <tamaño en plural>][ (<subtipo>)], <alineamiento>`. El tipo
  (o «Enjambre»/«Enxame») con mayúscula inicial; tamaño, subtipo y alineamiento, en minúscula.
- Un tipo fuera de tabla va en masculino. Un enjambre es masculino.
- Sin cambios en el alineamiento de los personajes (`character.ts`) ni en las etiquetas de filtros y columnas.
- Código en inglés; comentarios, docs y commits en español. Cada commit termina con
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- La rama `fix/stat-block-line-gender` sale de `feat/bestiary-listing` (PR #35) y se mergea después de él.

## Review Focus

1. Tipo fuera de tabla escrito en minúscula («engendro de tinta») en `es`/`pt` → «Engendro de tinta mediano, legal
   malvado»: mayúscula inicial, masculino, sin excepción.
2. Un id de tamaño o de tipo que no está en las tablas y llega a `creatureKind` desde la API
   (`MonsterSummary.size: string`) → el texto tal cual, sin excepción: un throw tiraría el listado entero.
3. Subtipo traducido con mayúscula («Titán», «Cromático») → en minúscula en `es`/`pt`; en inglés queda «Titan».
4. Enjambre de muertos vivientes → «Enjambre mediano de muertos vivientes diminutos, neutral malvado»: las criaturas en
   plural masculino y el enjambre (masculino) manda en el tamaño y el alineamiento.
5. Tipo femenino con tamaño alternativo → «Monstruosidad mediana o pequeña, neutral».

---

### Task 1: Concordancia en las tablas y en la línea del bloque (`@repo/rules`)

**Files:**
- Modify: `packages/rules/src/tables.ts` (`ALIGNMENTS`, `SIZES`, `CREATURE_TYPES`; nuevos `Gender`, `Feminine`, `inGender`)
- Modify: `packages/rules/src/monster.ts` (`swarmOf` y la línea de `toStatBlock`; nueva `creatureKind`)
- Test: `packages/rules/src/i18n.test.ts`, `packages/rules/src/rules.test.ts`, `packages/rules/src/srd-monsters.test.ts`
- Docs: `docs/packages/rules-monsters.md` (ejemplo de `block.line` y `creatureKind`), `docs/packages/rules-data.md`
  (filas de `ALIGNMENTS`, `SIZES` y `CREATURE_TYPES`)

**Interfaces:**
- Produces:
  ```ts
  // tables.ts
  export type Gender = "m" | "f";
  /** La forma femenina, en los idiomas que tienen género. */
  export type Feminine = { readonly es: string; readonly pt: string };
  /** `name[locale]`, o `feminine[locale]` si el género es femenino y el idioma lo tiene. */
  export function inGender(entry: { readonly name: Localized; readonly feminine: Feminine }, gender: Gender, locale: Locale): string;
  // SIZES[s].feminine: Feminine · ALIGNMENTS[a].feminine: Feminine
  // CREATURE_TYPES[t].gender: { readonly es: Gender; readonly pt: Gender }

  // monster.ts
  export interface CreatureKindInput { type: string; size: string; sizeAlt?: string; tag?: string; swarm?: string }
  /** «Aberración grande (titán)» / «Large Aberration (Titan)», y el género que manda en el alineamiento («m» en inglés). */
  export function creatureKind(creature: CreatureKindInput, locale: Locale): { text: string; gender: Gender };
  ```

Valores (del spec; femenino `es` / `pt`):

| Tamaño | `es` | `pt` | | Alineamiento | `es` | `pt` |
| --- | --- | --- | --- | --- | --- | --- |
| `T` | Diminuta | Miúda | | `LG` | Legal buena | Leal e Boa |
| `S` | Pequeña | Pequena | | `NG` | Neutral buena | Neutra e Boa |
| `M` | Mediana | Média | | `CG` | Caótica buena | Caótica e Boa |
| `L` | Grande | Grande | | `LN` | Legal neutral | Leal e Neutra |
| `H` | Enorme | Enorme | | `N` | Neutral | Neutra |
| `G` | Gargantuesca | Imensa | | `CN` | Caótica neutral | Caótica e Neutra |
| | | | | `LE` / `NE` / `CE` | Legal / Neutral / Caótica malvada | Leal / Neutra / Caótica e Má |
| | | | | `U` | Sin alineamiento | Sem tendência |

Género de los tipos: en `es`, femeninos `aberration`, `beast`, `monstrosity`, `plant`; en `pt`, femeninos
`aberration`, `beast`, `fey`, `monstrosity`, `plant`. El resto, masculinos.

- [ ] **Step 1: Write the failing tests**

  Expectativas que cambian:
  - `i18n.test.ts`: el Cenizo en `es` → `"Monstruosidad grande, neutral"`; en `pt` → `"Monstruosidade grande, neutra"`;
    la Sombra (`undead`, tag `sombra`) en `es` → `"Muerto viviente mediano (sombra), sin alineamiento"`; en `pt` →
    `toMatch(/^Morto-vivo médio \(sombra\), /)`.
  - `rules.test.ts`: `"Monstruosidad grande, neutral"`.
  - `srd-monsters.test.ts`: Aboleth `es` → `"Aberración grande, legal malvada"`; Swarm of Bats `es` →
    `"Enjambre grande de bestias diminutas, sin alineamiento"`.

  Tests nuevos en `i18n.test.ts`, `describe("stat block line agreement")`, con un payload base mínimo (como el `base`
  de la Sombra):

  ```ts
  it.each([
    ["aberration", "L", "LE", "Aberración grande, legal malvada", "Aberração grande, leal e má"],
    ["beast", "T", "U", "Bestia diminuta, sin alineamiento", "Fera miúda, sem tendência"],
    ["monstrosity", "G", "CE", "Monstruosidad gargantuesca, caótica malvada", "Monstruosidade imensa, caótica e má"],
    ["plant", "M", "NG", "Planta mediana, neutral buena", "Planta média, neutra e boa"],
    ["fey", "S", "CG", "Feérico pequeño, caótico bueno", "Fada pequena, caótica e boa"],
    ["dragon", "H", "LN", "Dragón enorme, legal neutral", "Dragão enorme, leal e neutro"],
  ])("%s %s %s: type first, size and alignment agree", (type, size, align, es, pt) => { /* es y pt */ });
  it("feminine type with an alternate size");      // monstrosity M/S N → "Monstruosidad mediana o pequeña, neutral" · pt "Monstruosidade média ou pequena, neutra"
  it("homebrew type: capitalized and masculine");  // "engendro de tinta" LE → "Engendro de tinta mediano, legal malvado" · pt "Engendro de tinta médio, leal e mau"
  it("the tag goes in lowercase after the size");  // monstrosity G tag "Titán" → "Monstruosidad gargantuesca (titán), sin alineamiento"; en tag "Titan" → "Gargantuan Monstrosity (Titan), Unaligned"
  it("creatureKind keeps unknown ids as text");    // creatureKind({ type: "undead", size: "X" }, "es") → { text: "Muerto viviente X", gender: "m" }, sin throw
  ```

  En `srd-monsters.test.ts`, `describe("SRD monsters translated")`, con `translated(row, locale)`:
  - Swarm of Crawling Claws → `es` `"Enjambre mediano de muertos vivientes diminutos, neutral malvado"`, `pt`
    `"Enxame médio de mortos-vivos miúdos, neutro e mau"`.
  - Tarrasque → `es` `"Monstruosidad gargantuesca (titán), sin alineamiento"`, `pt`
    `"Monstruosidade imensa (titã), sem tendência"`.
  - Mage → `es` `"Humanoide mediano o pequeño (mago), neutral"`.

- [ ] **Step 2: Run the tests to verify they fail**

  Run: `pnpm --filter @repo/rules exec vitest run src/i18n.test.ts src/rules.test.ts src/srd-monsters.test.ts`
  Expected: FAIL en las expectativas de la línea (y `creatureKind is not a function` / no exportada).

- [ ] **Step 3: Implement the table data and `inGender` in `tables.ts`**

  Los `satisfies` de las tres tablas suman el campo nuevo, así una entrada sin él no compila.

- [ ] **Step 4: Implement `creatureKind` and the new line in `monster.ts`**

  `toStatBlock` arma `line` como `${kind.text}, ${lower(inGender(ALIGNMENTS[a], kind.gender, locale))}`. `swarmOf` deja
  de usar «de tamaño»: en `es`/`pt` el tamaño de cada criatura concuerda en plural con el género del tipo (la forma más
  «s»). El comentario de `swarmOf` se actualiza.

- [ ] **Step 5: Run the tests to verify they pass**

  Run: `pnpm --filter @repo/rules exec vitest run` y `pnpm --filter @repo/rules check-types`
  Expected: todo verde (193 + los nuevos).

- [ ] **Step 6: Docs**

  `rules-monsters.md`: `block.line; // "Monstruosidad grande, neutral"` y una línea sobre `creatureKind` y la
  concordancia. `rules-data.md`: las filas de `ALIGNMENTS`, `SIZES` y `CREATURE_TYPES` dicen que llevan la forma
  femenina o el género en `es` y `pt`.

- [ ] **Step 7: Commit**

  ```bash
  git add packages/rules/src docs/packages
  git commit -m "fix(rules): la línea del bloque empieza por el tipo y concuerda en género"
  ```

### Task 2: La frase de cada fila del Bestiario (web)

**Files:**
- Modify: `apps/web/app/[lang]/bestiary/creature-table.tsx` (`rowSummary`)
- Modify: `apps/web/app/[lang]/dictionaries/{es,en,pt}.json` (`bestiary.rowSummary`)
- Test: `apps/web/e2e/bestiary.spec.ts`
- Docs: `docs/web/pages.md` (el ejemplo de la línea en «Hoja sola» y la frase de la fila)

**Interfaces:**
- Consumes: `creatureKind(creature: CreatureKindInput, locale: Locale): { text: string; gender: Gender }` de la tarea 1.

- [ ] **Step 1: Write the failing e2e test**

  ```ts
  test("the row sentence puts the type first and agrees in gender", async ({ page }) => {
    await page.goto("/es/bestiario?q=murci");
    await expect(row(page, "Murciélago")).toHaveAttribute("aria-label", /^Murciélago, VD 0, bestia diminuta, CA 12, PG \d+$/);
  });
  ```

- [ ] **Step 2: Run it to verify it fails**

  Necesita la API local (`pnpm --filter @repo/api dev`); Playwright levanta `next dev` en :3100.
  Run: `pnpm --filter web exec playwright test e2e/bestiary.spec.ts -g "row sentence"`
  Expected: FAIL (hoy dice «bestia diminuto»).

- [ ] **Step 3: Implement**

  `rowSummary` usa `creatureKind({ type, size, tag }, locale).text.toLocaleLowerCase(locale)` como `{kind}`. Los
  diccionarios pasan a `"{name}, VD {cr}, {kind}, CA {ac}, PG {hp}"`, `"{name}, CR {cr}, {kind}, AC {ac}, HP {hp}"` y
  `"{name}, ND {cr}, {kind}, CA {ac}, PV {hp}"`. Las columnas de tipo y tamaño no cambian.

- [ ] **Step 4: Run to verify it passes**

  Run: el e2e completo del Bestiario, `pnpm --filter web check-types` y `pnpm --filter web lint`.
  Expected: todo verde.

- [ ] **Step 5: Docs and commit**

  `pages.md`: la línea de ejemplo de la hoja sola pasa a «Aberración grande, legal malvada».

  ```bash
  git add apps/web docs/web/pages.md
  git commit -m "fix(web): la frase de cada fila del Bestiario concuerda en género"
  ```
