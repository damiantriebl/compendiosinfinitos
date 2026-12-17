import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOCALES, type Locale } from "@repo/i18n";
import { Monster, type ActionPayload, type MonsterPayload } from "./monster";
import { applyMonsterTexts, type MonsterTexts } from "./monster-texts";

/**
 * TEMPORAL (lo borra la Task 8 del plan del listado, junto con `stat` de los diccionarios).
 *
 * La Farolera y el Cenizo pasan de `apps/web/app/[lang]/bestiary/creatures.tsx` + los diccionarios a
 * `apps/api/seeds/monsters-compendios.json`. Este test comprueba que la ficha que sale del seed es la misma que arma
 * hoy la web, en los tres idiomas.
 */
interface SeedRow {
  id: number;
  source: string;
  names: Record<Locale, string>;
  texts: Record<"es" | "pt", MonsterTexts>;
  payload: MonsterPayload;
}

interface StatText {
  languages: string[];
  resistances: string[];
  immunities: string[];
  conditionImmunities: string[];
  traits: { name: string; desc: string }[];
  actions: { name: string; reach: string; desc: string }[];
}

const seed = JSON.parse(readFileSync(new URL("../../../apps/api/seeds/monsters-compendios.json", import.meta.url), "utf8")) as SeedRow[];
const dictionaries = Object.fromEntries(
  LOCALES.map((loc) => [
    loc,
    JSON.parse(readFileSync(new URL(`../../../apps/web/app/[lang]/dictionaries/${loc}.json`, import.meta.url), "utf8")) as {
      bestiary: { creatures: Record<string, { name: string; stat: StatText }> };
    },
  ]),
) as Record<Locale, { bestiary: { creatures: Record<string, { name: string; stat: StatText }> } }>;

const KEYS: Record<number, "lamplighter" | "ashwalker"> = { 331: "lamplighter", 332: "ashwalker" };

/** Lo que hace hoy `creatureStatBlock`: los números con el texto del diccionario. */
function webStatBlock(row: SeedRow, loc: Locale) {
  const text = dictionaries[loc].bestiary.creatures[KEYS[row.id]!]!;
  const { name: _name, langs: _langs, res: _res, imm: _imm, cond_imm: _condImm, traits: _traits, actions, ...numbers } = row.payload;
  const rules = (actions ?? []).map(({ name: _n, reach: _r, desc: _d, ...rule }: ActionPayload) => rule);
  const payload: MonsterPayload = {
    ...numbers,
    name: text.name,
    langs: text.stat.languages,
    res: text.stat.resistances,
    imm: text.stat.immunities,
    cond_imm: text.stat.conditionImmunities,
    traits: text.stat.traits,
    actions: rules.map((rule, i) => {
      const { name, reach, desc } = text.stat.actions[i]!;
      return { ...rule, name, reach: reach || undefined, desc: desc || undefined };
    }),
  };
  return Monster.fromPayload(payload).toStatBlock(loc);
}

function seedStatBlock(row: SeedRow, loc: Locale) {
  const payload = loc === "en" ? row.payload : applyMonsterTexts(row.payload, { ...row.texts[loc], name: row.names[loc] });
  return Monster.fromPayload(payload).toStatBlock(loc);
}

describe("Compendios monsters seed", () => {
  it("gives the same stat blocks the web builds today", () => {
    expect(seed.map((row) => row.id)).toEqual([331, 332]);
    for (const row of seed) {
      for (const loc of LOCALES) {
        expect(seedStatBlock(row, loc), `${row.names.en} (${loc})`).toEqual(webStatBlock(row, loc));
      }
    }
  });

  it("keeps the numbers of today", () => {
    const [lamplighter, ashwalker] = seed as [SeedRow, SeedRow];
    const numbers = ({ name: _n, langs: _l, res: _r, imm: _i, cond_imm: _c, traits: _t, actions, v: _v, ...rest }: MonsterPayload) => ({
      ...rest,
      actions: (actions ?? []).map(({ name: _an, reach: _ar, desc: _ad, ...rule }: ActionPayload) => rule),
    });
    expect(numbers(lamplighter.payload)).toEqual({
      size: "M", type: "fey", align: "N", cr: "1", ac: 13, hd: 6,
      abilities: { STR: 8, DEX: 16, CON: 10, INT: 12, WIS: 15, CHA: 17 },
      prof: ["DEC", "PER"], saves: ["WIS", "CHA"], speed: { walk: 9, fly: 9 }, senses: { darkvision: 18 },
      actions: [
        { kind: "ranged", ability: "DEX", dice: "2d6", dmg: "fire" },
        { save: { ability: "WIS", from: "CHA" }, dice: "2d8", dmg: "psychic" },
        {},
      ],
    });
    expect(numbers(ashwalker.payload)).toEqual({
      size: "H", type: "monstrosity", cr: "5", ac: 15, hd: 12,
      abilities: { STR: 21, DEX: 10, CON: 17, INT: 3, WIS: 14, CHA: 6 },
      prof: ["PER", "STE"], saves: ["CON", "WIS"], speed: { walk: 12, burrow: 6 }, senses: { tremorsense: 36 },
      actions: [
        {},
        { dice: "2d12", dmg: "bludgeoning" },
        { dice: "2d10", dmg: "bludgeoning" },
        { save: { ability: "CON", from: "CON", half: true }, dice: "6d6", dmg: "necrotic" },
      ],
    });

    const farolera = seedStatBlock(lamplighter, "es");
    expect(farolera.hp).toContain("27 (6d8)");
    expect(farolera.actions.some((a) => a.text.includes("Tirada de salvación de Sabiduría: CD 13, una criatura a 18 m o menos."))).toBe(true);
    expect(seedStatBlock(ashwalker, "en").speed).toBe("40 ft., Burrow 20 ft.");
  });
});
