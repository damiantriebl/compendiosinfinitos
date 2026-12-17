import { FIELDS } from "@repo/character-sheet/fields";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  Character, SHEET_ARMOR_KEY, SHEET_ARMOR_NAME_KEY, SHEET_CLASS_DATA_KEY, SHEET_FEAT_REFS_KEY, SHEET_GEAR_REFS_KEY,
  SHEET_SHIELD_KEY, SHEET_SPELL_REFS_KEY, SHEET_WEAPON_REFS_KEY, forgeWeaponData, type CharacterPayload,
} from "./character";
import { Creature } from "./creature";
import { Dice, mulberry32 } from "./dice";
import { POINT_BUY_ARRAY, isPointBuy, pointBuyCost } from "./scoring";
import { sheetAbilityScores, withAbilityScores } from "./sheet-scores";
import { Monster, type MonsterPayload } from "./monster";
import { PayloadError, readSize } from "./normalize";
import { spellRowId, type Catalog, type ForgeInfo } from "./refs";
import { SUBCLASS_OPTIONS_PREFIX, sheetOptions } from "./sheet-options";
import { ARMOR, BACKGROUNDS, CLASSES, SRD_CLASS_IDS, SUBCLASSES, WEAPONS, classNames, type ArmorId, type WeaponId } from "./tables";

const DAGNA: CharacterPayload = {
  name: "Dagna Picoroca",
  species: "dwarf",
  bg: "Artesano",
  cls: "civilian",
  lvl: 1,
  abilities: { STR: 14, DEX: 10, CON: 15, INT: 12, WIS: 11, CHA: 8 },
  prof: ["ATH", "INV"],
  weapons: ["light_hammer"],
  tools: ["Herramientas de herrero"],
  langs: ["Común", "Enano"],
  gear: ["Mandil de cuero", "Tenazas"],
  traits: [{ name: "Ojo de forja", desc: "Tasa el metal a simple vista." }],
  look: "Tuerta.",
  story: "Desconfía de los magos.",
  align: "LN",
  coins: { cp: 12, sp: 4 },
};

const character = (changes: Partial<CharacterPayload> = {}) => Character.fromPayload({ ...DAGNA, ...changes });
const withAb = (ab: Partial<CharacterPayload["abilities"]>) => ({ ...DAGNA.abilities, ...ab });

describe("Creature: shared rules", () => {
  it("ability modifier", () => {
    expect([1, 9, 10, 11, 12, 30].map(Creature.modifier)).toEqual([-5, -1, 0, 0, 1, 10]);
  });

  it("skills: without proficiency, with proficiency and with expertise", () => {
    const c = character({ expertise: ["ATH"] });
    expect(c.skillValue("ATH")).toBe(2 + 2 * 2); // STR +2, maestría
    expect(c.skillValue("INV")).toBe(1 + 2); // INT +1, competencia
    expect(c.skillValue("STE")).toBe(0); // DEX +0
    expect(c.passivePerception).toBe(10);
  });

  it("expertise without proficiency adds the proficiency and warns", () => {
    const c = character({ expertise: ["STE"] });
    expect(c.proficiencies.has("STE")).toBe(true);
    expect(c.skillValue("STE")).toBe(4);
    expect(c.warnings.some((w) => w.includes("STE"))).toBe(true);
  });
});

describe("Character: computed values", () => {
  it("proficiency bonus by level", () => {
    expect([1, 4, 5, 9, 13, 17, 20].map((lvl) => character({ lvl }).proficiencyBonus)).toEqual([2, 2, 3, 4, 5, 6, 6]);
  });

  it("saving throws come from the class", () => {
    const f = character({ cls: "fighter" });
    expect([...f.saveProficiencies]).toEqual(["STR", "CON"]);
    expect(f.save("STR")).toBe(2 + 2);
    expect(f.save("DEX")).toBe(0);
    expect(character().saveProficiencies.size).toBe(0);
  });

  it("AC: unarmored, light, medium with cap, heavy, shield", () => {
    const dex16 = withAb({ DEX: 16 });
    expect(character().ac).toBe(10);
    expect(character({ abilities: dex16 }).ac).toBe(13);
    expect(character({ abilities: dex16, armor: "studded_leather" }).ac).toBe(15);
    expect(character({ abilities: dex16, armor: "breastplate" }).ac).toBe(16);
    expect(character({ abilities: dex16, armor: "plate" }).ac).toBe(18);
    expect(character({ abilities: dex16, armor: "plate", shield: true }).ac).toBe(20);
  });

  it("AC: Barbarian and Monk unarmored defense (the Monk loses it with a shield)", () => {
    expect(character({ cls: "barbarian", abilities: withAb({ DEX: 16 }) }).ac).toBe(10 + 3 + 2);
    const monk = withAb({ DEX: 16, WIS: 16 });
    expect(character({ cls: "monk", abilities: monk }).ac).toBe(10 + 3 + 3);
    expect(character({ cls: "monk", abilities: monk, shield: true }).ac).toBe(10 + 3 + 2);
  });

  it("hit points and hit dice", () => {
    expect(character().hpMax).toBe(8 + 2);
    const f = character({ cls: "fighter", lvl: 5 });
    expect(f.hpMax).toBe(10 + 2 + 4 * (5 + 1 + 2));
    expect(f.hitDice).toBe("5d10");
  });

  it("attacks: finesse and ranged use DEX; martial weapons depend on the class", () => {
    const ab = withAb({ STR: 10, DEX: 16 });
    const weapon = (c: Character, id: string) => c.attack(c.weapons.find((w) => w.id === id)!);

    const c = character({ abilities: ab, weapons: ["dagger", "shortbow", "rapier"] });
    expect(weapon(c, "dagger")).toEqual({ bonus: 5, damage: "1d4+3 perforante" });
    expect(weapon(c, "shortbow")?.bonus).toBe(5);
    expect(weapon(c, "rapier")?.bonus).toBe(3); // Civil: sin competencia con marciales

    const rogue = character({ cls: "rogue", abilities: ab, weapons: ["rapier"] });
    expect(weapon(rogue, "rapier")?.bonus).toBe(5); // marcial con sutil

    const monk = character({ cls: "monk", abilities: ab, weapons: ["longsword"] });
    expect(weapon(monk, "longsword")).toEqual({ bonus: 0, damage: "1d8 cortante" }); // STR +0, sin competencia
  });

  it("spellcasting from the class ability", () => {
    const wizard = character({ cls: "wizard", abilities: withAb({ INT: 16 }) });
    expect(wizard.spellcastingAbility).toBe("INT");
    expect(wizard.spellSaveDc).toBe(8 + 2 + 3);
    expect(wizard.spellAttackBonus).toBe(5);
    expect(character().spellSaveDc).toBeUndefined();
  });
});

