import { describe, expect, it } from "vitest";
import { bestiaryFiltersJson } from "./bestiary-filters";
import { CREATURE_TYPES, LANGUAGES } from "./tables";

const API_SCHEMAS = "../../../apps/api/schemas";

describe("bestiary filters", () => {
  it("bestiary-filters.json is up to date", async () => {
    await expect(`${JSON.stringify(bestiaryFiltersJson(), null, 2)}\n`).toMatchFileSnapshot(`${API_SCHEMAS}/bestiary-filters.json`);
  });

  it("lists the ids the bestiary filters accept", () => {
    const json = bestiaryFiltersJson();
    expect(json.movements).toEqual(["burrow", "climb", "fly", "swim", "hover"]);
    expect(json.senses).toEqual(["blindsight", "darkvision", "tremorsense", "truesight"]);
    expect(json.challenge_ratings).toHaveLength(34);
    expect(json.challenge_ratings.slice(0, 4)).toEqual(["0", "1/8", "1/4", "1/2"]);
    expect(json.languages).toContain("Thieves’ Cant");
    expect(json.languages).toContain("telepathy");
    expect(json.languages).not.toContain("Dwarvish");
    expect(json.types).toEqual(Object.keys(CREATURE_TYPES));
  });

  it("names every language in the three locales", () => {
    expect(LANGUAGES.Druidic.name).toEqual({ es: "Druídico", en: "Druidic", pt: "Druídico" });
    expect(LANGUAGES["Deep Speech"].name).toEqual({ es: "Habla de las profundidades", en: "Deep Speech", pt: "Dialeto Obscuro" });
  });
});
