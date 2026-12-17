import { FIELDS } from "@repo/character-sheet/fields";
import { LOCALES } from "@repo/i18n";
import { describe, expect, it } from "vitest";
import { Character, type CharacterPayload } from "./character";
import { formatDistance, metersToFeet } from "./format";
import { creatureKind, Monster, type MonsterPayload } from "./monster";
import { findId, readAbility, readAlignment, readSize, readSkill } from "./normalize";
import { CLASSES, SPECIES, WEAPONS } from "./tables";

const DAGNA: CharacterPayload = {
  name: "Dagna Picoroca",
  species: "dwarf",
  cls: "civilian",
  lvl: 1,
  abilities: { STR: 14, DEX: 10, CON: 15, INT: 12, WIS: 11, CHA: 8 },
  prof: ["ATH", "INV"],
  weapons: ["light_hammer"],
  align: "LN",
};
const FIGHTER_WIZARD: Partial<CharacterPayload> = {
  cls: [{ id: "fighter", lvl: 3, sub: "champion" }, { id: "wizard", lvl: 2 }],
  lvl: undefined,
};
const character = (changes: Partial<CharacterPayload> = {}) => Character.fromPayload({ ...DAGNA, ...changes });

describe("i18n: distances", () => {
  it("meters to feet in steps of 5; meters with a decimal comma", () => {
    expect([1.5, 9, 10.5, 18, 24, 36, 96].map(metersToFeet)).toEqual([5, 30, 35, 60, 80, 120, 320]);
    expect(formatDistance(10.5, "es")).toBe("10,5 m");
    expect(formatDistance(10.5, "pt")).toBe("10,5 m");
    expect(formatDistance(10.5, "en")).toBe("35 ft");
    expect(formatDistance(1.5, "en", { statBlock: true })).toBe("5 ft.");
  });
});

describe("i18n: character sheet", () => {
  it("English sheet: SRD names and feet", () => {
    const v = character().toSheetValues({ locale: "en" });
    expect(v).toMatchObject({
      class: "Civilian",
      species: "Dwarf",
      ac: "10",
      speed: "30 ft",
      size: "M",
      "weapons_and_cantrips.1.name": "Light Hammer",
      "weapons_and_cantrips.1.damage_type": "1d4+2 Bludgeoning",
      "weapons_and_cantrips.1.notes": "Light, Thrown",
      alignment: "Lawful Neutral",
      weapons: "Simple",
    });
    expect(v.species_traits).toBe("Darkvision (120 ft).\nDwarven Resilience. Dwarven Toughness. Stonecunning.");
    expect(character({ species: "goliath" }).toSheetValues({ locale: "en" }).speed).toBe("35 ft");
    expect(character({ species: "gnome" }).toSheetValues({ locale: "en" }).size).toBe("S");
    expect(character().summary("en")).toBe("Dagna Picoroca · dwarf, civilian 1");
  });

  it("Portuguese sheet: Brazilian terms and meters", () => {
    const v = character({ species: "goliath", armor: "studded_leather", abilities: { ...DAGNA.abilities, DEX: 16 } })
      .toSheetValues({ locale: "pt" });
    expect(v).toMatchObject({
      class: "Civil",
      species: "Golias",
      ac: "15",
      speed: "10,5 m",
      "weapons_and_cantrips.1.name": "Martelo Leve",
      "weapons_and_cantrips.1.damage_type": "1d4+2 contundente",
      "weapons_and_cantrips.1.notes": "leve, arremesso",
      alignment: "Leal e Neutro",
      weapons: "Simples",
    });
    expect(character().toSheetValues({ locale: "pt" }).species_traits).toMatch(/^Visão no Escuro \(36 m\)\.\nResiliência Anã/);
    expect(character({ species: "gnome" }).toSheetValues({ locale: "pt" }).size).toBe("P");
    expect(character().summary("pt")).toBe("Dagna Picoroca · anão, civil 1");
  });

  it("multiclass label, training and spellcasting ability in each language", () => {
    const c = character(FIGHTER_WIZARD);
    expect(c.toSheetValues({ locale: "en" })).toMatchObject({
      class: "Fighter 3 / Wizard 2", weapons: "Simple, Martial", spellcasting_ability: "INT",
    });
    expect(c.toSheetValues({ locale: "pt" })).toMatchObject({
      class: "Guerreiro 3 / Mago 2", weapons: "Simples, Marciais", spellcasting_ability: "INT",
    });
    expect(c.summary("en")).toBe("Dagna Picoroca · dwarf, fighter 3 / wizard 2");
    const cleric = character({ cls: "cleric" });
    expect(LOCALES.map((l) => cleric.toSheetValues({ locale: l }).spellcasting_ability)).toEqual(["SAB", "WIS", "SAB"]);
  });

  it("every key exists in the character sheet, in every language", () => {
    const keys = new Set<string>(FIELDS.map((f) => f.key));
    const wizard = character({ cls: "wizard", weapons: ["dagger", "quarterstaff", "dart"], expertise: ["INV"] });
    for (const locale of LOCALES) {
      expect(Object.keys(wizard.toSheetValues({ locale })).filter((k) => !keys.has(k))).toEqual([]);
    }
  });

  it("round trip through the sheet in each language", () => {
    const cases = [
      character({ ...FIGHTER_WIZARD, expertise: ["ATH"], species: "halfling", align: "CG", weapons: ["dagger", "rapier", "Silla rota"] }),
      character({ cls: "ranger", lvl: 4, sub: "Cazador", species: "Kenku", align: "U", weapons: ["longbow", "shortsword"] }),
      character({ cls: "warlock", species: "elf", align: "NE", weapons: ["quarterstaff"] }),
    ];
    for (const locale of LOCALES) {
      for (const c of cases) {
        const back = Character.fromSheetValues(c.toSheetValues({ locale }), locale);
        expect(back.toJSON()).toEqual(c.toJSON());
      }
    }
  });
});