describe("Character: tolerant normalization", () => {
  it("skills by acronym or Spanish/English name, without duplicates; warns on unknown ones", () => {
    const c = character({ prof: ["percepción", "per", "Percepción", "perception", "Volar"] as never });
    expect([...c.proficiencies]).toEqual(["PER"]);
    expect(c.warnings).toContain("prof: pericia desconocida «Volar».");
  });

  it("abilities by Spanish or English name, clamped to 1–30", () => {
    const c = Character.fromPayload({ ...DAGNA, abilities: { fuerza: 35, Dexterity: 10, con: 15, INT: 12, sab: 11, Carisma: 0 } });
    expect(c.abilities.STR).toBe(30);
    expect(c.abilities.CHA).toBe(1);
    expect(c.warnings.filter((w) => w.includes("fuera de rango"))).toHaveLength(2);
  });

  it("no abilities, no creature", () => {
    expect(() => Character.fromPayload({ ...DAGNA, abilities: { STR: 10 } })).toThrow(PayloadError);
    expect(() => Character.fromPayload("no es json")).toThrow(PayloadError);
  });

  it("accepts a JSON string, ids and Spanish names without accents", () => {
    const c = Character.fromPayload(JSON.stringify({ ...DAGNA, cls: "paladin", align: "legal neutral" }));
    expect(c.classId).toBe("paladin");
    expect(c.alignment).toBe("LN");
    const es = character({ cls: "Paladín", species: "Enano", weapons: ["Daga", "martillo ligero"], armor: "armadura de cuero tachonado" });
    expect(es.classId).toBe("paladin");
    expect(es.species).toBe("dwarf");
    expect(es.weapons.map((w) => w.id)).toEqual(["dagger", "light_hammer"]);
    expect(es.armor).toBe("studded_leather");
    expect(es.warnings).toEqual([]);
  });

  it("class or species outside the table: kept as homebrew with generic values, with warning", () => {
    const c = character({ cls: "Nigromante", species: "Kenku" });
    expect(c.classId).toBe("Nigromante");
    expect(c.classData.name).toEqual({ es: "Nigromante", en: "Nigromante", pt: "Nigromante" });
    expect(c.classData.hitDie).toBe(8);
    expect(c.saveProficiencies.size).toBe(0);
    expect(c.classLabel("en")).toBe("Nigromante");
    expect(c.species).toBe("Kenku");
    expect(c.speciesData.speed).toBe(9);
    expect(c.speciesData.name.es).toBe("Kenku");
    expect(c.warnings).toHaveLength(2);
  });

  it("a class that is empty or not text falls back to civilian, with warning", () => {
    for (const cls of ["  ", 42]) {
      const c = character({ cls: cls as string });
      expect(c.classId).toBe("civilian");
      expect(c.warnings.some((w) => w.startsWith("cls:"))).toBe(true);
    }
  });

  it("weapons outside the table and custom weapons", () => {
    const c = character({ weapons: ["Silla rota", { name: "Pala", dice: "1d6", dmg: "bludgeoning" }] });
    expect(c.weapons.map((w) => w.name.es)).toEqual(["Silla rota", "Pala"]);
    expect(c.attack(c.weapons[0]!)).toBeUndefined();
    expect(c.attack(c.weapons[1]!)).toEqual({ bonus: 4, damage: "1d6+2 contundente" });
  });
});

describe("Character: output", () => {
  it("toJSON carries nothing computed", () => {
    const json = JSON.parse(JSON.stringify(character()));
    expect(Object.keys(json).sort()).toEqual(
      ["abilities", "align", "bg", "cls", "coins", "gear", "langs", "look", "lvl", "name", "prof", "species", "story", "tools", "traits", "v", "weapons"],
    );
    expect(json.weapons).toEqual(["light_hammer"]);
  });

  it("toSheetValues produces the expected values", () => {
    const v = character().toSheetValues();
    expect(v).toMatchObject({
      name: "Dagna Picoroca",
      class: "Civil",
      species: "Enano",
      ac: "10",
      hp_max: "10",
      hit_dice_max: "1d8",
      proficiency_bonus: "+2",
      size: "M",
      speed: "9 m",
      "str.mod": "+2",
      "str.athletics": "+4",
      "str.athletics_prof": true,
      "int.investigation": "+3",
      "cha.persuasion": "-1",
      "weapons_and_cantrips.1.name": "Martillo ligero",
      "weapons_and_cantrips.1.attack_bonus_dc": "+4",
      "weapons_and_cantrips.1.damage_type": "1d4+2 contundente",
      "weapons_and_cantrips.1.notes": "ligera, arrojadiza",
      alignment: "Legal neutral",
      weapons: "Sencillas",
      cp: "12",
    });
    expect(v["dex.stealth_prof"]).toBeUndefined();
    expect(v.species_traits).toMatch(/Visión en la oscuridad \(36 m\)/);
    expect(character({ species: "gnome" }).toSheetValues().size).toBe("P");
    expect(character().summary()).toBe("Dagna Picoroca · enano, civil 1");
  });

  it("every toSheetValues key exists in the character sheet", () => {
    const keys = new Set<string>(FIELDS.map((f) => f.key));
    const wizard = character({ cls: "wizard", weapons: ["dagger", "quarterstaff", "dart"], expertise: ["INV"] });
    const missing = Object.keys(wizard.toSheetValues()).filter((k) => !keys.has(k));
    expect(missing).toEqual([]);
  });

  it("page 3 carries the full story and the loot, one item per line, and comes back the same", () => {
    const c = character({
      story: "**Dagna** forja de noche.",
      chronicle: "### Infancia\n\nCreció entre *yunques*.\n\n### La mina\n\nPerdió un ojo.",
      items: ["Capa de protección"],
      potions: ["Poción de curación ×2", "Poción de trepar"],
      scrolls: ["Pergamino de conjuro: Escudo (nivel 1)"],
    });
    const v = c.toSheetValues();
    expect(v).toMatchObject({
      backstory_personality: "**Dagna** forja de noche.",
      chronicle: "### Infancia\n\nCreció entre *yunques*.\n\n### La mina\n\nPerdió un ojo.",
      magic_items: "Capa de protección",
      potions: "Poción de curación ×2\nPoción de trepar",
      scrolls: "Pergamino de conjuro: Escudo (nivel 1)",
    });
    const keys = new Set<string>(FIELDS.map((f) => f.key));
    expect(Object.keys(v).filter((k) => !keys.has(k))).toEqual([]);
    expect(Character.fromSheetValues(v).toJSON()).toEqual(c.toJSON());
  });

  it("a long full story is not cut at the usual 2000 characters", () => {
    const chronicle = "Una frase larga de la historia. ".repeat(200).trim();
    expect(character({ chronicle }).chronicle).toBe(chronicle);
  });

  it("round trip through the sheet keeps the character, armor and shield included", () => {
    const c = character({ expertise: ["ATH"], sub: "Herrería fina", lvl: 6, armor: "chain_mail", shield: true });
    const sheet = c.toSheetValues();
    expect(sheet).toMatchObject({
      ac: "18", [SHEET_ARMOR_KEY]: "chain_mail", [SHEET_ARMOR_NAME_KEY]: "Cota de malla", [SHEET_SHIELD_KEY]: true,
    });
    expect(Character.fromSheetValues(sheet).toJSON()).toEqual(c.toJSON());
    // Sin armadura ni escudo, las claves no van y al guardar siguen sin estar.
    const bare = character();
    expect(bare.toSheetValues()[SHEET_ARMOR_KEY]).toBeUndefined();
    expect(Character.fromSheetValues(bare.toSheetValues()).toJSON()).toEqual(bare.toJSON());
  });
});

