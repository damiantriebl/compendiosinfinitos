import { describe, expect, it } from "vitest";
import { mulberry32 } from "./dice";
import {
  ESCALATE_FROM, EQUIPMENT_LEVELS, LOOT_KINDS, LOOT_LETTERS, LOOT_TABLES, lootRecipe, lootTablesJson, rollLoot, rollLootEntry,
} from "./loot";

const API_SCHEMAS = "../../../apps/api/schemas";

/** Un `Rng` que devuelve los d100 dados, en orden (`d100 = 1 + floor(rng * 100)`). */
const d100s = (...rolls: number[]) => {
  const queue = [...rolls];
  return () => (queue.shift()! - 1) / 100;
};

describe("loot tables", () => {
  it("every table covers 1–90 with no gaps or overlaps", () => {
    for (const kind of LOOT_KINDS) {
      for (const letter of LOOT_LETTERS) {
        const entries = LOOT_TABLES[kind][letter];
        expect(entries[0]!.from, `${kind} ${letter}`).toBe(1);
        expect(entries.at(-1)!.to, `${kind} ${letter}`).toBe(ESCALATE_FROM - 1);
        entries.slice(1).forEach((e, i) => expect(e.from, `${kind} ${letter}`).toBe(entries[i]!.to + 1));
        for (const e of entries) expect(e.name.es && e.name.en && e.name.pt).toBeTruthy();
      }
    }
  });

  it("1–90 stays in the table and 91–100 moves on to the next one", () => {
    expect(rollLootEntry("potion", "A", d100s(1)).name.en).toBe("Potion of Healing");
    expect(rollLootEntry("potion", "A", d100s(90)).name.en).toBe("Potion of Climbing");
    expect(rollLootEntry("potion", "A", d100s(91, 1)).name.en).toBe("Potion of Greater Healing");
    // Encadena: A → B → C.
    expect(rollLootEntry("potion", "A", d100s(100, 95, 1)).name.en).toBe("Potion of Superior Healing");
  });

  it("table E rolls again on 91–100", () => {
    expect(rollLootEntry("potion", "E", d100s(99, 98, 3)).name.en).toBe("Potion of Storm Giant Strength");
    expect(rollLootEntry("scroll", "D", d100s(92, 1)).name.en).toBe("Spell Scroll: Wish (level 9)");
  });

  it("the recipe depends on the equipment level and the character level", () => {
    expect(lootRecipe("basic", 1)).toEqual([]);
    expect(lootRecipe("basic", 5)).toEqual([{ kind: "potion", letter: "A", count: 1 }]);
    expect(lootRecipe("intermediate", 4).map((r) => `${r.count}${r.kind}${r.letter}`)).toEqual(["1itemA", "2potionA", "1scrollA"]);
    expect(lootRecipe("full", 11).map((r) => `${r.count}${r.kind}${r.letter}`)).toEqual([
      "2itemC", "1itemD", "3potionC", "1potionD", "2scrollC",
    ]);
    // Fuera de 1–20 se acota.
    expect(lootRecipe("full", 0)).toEqual(lootRecipe("full", 1));
    expect(lootRecipe("full", 99)).toEqual(lootRecipe("full", 20));
  });

  it("rolls the whole recipe in the requested language and groups repeats", () => {
    const loot = rollLoot([{ kind: "potion", letter: "A", count: 3 }, { kind: "scroll", letter: "B", count: 1 }], d100s(5, 10, 80, 60), "es");
    expect(loot).toEqual({ item: [], potion: ["Poción de curación ×2", "Poción de trepar"], scroll: ["Pergamino de conjuro: Bola de fuego (nivel 3)"] });
  });

  it("the same seed gives the same loot", () => {
    for (const equipment of EQUIPMENT_LEVELS) {
      const recipe = lootRecipe(equipment, 12);
      expect(rollLoot(recipe, mulberry32(7), "en")).toEqual(rollLoot(recipe, mulberry32(7), "en"));
    }
  });

  it("loot-tables.json is up to date", async () => {
    await expect(`${JSON.stringify(lootTablesJson(), null, 2)}\n`).toMatchFileSnapshot(`${API_SCHEMAS}/loot-tables.json`);
  });
});
