import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ARMOR_KEY, ARMOR_NAME_KEY, WEAPON_REFS_KEY, type CatalogHit, type CatalogPicker } from "../catalog";
import { FIELDS, FIELDS_BY_KEY } from "../generated/fields.gen";
import { WithSheet } from "../primitives/test-utils";
import type { SheetValues } from "../types";
import { firstEmptyWeaponRow, WEAPON_ROWS } from "./forge-fields";
import { renderHeader, SHIELD_KEY } from "./page1/header";
import { renderRightColumn } from "./page1/right-column";

afterEach(cleanup);

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, string | boolean>;

const HITS: CatalogHit[] = [
  { id: 1019, name: "Espadón", category: "weapon", section: "martial_melee", mine: false },
  // Un picker que no filtra: la hoja descarta lo que dice otra categoría.
  { id: 2010, name: "Cota de malla", category: "armor", section: "heavy", mine: false },
  { id: 2013, name: "Escudo", category: "armor", section: "shield", mine: false },
];
const INFO: Record<number, { name: string; category: string; section: string }> = {
  1019: { name: "Espadón", category: "weapon", section: "martial_melee" },
  2010: { name: "Cota de malla", category: "armor", section: "heavy" },
};

/**
 * Como el de la web: `recompute` calcula la hoja entera; acá, una CA según la armadura y el escudo, y el ataque de la
 * fila 2 (la que se va a llenar).
 */
function fakePicker(overrides: Partial<CatalogPicker> = {}): CatalogPicker {
  return {
    search: vi.fn(async () => HITS),
    pick: vi.fn(async (_kind, id) => INFO[id] ?? null),
    create: vi.fn(async (_kind, name) => ({ id: 1000009, info: { name, category: "weapon", section: "simple_melee" } })),
    recompute: vi.fn((values: SheetValues) => ({
      ac: String((values[ARMOR_KEY] ? 16 : 10) + (values[SHIELD_KEY] === true ? 2 : 0)),
      "weapons_and_cantrips.2.name": "Espadón",
      "weapons_and_cantrips.2.attack_bonus_dc": "+4",
      "weapons_and_cantrips.2.damage_type": "2d6+2 cortante",
      "weapons_and_cantrips.2.notes": "pesada, a dos manos",
    })),
    ...overrides,
  };
}

/* ------------------------------------------------------------ tabla de armas */

const WEAPON_FIELDS = FIELDS.filter((f) => f.section === "weapons_and_cantrips");
const DAGGER: SheetValues = {
  "weapons_and_cantrips.1.name": "Daga",
  "weapons_and_cantrips.1.attack_bonus_dc": "+4",
  ac: "12",
};

function renderWeapons(picker?: CatalogPicker, initial: SheetValues = DAGGER, readOnly = false) {
  render(
    <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker}>
      {WEAPON_FIELDS.map((f) => (
        <div key={f.key}>{renderRightColumn(f, "es")}</div>
      ))}
    </WithSheet>,
  );
}

async function addGreatsword() {
  fireEvent.click(screen.getByRole("button", { name: "Agregar arma de la forja" }));
  const dialog = screen.getByRole("dialog", { name: "Agregar arma de la forja" });
  fireEvent.change(within(dialog).getByRole("combobox", { name: "Buscar arma" }), { target: { value: "esp" } });
  const options = await within(dialog).findAllByRole("option");
  return { dialog, options };
}