describe("Character: multiclass", () => {
  const FIGHTER_WIZARD: Partial<CharacterPayload> = {
    cls: [{ id: "fighter", lvl: 3, sub: "champion" }, { id: "wizard", lvl: 2, sub: "evoker" }],
    lvl: undefined,
  };

  it("single-class form is unchanged", () => {
    const c = character({ cls: "fighter", lvl: 4, sub: "champion" });
    expect(c.classes).toEqual([{ id: "fighter", level: 4, subclass: "champion" }]);
    expect(c.toJSON()).toMatchObject({ cls: "fighter", lvl: 4, sub: "champion" });
    expect(c.toSheetValues()).toMatchObject({ class: "Guerrero", level: "4", subclass: "Campeón", hit_dice_max: "4d10" });
  });

  it("fighter 3 / wizard 2: total level, starting-class saves, grouped hit dice, full fighter training", () => {
    const c = character(FIGHTER_WIZARD);
    const con = 2;
    expect(c.level).toBe(5);
    expect(c.classId).toBe("fighter");
    expect(c.proficiencyBonus).toBe(3);
    expect([...c.saveProficiencies]).toEqual(["STR", "CON"]);
    expect(c.hpMax).toBe(10 + con + 2 * (6 + con) + 2 * (4 + con));
    expect(c.hitDice).toBe("3d10 + 2d6");
    expect(c.spellcastingAbility).toBe("INT");
    expect(c.toSheetValues()).toMatchObject({
      class: "Guerrero 3 / Mago 2",
      level: "5",
      subclass: "Campeón / Evocador",
      hit_dice_max: "3d10 + 2d6",
      armor_light: true,
      armor_medium: true,
      armor_heavy: true,
      shields: true,
      weapons: "Sencillas, Marciales",
    });
    expect(c.summary()).toBe("Dagna Picoroca · enano, guerrero 3 / mago 2");
    expect(c.toJSON()).toMatchObject({ cls: FIGHTER_WIZARD.cls });
    expect(c.toJSON().lvl).toBeUndefined();
  });

  it("wizard 1 / fighter 1: wizard saves, only the fighter multiclass training", () => {
    const c = character({ cls: [{ id: "wizard", lvl: 1 }, { id: "fighter", lvl: 1 }], lvl: undefined });
    expect([...c.saveProficiencies]).toEqual(["INT", "WIS"]);
    expect(c.hpMax).toBe(6 + 2 + (6 + 2));
    const t = c.training;
    expect([...t.armor].sort()).toEqual(["light", "medium"]);
    expect(t.shields).toBe(true);
    expect(t.weapons.has("martial")).toBe(true);
    expect(c.warnings).toEqual([]);
  });

  it("tolerant list: strings, Spanish names, unknown and repeated classes, level cap", () => {
    const strings = character({ cls: ["fighter", "Mago"] as never, lvl: undefined });
    expect(strings.classes.map((c) => [c.id, c.level])).toEqual([["fighter", 1], ["wizard", 1]]);
    expect(strings.warnings.filter((w) => w.includes("sin nivel"))).toHaveLength(2);

    const messy = character({
      cls: [{ id: "Guerrero", lvl: 12 }, { id: "Nigromante", lvl: 3 }, { id: "fighter", lvl: 2 }, { id: "rogue", lvl: 9 }],
      lvl: undefined,
    });
    // «Nigromante» es homebrew: se conserva; el exceso de nivel se recorta desde la última clase.
    expect(messy.classes.map((c) => [c.id, c.level])).toEqual([["fighter", 14], ["Nigromante", 3], ["rogue", 3]]);
    expect(messy.level).toBe(20);
    expect(messy.warnings.some((w) => w.includes("Nigromante") && w.includes("homebrew"))).toBe(true);
    expect(messy.warnings.some((w) => w.includes("repetida"))).toBe(true);
    expect(messy.warnings.some((w) => w.includes("fuera de rango"))).toBe(true);

    expect(character({ cls: [{ id: "Nigromante", lvl: 3 }] }).classId).toBe("Nigromante");
    expect(character({ cls: [{ id: "", lvl: 3 }] }).classId).toBe("civilian");
    expect(character({ cls: [{ id: "fighter", lvl: 3 }], lvl: 7 }).warnings.some((w) => w.startsWith("lvl:"))).toBe(true);
  });

  it("unarmored defense does not stack: the first class that has it", () => {
    const ab = withAb({ DEX: 16, WIS: 16, CON: 14 });
    expect(character({ cls: [{ id: "monk", lvl: 1 }, { id: "barbarian", lvl: 1 }], abilities: ab }).ac).toBe(10 + 3 + 3);
    expect(character({ cls: [{ id: "barbarian", lvl: 1 }, { id: "monk", lvl: 1 }], abilities: ab }).ac).toBe(10 + 3 + 2);
  });

  it("round trip through the sheet keeps the multiclass", () => {
    const c = character({ ...FIGHTER_WIZARD, expertise: ["ATH"] });
    expect(Character.fromSheetValues(c.toSheetValues()).toJSON()).toEqual(c.toJSON());
    const partial = character({ cls: [{ id: "fighter", lvl: 3 }, { id: "wizard", lvl: 2, sub: "evoker" }] });
    expect(partial.toSheetValues().subclass).toBe("— / Evocador");
    expect(Character.fromSheetValues(partial.toSheetValues()).toJSON()).toEqual(partial.toJSON());
  });
});

describe("Character: homebrew classes", () => {
  it("round trip through the sheet keeps a homebrew class", () => {
    const sheet = { ...character().toSheetValues(), class: "Artificiero", level: "3" };
    const c = Character.fromSheetValues(sheet);
    expect(c.toJSON()).toMatchObject({ cls: "Artificiero", lvl: 3 });
    expect(c.toSheetValues()).toMatchObject({ class: "Artificiero", level: "3", hit_dice_max: "3d8" });
  });

  it("multiclass with a homebrew class: table classes become ids, the homebrew one keeps its name", () => {
    const c = Character.fromSheetValues({ name: "Ana", class: "Guerrero 3 / Artificiero 2" });
    expect(c.classes.map((x) => [x.id, x.level])).toEqual([["fighter", 3], ["Artificiero", 2]]);
    expect(c.hitDice).toBe("3d10 + 2d8");
    expect(c.classLabel("en")).toBe("Fighter 3 / Artificiero 2");
  });

  it("classNames: SRD classes in the locale's alphabetical order, Civilian last", () => {
    const es = classNames("es");
    expect(es).toHaveLength(13);
    expect(es.at(-1)).toBe("Civil");
    expect(es.slice(0, -1)).toEqual([...es.slice(0, -1)].sort((a, b) => a.localeCompare(b, "es")));
    expect(classNames("en")).toContain("Wizard");
    expect(SRD_CLASS_IDS).not.toContain("civilian");
  });

  it("a homebrew class can carry its own hit die, saves and spellcasting ability", () => {
    const c = character({ cls: [{ id: "Artificiero", lvl: 3, hd: 10, saves: ["inteligencia", "CON"], cast: "INT" }], lvl: undefined });
    expect(c.warnings).toEqual([]);
    expect(c.classes[0]!.homebrew).toEqual({ hitDie: 10, saves: ["INT", "CON"], spellcasting: "INT" });
    expect(c.hitDice).toBe("3d10");
    expect([...c.saveProficiencies]).toEqual(["INT", "CON"]);
    expect(c.spellcastingAbility).toBe("INT");
    // Con datos propios viaja en forma de lista, aunque sea una sola clase.
    expect(c.toJSON()).toMatchObject({ cls: [{ id: "Artificiero", lvl: 3, hd: 10, saves: ["INT", "CON"], cast: "INT" }] });
    expect(c.toJSON().lvl).toBeUndefined();
    expect(Character.fromPayload(c.toJSON()).toJSON()).toEqual(c.toJSON());
  });

  it("homebrew data: invalid values are corrected with warnings, and ignored on a table class", () => {
    const bad = character({ cls: [{ id: "Artificiero", lvl: 1, hd: 7, saves: ["STR", "DEX", "CON"], cast: "suerte" }], lvl: undefined });
    expect(bad.classes[0]!.homebrew).toEqual({ hitDie: 8, saves: ["STR", "DEX"] });
    expect(bad.warnings).toHaveLength(3);
    const table = character({ cls: [{ id: "fighter", lvl: 1, hd: 6 }], lvl: undefined });
    expect(table.classes[0]!.homebrew).toBeUndefined();
    expect(table.hitDice).toBe("1d10");
    expect(table.warnings.some((w) => w.includes("se ignoran"))).toBe(true);
  });

  it("homebrew data survives the sheet round trip (extra.class_data), in single class and multiclass", () => {
    const single = character({ cls: [{ id: "Artificiero", lvl: 4, hd: 6, saves: ["WIS"], cast: "WIS" }], lvl: undefined });
    const sheet = single.toSheetValues();
    expect(sheet[SHEET_CLASS_DATA_KEY]).toBe(JSON.stringify({ Artificiero: { hd: 6, saves: ["WIS"], cast: "WIS" } }));
    expect(sheet).toMatchObject({ class: "Artificiero", level: "4", hit_dice_max: "4d6" });
    expect(Character.fromSheetValues(sheet).toJSON()).toEqual(single.toJSON());

    const multi = character({ cls: [{ id: "fighter", lvl: 2 }, { id: "Artificiero", lvl: 3, hd: 12, saves: [] }], lvl: undefined });
    expect(Character.fromSheetValues(multi.toSheetValues()).toJSON()).toEqual(multi.toJSON());
    // Sin la clave (o con JSON roto) la homebrew sigue, con los valores genéricos.
    const broken = { ...multi.toSheetValues(), [SHEET_CLASS_DATA_KEY]: "{no" };
    expect(Character.fromSheetValues(broken).hitDice).toBe("2d10 + 3d8");
  });
});