describe("i18n: monster stat block", () => {
  const CENIZO: MonsterPayload = {
    name: "Cenizo", size: "L", type: "Monstruosidad", align: "N", cr: "5", ac: 15, hd: 10,
    abilities: { STR: 19, DEX: 12, CON: 16, INT: 4, WIS: 14, CHA: 6 },
    prof: ["PER", "STE"],
    senses: { tremorsense: 18 },
    speed: { walk: 12, burrow: 6 },
    actions: [
      { name: "Pisotón", dice: "2d8", dmg: "bludgeoning" },
      { name: "Roca", kind: "ranged", dice: "1d6", dmg: "bludgeoning" },
      { name: "Aliento", dice: "6d6", dmg: "fire", reach: "cono de 9 m", save: { ability: "DEX", from: "CON", half: true } },
    ],
  };
  const monster = Monster.fromPayload(CENIZO);

  it("Spanish (default)", () => {
    const b = monster.toStatBlock();
    expect(monster.toStatBlock("es")).toEqual(b);
    expect(b.line).toBe("Monstruosidad grande, neutral");
    expect(b.speed).toBe("12 m, excavar 6 m");
    expect(b.senses).toBe("Sentido sísmico 18 m; Percepción pasiva 15");
    expect(b.actions.map((a) => a.text)).toEqual([
      "Ataque cuerpo a cuerpo: +7, alcance 1,5 m. Impacto: 13 (2d8 + 4) de daño contundente.",
      "Ataque a distancia: +4, alcance 24/96 m. Impacto: 4 (1d6 + 1) de daño contundente.",
      "Tirada de salvación de Destreza: CD 14, cono de 9 m. Fallo: 21 (6d6) de daño de fuego. Éxito: mitad de daño.",
    ]);
  });

  it("English: SRD wording and feet", () => {
    const b = monster.toStatBlock("en");
    expect(b.line).toBe("Large Monstrosity, Neutral");
    expect(b.speed).toBe("40 ft., Burrow 20 ft.");
    expect(b.senses).toBe("Tremorsense 60 ft.; Passive Perception 15");
    expect(b.skills).toBe("Perception +5, Stealth +4");
    expect(b.cr).toBe("5 (XP 1,800; PB +3)");
    expect(b.actions.map((a) => a.text)).toEqual([
      "Melee Attack Roll: +7, reach 5 ft. Hit: 13 (2d8 + 4) Bludgeoning damage.",
      "Ranged Attack Roll: +4, range 80/320 ft. Hit: 4 (1d6 + 1) Bludgeoning damage.",
      "Dexterity Saving Throw: DC 14, cono de 9 m. Failure: 21 (6d6) Fire damage. Success: Half damage.",
    ]);
  });

  it("Portuguese: Brazilian wording and meters", () => {
    const b = monster.toStatBlock("pt");
    expect(b.line).toBe("Monstruosidade grande, neutra");
    expect(b.speed).toBe("12 m, escavação 6 m");
    expect(b.senses).toBe("Sentido Sísmico 18 m; Percepção Passiva 15");
    expect(b.skills).toBe("Furtividade +4, Percepção +5");
    expect(b.cr).toBe("5 (XP 1.800; BP +3)");
    expect(b.actions.map((a) => a.text)).toEqual([
      "Ataque corpo a corpo: +7, alcance 1,5 m. Acerto: 13 (2d8 + 4) de dano contundente.",
      "Ataque à distância: +4, alcance 24/96 m. Acerto: 4 (1d6 + 1) de dano contundente.",
      "Teste de Resistência de Destreza: CD 14, cono de 9 m. Falha: 21 (6d6) de dano de fogo. Sucesso: metade do dano.",
    ]);
  });
});