describe("weapons table: add from the forge", () => {
  it("searches only weapons, fills the first empty row and remembers the reference", async () => {
    const picker = fakePicker();
    renderWeapons(picker);
    expect(screen.getAllByRole("button", { name: "Agregar arma de la forja" })).toHaveLength(1);
    const { options } = await addGreatsword();
    expect(picker.search).toHaveBeenCalledWith("forge", "esp", { category: "weapon" });
    expect(options.map((o) => o.textContent)).toEqual(["Espadón Cuerpo a cuerpo marciales · SRD", "+ Crear arma «esp»"]);
    fireEvent.click(options[0]!);
    await waitFor(() => expect(readState()["weapons_and_cantrips.2.name"]).toBe("Espadón"));
    expect(picker.pick).toHaveBeenCalledWith("forge", 1019);
    expect(readState()[WEAPON_REFS_KEY]).toBe(JSON.stringify({ 2: { forge: 1019 } }));
  });

  it("with recompute, applies only the attack, damage and notes of that row", async () => {
    const picker = fakePicker();
    renderWeapons(picker);
    fireEvent.click((await addGreatsword()).options[0]!);
    await waitFor(() => expect(readState()["weapons_and_cantrips.2.damage_type"]).toBe("2d6+2 cortante"));
    expect(readState()).toMatchObject({
      "weapons_and_cantrips.1.name": "Daga",
      "weapons_and_cantrips.2.attack_bonus_dc": "+4",
      "weapons_and_cantrips.2.notes": "pesada, a dos manos",
      // La CA escrita a mano no se toca al agregar un arma.
      ac: "12",
    });
    expect(picker.recompute).toHaveBeenCalledWith(
      expect.objectContaining({ "weapons_and_cantrips.2.name": "Espadón", [WEAPON_REFS_KEY]: JSON.stringify({ 2: { forge: 1019 } }) }),
      { kind: "forge", id: 1019, info: INFO[1019] },
    );
  });

  it("without recompute, only the name and the reference", async () => {
    renderWeapons(fakePicker({ recompute: undefined }));
    fireEvent.click((await addGreatsword()).options[0]!);
    await waitFor(() => expect(readState()["weapons_and_cantrips.2.name"]).toBe("Espadón"));
    expect(readState()["weapons_and_cantrips.2.attack_bonus_dc"]).toBeUndefined();
  });

  it("creating offers a weapon and passes the filter to the editor", async () => {
    const picker = fakePicker();
    renderWeapons(picker);
    fireEvent.click((await addGreatsword()).options.at(-1)!);
    await waitFor(() => expect(readState()["weapons_and_cantrips.2.name"]).toBe("esp"));
    expect(picker.create).toHaveBeenCalledWith("forge", "esp", { category: "weapon" });
    expect(readState()[WEAPON_REFS_KEY]).toBe(JSON.stringify({ 2: { forge: 1000009 } }));
  });

  it("with the 6 rows taken the button is disabled", () => {
    const full = Object.fromEntries(Array.from({ length: WEAPON_ROWS }, (_, i) => [`weapons_and_cantrips.${i + 1}.name`, `Arma ${i + 1}`]));
    expect(WEAPON_ROWS).toBe(6);
    expect(firstEmptyWeaponRow(full)).toBeUndefined();
    expect(firstEmptyWeaponRow({ ...full, "weapons_and_cantrips.4.name": " " })).toBe(4);
    // Una fila sin nombre pero con notas no está vacía: no se pisa.
    expect(firstEmptyWeaponRow({ "weapons_and_cantrips.1.notes": "a mano" })).toBe(2);
    renderWeapons(fakePicker(), full);
    const button = screen.getByRole("button", { name: "Agregar arma de la forja" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.title).toBe("La tabla de armas está llena");
  });

  it("no button without a picker or when read-only", () => {
    renderWeapons(undefined);
    expect(screen.queryByRole("button", { name: "Agregar arma de la forja" })).toBeNull();
    cleanup();
    renderWeapons(fakePicker(), DAGGER, true);
    expect(screen.queryByRole("button", { name: "Agregar arma de la forja" })).toBeNull();
  });
});

/* ----------------------------------------------------------------- armadura */

const AC = FIELDS_BY_KEY.ac!;

function renderArmor(picker?: CatalogPicker, initial: SheetValues = { ac: "10" }, readOnly = false) {
  render(
    <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker}>
      {renderHeader(AC, "es")}
    </WithSheet>,
  );
}

describe("armor control under the AC", () => {
  it("searches light, medium and heavy armor, wears the chosen one and recomputes the AC", async () => {
    const picker = fakePicker();
    renderArmor(picker);
    fireEvent.click(screen.getByRole("button", { name: "Armadura: sin armadura" }));
    const dialog = screen.getByRole("dialog", { name: "Armadura de la forja" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Buscar armadura" }), { target: { value: "cota" } });
    const options = await within(dialog).findAllByRole("option");
    expect(picker.search).toHaveBeenCalledWith("forge", "cota", { category: "armor", sections: ["light", "medium", "heavy"] });
    // El arma y el escudo no entran en el filtro.
    expect(options.map((o) => o.textContent)).toEqual(["Cota de malla Armaduras pesadas · SRD", "+ Crear armadura «cota»"]);
    fireEvent.click(options[0]!);
    await waitFor(() => expect(readState().ac).toBe("16"));
    expect(readState()).toMatchObject({ [ARMOR_KEY]: JSON.stringify({ forge: 2010 }), [ARMOR_NAME_KEY]: "Cota de malla" });
    expect(screen.getByRole("button", { name: "Armadura: Cota de malla" }).textContent).toBe("Cota de malla");
  });

  it("«Sin armadura» takes it off and recomputes the AC", async () => {
    renderArmor(fakePicker(), { ac: "16", [ARMOR_KEY]: "chain_mail", [ARMOR_NAME_KEY]: "Cota de malla" });
    fireEvent.click(screen.getByRole("button", { name: "Armadura: Cota de malla" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sin armadura" }));
    await waitFor(() => expect(readState().ac).toBe("10"));
    expect(readState()).toMatchObject({ [ARMOR_KEY]: "", [ARMOR_NAME_KEY]: "" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the shield recomputes the AC too", async () => {
    renderArmor(fakePicker(), { ac: "16", [ARMOR_KEY]: JSON.stringify({ forge: 2010 }), [ARMOR_NAME_KEY]: "Cota de malla" });
    fireEvent.click(screen.getByRole("checkbox", { name: "Escudo" }));
    await waitFor(() => expect(readState().ac).toBe("18"));
    expect(readState()[SHIELD_KEY]).toBe(true);
  });

  it("read-only or without a picker: the name, no button", () => {
    const worn = { ac: "16", [ARMOR_KEY]: "chain_mail", [ARMOR_NAME_KEY]: "Cota de malla" };
    for (const [picker, readOnly] of [[fakePicker(), true], [undefined, false]] as const) {
      renderArmor(picker, worn, readOnly);
      expect(screen.queryByRole("button", { name: /^Armadura/ })).toBeNull();
      expect(screen.getByText("Cota de malla")).toBeTruthy();
      cleanup();
    }
    renderArmor(undefined, { ac: "10" });
    expect(screen.queryByText(/Armadura/)).toBeNull();
  });
});
