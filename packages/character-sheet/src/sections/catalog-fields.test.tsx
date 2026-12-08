import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FEAT_REFS_KEY, GEAR_REFS_KEY, SPELL_REFS_KEY, type CatalogHit, type CatalogPicker, type CatalogViewer } from "../catalog";
import { FIELDS_BY_KEY } from "../generated/fields.gen";
import { accessibleName } from "../localization";
import { WithSheet } from "../primitives/test-utils";
import type { SheetValues } from "../types";
import { renderRightColumn } from "./page1/right-column";
import { renderRightColumn2 } from "./page2/right-column";
import { renderSpells } from "./page2/spells";

afterEach(cleanup);

const NAME = FIELDS_BY_KEY["cantrips_and_spells.1.name"]!;
const FEATS = FIELDS_BY_KEY.feats!;

const SPELL_HITS: CatalogHit[] = [
  { id: 21, name: "Bola de fuego", level: 3, mine: false },
  { id: 1000001, name: "Bola helada", level: 3, mine: true },
];
const FEAT_HITS: CatalogHit[] = [{ id: 1, name: "Alerta", category: "origin", mine: false }];

function fakePicker(overrides: Partial<CatalogPicker> = {}): CatalogPicker {
  return {
    search: vi.fn(async (kind) => (kind === "spell" ? SPELL_HITS : FEAT_HITS)),
    pick: vi.fn(async (kind, id) =>
      kind === "spell"
        ? id === 1000001
          ? { name: "Bola helada", lvl: 3, time: "1 acción", range: "45 m", mat: true, notes: "Instantánea" }
          : { name: "Bola de fuego", lvl: 3, time: "1 acción", range: "45 m", mat: true }
        : { name: "Alerta", desc: "+competencia a la iniciativa." },
    ),
    create: vi.fn(async (kind, name) =>
      kind === "spell" ? { id: 1000005, info: { name, lvl: 0, time: "1 acción", range: "Toque" } } : { id: 1000006, info: { name } },
    ),
    ...overrides,
  };
}

const readState = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}") as Record<string, string | boolean>;

function renderSpellName(picker?: CatalogPicker, { initial = {}, readOnly = false }: { initial?: SheetValues; readOnly?: boolean } = {}) {
  render(
    <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker}>
      {renderSpells(NAME, "es")}
    </WithSheet>,
  );
}

const spellInput = () => screen.getByRole("combobox", { name: accessibleName(NAME, "es") }) as HTMLInputElement;

