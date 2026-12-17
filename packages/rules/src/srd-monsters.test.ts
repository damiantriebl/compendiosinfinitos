import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOCALES } from "@repo/i18n";
import { Monster, type MonsterPayload, type MonsterStatBlock } from "./monster";
import { applyMonsterTexts, type MonsterTexts } from "./monster-texts";

/**
 * Los 330 monstruos de la SRD 5.2.1 (`apps/api/seeds/monsters.json`, de `apps/api/scripts/srd/build_monster_seed.py`).
 *
 * Siempre: todos se leen sin avisos y dan bloque en los tres idiomas, con sus traducciones (`texts`), y algunos dan
 * exactamente lo que imprime la SRD. Con `SRD_MONSTERS` apuntando al JSON crudo de `parse_monsters_en.py`, compara el
 * bloque inglés entero de cada uno contra lo impreso en el PDF.
 */
interface SeedRow {
  id: number;
  names: Record<string, string>;
  texts: Partial<Record<"es" | "pt", MonsterTexts>>;
  payload: MonsterPayload;
}

const seed = JSON.parse(readFileSync(new URL("../../../apps/api/seeds/monsters.json", import.meta.url), "utf8")) as SeedRow[];
const byName = new Map(seed.map((row) => [row.payload.name, row]));
const block = (name: string, locale: "es" | "en" | "pt" = "en") => Monster.fromPayload(byName.get(name)!.payload).toStatBlock(locale);

describe("SRD monsters seed", () => {
  it("has 330 monsters with unique ids", () => {
    expect(seed).toHaveLength(330);
    expect(new Set(seed.map((row) => row.id)).size).toBe(330);
  });

  it("reads every payload without warnings, in every locale", () => {
    for (const { payload } of seed) {
      const monster = Monster.fromPayload(payload);
      expect(monster.warnings, payload.name).toEqual([]);
      for (const locale of LOCALES) expect(monster.toStatBlock(locale).name).toBe(payload.name);
    }
  });

  it("Aboleth: header, saves, lair XP and computed attacks match the SRD", () => {
    const aboleth = block("Aboleth");
    expect(aboleth.line).toBe("Large Aberration, Lawful Evil");
    expect(aboleth.hp).toBe("150 (20d10 + 40)");
    expect(aboleth.initiative).toBe("+7 (17)");
    expect(aboleth.speed).toBe("10 ft., Swim 40 ft.");
    expect(aboleth.abilities.INT).toEqual({ score: 18, mod: "+4", save: "+8" });
    expect(aboleth.skills).toBe("History +12, Perception +10");
    expect(aboleth.senses).toBe("Darkvision 120 ft.; Passive Perception 20");
    expect(aboleth.cr).toBe("10 (XP 5,900, or 7,200 in lair; PB +4)");
    expect(aboleth.actions[1]).toEqual({
      name: "Tentacle",
      text: "Melee Attack Roll: +9, reach 15 ft. Hit: 12 (2d6 + 5) Bludgeoning damage. If the target is a Large or smaller "
        + "creature, it has the Grappled condition (escape DC 14) from one of four tentacles.",
    });
  });

  it("translates the computed parts and keeps the SRD prose", () => {
    const aboleth = block("Aboleth", "es");
    expect(aboleth.line).toBe("Aberración grande, legal malvada");
    expect(aboleth.speed).toBe("3 m, nadar 12 m");
    expect(aboleth.actions[1]!.text).toMatch(/^Ataque cuerpo a cuerpo: \+9, alcance 4,5 m\. Impacto: 12 \(2d6 \+ 5\) de daño contundente\. If the target/);
    // Daños y condiciones de la tabla, traducidos (en el orden de la SRD inglesa).
    expect(block("Air Elemental", "es").immunities).toBe(
      "veneno, trueno; cansancio, agarrado, paralizado, petrificado, envenenado, derribado, apresado, inconsciente",
    );
  });

  it("swarms, double sizes, hover, alternate speeds and sense notes", () => {
    expect(block("Swarm of Bats").line).toBe("Large Swarm of Tiny Beasts, Unaligned");
    expect(block("Swarm of Bats", "es").line).toBe("Enjambre grande de bestias diminutas, sin alineamiento");
    expect(block("Mage").line).toBe("Medium or Small Humanoid (Wizard), Neutral");
    expect(block("Air Elemental").speed).toBe("10 ft., Fly 90 ft. (hover)");
    expect(block("Werewolf").speed).toBe("30 ft., 40 ft. (wolf form only)");
    expect(block("Barbed Devil").senses).toBe("Darkvision 120 ft. (unimpeded by magical Darkness); Passive Perception 18");
  });

  it("extra damage, thrown weapons and sentences that go on after the damage", () => {
    expect(block("Assassin").actions.find((a) => a.name === "Light Crossbow")!.text).toBe(
      "Ranged Attack Roll: +7, range 80/320 ft. Hit: 8 (1d8 + 4) Piercing damage plus 21 (6d6) Poison damage.",
    );
    expect(block("Gladiator").actions.find((a) => a.name === "Spear")!.text).toBe(
      "Melee or Ranged Attack Roll: +7, reach 5 ft. or range 20/60 ft. Hit: 11 (2d6 + 4) Piercing damage.",
    );
  });
});

/** El monstruo con su traducción al idioma encima, como lo va a armar la web. */
const translated = (row: SeedRow, locale: "es" | "pt") =>
  Monster.fromPayload(applyMonsterTexts(row.payload, { ...row.texts[locale], name: row.names[locale] }));

