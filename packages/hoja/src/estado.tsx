"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { HojaValores, ValorCampo } from "./tipos";

interface HojaCtx {
  valores: HojaValores;
  setValor: (key: string, valor: ValorCampo) => void;
}

const Ctx = createContext<HojaCtx | null>(null);

/** Estado mínimo de la hoja. T8 suma derivados y overrides manuales sobre esto. */
export function HojaProvider({
  inicial = {},
  children,
}: {
  inicial?: HojaValores;
  children: ReactNode;
}) {
  const [valores, setValores] = useState<HojaValores>(inicial);
  const setValor = useCallback(
    (key: string, valor: ValorCampo) => setValores((v) => ({ ...v, [key]: valor })),
    [],
  );
  const ctx = useMemo(() => ({ valores, setValor }), [valores, setValor]);
  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

/** Lee y escribe un campo. Fuera de un HojaProvider funciona sin estado (útil en demos). */
export function useCampo(key: string): [ValorCampo | undefined, (v: ValorCampo) => void] {
  const ctx = useContext(Ctx);
  if (!ctx) return [undefined, () => {}];
  return [ctx.valores[key], (v) => ctx.setValor(key, v)];
}

export function useHoja(): HojaCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useHoja necesita un <HojaProvider>");
  return ctx;
}