describe("i18n: multilingual normalization", () => {
  it("abilities by name or abbreviation in any language", () => {
    expect(["STR", "FUE", "FOR", "Força", "strength"].map((x) => readAbility(x))).toEqual(Array(5).fill("STR"));
    // "DES" es Destreza en español y en portugués: no depende del idioma pedido.
    expect(LOCALES.map((l) => readAbility("DES", l))).toEqual(["DEX", "DEX", "DEX"]);
    expect(["SAB", "WIS", "Sabedoria", "sabiduria"].map((x) => readAbility(x, "en"))).toEqual(Array(4).fill("WIS"));
  });

  it("skills, classes, weapons, alignments and sizes in any language", () => {
    expect(["Furtividade", "Stealth", "sigilo", "STE", "stealth"].map((x) => readSkill(x))).toEqual(Array(5).fill("STE"));
    expect(readSkill("lidar com animais")).toBe("ANI");
    expect(["Patrulheiro", "Ranger", "Explorador"].map((x) => findId(CLASSES, x))).toEqual(Array(3).fill("ranger"));
    expect(["Bordão", "Quarterstaff", "Bastón"].map((x) => findId(WEAPONS, x, "pt"))).toEqual(Array(3).fill("quarterstaff"));
    expect(findId(SPECIES, "Anão")).toBe("dwarf");
    expect(["Leal e Neutro", "lawful neutral", "Legal neutral"].map((x) => readAlignment(x))).toEqual(Array(3).fill("LN"));
    expect(readAlignment("Sem tendência", "pt")).toBe("U");
    expect(["Imenso", "Gargantuan", "Im", "Mi", "Médio", "Large"].map((x) => readSize(x))).toEqual(["G", "G", "G", "T", "M", "L"]);
  });

  it("collisions: id first, then the requested language, then es → en → pt", () => {
    // "Mago" es wizard en español y en portugués: mismo resultado en los tres idiomas.
    expect(LOCALES.map((l) => findId(CLASSES, "Mago", l))).toEqual(["wizard", "wizard", "wizard"]);
    // "G" es el id de Gargantuesco, aunque sea la abreviatura de Grande en español y portugués.
    expect(LOCALES.map((l) => readSize("G", l))).toEqual(["G", "G", "G"]);
    const table = {
      mage: { name: { es: "Mago", en: "Mage", pt: "Feiticeiro" } },
      sorcerer: { name: { es: "Hechicero", en: "Sorcerer", pt: "Mago" } },
      witch: { name: { es: "Bruja", en: "Witch", pt: "Hechicero" } },
    };
    expect(findId(table, "Mago", "es")).toBe("mage");
    expect(findId(table, "Mago", "pt")).toBe("sorcerer");
    expect(findId(table, "Mago", "en")).toBe("mage"); // sin "Mago" en inglés: primero español
    expect(findId(table, "Hechicero", "es")).toBe("sorcerer");
    expect(findId(table, "Hechicero", "pt")).toBe("witch");
    expect(findId(table, "Hechicero", "en")).toBe("sorcerer"); // sin "Hechicero" en inglés: español antes que portugués
    expect(findId(table, "Mage", "pt")).toBe("mage"); // "mage" es un id: gana aunque no sea el nombre en portugués
    expect(findId(table, "sorcerer", "en")).toBe("sorcerer"); // el id gana
  });

  it("a payload written in Portuguese or English normalizes without warnings", () => {
    const pt = Character.fromPayload({
      ...DAGNA,
      cls: "Guerreiro", species: "Anão", weapons: ["Adaga", "Martelo Leve"], armor: "Armadura de Couro Batido",
      prof: ["Furtividade", "Percepção"], align: "Leal e Bom",
      abilities: { Força: 14, DES: 10, CON: 15, INT: 12, SAB: 11, CAR: 8 },
    });
    expect([pt.classId, pt.species, pt.armor, pt.alignment]).toEqual(["fighter", "dwarf", "studded_leather", "LG"]);
    expect(pt.weapons.map((w) => w.id)).toEqual(["dagger", "light_hammer"]);
    expect([...pt.proficiencies]).toEqual(["STE", "PER"]);
    expect(pt.warnings).toEqual([]);

    const en = Character.fromPayload({ ...DAGNA, cls: [{ id: "Fighter", lvl: 3 }, { id: "Wizard", lvl: 2 }], species: "Halfling", lvl: undefined });
    expect(en.classes.map((c) => c.id)).toEqual(["fighter", "wizard"]);
    expect(en.species).toBe("halfling");
    expect(en.warnings).toEqual([]);
  });

  it("fromSheetValues reads the class written in the sheet's language", () => {
    const c = Character.fromSheetValues({ name: "Ana", class: "Fighter 3 / Wizard 2", species: "Dwarf", alignment: "Chaotic Good" }, "en");
    expect(c.classes.map((x) => [x.id, x.level])).toEqual([["fighter", 3], ["wizard", 2]]);
    expect([c.species, c.alignment]).toEqual(["dwarf", "CG"]);
    const pt = Character.fromSheetValues({ name: "Ana", class: "Ladino", level: "4", species: "Anão", alignment: "Neutro e Mau" }, "pt");
    expect([pt.classId, pt.level, pt.species, pt.alignment]).toEqual(["rogue", 4, "dwarf", "NE"]);
  });
});