describe("SRD monsters translated", () => {
  const aboleth = byName.get("Aboleth")!;

  it("puts the type first in the line and agrees in gender", () => {
    const line = (name: string, locale: "es" | "pt") => translated(byName.get(name)!, locale).toStatBlock(locale).line;
    expect(line("Swarm of Crawling Claws", "es")).toBe("Enjambre mediano de muertos vivientes diminutos, neutral malvado");
    expect(line("Swarm of Crawling Claws", "pt")).toBe("Enxame médio de mortos-vivos miúdos, neutro e mau");
    expect(line("Tarrasque", "es")).toBe("Monstruosidad gargantuesca (titán), sin alineamiento");
    expect(line("Tarrasque", "pt")).toBe("Monstruosidade imensa (titã), sem tendência");
    expect(line("Mage", "es")).toBe("Humanoide mediano o pequeño (mago), neutral");
  });

  it.each(["es", "pt"] as const)("every monster has %s texts and reads without warnings", (locale) => {
    for (const row of seed) {
      expect(row.texts[locale], `${row.payload.name} (${locale})`).toBeDefined();
      const monster = translated(row, locale);
      expect(monster.warnings, row.payload.name).toEqual([]);
      expect(monster.toStatBlock(locale).name).toBe(row.names[locale]);
    }
  });

  it.each(["es", "pt"] as const)("translated %s blocks have no feet and no markers left", (locale) => {
    const leftovers = seed
      .map((row) => [row.payload.name, JSON.stringify(translated(row, locale).toStatBlock(locale))] as const)
      .filter(([, text]) => /\b(feet|foot|ft)\b|⟦|⟧/.test(text))
      .map(([name]) => name);
    expect(leftovers).toEqual([]);
  });

  it("the unit can be switched", () => {
    const inFeet = JSON.stringify(translated(aboleth, "es").toStatBlock("es", { unit: "ft" }));
    expect(inFeet).toContain("pies");
    expect(inFeet).not.toMatch(/\d m\b/);
    expect(Monster.fromPayload(aboleth.payload).toStatBlock("en", { unit: "m" }).languages).toBe("Deep Speech; telepathy 36 m.");
  });

  it("a monster without texts stays in English", () => {
    const row = { ...aboleth, names: { en: "Aboleth" }, texts: {} };
    expect(translated(row, "es").toStatBlock("es").name).toBe("Aboleth");
    expect(translated(row, "pt").toStatBlock("pt").traits[0]).toEqual(Monster.fromPayload(aboleth.payload).toStatBlock("pt").traits[0]);
  });
});

/** Campos que la SRD imprime mal (`ERRATA` de `build_monster_seed.py`, más el orden «700 XP» del Gold Dragon Wyrmling). */
const ERRATA: Record<string, (keyof MonsterStatBlock)[]> = {
  Archmage: ["cr"],
  "Gray Ooze": ["initiative"],
  "Invisible Stalker": ["initiative"],
  "Shambling Mound": ["skills"],
  "Giant Frog": ["skills"],
  "Gold Dragon Wyrmling": ["cr"],
};

interface RawEntry { name: string; desc: string }
interface RawMonster {
  name: string; size: string; size_alt: string | null; type: string; align: string;
  ac: number; hp: number; hd: [number, number, number]; speed: string; init: [number, number];
  abilities: Record<string, [number, number, number]>;
  skills: string | null; resistances: string | null; vulnerabilities: string | null; immunities: string | null;
  senses: string; languages: string; gear: string | null;
  cr: string; xp: number; xp_lair: number | null; pb: number;
  traits: RawEntry[]; actions: RawEntry[]; bonus: RawEntry[]; reactions: RawEntry[]; legendary: RawEntry[];
}

const rawPath = process.env.SRD_MONSTERS;
const sign = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);

describe.skipIf(!rawPath)("SRD monsters against the PDF (SRD_MONSTERS)", () => {
  const raw = rawPath ? (JSON.parse(readFileSync(rawPath, "utf8")) as RawMonster[]) : [];

  it.each(raw.map((r) => [r.name, r] as const))("%s", (name, r) => {
    const got = block(name);
    const [count, die, bonus] = r.hd;
    const want: Partial<MonsterStatBlock> = {
      name,
      line: `${r.size}${r.size_alt ? ` or ${r.size_alt}` : ""} ${r.type}, ${r.align}`,
      ac: String(r.ac),
      hp: `${r.hp} (${count}d${die}${bonus ? ` ${bonus > 0 ? "+" : "−"} ${Math.abs(bonus)}` : ""})`,
      initiative: `${sign(r.init[0])} (${r.init[1]})`,
      speed: r.speed,
      abilities: Object.fromEntries(
        Object.entries(r.abilities).map(([k, [score, mod, save]]) => [k, { score, mod: sign(mod), save: sign(save) }]),
      ) as MonsterStatBlock["abilities"],
      skills: r.skills ?? "",
      senses: r.senses,
      languages: r.languages,
      resistances: r.resistances ?? undefined,
      immunities: r.immunities ?? undefined,
      vulnerabilities: r.vulnerabilities ?? undefined,
      gear: r.gear ?? undefined,
      cr: `${r.cr} (XP ${r.xp.toLocaleString("en")}${r.xp_lair ? `, or ${r.xp_lair.toLocaleString("en")} in lair` : ""}; PB +${r.pb})`,
    };
    const entries = (l: RawEntry[]) => l.map((e) => ({ name: e.name, text: e.desc }));
    Object.assign(want, {
      traits: entries(r.traits), actions: entries(r.actions), bonus: entries(r.bonus),
      reactions: entries(r.reactions), legendary: entries(r.legendary),
    });
    for (const key of ERRATA[name] ?? []) delete want[key];
    for (const [key, value] of Object.entries(want)) expect(got[key as keyof MonsterStatBlock], `${name}.${key}`).toEqual(value);
  });
});
