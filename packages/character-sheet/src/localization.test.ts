import { LOCALES } from "@repo/i18n";
import { describe, expect, test } from "vitest";
import { checkTranslations, readMap, readTranslations, TRANSLATED_LOCALES } from "../scripts/gen.mjs";
import { ACCESSIBLE_NAMES, FIELD_LABELS, FIELDS, FIELDS_BY_KEY, SECTION_TEXTS, SECTIONS } from "./generated/fields.gen";
import { accessibleName, fieldLabel, sectionText } from "./localization";

const map = readMap();
const translations = readTranslations();

describe("translations of the map (source/i18n/*.json)", () => {
  test("every translated locale of @repo/i18n has its file", () => {
    expect([...TRANSLATED_LOCALES].sort()).toEqual(LOCALES.filter((l) => l !== "es").sort());
  });

  test.each(TRANSLATED_LOCALES)("%s covers every label, cell, section and column of the map", (locale) => {
    expect(checkTranslations(map, translations[locale])).toEqual([]);
  });

  test("a missing or extra key is reported", () => {
    const t = structuredClone(translations.en);
    delete (t.labels as Record<string, string>)["str.athletics"];
    t.labels.extra = "Extra";
    delete (t.cells.cantrips_and_spells as Record<string, string>).range;
    t.columns.weapons_and_cantrips = t.columns.weapons_and_cantrips!.slice(1);
    t.sections.identity = " ";
    expect(checkTranslations(map, t)).toEqual(
      expect.arrayContaining([
        "falta labels.str.athletics",
        "sobra labels.extra",
        "falta sections.identity",
        "falta cells.cantrips_and_spells.range",
        "columns.weapons_and_cantrips: se esperaban 4 textos",
      ]),
    );
  });
});

describe("generated texts per locale", () => {
  test.each(LOCALES)("%s: 410 labels and 410 unique accessible names", (locale) => {
    const labels = FIELD_LABELS[locale];
    const names = ACCESSIBLE_NAMES[locale];
    for (const f of FIELDS) {
      expect(labels[f.key]?.trim(), `${locale} ${f.key}`).toBeTruthy();
      expect(names[f.key]?.trim(), `${locale} ${f.key}`).toBeTruthy();
    }
    expect(new Set(Object.values(names)).size).toBe(FIELDS.length);
  });

  test.each(LOCALES)("%s: every section has a title and its columns", (locale) => {
    for (const [key, info] of Object.entries(SECTIONS)) {
      const text = SECTION_TEXTS[locale][key];
      expect(text?.title.trim(), `${locale} ${key}`).toBeTruthy();
      expect(text?.columns?.length ?? 0, `${locale} ${key}`).toBe(info.columns?.length ?? 0);
    }
  });

  test("Spanish is the map", () => {
    for (const f of FIELDS) expect(FIELD_LABELS.es[f.key]).toBe(f.label);
    expect(SECTION_TEXTS.es.weapons_and_cantrips).toEqual({
      title: "Armas y trucos de daño",
      columns: ["Nombre", "Bonif. atq./CD", "Daño y tipo", "Notas"],
    });
  });
});

describe("accessibleName / fieldLabel / sectionText", () => {
  test("by key or field, Spanish by default", () => {
    expect(accessibleName("weapons_and_cantrips.3.damage_type")).toBe("Armas, fila 3, Daño y tipo");
    expect(accessibleName(FIELDS_BY_KEY["weapons_and_cantrips.3.damage_type"], "en")).toBe(
      "Weapons, row 3, Damage & Type",
    );
    expect(accessibleName("cantrips_and_spells.12.concentration", "pt")).toBe("Magias, linha 12, Concentração (C)");
    expect(accessibleName("hp_max", "en")).toBe("Hit Points: Max");
    expect(accessibleName("str.save_prof", "pt")).toBe("Força: Proficiência em Teste de Resistência");
    expect(accessibleName("wis.perception_prof", "en")).toBe("Perception Proficiency");
  });

  test("official terminology", () => {
    expect(fieldLabel("speed", "pt")).toBe("Deslocamento");
    expect(fieldLabel("ac", "en")).toBe("Armor Class");
    expect(fieldLabel("pp", "pt")).toBe("PL (platina)");
    expect(sectionText("death_saves", "pt").title).toBe("Testes contra a Morte");
    expect(sectionText("equipment_training", "en").title).toBe("Equipment Training & Proficiencies");
  });

  test("fields outside the map fall back to their label or key", () => {
    const field = { ...FIELDS_BY_KEY.name, key: "extra.custom", label: "Propio" };
    expect(accessibleName(field, "en")).toBe("Propio");
    expect(fieldLabel("extra.custom", "pt")).toBe("extra.custom");
    expect(sectionText("unknown", "en")).toEqual({ title: "unknown" });
  });
});