describe("creature types", () => {
  const base = {
    name: "Sombra", size: "M", cr: "1/2", ac: 12, hd: 3,
    abilities: { STR: 6, DEX: 14, CON: 13, INT: 6, WIS: 10, CHA: 8 },
  } as const;

  it("accepts the id or the name in any language and travels as id", () => {
    for (const type of ["undead", "Muerto viviente", "Morto-vivo", "UNDEAD"]) {
      expect(Monster.fromPayload({ ...base, type }).toJSON().type).toBe("undead");
    }
    const m = Monster.fromPayload({ ...base, type: "undead", tag: "sombra" });
    expect(m.toStatBlock("es").line).toBe("Muerto viviente mediano (sombra), sin alineamiento");
    expect(m.toStatBlock("en").line).toBe("Medium Undead (sombra), Unaligned");
    expect(m.toStatBlock("pt").line).toMatch(/^Morto-vivo médio \(sombra\), /);
    expect(m.toJSON().tag).toBe("sombra");
  });

  it("keeps a homebrew type as text, with a warning", () => {
    const m = Monster.fromPayload({ ...base, type: "Engendro de tinta" });
    expect(m.type).toBe("Engendro de tinta");
    expect(m.toStatBlock("en").line).toBe("Medium Engendro de tinta, Unaligned");
    expect(m.warnings.some((w) => w.startsWith("type:"))).toBe(true);
  });
});

