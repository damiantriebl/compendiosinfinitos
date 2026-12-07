"use client";

import { Dnd2024Sheet, type CatalogViewer, type SheetValues } from "@repo/character-sheet";
import type { Locale } from "@repo/i18n";
import { idByName, spellRowId, type Catalog } from "@repo/rules";
import { useMemo, useState } from "react";
import { readSharedSpell } from "../../arcana/actions";
import { CardViewDialog, type CardLoader, type CardTarget } from "../../arcana/card-view";
import type { Dictionary } from "../../dictionaries";

interface SharedSheetProps {
  token: string;
  /** La hoja ya calculada en el servidor. */
  values: SheetValues;
  /** El `catalog` de la respuesta de `/compartidos/{token}`: con él se sabe a qué id apunta cada fila. */
  catalog: Catalog;
  locale: Locale;
  dict: Dictionary["cards"];
}

/**
 * La hoja de un link compartido, en solo lectura. «Ver» en una fila de conjuros abre la tarjeta entera: la API la da
 * por el token, así que también se ven las tarjetas privadas del dueño que el personaje usa.
 */
export function SharedSheet({ token, values, catalog, locale, dict }: SharedSheetProps) {
  const [viewing, setViewing] = useState<CardTarget | null>(null);
  const viewer = useMemo<CatalogViewer>(() => {
    const byName = idByName(catalog.spells);
    return {
      spellId: (name, ref) => spellRowId(catalog.spells, ref, name, byName),
      open: (kind, id) => setViewing({ kind, id, name: catalog.spells?.[id]?.name }),
    };
  }, [catalog]);
  // Solo hay «Ver» en los conjuros: las dotes ya están enteras en la hoja.
  const load: CardLoader = (kind, id) => (kind === "spell" ? readSharedSpell(token, id, locale) : Promise.resolve(null));

  return (
    <>
      <Dnd2024Sheet
        initial={values}
        locale={locale}
        readOnly
        catalogViewer={viewer}
        style={{ display: "flex", flexDirection: "column", gap: 32 }}
      />
      <CardViewDialog target={viewing} load={load} onClose={() => setViewing(null)} locale={locale} dict={dict} />
    </>
  );
}
