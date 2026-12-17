import { describe, expect, it } from "vitest";
import { Monster, type MonsterPayload } from "./monster";
import { applyMonsterTexts, type MonsterTexts } from "./monster-texts";

/** Un monstruo chico con todos los campos de texto que se traducen. */
const payload: MonsterPayload = {
  v: 1,
  name: "Bog Lurker",
  size: "L",
  type: "monstrosity",
  tag: "Swamp",
  cr: "3",
  ac: 13,
  hd: 6,
  abilities: { STR: 16, DEX: 12, CON: 14, INT: 4, WIS: 12, CHA: 6 },
  senses: { darkvision: 18 },
  sense_notes: { darkvision: "unimpeded by magical Darkness" },
  langs: ["Understands Common but can't speak"],
  res: ["fire", "Damage from magic"],
  traits: [{ name: "Amphibious", desc: "The lurker can breathe air and water." }],
  actions: [
    { name: "Bite", dice: "2d6", dmg: "piercing", desc: ", and the target has the Prone condition." },
    { name: "Bog Breath", save: { ability: "CON", half: true }, dice: "3d6", dmg: "poison", reach: "each creature in a 15-foot Cone" },
    { name: "Tail", dice: "1d8", dmg: "bludgeoning", reach: 3 },
  ],
};

const spanish: MonsterTexts = {
  name: "Acechador del pantano",
  tag: "Pantano",
  sense_notes: { darkvision: "no la impide la Oscuridad mágica", truesight: "nota de un sentido que no tiene" },
  langs: ["Entiende el común pero no lo habla"],
  res: [null, "Daño mágico"],
  traits: [{ name: "Anfibio", desc: "El acechador puede respirar aire y agua." }],
  actions: [
    { name: "Mordisco", desc: ", y el objetivo tiene la condición Derribado." },
    { name: "Aliento de pantano", reach: "cada criatura en un cono de 4,5 m" },
    { name: "Cola", reach: "no debería usarse" },
  ],
};

describe("applyMonsterTexts", () => {
  it("without texts returns the same payload", () => {
    expect(applyMonsterTexts(payload)).toEqual(payload);
    expect(applyMonsterTexts(payload, null)).toEqual(payload);
  });

  it("replaces name, tag, langs, traits and text reach", () => {
    const out = applyMonsterTexts(payload, spanish);
    expect(out.name).toBe("Acechador del pantano");
    expect(out.tag).toBe("Pantano");
    expect(out.langs).toEqual(["Entiende el común pero no lo habla"]);
    expect(out.traits).toEqual([{ name: "Anfibio", desc: "El acechador puede respirar aire y agua." }]);
    expect(out.actions![0]).toEqual({ ...payload.actions![0], name: "Mordisco", desc: ", y el objetivo tiene la condición Derribado." });
    expect(out.actions![1]).toEqual({ ...payload.actions![1], name: "Aliento de pantano", reach: "cada criatura en un cono de 4,5 m" });
    // El alcance numérico lo escribe el motor: no se pisa.
    expect(out.actions![2]).toEqual({ ...payload.actions![2], name: "Cola" });
  });

  it("keeps English for a list with another length", () => {
    const out = applyMonsterTexts(payload, { ...spanish, traits: [...spanish.traits!, { name: "Extra" }] });
    expect(out.traits).toEqual(payload.traits);
    expect(out.langs).toEqual(spanish.langs);
  });

  it("null keeps the id in res", () => {
    expect(applyMonsterTexts(payload, spanish).res).toEqual(["fire", "Daño mágico"]);
  });

  it("sense notes only for senses the payload has", () => {
    expect(applyMonsterTexts(payload, spanish).sense_notes).toEqual({ darkvision: "no la impide la Oscuridad mágica" });
  });

  it("ignores fields with the wrong type", () => {
    const junk = { langs: "x", traits: [1], tag: 3, foo: 1, actions: "no" } as unknown as MonsterTexts;
    const out = applyMonsterTexts(payload, junk);
    expect(out.langs).toEqual(payload.langs);
    expect(out.traits).toEqual(payload.traits);
    expect(out.tag).toBe(payload.tag);
    expect(out.actions).toEqual(payload.actions);
    expect(out).not.toHaveProperty("foo");
  });

  it("does not mutate the payload", () => {
    const before = structuredClone(payload);
    applyMonsterTexts(payload, spanish);
    expect(payload).toEqual(before);
  });

  it("the result reads without warnings", () => {
    expect(Monster.fromPayload(applyMonsterTexts(payload, spanish)).warnings).toEqual([]);
  });
});
