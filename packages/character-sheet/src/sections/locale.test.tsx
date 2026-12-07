import { LOCALES, type Locale } from "@repo/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { textWidth } from "../primitives/decoration";
import { SheetProvider } from "../state";
import { Dnd2024Sheet } from "./Dnd2024Sheet";
import { Page1Decoration } from "./page1";
import { Page2Decoration } from "./page2";
import { Page3Decoration } from "./page3";

afterEach(cleanup);

interface Measured {
  page: 1 | 2 | 3;
  text: string;
  x: number;
  y: number;
  anchor: string;
  width: number;
  maxWidth?: number;
}

/**
 * Mide cada `<text>` de la decoración: ancho estimado con las mismas fórmulas que usan las primitivas (mayúsculas
 * con tracking si el texto lleva `letter-spacing`, minúscula si no), al cuerpo con el que quedó dibujado.
 */
function measure(locale: Locale): Measured[] {
  const out: Measured[] = [];
  for (const [page, Decoration] of [
    [1, Page1Decoration],
    [2, Page2Decoration],
    [3, Page3Decoration],
  ] as const) {
    const { container, unmount } = render(
      <SheetProvider locale={locale}>
        <svg>
          <Decoration />
        </svg>
      </SheetProvider>,
    );
    for (const el of container.querySelectorAll("text")) {
      const size = parseFloat(el.style.fontSize);
      const uppercase = el.style.letterSpacing !== "";
      const lines = el.querySelectorAll("tspan").length
        ? [...el.querySelectorAll("tspan")].map((t) => t.textContent ?? "")
        : [el.textContent ?? ""];
      const max = el.getAttribute("data-max-width");
      out.push({
        page,
        text: lines.join(" / "),
        x: Number(el.getAttribute("x")),
        y: Number(el.getAttribute("y")),
        anchor: el.getAttribute("text-anchor") ?? "start",
        width: Math.max(...lines.map((l) => textWidth(l, size, uppercase))),
        maxWidth: max === null ? undefined : Number(max),
      });
    }
    unmount();
  }
  return out;
}

const spanish = measure("es");

describe("decoration texts fit in every locale", () => {
  test.each(LOCALES)("%s: no text is wider than its slot", (locale) => {
    const texts = locale === "es" ? spanish : measure(locale);
    const problems: string[] = [];
    for (const m of texts) {
      if (m.maxWidth !== undefined) {
        // La pieza declara su ancho disponible (y achica el cuerpo si hace falta).
        if (m.width > m.maxWidth + 0.01) problems.push(`${m.text}: ${m.width.toFixed(1)} > ${m.maxWidth}`);
        continue;
      }
      // Sin ancho declarado, el español (verificado contra el original) es la medida: se compara con el texto
      // español más cercano en la misma página y con el mismo anclaje.
      const reference = spanish
        .filter((s) => s.page === m.page && s.anchor === m.anchor)
        .reduce((a, b) => (Math.hypot(b.x - m.x, b.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? b : a));
      if (Math.hypot(reference.x - m.x, reference.y - m.y) > 6) problems.push(`${m.text}: sin equivalente en español`);
      else if (m.width > reference.width * 1.05 + 0.5) {
        problems.push(`${m.text}: ${m.width.toFixed(1)} > ${reference.text} (${reference.width.toFixed(1)})`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe("decoration text per locale", () => {
  const all = (locale: Locale) => measure(locale).map((m) => m.text).join(" | ");

  test("English uses the official sheet terms", () => {
    const text = all("en");
    for (const t of [
      "CHARACTER NAME",
      "BACKGROUND",
      "SPECIES",
      "SUBCLASS",
      "LEVEL",
      "XP",
      "ARMOR",
      "SHIELD",
      "HIT POINTS",
      "HIT / DICE",
      "DEATH / SAVES",
      "SUCCESSES",
      "FAILURES",
      "PROFICIENCY / BONUS",
      "STRENGTH",
      "SCORE",
      "Saving Throw",
      "Sleight of Hand",
      "Animal Handling",
      "HEROIC / INSPIRATION",
      "INITIATIVE",
      "SPEED",
      "SIZE",
      "PASSIVE PERCEPTION",
      "WEAPONS & DAMAGE CANTRIPS",
      "Atk Bonus/DC",
      "CLASS FEATURES",
      "SPECIES TRAITS",
      "FEATS",
      "EQUIPMENT TRAINING & PROFICIENCIES",
      "SPELLCASTING ABILITY",
      "SPELL SLOTS",
      "CANTRIPS & PREPARED SPELLS",
      "APPEARANCE",
      "BACKSTORY & PERSONALITY",
      "ALIGNMENT",
      "LANGUAGES",
      "EQUIPMENT",
      "MAGIC ITEM ATTUNEMENT",
      "COINS",
      "GP",
      "platinum",
    ]) {
      expect(text, t).toContain(t);
    }
    for (const t of ["PUNTOS DE GOLPE", "Tirada de salvación", "MONEDAS"]) expect(text, t).not.toContain(t);
  });

  test("Portuguese uses the Brazilian terms", () => {
    const text = all("pt");
    for (const t of [
      "NOME DO PERSONAGEM",
      "ANTECEDENTE",
      "ESPÉCIE",
      "NÍVEL",
      "PONTOS DE VIDA",
      "DADOS DE / VIDA",
      "TESTES / CONTRA A / MORTE",
      "SUCESSOS",
      "FALHAS",
      "BÔNUS DE / PROFICIÊNCIA",
      "FORÇA",
      "Teste de Resistência",
      "Prestidigitação",
      "Lidar com Animais",
      "DESLOCAMENTO",
      "PERCEPÇÃO PASSIVA",
      "ARMAS E TRUQUES DE DANO",
      "CARACTERÍSTICAS DE CLASSE",
      "TRAÇOS DE ESPÉCIE",
      "TALENTOS",
      "TREINAMENTO E PROFICIÊNCIAS COM EQUIPAMENTO",
      "ATRIBUTO DE CONJURAÇÃO",
      "ESPAÇOS DE MAGIA",
      "TRUQUES E MAGIAS PREPARADAS",
      "APARÊNCIA",
      "TENDÊNCIA",
      "SINTONIZAÇÃO COM ITENS MÁGICOS",
      "MOEDAS",
      "PL",
      "platina",
    ]) {
      expect(text, t).toContain(t);
    }
  });
});

describe("Dnd2024Sheet locale", () => {
  test("labels the controls and pages in the requested locale", () => {
    render(<Dnd2024Sheet locale="en" />);
    expect(screen.getByRole("region", { name: "Character sheet, page 1" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Weapons, row 3, Damage & Type" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Athletics Proficiency" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Shield" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Strength: Modifier" })).toBeTruthy();
    expect(screen.getAllByText("not proficient").length).toBeGreaterThan(0);
  });

  test("defaults to Spanish", () => {
    render(<Dnd2024Sheet />);
    expect(screen.getByRole("region", { name: "Hoja de personaje, página 2" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Conjuros, fila 1, Nombre" })).toBeTruthy();
  });

  test("Portuguese", () => {
    render(<Dnd2024Sheet locale="pt" />);
    expect(screen.getByRole("spinbutton", { name: "Deslocamento" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Escudo" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "PL (platina)" })).toBeTruthy();
  });
});