describe("Character: SRD subclasses and backgrounds", () => {
  it("subclass and background travel as ids and show in the sheet's language", () => {
    for (const [locale, sub, bg] of [["es", "Campeón", "Soldado"], ["en", "Champion", "Soldier"], ["pt", "Campeão", "Soldado"]] as const) {
      const c = Character.fromSheetValues({ name: "Ana", class: "fighter", subclass: sub, background: bg, level: "3" }, locale);
      expect(c.toJSON()).toMatchObject({ cls: "fighter", sub: "champion", bg: "soldier" });
      expect(c.toSheetValues({ locale })).toMatchObject({ subclass: sub, background: bg });
    }
  });

  it("homebrew subclass and background keep their text", () => {
    const c = character({ cls: "fighter", sub: "Maestro de runas", bg: "Artesano" });
    expect(c.toJSON()).toMatchObject({ sub: "Maestro de runas", bg: "Artesano" });
    expect(c.toSheetValues()).toMatchObject({ subclass: "Maestro de runas", background: "Artesano" });
  });

  it("tables: 12 SRD subclasses, one per adventurer class, and 4 backgrounds", () => {
    expect(Object.keys(SUBCLASSES)).toHaveLength(12);
    expect(new Set(Object.values(SUBCLASSES).map((s) => s.classId))).toEqual(new Set(SRD_CLASS_IDS));
    expect(Object.keys(BACKGROUNDS)).toEqual(["acolyte", "criminal", "sage", "soldier"]);
  });

  it("sheetOptions: lists for the sheet, with subclasses grouped by class", () => {
    const es = sheetOptions("es");
    expect(es.class).toEqual(classNames("es"));
    expect(es.subclass).toHaveLength(12);
    expect(es[`${SUBCLASS_OPTIONS_PREFIX}Guerrero`]).toEqual(["Campeón"]);
    expect(es.background).toEqual(["Acólito", "Criminal", "Sabio", "Soldado"]);
    expect(es.species).toContain("Enano");
    expect(es.size).toContainEqual({ value: "M", label: "Mediano" });
    expect(es.spellcasting_ability).toContainEqual({ value: "SAB", label: "Sabiduría" });
    expect(sheetOptions("en")[`${SUBCLASS_OPTIONS_PREFIX}Wizard`]).toEqual(["Evoker"]);
  });
});

describe("Monster", () => {
  const CENIZO: MonsterPayload = {
    name: "Cenizo",
    size: "L",
    type: "Monstruosidad",
    align: "N",
    cr: "5",
    ac: 15,
    ac_note: "armadura natural",
    hd: 10,
    abilities: { STR: 19, DEX: 12, CON: 16, INT: 4, WIS: 14, CHA: 6 },
    prof: ["PER", "STE"],
    senses: { tremorsense: 18 },
    speed: { walk: 12, burrow: 6 },
    actions: [
      { name: "Multiataque", desc: "Hace dos ataques de Pisotón." },
      { name: "Pisotón", dice: "2d8", dmg: "bludgeoning" },
    ],
  };

  it("proficiency and XP come from the challenge rating", () => {
    const m = Monster.fromPayload(CENIZO);
    expect(m.proficiencyBonus).toBe(3);
    expect(m.xp).toBe(1800);
    expect(Monster.fromPayload({ ...CENIZO, cr: 0.25 }).cr).toBe("1/4");
    expect(Monster.fromPayload({ ...CENIZO, cr: "30" }).proficiencyBonus).toBe(9);
  });

  it("hit points from size and hit dice", () => {
    expect(Monster.fromPayload(CENIZO).hp).toEqual({ average: 85, formula: "10d10 + 30" });
  });

  it("size by id, Spanish name or non-colliding Spanish abbreviation", () => {
    expect(["L", "Grande", "grande", "P", "Ga", "G"].map((s) => readSize(s))).toEqual(["L", "L", "L", "S", "G", "G"]);
  });

  it("stat block with computed attacks", () => {
    const block = Monster.fromPayload(CENIZO).toStatBlock();
    expect(block.line).toBe("Monstruosidad grande, neutral");
    expect(block.hp).toBe("85 (10d10 + 30)");
    expect(block.skills).toBe("Percepción +5, Sigilo +4");
    expect(block.senses).toBe("Sentido sísmico 18 m; Percepción pasiva 15");
    expect(block.speed).toBe("12 m, excavar 6 m");
    expect(block.actions).toEqual([
      { name: "Multiataque", text: "Hace dos ataques de Pisotón." },
      { name: "Pisotón", text: "Ataque cuerpo a cuerpo: +7, alcance 1,5 m. Impacto: 13 (2d8 + 4) de daño contundente." },
    ]);
    expect(block.cr).toMatch(/^5 \(PX 1.?800; BC \+3\)$/);
  });

  it("chosen saving throws travel and add up", () => {
    const m = Monster.fromPayload({ ...CENIZO, saves: ["CON", "sabiduria"] as never });
    expect(m.save("CON")).toBe(3 + 3);
    expect(m.save("WIS")).toBe(2 + 3);
    expect(m.toJSON().saves).toEqual(["CON", "WIS"]);
    expect(Monster.fromPayload({ ...CENIZO, saves: ["wisdom"] as never }).toJSON().saves).toEqual(["WIS"]);
  });

  it("toJSON is stable on a round trip", () => {
    const m = Monster.fromPayload(CENIZO);
    expect(Monster.fromPayload(m.toJSON()).toJSON()).toEqual(m.toJSON());
  });
});

