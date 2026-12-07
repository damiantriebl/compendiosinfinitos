import { describe, expect, it } from "vitest";
import { translate } from "./locales";
import { negotiateLocale } from "./negotiate";
import { alternates, canonicalizePath, hasGenerateParam, href, localizePath, parsePath, readEditParam, readViewParam } from "./routes";

describe("routes", () => {
  it("localizes canonical paths segment by segment", () => {
    expect(localizePath("/characters", "es")).toBe("/personajes");
    expect(localizePath("/characters", "pt")).toBe("/personagens");
    expect(localizePath("/sheet/dev/abilities", "es")).toBe("/hoja/dev/atributos");
    expect(localizePath("/forge", "en")).toBe("/forge");
    expect(localizePath("/spells", "es")).toBe("/conjuros");
    expect(localizePath("/spells", "pt")).toBe("/magias");
    expect(localizePath("/feats", "es")).toBe("/dotes");
    expect(localizePath("/feats", "pt")).toBe("/talentos");
    expect(canonicalizePath("/dotes", "es")).toBe("/feats");
    expect(localizePath("/", "pt")).toBe("/");
    expect(localizePath("/unknown/path", "es")).toBe("/unknown/path");
  });

  it("canonicalizes in each locale and round-trips", () => {
    expect(canonicalizePath("/personagens", "pt")).toBe("/characters");
    expect(canonicalizePath("/hoja/primitivas", "es")).toBe("/sheet/primitives");
    // "forja" es la forja en español y en portugués, pero no en inglés.
    expect(canonicalizePath("/forja", "pt")).toBe("/forge");
    expect(canonicalizePath("/forja", "en")).toBe("/forja");
    for (const path of ["/characters", "/sign-in", "/sheet/primitives", "/sheet/dev/header", "/bestiary", "/spells", "/"]) {
      for (const locale of ["es", "en", "pt"] as const) {
        expect(canonicalizePath(localizePath(path, locale), locale)).toBe(path);
      }
    }
  });

  it("reads the old Civiles segments as the characters page, so old links keep working", () => {
    expect(canonicalizePath("/civiles", "es")).toBe("/characters");
    expect(canonicalizePath("/civis", "pt")).toBe("/characters");
    expect(canonicalizePath("/civilians", "en")).toBe("/characters");
    expect(parsePath("/es/civilians")?.canonical).toBe("/characters");
    // Nunca se generan: las URLs públicas son las nuevas.
    expect(localizePath("/characters", "es")).toBe("/personajes");
  });

  it("builds public hrefs with the locale prefix", () => {
    expect(href("es", "/characters")).toBe("/es/personajes");
    expect(href("en")).toBe("/en");
    expect(alternates("/herbarium")).toEqual({ es: "/es/herbolario", en: "/en/herbarium", pt: "/pt/herbario" });
    // El Herbolario es una pestaña de Arcana: la ruta hija se traduce segmento a segmento.
    expect(alternates("/arcana/herbarium")).toEqual({ es: "/es/arcana/herbolario", en: "/en/arcana/herbarium", pt: "/pt/arcana/herbario" });
  });

  it("parses public paths", () => {
    expect(parsePath("/pt/personagens")).toEqual({ locale: "pt", canonical: "/characters", localized: "/personagens" });
    expect(parsePath("/es")).toEqual({ locale: "es", canonical: "/", localized: "/" });
    expect(parsePath("/personajes")).toBeUndefined();
    expect(parsePath("/fr/personajes")).toBeUndefined();
  });

  it("accepts the generate param in any locale", () => {
    expect(hasGenerateParam({ generar: "" })).toBe(true);
    expect(hasGenerateParam({ gerar: "" })).toBe(true);
    expect(hasGenerateParam({ otro: "" })).toBe(false);
  });

  it("reads the edit param in any locale, ignoring repeats and empty values", () => {
    expect(readEditParam({ editar: "spell-1000003" })).toBe("spell-1000003");
    expect(readEditParam({ edit: ["feat-1000001", "feat-2"] })).toBe("feat-1000001");
    expect(readEditParam({ editar: "" })).toBeUndefined();
    expect(readEditParam({ otro: "spell-1" })).toBeUndefined();
  });

  it("reads the view param in any locale, apart from the edit param", () => {
    expect(readViewParam({ ver: "spell-21" })).toBe("spell-21");
    expect(readViewParam({ view: ["feat-1", "feat-2"] })).toBe("feat-1");
    expect(readViewParam({ editar: "spell-21" })).toBeUndefined();
    expect(readEditParam({ ver: "spell-21" })).toBeUndefined();
  });
});

describe("negotiateLocale", () => {
  it("picks the best supported language by weight", () => {
    expect(negotiateLocale("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(negotiateLocale("fr-FR,fr;q=0.9,en;q=0.5")).toBe("en");
    expect(negotiateLocale("de;q=0.4,es;q=0.6")).toBe("es");
    expect(negotiateLocale("en;q=0.2,pt;q=0.8")).toBe("pt");
  });

  it("falls back when nothing matches", () => {
    expect(negotiateLocale("fr,de")).toBe("es");
    expect(negotiateLocale(null)).toBe("es");
    expect(negotiateLocale("", "en")).toBe("en");
  });
});

describe("translate", () => {
  it("falls back to the default locale", () => {
    expect(translate({ es: "Daga", en: "Dagger", pt: "Adaga" }, "pt")).toBe("Adaga");
    expect(translate({ es: "Daga" }, "en")).toBe("Daga");
  });
});
