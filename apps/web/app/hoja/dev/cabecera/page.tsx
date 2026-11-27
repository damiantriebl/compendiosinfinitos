"use client";

/**
 * Página de desarrollo de la cabecera de la página 1 (T5). Cliente porque `render` es una función
 * y no puede cruzar de un server component a `CharacterSheet`.
 */
import { CharacterSheet } from "@repo/character-sheet";
import { SheetDefs } from "../../../../../../packages/character-sheet/src/primitives/grid";
import {
  HeaderDecoration,
  renderHeader,
} from "../../../../../../packages/character-sheet/src/sections/page1/header";

const INITIAL = {
  name: "Ilsa Brandavel",
  background: "Sabia",
  class: "Maga",
  species: "Elfa",
  subclass: "Adivinación",
  level: "5",
  xp: "6500",
  ac: "15",
  "extra.shield": true,
  hp_current: "27",
  hp_temp: "4",
  hp_max: "32",
  hit_dice_spent: "2",
  hit_dice_max: "5d6",
  death_success_1: true,
  death_success_2: true,
  death_failure_1: true,
};

export default function HeaderDevPage() {
  return (
    <main style={{ width: 838, margin: 0, padding: 0 }}>
      <CharacterSheet
        initial={INITIAL}
        decoration={{
          1: (
            <>
              <SheetDefs />
              <HeaderDecoration />
            </>
          ),
        }}
        render={renderHeader}
      />
    </main>
  );
}