describe("Payload v1: refs, overrides and traits", () => {
  it("spells and feats travel as integer ids, or inline when homebrew", () => {
    const c = character({
      cls: "wizard",
      spells: [10, 10, { name: "Chispa de fragua", lvl: 1, time: "1 acción", conc: true }],
      feats: [1, { name: "Mano firme", desc: "Ventaja al forjar." }],
    });
    expect(c.spellIds).toEqual([10]);
    expect(c.featIds).toEqual([1]);
    expect(c.toJSON().spells).toEqual([10, { name: "Chispa de fragua", lvl: 1, time: "1 acción", conc: true }]);
    expect(c.toJSON().feats).toEqual([1, { name: "Mano firme", desc: "Ventaja al forjar." }]);
  });

  it("a numeric string becomes an id; old text uids and zero are dropped with a warning", () => {
    const c = character({ cls: "wizard", spells: ["3", "sp_fire_bolt", 0] as never });
    expect(c.spellIds).toEqual([3]);
    expect(c.warnings.some((w) => w.startsWith("spells:"))).toBe(true);
  });

  it("the catalog resolves ids on the sheet; an unknown id is shown as is", () => {
    const c = character({ cls: "wizard", spells: [10, 999], feats: [1] });
    const catalog = {
      spells: { 10: { name: "Descarga de fuego", lvl: 0, time: "1 acción", range: "36 m" } },
      feats: { 1: { name: "Alerta", desc: "+competencia a la iniciativa." } },
    };
    const v = c.toSheetValues({ catalog });
    expect(c.toSheetValues({ catalog, locale: "en" })["cantrips_and_spells.1.level"]).toBe("C");
    expect(c.toSheetValues({ catalog, locale: "pt" })["cantrips_and_spells.1.level"]).toBe("T");
    expect(v).toMatchObject({
      "cantrips_and_spells.1.name": "Descarga de fuego",
      "cantrips_and_spells.1.level": "T",
      "cantrips_and_spells.1.range": "36 m",
      "cantrips_and_spells.2.name": "999",
      feats: "Alerta: +competencia a la iniciativa.",
    });
    // Fuera de los campos de la hoja solo van las claves ocultas `extra.*`: a qué id apunta cada fila.
    expect(v[SHEET_SPELL_REFS_KEY]).toBe(JSON.stringify({ 1: 10, 2: 999 }));
    expect(v[SHEET_FEAT_REFS_KEY]).toBe(JSON.stringify({ Alerta: 1 }));
    const keys = new Set<string>(FIELDS.map((f) => f.key));
    expect(Object.keys(v).filter((k) => !keys.has(k) && !k.startsWith("extra."))).toEqual([]);
  });

  it("a card with the same name as an SRD spell or feat keeps its own id", () => {
    // Docs: specs/user-cards.md. La fila recuerda a qué id apunta; sin eso, `idByName` elegiría la de la SRD.
    const catalog = {
      spells: { 21: { name: "Bola de fuego", lvl: 3 }, 1000001: { name: "Bola de fuego", lvl: 4, notes: "1 minuto" } },
      feats: { 1: { name: "Alerta", desc: "SRD." }, 1000002: { name: "Alerta", desc: "Mía." } },
    };
    const c = character({ cls: "wizard", spells: [21, 1000001], feats: [1000002] });
    const sheet = c.toSheetValues({ catalog });
    expect(sheet["cantrips_and_spells.2.notes"]).toBe("1 minuto");
    const saved = Character.fromSheetValues(sheet, "es", catalog).toJSON();
    expect(saved.spells).toEqual([21, 1000001]);
    expect(saved.feats).toEqual([1000002]);
  });

  it("renaming a row that pointed to a card turns it into homebrew", () => {
    const catalog = { spells: { 1000001: { name: "Bola helada", lvl: 3 } }, feats: { 1000002: { name: "Cazador", desc: "Mía." } } };
    const sheet = character({ cls: "wizard", spells: [1000001], feats: [1000002] }).toSheetValues({ catalog });
    const renamed = { ...sheet, "cantrips_and_spells.1.name": "Bola casera", feats: "Cazadora: Otra." };
    const saved = Character.fromSheetValues(renamed, "es", catalog).toJSON();
    expect(saved.spells).toEqual([{ name: "Bola casera", lvl: 3 }]);
    expect(saved.feats).toEqual([{ name: "Cazadora", desc: "Otra." }]);
  });

  it("a row points to its ref while the name matches; otherwise to the name in the catalog", () => {
    const spells = { 21: { name: "Bola de fuego", lvl: 3 }, 1000001: { name: "Bola de fuego", lvl: 4 }, 1000002: { name: "Bola helada", lvl: 3 } };
    expect(spellRowId(spells, 1000001, "bola  de Fuego")).toBe(1000001);
    expect(spellRowId(spells, 1000001, "Bola helada")).toBe(1000002);
    expect(spellRowId(spells, undefined, "Bola de fuego")).toBe(21);
    expect(spellRowId(spells, 1000001, "Bola casera")).toBeUndefined();
    expect(spellRowId(undefined, 21, "Bola de fuego")).toBeUndefined();
  });

  it("broken refs JSON is ignored", () => {
    const catalog = { spells: { 21: { name: "Bola de fuego", lvl: 3 } } };
    const sheet = { ...character({ cls: "wizard", spells: [21] }).toSheetValues({ catalog }), [SHEET_SPELL_REFS_KEY]: "{no" };
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().spells).toEqual([21]);
  });

  it("saving from the sheet keeps catalog ids; without the catalog they come back as homebrew", () => {
    // Golden de la spec spells-and-feats: un mago con conjuros y una dote por id, más uno propio.
    const homebrew = { name: "Chispa de fragua", lvl: 1, time: "1 acción", conc: true };
    const c = character({ cls: "wizard", spells: [1, 21, homebrew], feats: [1] });
    const catalog = {
      spells: {
        1: { name: "Descarga de fuego", lvl: 0, time: "1 acción", range: "36 m" },
        21: { name: "Bola de fuego", lvl: 3, time: "1 acción", range: "45 m", mat: true },
      },
      feats: { 1: { name: "Alerta", desc: "+competencia a la iniciativa." } },
    };
    const sheet = c.toSheetValues({ catalog });
    const saved = Character.fromSheetValues(sheet, "es", catalog).toJSON();
    expect(saved.spells).toEqual([1, 21, homebrew]);
    expect(saved.feats).toEqual([1]);

    // Un nombre escrito con otras mayúsculas o espacios sigue siendo el de la base.
    const edited = { ...sheet, "cantrips_and_spells.2.name": "  bola DE  fuego " };
    expect(Character.fromSheetValues(edited, "es", catalog).toJSON().spells).toEqual([1, 21, homebrew]);

    const withoutCatalog = Character.fromSheetValues(sheet, "es").toJSON();
    expect(withoutCatalog.spells?.[1]).toMatchObject({ name: "Bola de fuego", lvl: 3 });
    expect(withoutCatalog.feats).toEqual([{ name: "Alerta", desc: "+competencia a la iniciativa." }]);
  });

  it("a specified value wins over the computed one", () => {
    const c = character({ over: { ac: 17, hp: 30, init: 5, pp: 14, speed: 12 } });
    expect([c.ac, c.hpMax, c.initiative, c.passivePerception, c.speed]).toEqual([17, 30, 5, 14, 12]);
    expect(c.toSheetValues()).toMatchObject({ ac: "17", hp_max: "30", initiative: "+5", passive_perception: "14", speed: "12 m" });
    expect(c.toJSON().over).toEqual({ ac: 17, hp: 30, init: 5, pp: 14, speed: 12 });
    expect(character({ over: { vuelo: 3 } as never }).warnings.some((w) => w.includes("vuelo"))).toBe(true);
  });

  it("extra save proficiencies add to the class ones and only the extra travel", () => {
    const c = character({ cls: "fighter", saves: ["WIS", "STR"] });
    expect([...c.saveProficiencies].sort()).toEqual(["CON", "STR", "WIS"]);
    expect(c.toJSON().saves).toEqual(["WIS"]);
    expect(c.toSheetValues()["wis.save_prof"]).toBe(true);
  });

  it("traits are named entries; plain text is split per line", () => {
    const c = Character.fromPayload({ ...DAGNA, traits: "Ojo de forja: tasa el metal.\nMadrugadora" });
    expect(c.traits).toEqual([{ name: "Ojo de forja", desc: "tasa el metal." }, { name: "Madrugadora" }]);
    expect(c.toSheetValues().class_features_col1).toBe("Ojo de forja: tasa el metal.\nMadrugadora");
  });

  it("round trip through the sheet keeps traits, extra saves and inline spells", () => {
    const c = character({
      cls: "wizard", saves: ["CON"],
      spells: [{ name: "Chispa de fragua", lvl: 1, time: "1 acción", conc: true }],
      feats: [{ name: "Mano firme", desc: "Ventaja al forjar." }],
    });
    expect(Character.fromSheetValues(c.toSheetValues()).toJSON()).toEqual(c.toJSON());
  });

  it("version and legacy short keys", () => {
    expect(character().toJSON().v).toBe(1);
    expect(character({ v: 2 }).warnings.some((w) => w.startsWith("v:"))).toBe(true);
    const { abilities, ...rest } = DAGNA;
    const legacy = Character.fromPayload({ ...rest, ab: abilities, exp: ["ATH"] });
    expect(legacy.abilities.STR).toBe(14);
    expect(legacy.expertise.has("ATH")).toBe(true);
  });

  it("monster save actions: the DC is computed unless it is given", () => {
    const base = {
      name: "Sierpe", size: "L", type: "Dragón", cr: "5", ac: 16, hd: 8,
      abilities: { STR: 18, DEX: 10, CON: 16, INT: 8, WIS: 12, CHA: 14 },
    } as const;
    const breath = { name: "Aliento", dice: "6d6", dmg: "fire", reach: "cono de 9 m" } as const;
    const m = Monster.fromPayload({
      ...base,
      actions: [
        { ...breath, save: { ability: "DEX", from: "CON", half: true } },
        { ...breath, save: { ability: "DEX", dc: 18 } },
        { name: "Mirada", save: { ability: "WIS" }, desc: "El objetivo queda asustado." },
        { name: "Mordisco", dice: "2d6", dmg: "piercing", hit: 9 },
      ],
    });
    const [computed, fixed, noDamage, bite] = m.toStatBlock().actions;
    expect(computed!.text).toBe("Tirada de salvación de Destreza: CD 14, cono de 9 m. Fallo: 21 (6d6) de daño de fuego. Éxito: mitad de daño.");
    expect(fixed!.text).toContain("CD 18");
    expect(noDamage!.text).toBe("Tirada de salvación de Sabiduría: CD 15. El objetivo queda asustado."); // 8 + 3 + STR +4
    expect(bite!.text).toContain("Ataque cuerpo a cuerpo: +9,");
    expect(Monster.fromPayload(m.toJSON()).toJSON()).toEqual(m.toJSON());
    expect(Monster.fromPayload({ ...base, over: { hp: 99 } }).toStatBlock().hp).toBe("99 (8d10 + 24)");
  });
});

