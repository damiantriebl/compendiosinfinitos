import { describe, expect, it } from "vitest";
import { renderDistances } from "./format";
import { Monster, type MonsterPayload } from "./monster";

describe("renderDistances", () => {
  it("English in feet reproduces the SRD text", () => {
    const r = (text: string) => renderDistances(text, "en", "ft");
    expect(r("within ⟦9|feet⟧ of it")).toBe("within 30 feet of it");
    expect(r("⟦0.6|feet⟧")).toBe("2 feet");
    expect(r("⟦18|foot⟧ Cone")).toBe("60-foot Cone");
    expect(r("Darkvision ⟦36|ft⟧.")).toBe("Darkvision 120 ft.");
    expect(r("range ⟦6/18|ft⟧.")).toBe("range 20/60 ft.");
    expect(r("within ⟦1500|mile⟧")).toBe("within 1 mile");
  });

  it("English in meters", () => {
    const r = (text: string) => renderDistances(text, "en", "m");
    expect(r("⟦9|feet⟧")).toBe("9 meters");
    expect(r("⟦18|foot⟧")).toBe("18-meter");
    expect(r("⟦4.5|ft⟧")).toBe("4.5 m");
    expect(r("⟦1500|mile⟧")).toBe("1.5 km");
  });

  it("Spanish and Portuguese", () => {
    expect(renderDistances("⟦4.5⟧", "es")).toBe("4,5 m");
    expect(renderDistances("⟦4.5⟧", "es", "ft")).toBe("15 pies");
    expect(renderDistances("⟦0.3⟧", "es", "ft")).toBe("1 pie");
    expect(renderDistances("⟦4.5⟧", "pt", "ft")).toBe("15 pés");
  });

  it("a plus after the number means at least", () => {
    expect(renderDistances("moved ⟦6+|feet⟧ straight", "en")).toBe("moved 20+ feet straight");
    expect(renderDistances("moved ⟦6+|feet⟧ straight", "en", "m")).toBe("moved 6+ meters straight");
    expect(renderDistances("⟦6+⟧", "es", "ft")).toBe("20+ pies");
    expect(renderDistances("⟦1.5+⟧", "pt")).toBe("1,5+ m");
  });

  it("the unit defaults to the locale's", () => {
    expect(renderDistances("⟦9|feet⟧", "en")).toBe("30 feet");
    expect(renderDistances("⟦9⟧", "pt")).toBe("9 m");
  });

  it("text without markers, or with a malformed one, is unchanged", () => {
    expect(renderDistances("Bite. 30 percent", "en", "m")).toBe("Bite. 30 percent");
    expect(renderDistances("a ⟦x⟧ b ⟦9|yards⟧", "es", "ft")).toBe("a ⟦x⟧ b ⟦9|yards⟧");
  });
});

describe("stat block with a chosen unit", () => {
  const LURKER: MonsterPayload = {
    name: "Lurker",
    size: "L",
    type: "monstrosity",
    align: "N",
    cr: "5",
    ac: 15,
    hd: 10,
    abilities: { STR: 19, DEX: 12, CON: 16, INT: 4, WIS: 14, CHA: 6 },
    senses: { tremorsense: 18 },
    speed: { walk: 12, burrow: 6 },
    traits: [{ name: "Shaking", desc: "Creatures within ⟦3|feet⟧ of it have Disadvantage." }],
    actions: [
      { name: "Stomp", dice: "2d8", dmg: "bludgeoning" },
      { name: "Spit", kind: "ranged", dice: "1d6", dmg: "acid" },
    ],
  };

  it("English in meters", () => {
    const block = Monster.fromPayload(LURKER).toStatBlock("en", { unit: "m" });
    expect(block.speed).toBe("12 m, Burrow 6 m");
    expect(block.senses).toBe("Tremorsense 18 m; Passive Perception 12");
    expect(block.actions[0]?.text).toContain("reach 1.5 m.");
    expect(block.actions[1]?.text).toContain("range 24/96 m.");
    expect(block.traits[0]?.text).toBe("Creatures within 3 meters of it have Disadvantage.");
  });

  it("Spanish in feet", () => {
    const block = Monster.fromPayload(LURKER).toStatBlock("es", { unit: "ft" });
    expect(block.speed).toBe("40 pies, excavar 20 pies");
    expect(block.senses).toMatch(/^Sentido sísmico 60 pies;/);
    expect(block.actions[0]?.text).toContain("alcance 5 pies.");
    expect(block.actions[1]?.text).toContain("80/320 pies.");
    expect(block.traits[0]?.text).toBe("Creatures within 10 pies of it have Disadvantage.");
  });

  it("without a unit, each locale keeps its own", () => {
    expect(Monster.fromPayload(LURKER).toStatBlock("en").speed).toBe("40 ft., Burrow 20 ft.");
    expect(Monster.fromPayload(LURKER).toStatBlock("es").speed).toBe("12 m, excavar 6 m");
  });
});
