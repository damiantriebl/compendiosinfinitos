import type { Locale } from "@repo/i18n";
import type { ComponentType } from "react";
import type { CardInputOf, CardKind, CardOf } from "../../../../lib/cards";
import type { Dictionary } from "../../dictionaries";

/**
 * Lo común de los formularios de tarjeta (`card-editor.tsx` es el diálogo; cada tipo tiene su archivo en esta carpeta
 * y su entrada en `CARD_FORMS`).
 */

export type CardsDict = Dictionary["cards"];

/** Lo que se sabe de antemano de una tarjeta nueva (ver `CardFormSpec.draft`). Llega sin validar. */
export type CardPreset = Readonly<Record<string, unknown>>;

/** Lo que todo borrador tiene: el editor escribe el nombre y «Publicar»; el resto lo escribe el formulario del tipo. */
export interface DraftBase {
  name: string;
  published: boolean;
}

/** Lo que recibe el bloque de campos propios de un tipo. */
export interface CardFieldsProps<D extends DraftBase> {
  /** Prefijo de los `id` de los campos (`useId` del formulario). */
  id: string;
  draft: D;
  setDraft: (draft: D) => void;
  dict: CardsDict;
  locale: Locale;
}

/** Un formulario de tarjeta: su borrador, cómo se manda a la API y sus campos. */
export interface CardFormSpec<K extends CardKind, D extends DraftBase> {
  /** El título del modal: tarjeta nueva o una para editar. El de una nueva es también el botón «+ …» del buscador. */
  title: (dict: CardsDict, editing: boolean) => string;
  /**
   * El nombre va al equipo de la hoja, que separa por `,`, `;` y saltos de línea: con uno de esos, el editor avisa antes
   * de guardar (la API lo rechazaría igual).
   */
  goesToGear: boolean;
  /**
   * El borrador de una tarjeta nueva (con el nombre ya escrito, si vino del buscador) o de una para editar. `preset`
   * es lo que quien abre el editor ya sabe de una tarjeta nueva: la pestaña de la Forja (`{ category: "armor" }`) o lo
   * que buscaba la hoja (`{ category: "armor", sections: ["light", "medium", "heavy"] }`, como `CatalogFilter`). Cada
   * formulario toma lo que entiende, lo valida y descarta el resto; con `card` no se usa.
   */
  draft: (name: string | undefined, card: CardOf<K> | undefined, preset?: CardPreset) => D;
  /** Lo que se manda a la API. */
  toInput: (draft: D) => CardInputOf<K>;
  /**
   * Lo que el navegador no controla solo (`required`, `pattern`, `min`) y la API rechazaría con un 422 sin decir qué:
   * el error para mostrar, o `null` si se puede guardar. Opcional.
   */
  validate?: (draft: D, dict: CardsDict) => string | null;
  /** Los campos propios del tipo, entre el nombre y «Publicar». */
  Fields: ComponentType<CardFieldsProps<D>>;
}

/** Si `value` es uno de `list`: lo que llega de un `<select>` es texto. */
export const oneOf =
  <T extends string>(list: readonly T[]) =>
  (value: string): value is T =>
    (list as readonly string[]).includes(value);

/** Vacío es "no tiene" (la API guarda `null`). */
export const orNull = (text: string) => text.trim() || null;

export const cellInput =
  "w-full min-w-0 border-0 bg-transparent p-0 font-serif text-[17px] text-ink outline-none placeholder:text-ink-soft/60 focus-visible:underline focus-visible:decoration-oxblood";

/** Casilla con rombo: concentración, ritual, componentes. Sigue siendo un checkbox para el teclado y los lectores. */
export function Diamond({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[16px] text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="m-0 size-3 shrink-0 rotate-45 cursor-pointer appearance-none border border-ink bg-paper checked:border-oxblood checked:bg-oxblood focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood"
      />
      {label}
    </label>
  );
}