describe("Dice: the tool", () => {
  it("4d6 drop lowest stays between 3 and 18", () => {
    const dice = new Dice(mulberry32(42));
    const rolls = Array.from({ length: 2000 }, () => dice.fourD6DropLowest());
    expect(Math.min(...rolls)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...rolls)).toBeLessThanOrEqual(18);
  });

  it("same seed, same roll", () => {
    expect(new Dice(mulberry32(7)).rollAbilityScores()).toEqual(new Dice(mulberry32(7)).rollAbilityScores());
  });

  it("heroic rolls six scores between 6 and 18, dropping the lowest of seven", () => {
    const dice = new Dice(mulberry32(3));
    const singles = Array.from({ length: 2000 }, () => dice.heroicScore());
    expect(Math.min(...singles)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...singles)).toBeLessThanOrEqual(18);
    const rolls = new Dice(mulberry32(9)).rollAbilityScores("heroic");
    expect(rolls).toHaveLength(6);
    expect(rolls).toEqual([...rolls].sort((p, q) => q - p));
    // Mismos números que siete grupos sueltos: se descarta el peor.
    const seven = Array.from({ length: 7 }, ((d) => () => d.heroicScore())(new Dice(mulberry32(9)))).sort((p, q) => q - p);
    expect(rolls).toEqual(seven.slice(0, 6));
  });

  it("assign follows the class priority", () => {
    const ab = Dice.assign([8, 15, 12, 14, 10, 13], CLASSES.wizard.priority);
    expect(ab).toEqual({ INT: 15, CON: 14, DEX: 13, WIS: 12, CHA: 10, STR: 8 });
  });
});

describe("Gear: herbarium references", () => {
  // Docs: specs/herbarium.md. El equipo mezcla texto y `{ herb: id }`; la hoja lo muestra separado por comas.
  const catalog = { herbs: { 10: { name: "Ponzoña de serpiente" }, 1000003: { name: "Raíz de mandrágora" } } };

  it("an old character with text gear reads and saves the same", () => {
    const c = character();
    expect(c.toJSON().gear).toEqual(["Mandil de cuero", "Tenazas"]);
    expect(Character.fromSheetValues(c.toSheetValues(), "es").toJSON().gear).toEqual(["Mandil de cuero", "Tenazas"]);
  });

  it("references and text round-trip through the sheet", () => {
    const c = character({ gear: ["Cuerda", { herb: 10 }, { herb: 1000003 }] });
    expect(c.herbIds).toEqual([10, 1000003]);
    const sheet = c.toSheetValues({ catalog });
    expect(sheet.equipment).toBe("Cuerda, Ponzoña de serpiente, Raíz de mandrágora");
    expect(sheet[SHEET_GEAR_REFS_KEY]).toBe(JSON.stringify({ "Ponzoña de serpiente": { herb: 10 }, "Raíz de mandrágora": { herb: 1000003 } }));
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual(["Cuerda", { herb: 10 }, { herb: 1000003 }]);
  });

  it("an exact name in the catalog becomes a reference; a quantity stays text", () => {
    const sheet = { ...character().toSheetValues(), equipment: "ponzoña de serpiente, Raíz de mandrágora ×2" };
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual([{ herb: 10 }, "Raíz de mandrágora ×2"]);
  });

  it("two entries with the same name resolve with gear_refs", () => {
    const twins = { herbs: { 10: { name: "Ponzoña de serpiente" }, 1000004: { name: "Ponzoña de serpiente" } } };
    const sheet = character({ gear: [{ herb: 1000004 }] }).toSheetValues({ catalog: twins });
    expect(Character.fromSheetValues(sheet, "es", twins).toJSON().gear).toEqual([{ herb: 1000004 }]);
  });

  it("a reference missing from the catalog is shown with its kind and kept as is", () => {
    const sheet = character({ gear: [{ herb: 2000000 }] }).toSheetValues({ catalog });
    expect(sheet.equipment).toBe("herbolario #2000000");
    expect(character({ gear: [{ herb: 2000000 }] }).toSheetValues({ catalog, locale: "en" }).equipment).toBe("herbarium #2000000");
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual([{ herb: 2000000 }]);
  });

  it("a broken reference is dropped with a warning", () => {
    const c = Character.fromPayload({ ...DAGNA, gear: [{ herb: 0 } as never, "Cuerda"] });
    expect(c.toJSON().gear).toEqual(["Cuerda"]);
    expect(c.warnings.some((w) => w.startsWith("gear:"))).toBe(true);
  });
});

describe("Gear: herbarium and forge references together", () => {
  // Docs: specs/forge.md. `{ herb: 7 }` y `{ forge: 7 }` son tablas distintas con ids que se repiten.
  const catalog: Catalog = {
    herbs: { 1000007: { name: "Ponzoña de serpiente" }, 10: { name: "Cuerda" } },
    forge: { 1000007: { name: "Cuerda de seda" }, 5061: { name: "Cuerda" } },
  };

  it("the same number in both tables: two references, shown and saved apart", () => {
    const c = character({ gear: ["Antorcha", { herb: 1000007 }, { forge: 1000007 }] });
    expect(c.gearIds("herb")).toEqual([1000007]);
    expect(c.gearIds("forge")).toEqual([1000007]);
    expect(c.herbIds).toEqual([1000007]);
    const sheet = c.toSheetValues({ catalog });
    expect(sheet.equipment).toBe("Antorcha, Ponzoña de serpiente, Cuerda de seda");
    expect(JSON.parse(sheet[SHEET_GEAR_REFS_KEY] as string)).toEqual({
      "Ponzoña de serpiente": { herb: 1000007 }, "Cuerda de seda": { forge: 1000007 },
    });
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual(["Antorcha", { herb: 1000007 }, { forge: 1000007 }]);
  });

  it("without the catalog each reference shows its kind and comes back the same", () => {
    const c = character({ gear: [{ herb: 7 }, { forge: 7 }] });
    const sheet = c.toSheetValues();
    expect(sheet.equipment).toBe("herbolario #7, forja #7");
    expect(c.toSheetValues({ locale: "en" }).equipment).toBe("herbarium #7, forge #7");
    expect(c.toSheetValues({ locale: "pt" }).equipment).toBe("herbário #7, forja #7");
    expect(Character.fromSheetValues(sheet, "es").toJSON().gear).toEqual([{ herb: 7 }, { forge: 7 }]);
    expect(Character.fromSheetValues(c.toSheetValues({ locale: "en" }), "en").toJSON().gear).toEqual([{ herb: 7 }, { forge: 7 }]);
  });

  it("the same name in both tables: each «Cuerda» keeps its own reference", () => {
    const c = character({ gear: [{ herb: 10 }, { forge: 5061 }] });
    const sheet = c.toSheetValues({ catalog });
    expect(sheet.equipment).toBe("Cuerda, Cuerda");
    expect(JSON.parse(sheet[SHEET_GEAR_REFS_KEY] as string)).toEqual({ Cuerda: [{ herb: 10 }, { forge: 5061 }] });
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual([{ herb: 10 }, { forge: 5061 }]);
    // Solo la de la Forja: el herbolario tiene el mismo nombre, pero la referencia gana.
    const forge = character({ gear: [{ forge: 5061 }] }).toSheetValues({ catalog });
    expect(Character.fromSheetValues(forge, "es", catalog).toJSON().gear).toEqual([{ forge: 5061 }]);
  });

  it("a name typed by hand: first the herbarium, then the forge, then text", () => {
    const sheet = { ...character().toSheetValues(), equipment: "cuerda, Cuerda de seda, Pala" };
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().gear).toEqual([{ herb: 10 }, { forge: 1000007 }, "Pala"]);
  });

  it("old gear_refs with a bare number still mean the herbarium", () => {
    const twins: Catalog = { herbs: { 10: { name: "Ponzoña de serpiente" }, 1000004: { name: "Ponzoña de serpiente" } } };
    const sheet = {
      ...character().toSheetValues(),
      equipment: "Ponzoña de serpiente, 2000000",
      [SHEET_GEAR_REFS_KEY]: JSON.stringify({ "Ponzoña de serpiente": 1000004, 2000000: 2000000 }),
    };
    expect(Character.fromSheetValues(sheet, "es", twins).toJSON().gear).toEqual([{ herb: 1000004 }, { herb: 2000000 }]);
  });

  it("the payload dedupes by kind and id, and drops ambiguous or broken references", () => {
    const c = Character.fromPayload({
      ...DAGNA,
      gear: [{ herb: 7 }, { forge: 7 }, { herb: 7 }, { forge: 7 }, { herb: 1, forge: 2 }, { forge: "x" }, "Cuerda"] as never,
    });
    expect(c.toJSON().gear).toEqual([{ herb: 7 }, { forge: 7 }, "Cuerda"]);
    expect(c.warnings.filter((w) => w.startsWith("gear:"))).toHaveLength(2);
  });
});

