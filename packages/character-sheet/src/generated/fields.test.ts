import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { generate, OUTPUTS, readCheckboxes, readMap } from "../../scripts/gen.mjs";
import { hasPypdf as pythonHasPypdf } from "../../scripts/python.mjs";
import { LOCALES } from "@repo/i18n";
import { ACCESSIBLE_NAME, ACCESSIBLE_NAMES, FIELDS, FIELDS_BY_KEY } from "./fields.gen";

const ROOT = resolve(__dirname, "../../../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** Python con pypdf (el entorno de apps/api vía uv); sin él se saltea la comparación de fields.py. */
const hasPypdf = pythonHasPypdf();

describe("generated fields", () => {
  test("there are 414, with unique keys, pdfIds and accessible names", () => {
    expect(FIELDS).toHaveLength(414);
    expect(new Set(FIELDS.map((f) => f.key)).size).toBe(414);
    expect(new Set(FIELDS.map((f) => f.pdfId)).size).toBe(414);
    expect(new Set(Object.values(ACCESSIBLE_NAME)).size).toBe(414);
    expect(Object.keys(FIELDS_BY_KEY)).toHaveLength(414);
  });

  test.each(LOCALES)("accessible names are unique in %s", (locale) => {
    const names = ACCESSIBLE_NAMES[locale];
    expect(Object.keys(names)).toHaveLength(414);
    expect(new Set(Object.values(names)).size).toBe(414);
  });

  test("table keys and shapes", () => {
    expect(FIELDS_BY_KEY["weapons_and_cantrips.3.damage_type"].label).toBe("Daño y tipo");
    const f = FIELDS_BY_KEY["cantrips_and_spells.12.concentration"];
    expect(f.type).toBe("checkbox");
    expect(f.shape).toBe("diamond");
    expect(ACCESSIBLE_NAME["weapons_and_cantrips.3.damage_type"]).toBe("Armas, fila 3, Daño y tipo");
  });

  test("multiline rule", () => {
    expect(FIELDS_BY_KEY.equipment.multiline).toBe(true);
    expect(FIELDS_BY_KEY["weapons_and_cantrips.1.notes"].multiline).toBe(false);
    expect(FIELDS_BY_KEY["cantrips_and_spells.1.notes"].multiline).toBe(false);
    expect(FIELDS_BY_KEY.name.multiline).toBe(false);
    expect(FIELDS_BY_KEY.chronicle.multiline).toBe(true);
    expect(FIELDS_BY_KEY.potions.multiline).toBe(true);
  });

  test("page 3 is our own: synthetic pdf ids, and it is not dumped into the original PDF", () => {
    const page3 = FIELDS.filter((f) => f.page === 3);
    expect(page3.map((f) => f.key)).toEqual(["chronicle", "magic_items", "potions", "scrolls"]);
    for (const f of page3) expect(f.pdfId).toBe(`textarea_p3_${f.key}`);
    const py = generate(readMap(), Object.fromEntries(FIELDS.filter((f) => f.page !== 3).map((f) => [f.pdfId, { ft: f.type === "checkbox" ? "/Btn" : "/Tx", on: f.type === "checkbox" ? "Yes" : null }])))[OUTPUTS.py]!;
    expect(py).not.toContain("textarea_p3_");
    expect(py).toContain('"equipment"');
  });

  test("regenerating yields exactly what is committed (ts and schema)", () => {
    const texts = generate(readMap(), null);
    expect(texts[OUTPUTS.ts]).toBe(read(OUTPUTS.ts));
    expect(texts[OUTPUTS.schema]).toBe(read(OUTPUTS.schema));
  });

  test.skipIf(!hasPypdf)("regenerating yields exactly what is committed (fields.py)", () => {
    const texts = generate(readMap(), readCheckboxes());
    expect(texts[OUTPUTS.py]).toBe(read(OUTPUTS.py));
    expect(texts[OUTPUTS.pyInit]).toBe(read(OUTPUTS.pyInit));
  });
});