describe("stat block line agreement", () => {
  const base = {
    name: "Criatura", size: "M", type: "beast", cr: "1", ac: 12, hd: 3,
    abilities: { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 },
  } as const;
  // Tamaño, tipo y alineamiento llegan como texto, igual que en un payload leído de JSON.
  const line = (payload: Record<string, string>, locale: "es" | "en" | "pt") =>
    Monster.fromPayload({ ...base, ...payload }).toStatBlock(locale).line;

  it.each([
    ["aberration", "L", "LE", "Aberración grande, legal malvada", "Aberração grande, leal e má"],
    ["beast", "T", "U", "Bestia diminuta, sin alineamiento", "Fera miúda, sem tendência"],
    ["monstrosity", "G", "CE", "Monstruosidad gargantuesca, caótica malvada", "Monstruosidade imensa, caótica e má"],
    ["plant", "M", "NG", "Planta mediana, neutral buena", "Planta média, neutra e boa"],
    ["fey", "S", "CG", "Feérico pequeño, caótico bueno", "Fada pequena, caótica e boa"],
    ["dragon", "H", "LN", "Dragón enorme, legal neutral", "Dragão enorme, leal e neutro"],
  ])("%s %s %s: type first, size and alignment agree", (type, size, align, es, pt) => {
    expect(line({ type, size, align }, "es")).toBe(es);
    expect(line({ type, size, align }, "pt")).toBe(pt);
  });

  it("feminine type with an alternate size", () => {
    const payload = { type: "monstrosity", size: "M", size_alt: "S", align: "N" };
    expect(line(payload, "es")).toBe("Monstruosidad mediana o pequeña, neutral");
    expect(line(payload, "pt")).toBe("Monstruosidade média ou pequena, neutra");
    expect(line(payload, "en")).toBe("Medium or Small Monstrosity, Neutral");
  });

  it("homebrew type: capitalized and masculine", () => {
    const payload = { type: "engendro de tinta", align: "LE" };
    expect(line(payload, "es")).toBe("Engendro de tinta mediano, legal malvado");
    expect(line(payload, "pt")).toBe("Engendro de tinta médio, leal e mau");
  });

  it("the tag goes in lowercase after the size", () => {
    expect(line({ type: "monstrosity", size: "G", tag: "Titán" }, "es")).toBe("Monstruosidad gargantuesca (titán), sin alineamiento");
    expect(line({ type: "monstrosity", size: "G", tag: "Titan" }, "en")).toBe("Gargantuan Monstrosity (Titan), Unaligned");
  });

  it("creatureKind keeps unknown ids as text", () => {
    expect(creatureKind({ type: "undead", size: "X" }, "es")).toEqual({ text: "Muerto viviente X", gender: "m" });
    expect(creatureKind({ type: "aberration", size: "L" }, "es")).toEqual({ text: "Aberración grande", gender: "f" });
    expect(creatureKind({ type: "aberration", size: "L", tag: "Titan" }, "en")).toEqual({ text: "Large Aberration (Titan)", gender: "m" });
    // Un texto con nombre de propiedad del prototipo («constructor» también es una palabra) no es un id de tabla.
    expect(creatureKind({ type: "constructor", size: "toString" }, "es")).toEqual({ text: "Constructor toString", gender: "m" });
    expect(creatureKind({ type: "valueOf", size: "constructor" }, "en")).toEqual({ text: "constructor valueOf", gender: "m" });
    expect(creatureKind({ type: "toString", size: "M", swarm: "constructor" }, "pt").text).toBe("Enxame médio de toString constructor");
    expect(Monster.fromPayload({ ...base, type: "constructor" }).toStatBlock("es").line).toBe("Constructor mediano, sin alineamiento");
  });
});
