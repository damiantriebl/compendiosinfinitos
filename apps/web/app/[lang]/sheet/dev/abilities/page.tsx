/**
 * Página de desarrollo de T5 (atributos): la hoja con solo la decoración y los controles de las columnas
 * izquierda y media de la página 1, para compararla con ov-1.png sin depender del resto de las secciones.
 */
import { CharacterSheet } from "../../../../../../../packages/character-sheet/src/page/CharacterSheet";
import { SheetDefs } from "../../../../../../../packages/character-sheet/src/primitives/grid";
import {
  AbilitiesDecoration,
  renderAbilities,
} from "../../../../../../../packages/character-sheet/src/sections/page1/abilities";

import type { Metadata } from "next";
import { getDictionary, getLocale, pageMetadata } from "../../../dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const { sheetDev } = await getDictionary();
  return pageMetadata("/sheet/dev/abilities", { title: sheetDev.abilitiesTitle, description: sheetDev.devDescription });
}

const INITIAL = {
  proficiency_bonus: "+3",
  "str.mod": "+1",
  "str.score": "12",
  "str.save": "+1",
  "str.athletics": "+7",
  "str.athletics_prof": true,
  "extra.expertise.str.athletics_prof": true,
  "dex.mod": "+2",
  "dex.score": "14",
  "dex.save": "+2",
  "dex.acrobatics": "+2",
  "dex.sleight_of_hand": "+2",
  "dex.stealth": "+5",
  "dex.stealth_prof": true,
  "con.mod": "+1",
  "con.score": "13",
  "con.save": "+1",
  "int.mod": "+4",
  "int.score": "18",
  "int.save": "+7",
  "int.save_prof": true,
  "int.arcana": "+7",
  "int.arcana_prof": true,
  "int.history": "+7",
  "int.history_prof": true,
  "int.investigation": "+4",
  "int.nature": "+4",
  "int.religion": "+4",
  "wis.mod": "+3",
  "wis.score": "16",
  "wis.save": "+6",
  "wis.save_prof": true,
  "wis.medicine": "+3",
  "wis.perception": "+9",
  "wis.perception_prof": true,
  "extra.expertise.wis.perception_prof": true,
  "wis.insight": "+6",
  "wis.insight_prof": true,
  "wis.survival": "+3",
  "wis.animal_handling": "+3",
  "cha.mod": "-1",
  "cha.score": "8",
  "cha.save": "-1",
  "cha.deception": "-1",
  "cha.performance": "-1",
  "cha.intimidation": "-1",
  "cha.persuasion": "-1",
  heroic_inspiration: true,
};

export default async function AbilitiesDevPage() {
  const locale = await getLocale();
  return (
    <main style={{ maxWidth: 838, margin: "0 auto" }}>
      <CharacterSheet
        initial={INITIAL}
        locale={locale}
        decoration={{
          1: (
            <>
              <SheetDefs />
              <AbilitiesDecoration />
            </>
          ),
        }}
        render={renderAbilities}
      />
    </main>
  );
}
