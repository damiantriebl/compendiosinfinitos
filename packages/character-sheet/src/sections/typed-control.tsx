import { translate, type Locale } from "@repo/i18n";
import type { ReactNode } from "react";
import type { Align } from "../primitives/controls-common";
import { ComboField } from "../primitives/combo-field";
import { NumberField } from "../primitives/number-field";
import { SelectField } from "../primitives/select-field";
import { TextField } from "../primitives/text-field";
import type { Field } from "../types";
import { DICE_TEXT, fieldFormat } from "./field-formats";

const SHOW_OPTIONS = { es: "Ver opciones", en: "Show options", pt: "Ver opções" } as const;

export interface TypedControlOptions {
  /** Cuerpo de letra en pt. */
  size?: number;
  line?: boolean;
  align?: Align;
}

/**
 * Control según el formato del campo (`field-formats.ts`): número con flechas, lista cerrada, lista con texto
 * libre o dados. `undefined` si el campo es texto libre: la sección decide.
 */
export function typedControl(field: Field, aria: string, locale: Locale, { size, line, align }: TypedControlOptions = {}): ReactNode | undefined {
  const fmt = fieldFormat(field.key);
  switch (fmt?.control) {
    case "number":
      return <NumberField field={field} ariaLabel={aria} format={fmt.format} size={size} line={line} align={align} />;
    case "select":
      return <SelectField field={field} ariaLabel={aria} size={size} line={line} align={align} number={!line} />;
    case "combo":
      return <ComboField field={field} ariaLabel={aria} size={size} line={line} toggleLabel={translate(SHOW_OPTIONS, locale)} />;
    case "dice":
      return <TextField field={field} ariaLabel={aria} number accept={DICE_TEXT} size={size} />;
    default:
      return undefined;
  }
}