/** Las de la SRD que usan los tests, con la forma de `catalog_for`. */
const FORGE: Record<number, ForgeInfo> = {
  1019: {
    name: "Espadón", category: "weapon", section: "martial_melee",
    stats: { damage: "2d6", damage_type: "slashing", mastery: "graze", properties: [{ id: "heavy" }, { id: "two_handed" }], rules_id: "greatsword" },
  },
  1035: {
    name: "Ballesta pesada", category: "weapon", section: "martial_ranged",
    stats: {
      damage: "1d10", damage_type: "piercing", mastery: "push",
      properties: [{ id: "ammunition", range: [100, 400], ammo: "bolt" }, { id: "heavy" }, { id: "loading" }, { id: "two_handed" }],
    },
  },
  1000020: { name: "Espadón", category: "weapon", section: "martial_melee", stats: { damage: "2d8", damage_type: "fire" } },
  2002: { name: "Armadura de cuero", category: "armor", section: "light", stats: { ac: 11, rules_id: "leather" } },
  2005: { name: "Camisa de malla", category: "armor", section: "medium", stats: { ac: 13, rules_id: "chain_shirt" } },
  2010: { name: "Cota de malla", category: "armor", section: "heavy", stats: { ac: 16, strength: 13, stealth_disadvantage: true, rules_id: "chain_mail" } },
  2013: { name: "Escudo", category: "armor", section: "shield", stats: { ac: 2 } },
  3050: { name: "Bolsa de contención", category: "magic", section: "wondrous", stats: {} },
};

describe("Weapons from the forge", () => {
  const catalog: Catalog = { forge: FORGE };

  it("the attack comes from the card: section gives category and ranged, properties give the notes", () => {
    const fighter = character({ cls: "fighter", weapons: [{ forge: 1019 }, { forge: 1035 }], abilities: withAb({ STR: 14, DEX: 16 }) });
    const [greatsword, crossbow] = fighter.weapons;
    expect(fighter.warnings).toEqual([]);
    expect(fighter.attack(greatsword!, "es", catalog)).toEqual({ bonus: 4, damage: "2d6+2 cortante" });
    expect(fighter.attack(crossbow!, "es", catalog)).toEqual({ bonus: 5, damage: "1d10+3 perforante" }); // a distancia: DES
    // Civil: sin competencia con las marciales.
    expect(character({ weapons: [{ forge: 1019 }] }).attack(character({ weapons: [{ forge: 1019 }] }).weapons[0]!, "es", catalog)?.bonus).toBe(2);
    expect(fighter.toSheetValues({ catalog })).toMatchObject({
      "weapons_and_cantrips.1.name": "Espadón",
      "weapons_and_cantrips.1.attack_bonus_dc": "+4",
      "weapons_and_cantrips.1.damage_type": "2d6+2 cortante",
      "weapons_and_cantrips.1.notes": "pesada, a dos manos",
      "weapons_and_cantrips.2.name": "Ballesta pesada",
      "weapons_and_cantrips.2.notes": "munición (30/120 m), pesada, recarga, a dos manos",
      [SHEET_WEAPON_REFS_KEY]: JSON.stringify({ 1: { forge: 1019 }, 2: { forge: 1035 } }),
    });
    expect(fighter.toSheetValues({ catalog, locale: "en" })["weapons_and_cantrips.2.notes"]).toBe("Ammunition (100/400 ft), Heavy, Loading, Two-Handed");
  });

  it("round trip: the row keeps its reference while the name is its own", () => {
    const c = character({ cls: "fighter", weapons: ["dagger", { forge: 1019 }, { forge: 1000020 }] });
    const sheet = c.toSheetValues({ catalog });
    // «Espadón» también está en `WEAPONS` y en una tarjeta propia: la referencia de la fila desempata.
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().weapons).toEqual(["dagger", { forge: 1019 }, { forge: 1000020 }]);
    expect(c.forgeIds).toEqual([1019, 1000020]);
  });

  it("without a reference: WEAPONS by name, then a forge weapon by exact name, then text", () => {
    const sheet = {
      ...character().toSheetValues(),
      "weapons_and_cantrips.1.name": "Espadón",
      "weapons_and_cantrips.2.name": "Ballesta pesada",
      "weapons_and_cantrips.3.name": "Bolsa de contención",
      "weapons_and_cantrips.4.name": "Silla rota",
    };
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().weapons).toEqual([
      "greatsword", { forge: 1035 }, "Bolsa de contención", "Silla rota",
    ]);
  });

  it("renaming a row that pointed to the forge drops the reference and keeps the row as a custom weapon", () => {
    const sheet = { ...character({ weapons: [{ forge: 1035 }] }).toSheetValues({ catalog }), "weapons_and_cantrips.1.name": "Ballesta vieja" };
    // El alcance entre paréntesis («munición (30/120 m)») no le impide leer la propiedad.
    expect(Character.fromSheetValues(sheet, "es", catalog).toJSON().weapons).toEqual([
      { name: "Ballesta vieja", dice: "1d10", dmg: "piercing", props: ["ammunition", "heavy", "loading", "two_handed"] },
    ]);
  });

  it("without the catalog: no computed attack, a note, and the reference survives the sheet", () => {
    const c = character({ weapons: [{ forge: 1019 }] });
    const sheet = c.toSheetValues();
    expect(sheet["weapons_and_cantrips.1.name"]).toBe("forja #1019");
    expect(sheet["weapons_and_cantrips.1.attack_bonus_dc"]).toBeUndefined();
    expect(sheet["weapons_and_cantrips.1.notes"]).toBe("sin ataque calculado");
    expect(c.attack(c.weapons[0]!)).toBeUndefined();
    expect(Character.fromSheetValues(sheet).toJSON().weapons).toEqual([{ forge: 1019 }]);
  });

  it("a forge card that is not a weapon goes without attack", () => {
    const c = character({ weapons: [{ forge: 3050 }] });
    expect(c.attack(c.weapons[0]!, "es", catalog)).toBeUndefined();
    expect(c.toSheetValues({ catalog })["weapons_and_cantrips.1.notes"]).toBe("sin ataque calculado");
    expect(forgeWeaponData(FORGE[3050])).toBeUndefined();
  });

  it("a broken forge reference is dropped with a warning", () => {
    const c = Character.fromPayload({ ...DAGNA, weapons: [{ forge: 0 }, "dagger"] as never });
    expect(c.toJSON().weapons).toEqual(["dagger"]);
    expect(c.warnings.some((w) => w.startsWith("weapons:"))).toBe(true);
  });
});

describe("Armor from the forge", () => {
  const catalog: Catalog = { forge: FORGE };
  const dex16 = withAb({ DEX: 16 });

  it("AC from stats.ac and the section: light adds DEX, medium up to 2, heavy none; the shield adds 2", () => {
    expect(character({ abilities: dex16, armor: { forge: 2002 } }).armorClass(catalog)).toBe(11 + 3);
    expect(character({ abilities: dex16, armor: { forge: 2005 } }).armorClass(catalog)).toBe(13 + 2);
    expect(character({ abilities: dex16, armor: { forge: 2010 } }).armorClass(catalog)).toBe(16);
    expect(character({ abilities: dex16, armor: { forge: 2010 }, shield: true }).armorClass(catalog)).toBe(18);
  });

  it("without the catalog (or with a shield as armor) it counts as armor without data: 10 + DEX", () => {
    const barbarian = character({ cls: "barbarian", abilities: dex16, armor: { forge: 2010 } });
    expect(barbarian.ac).toBe(10 + 3); // sin la defensa sin armadura: lleva puesta una armadura
    expect(character({ abilities: dex16, armor: { forge: 2013 } }).armorClass(catalog)).toBe(13);
  });

  it("the sheet carries the AC, the reference and the name, and saving keeps armor and shield", () => {
    const c = character({ cls: "fighter", armor: { forge: 2010 }, shield: true });
    const sheet = c.toSheetValues({ catalog });
    expect(sheet).toMatchObject({
      ac: "18", [SHEET_ARMOR_KEY]: JSON.stringify({ forge: 2010 }), [SHEET_ARMOR_NAME_KEY]: "Cota de malla", [SHEET_SHIELD_KEY]: true,
    });
    const saved = Character.fromSheetValues(sheet, "es", catalog);
    expect(saved.toJSON()).toMatchObject({ armor: { forge: 2010 }, shield: true });
    expect(saved.forgeIds).toEqual([2010]);
    // Sin catálogo, el nombre muestra el tipo y la referencia vuelve igual.
    expect(c.toSheetValues()[SHEET_ARMOR_NAME_KEY]).toBe("forja #2010");
    expect(Character.fromSheetValues(c.toSheetValues()).toJSON().armor).toEqual({ forge: 2010 });
  });

  it("a broken armor key is ignored with a warning", () => {
    const sheet = { ...character().toSheetValues(), [SHEET_ARMOR_KEY]: "{no" };
    const c = Character.fromSheetValues(sheet);
    expect(c.armor).toBeUndefined();
    expect(c.warnings.some((w) => w.startsWith("armor:"))).toBe(true);
  });
});