describe("spell name with a catalog picker", () => {
  it("without a picker it is a plain text field", () => {
    renderSpellName(undefined);
    expect(screen.getByRole("textbox", { name: accessibleName(NAME, "es") })).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("read-only: a plain text field, even with a picker", () => {
    renderSpellName(fakePicker(), { readOnly: true });
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("typing searches; my cards come first; choosing fills the row and remembers the id", async () => {
    const picker = fakePicker();
    renderSpellName(picker, { initial: { "cantrips_and_spells.1.ritual": true } });
    fireEvent.change(spellInput(), { target: { value: "bola" } });
    const options = await screen.findAllByRole("option");
    expect(picker.search).toHaveBeenCalledWith("spell", "bola");
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining("Bola helada"),
      expect.stringContaining("Bola de fuego"),
      "+ Crear conjuro «bola»",
    ]);
    fireEvent.click(options[0]!);
    await waitFor(() => expect(readState()["cantrips_and_spells.1.name"]).toBe("Bola helada"));
    expect(picker.pick).toHaveBeenCalledWith("spell", 1000001);
    expect(readState()).toMatchObject({
      "cantrips_and_spells.1.level": "3",
      "cantrips_and_spells.1.casting_time": "1 acción",
      "cantrips_and_spells.1.range": "45 m",
      "cantrips_and_spells.1.material": true,
      // Lo que la tarjeta no tiene se limpia: no queda el ritual de antes.
      "cantrips_and_spells.1.ritual": false,
      "cantrips_and_spells.1.notes": "Instantánea",
      [SPELL_REFS_KEY]: JSON.stringify({ 1: 1000001 }),
    });
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("the last option creates a card with the typed text; a cantrip gets the cantrip mark", async () => {
    const picker = fakePicker();
    renderSpellName(picker);
    fireEvent.change(spellInput(), { target: { value: "Chispa nueva" } });
    fireEvent.click(await screen.findByRole("option", { name: "+ Crear conjuro «Chispa nueva»" }));
    await waitFor(() => expect(readState()[SPELL_REFS_KEY]).toBe(JSON.stringify({ 1: 1000005 })));
    expect(picker.create).toHaveBeenCalledWith("spell", "Chispa nueva");
    expect(readState()).toMatchObject({ "cantrips_and_spells.1.name": "Chispa nueva", "cantrips_and_spells.1.level": "T" });
  });

  it("a cancelled create leaves the row as typed, without a ref", async () => {
    renderSpellName(fakePicker({ create: vi.fn(async () => null) }));
    fireEvent.change(spellInput(), { target: { value: "A mano" } });
    fireEvent.click(await screen.findByRole("option", { name: "+ Crear conjuro «A mano»" }));
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    expect(readState()["cantrips_and_spells.1.name"]).toBe("A mano");
    expect(readState()[SPELL_REFS_KEY]).toBeUndefined();
  });

  it("keyboard: arrows move, Enter chooses, Escape closes", async () => {
    const picker = fakePicker();
    renderSpellName(picker);
    fireEvent.change(spellInput(), { target: { value: "bola" } });
    await screen.findAllByRole("option");
    fireEvent.keyDown(spellInput(), { key: "Escape" });
    expect(screen.queryByRole("option")).toBeNull();
    fireEvent.keyDown(spellInput(), { key: "ArrowDown" });
    fireEvent.keyDown(spellInput(), { key: "ArrowDown" });
    fireEvent.keyDown(spellInput(), { key: "Enter" });
    await waitFor(() => expect(picker.pick).toHaveBeenCalledWith("spell", 21));
  });

  it("rows near the bottom of the page open the list upward (the page clips what overflows)", async () => {
    const last = FIELDS_BY_KEY["cantrips_and_spells.30.name"]!;
    render(
      <WithSheet catalogPicker={fakePicker()}>
        {renderSpells(NAME, "es")}
        {renderSpells(last, "es")}
      </WithSheet>,
    );
    const [top, bottom] = screen.getAllByRole("listbox", { hidden: true });
    expect(top!.closest(".sheet-catalog")?.hasAttribute("data-up")).toBe(false);
    expect(bottom!.closest(".sheet-catalog")?.hasAttribute("data-up")).toBe(true);
  });

  it("a failed search still offers to create", async () => {
    renderSpellName(fakePicker({ search: vi.fn(async () => Promise.reject(new Error("red"))) }));
    fireEvent.change(spellInput(), { target: { value: "algo" } });
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["+ Crear conjuro «algo»"]);
  });
});

describe("view button on a spell row", () => {
  /** Como el de la web: la referencia vale mientras el nombre sea el de ese id; si no, busca el nombre. */
  const CATALOG: Record<number, string> = { 21: "Bola de fuego", 1000001: "Bola helada" };
  function fakeViewer(): CatalogViewer {
    return {
      spellId: vi.fn((name: string, ref: number | undefined) => {
        if (ref !== undefined && CATALOG[ref] === name) return ref;
        const hit = Object.entries(CATALOG).find(([, n]) => n === name);
        return hit && Number(hit[0]);
      }),
      open: vi.fn(),
    };
  }
  const chosen = { "cantrips_and_spells.1.name": "Bola helada", [SPELL_REFS_KEY]: JSON.stringify({ 1: 1000001 }) };

  function renderRow(viewer?: CatalogViewer, { initial = chosen, readOnly = false, picker = fakePicker() }: { initial?: SheetValues; readOnly?: boolean; picker?: CatalogPicker } = {}) {
    render(
      <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker} catalogViewer={viewer}>
        {renderSpells(NAME, "es")}
      </WithSheet>,
    );
  }

  it("a row that points to a spell has a button that opens it", () => {
    const viewer = fakeViewer();
    renderRow(viewer);
    fireEvent.click(screen.getByRole("button", { name: "Ver «Bola helada»" }));
    expect(viewer.spellId).toHaveBeenCalledWith("Bola helada", 1000001);
    expect(viewer.open).toHaveBeenCalledWith("spell", 1000001);
  });

  it("typing another name over the row hides the button", () => {
    renderRow(fakeViewer());
    fireEvent.change(spellInput(), { target: { value: "Bola casera" } });
    expect(screen.queryByRole("button", { name: /^Ver/ })).toBeNull();
  });

  it("no button without a viewer, or on an empty row", () => {
    renderRow(undefined);
    expect(screen.queryByRole("button", { name: /^Ver/ })).toBeNull();
    cleanup();
    const viewer = fakeViewer();
    renderRow(viewer, { initial: {} });
    expect(screen.queryByRole("button", { name: /^Ver/ })).toBeNull();
    expect(viewer.spellId).not.toHaveBeenCalled();
  });

  it("read-only sheets (a shared link) keep the button", () => {
    const viewer = fakeViewer();
    renderRow(viewer, { readOnly: true, picker: undefined });
    fireEvent.click(screen.getByRole("button", { name: "Ver «Bola helada»" }));
    expect(viewer.open).toHaveBeenCalledWith("spell", 1000001);
  });

  it("the name leaves room for the button", () => {
    renderRow(fakeViewer(), { readOnly: true, picker: undefined });
    expect(screen.getByRole("textbox", { name: accessibleName(NAME, "es") }).style.paddingRight).not.toBe("");
  });
});

describe("feats with a catalog picker", () => {
  function renderFeats(picker?: CatalogPicker, initial: SheetValues = {}, readOnly = false) {
    render(
      <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker}>
        {renderRightColumn(FEATS, "es")}
      </WithSheet>,
    );
  }

  it("the add button searches and appends the chosen feat as a line, remembering its id", async () => {
    const picker = fakePicker();
    renderFeats(picker, { feats: "Robusto" });
    fireEvent.click(screen.getByRole("button", { name: "Agregar dote" }));
    const dialog = screen.getByRole("dialog", { name: "Agregar dote" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Buscar dote" }), { target: { value: "aler" } });
    fireEvent.click(await within(dialog).findByRole("option", { name: /Alerta/ }));
    await waitFor(() => expect(readState().feats).toBe("Robusto\nAlerta: +competencia a la iniciativa."));
    expect(picker.search).toHaveBeenCalledWith("feat", "aler");
    expect(readState()[FEAT_REFS_KEY]).toBe(JSON.stringify({ Alerta: 1 }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("creating a feat appends its name", async () => {
    renderFeats(fakePicker());
    fireEvent.click(screen.getByRole("button", { name: "Agregar dote" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar dote" }), { target: { value: "Cazador" } });
    fireEvent.click(await screen.findByRole("option", { name: "+ Crear dote «Cazador»" }));
    await waitFor(() => expect(readState().feats).toBe("Cazador"));
    expect(readState()[FEAT_REFS_KEY]).toBe(JSON.stringify({ Cazador: 1000006 }));
  });

  it("the panel opens upward from the right edge of the feats box (it sits at the bottom corner of the page)", () => {
    renderFeats(fakePicker());
    fireEvent.click(screen.getByRole("button", { name: "Agregar dote" }));
    const popover = screen.getByRole("dialog", { name: "Agregar dote" }).parentElement!;
    expect(popover.style.bottom).not.toBe("");
    expect(popover.style.right).not.toBe("");
    expect(popover.style.top).toBe("");
    expect(popover.style.left).toBe("");
  });

  it("no add button without a picker or when read-only", () => {
    renderFeats(undefined);
    expect(screen.queryByRole("button", { name: "Agregar dote" })).toBeNull();
    cleanup();
    renderFeats(fakePicker(), {}, true);
    expect(screen.queryByRole("button", { name: "Agregar dote" })).toBeNull();
  });
});

describe("equipment with the herbarium and the forge", () => {
  const EQUIPMENT = FIELDS_BY_KEY.equipment!;
  const HERB_HITS: CatalogHit[] = [{ id: 10, name: "Ponzoña de serpiente", category: "poison", mine: false }];
  const herbPicker = (): CatalogPicker =>
    fakePicker({
      search: vi.fn(async () => HERB_HITS),
      pick: vi.fn(async () => ({ name: "Ponzoña de serpiente" })),
    });

  function renderEquipment(picker?: CatalogPicker, initial: SheetValues = {}, readOnly = false) {
    render(
      <WithSheet initial={initial} readOnly={readOnly} catalogPicker={picker}>
        {renderRightColumn2(EQUIPMENT, "es")}
      </WithSheet>,
    );
  }

  it("the add button appends the chosen entry after a comma, remembering its id", async () => {
    const picker = herbPicker();
    renderEquipment(picker, { equipment: "Cuerda, Antorcha" });
    fireEvent.click(screen.getByRole("button", { name: "Agregar del herbolario" }));
    const dialog = screen.getByRole("dialog", { name: "Agregar del herbolario" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Buscar en el herbolario" }), { target: { value: "ponz" } });
    fireEvent.click(await within(dialog).findByRole("option", { name: /Ponzoña de serpiente.*Veneno/ }));
    await waitFor(() => expect(readState().equipment).toBe("Cuerda, Antorcha, Ponzoña de serpiente"));
    expect(picker.search).toHaveBeenCalledWith("herb", "ponz");
    expect(readState()[GEAR_REFS_KEY]).toBe(JSON.stringify({ "Ponzoña de serpiente": { herb: 10 } }));
  });

  it("creating an entry offers the herbarium text and appends its name", async () => {
    renderEquipment(herbPicker());
    fireEvent.click(screen.getByRole("button", { name: "Agregar del herbolario" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar en el herbolario" }), { target: { value: "Mandrágora" } });
    fireEvent.click(await screen.findByRole("option", { name: "+ Crear entrada «Mandrágora»" }));
    await waitFor(() => expect(readState().equipment).toBe("Mandrágora"));
    expect(readState()[GEAR_REFS_KEY]).toBe(JSON.stringify({ Mandrágora: { herb: 1000006 } }));
  });

  it("no add buttons without a picker or when read-only", () => {
    for (const [picker, readOnly] of [[undefined, false], [herbPicker(), true]] as const) {
      renderEquipment(picker, {}, readOnly);
      expect(screen.queryByRole("button", { name: "Agregar del herbolario" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Agregar de la forja" })).toBeNull();
      cleanup();
    }
  });

  const FORGE_HITS: CatalogHit[] = [
    { id: 5061, name: "Cuerda", category: "gear", section: "adventuring_gear", mine: false },
    { id: 3012, name: "Bolsa de contención", category: "magic", section: "wondrous", rarity: "uncommon", mine: false },
  ];
  const forgePicker = (): CatalogPicker =>
    fakePicker({
      search: vi.fn(async (kind) => (kind === "forge" ? FORGE_HITS : HERB_HITS)),
      pick: vi.fn(async (kind, id) => (kind === "forge" ? { name: FORGE_HITS.find((h) => h.id === id)!.name } : { name: "Ponzoña de serpiente" })),
    });

  it("the herbarium and forge buttons sit side by side in the corner, with different icons", () => {
    renderEquipment(forgePicker());
    const herb = screen.getByRole("button", { name: "Agregar del herbolario" });
    const forge = screen.getByRole("button", { name: "Agregar de la forja" });
    expect(herb.className).toContain("sheet-catalog__add--herb");
    expect(forge.className).toContain("sheet-catalog__add--forge");
    expect(herb.style.top).toBe(forge.style.top);
    // `left` va en calc(N * var(--sheet-pt)): el de la forja, en la esquina; el del herbolario, un botón más a la izquierda.
    const left = (b: HTMLElement) => Number(/calc\(([\d.]+) \*/.exec(b.style.left)?.[1]);
    expect(left(forge) - left(herb)).toBeGreaterThanOrEqual(9);
  });

  it("the forge button appends the item and remembers a typed reference; the list shows section and rarity", async () => {
    const picker = forgePicker();
    renderEquipment(picker, { equipment: "Antorcha" });
    fireEvent.click(screen.getByRole("button", { name: "Agregar de la forja" }));
    const dialog = screen.getByRole("dialog", { name: "Agregar de la forja" });
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Buscar en la forja" }), { target: { value: "cu" } });
    const options = await within(dialog).findAllByRole("option");
    expect(picker.search).toHaveBeenCalledWith("forge", "cu");
    expect(options.map((o) => o.textContent)).toEqual([
      "Cuerda Equipo de aventurero · SRD",
      "Bolsa de contención Objetos maravillosos, infrecuente · SRD",
      "+ Crear objeto «cu»",
    ]);
    fireEvent.click(options[0]!);
    await waitFor(() => expect(readState().equipment).toBe("Antorcha, Cuerda"));
    expect(picker.pick).toHaveBeenCalledWith("forge", 5061);
    expect(readState()[GEAR_REFS_KEY]).toBe(JSON.stringify({ Cuerda: { forge: 5061 } }));
  });

  it("the same name from both tables keeps both references, in the order of the text", async () => {
    renderEquipment(forgePicker(), { equipment: "Cuerda", [GEAR_REFS_KEY]: JSON.stringify({ Cuerda: 10 }) });
    fireEvent.click(screen.getByRole("button", { name: "Agregar de la forja" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar en la forja" }), { target: { value: "cu" } });
    fireEvent.click(await screen.findByRole("option", { name: /^Cuerda/ }));
    await waitFor(() => expect(readState().equipment).toBe("Cuerda, Cuerda"));
    expect(readState()[GEAR_REFS_KEY]).toBe(JSON.stringify({ Cuerda: [{ herb: 10 }, { forge: 5061 }] }));
  });

  it("a stale reference of a line erased by hand is dropped", async () => {
    renderEquipment(forgePicker(), { equipment: "Antorcha", [GEAR_REFS_KEY]: JSON.stringify({ Cuerda: { herb: 10 } }) });
    fireEvent.click(screen.getByRole("button", { name: "Agregar de la forja" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Buscar en la forja" }), { target: { value: "cu" } });
    fireEvent.click(await screen.findByRole("option", { name: /^Cuerda/ }));
    await waitFor(() => expect(readState()[GEAR_REFS_KEY]).toBe(JSON.stringify({ Cuerda: { forge: 5061 } })));
  });
});