describe("Forge seed vs. the rules tables", () => {
  // Docs: specs/forge.md. Las filas de la SRD con `stats.rules_id` son las mismas armas y armaduras que `WEAPONS` y
  // `ARMOR`: el mismo dado, el mismo tipo de daño, la misma categoría y CA, y los mismos nombres. Se comparan los
  // idiomas que trae el seed (el inglés siempre): es y pt llegan cuando el builder suma los lotes traducidos.
  interface SeedRow { id: number; category: string; section: string; names: Record<string, string>; stats: Record<string, unknown> }
  const rows = JSON.parse(readFileSync(new URL("../../../apps/api/seeds/forge.json", import.meta.url), "utf8")) as SeedRow[];
  const linked = rows.filter((r) => typeof r.stats.rules_id === "string");
  const sameNames = (names: Record<string, string>, table: Record<string, string>) => {
    expect(names.en).toBe(table.en);
    for (const [locale, name] of Object.entries(names)) expect(name, locale).toBe(table[locale]);
  };

  it("the seed has weapons and armor linked to the tables", () => {
    expect(linked.some((r) => r.category === "weapon")).toBe(true);
    expect(linked.some((r) => r.category === "armor")).toBe(true);
  });

  it.each(linked.map((r) => [`${r.id} ${r.names.en}`, r] as const))("%s", (_, row) => {
    const rulesId = row.stats.rules_id as string;
    if (row.category === "weapon") {
      const weapon = WEAPONS[rulesId as WeaponId];
      expect(weapon, rulesId).toBeDefined();
      sameNames(row.names, weapon.name);
      const data = forgeWeaponData({ name: row.names.en!, category: row.category, section: row.section, stats: row.stats as never });
      expect(data && { die: data.die, damageType: data.damageType, category: data.category })
        .toEqual({ die: weapon.die, damageType: weapon.damageType, category: weapon.category });
    } else {
      const armor = ARMOR[rulesId as ArmorId];
      expect(armor, rulesId).toBeDefined();
      expect(row.category).toBe("armor");
      sameNames(row.names, armor.name);
      expect({ ac: row.stats.ac, type: row.section }).toEqual({ ac: armor.ac, type: armor.type });
    }
  });
});

describe("Weapons: out-of-table weapons survive the sheet", () => {
  // La hoja solo guarda el nombre, el daño («1d4+2 perforante») y las propiedades en notas. Antes de este arreglo, un
  // arma fuera de tabla volvía como texto suelto y la API la rechazaba (422): el esquema solo acepta un id o el arma
  // entera.
  const knife = { name: "Cuchillo de cocina", dice: "1d4", dmg: "piercing", props: ["finesse", "light"] } as const;

  it("an out-of-table weapon comes back whole, in any locale", () => {
    for (const locale of ["es", "en", "pt"] as const) {
      const sheet = character({ weapons: ["light_hammer", { ...knife, props: [...knife.props] }] }).toSheetValues({ locale });
      expect(Character.fromSheetValues(sheet, locale).toJSON().weapons).toEqual(["light_hammer", knife]);
    }
  });

  it("a negative modifier and no properties also read back", () => {
    const sheet = character({ abilities: withAb({ STR: 6, DEX: 6 }), weapons: [{ name: "Pala de herrero", dice: "1d6", dmg: "bludgeoning" }] }).toSheetValues();
    expect(sheet["weapons_and_cantrips.1.damage_type"]).toBe("1d6-2 contundente");
    expect(Character.fromSheetValues(sheet, "es").toJSON().weapons).toEqual([{ name: "Pala de herrero", dice: "1d6", dmg: "bludgeoning" }]);
  });
});

describe("Character: portrait", () => {
  const portrait = "A weathered {gender} {species} {class} with a braided red beard";
  const abilities = { STR: 16, DEX: 12, CON: 14, INT: 10, WIS: 10, CHA: 8 };

  it("keeps gender and portrait through the sheet and back", () => {
    const c = Character.fromPayload({
      v: 1, name: "Brokk", species: "dwarf", cls: "fighter", abilities, gender: "male", portrait,
    });
    const back = Character.fromSheetValues(c.toSheetValues()).toJSON();
    expect(back.gender).toBe("male");
    expect(back.portrait).toBe(portrait);
  });

  it("drops an unknown gender", () => {
    const c = Character.fromPayload({ v: 1, name: "X", species: "elf", cls: "wizard", abilities, gender: "robot" });
    expect(c.toJSON().gender).toBeUndefined();
  });
});

describe("Point buy", () => {
  const scores = (values: readonly number[]) =>
    Object.fromEntries(["STR", "DEX", "CON", "INT", "WIS", "CHA"].map((a, i) => [a, values[i]!]));

  it("the generator's array costs exactly 27", () => {
    expect(pointBuyCost(scores(POINT_BUY_ARRAY))).toBe(27);
    expect(isPointBuy(scores(POINT_BUY_ARRAY))).toBe(true);
  });

  it("rejects scores out of 8–15 and more than 27 points", () => {
    expect(isPointBuy(scores([16, 14, 13, 12, 10, 8]))).toBe(false);
    expect(isPointBuy(scores([15, 14, 13, 12, 10, 7]))).toBe(false);
    expect(isPointBuy(scores([15, 15, 13, 12, 10, 8]))).toBe(false);
    expect(isPointBuy(scores([8, 8, 8, 8, 8, 8]))).toBe(true);
  });

  it("keeps the method through the sheet and back, and drops an unknown one", () => {
    const abilities = scores(POINT_BUY_ARRAY);
    const c = Character.fromPayload({ v: 1, name: "Iria", species: "elf", cls: "wizard", abilities, scoring: "points" });
    expect(c.toSheetValues()["extra.scoring"]).toBe("points");
    expect(Character.fromSheetValues(c.toSheetValues()).toJSON().scoring).toBe("points");
    const odd = Character.fromPayload({ v: 1, name: "X", species: "elf", cls: "wizard", abilities, scoring: "dice" });
    expect(odd.toJSON().scoring).toBeUndefined();
  });
});

describe("withAbilityScores", () => {
  const abilities = { STR: 15, DEX: 14, CON: 13, INT: 12, WIS: 10, CHA: 8 };
  const sheet = (): Record<string, string | boolean> => ({
    ...Character.fromPayload({ v: 1, name: "Brokk", species: "dwarf", cls: "fighter", lvl: 1, abilities }).toSheetValues(),
    // Lo que el payload no guarda y no depende de las puntuaciones: no se toca.
    hp_current: "3",
  });

  it("reads the scores back from the sheet", () => {
    expect(sheetAbilityScores(sheet())).toEqual(abilities);
    expect(sheetAbilityScores({ "str.score": "", "dex.score": "x" }).STR).toBe(10);
  });

  it("recomputes what depends on the scores and keeps everything else", () => {
    const before = sheet();
    const after = withAbilityScores(before, { ...abilities, DEX: 8, CON: 15 }, { locale: "es" });
    expect(after["dex.score"]).toBe("8");
    expect(after["dex.mod"]).toBe("-1");
    expect(after.initiative).toBe("-1");
    expect(after["con.mod"]).toBe("+2");
    expect(Number(after.hp_max)).toBeGreaterThan(Number(before.hp_max));
    expect(after.hp_current).toBe("3");
    expect(after.name).toBe("Brokk");
  });

  it("moves the current hit points along when they were still full", () => {
    const full = { ...sheet(), hp_current: sheet().hp_max! };
    const after = withAbilityScores(full, { ...abilities, CON: 15 }, { locale: "es" });
    expect(after.hp_current).toBe(after.hp_max);
  });
});
