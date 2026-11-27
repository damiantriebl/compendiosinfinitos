"use client";

import { Dnd2024Sheet, type SheetValues } from "@repo/character-sheet";
import type { Locale } from "@repo/i18n";
import { Civilian } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Separator } from "@repo/ui/components/separator";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/sheet";
import { Textarea } from "@repo/ui/components/textarea";
import { Sparkles } from "lucide-react";
import { useId, useState, useTransition, type SubmitEvent } from "react";
import type { Dictionary } from "../dictionaries";
import { AGES, PROFESSIONS, SPECIES_OPTIONS, TONES } from "./contract";
import { generateCivilian } from "./generate";

/** Selects del drawer: `name` es la clave del JSON y del diccionario (rótulo y opciones). */
const PARAMETERS = [
  { name: "species", options: SPECIES_OPTIONS },
  { name: "profession", options: PROFESSIONS },
  { name: "age", options: AGES },
  { name: "tone", options: TONES },
] as const;

interface CiviliansProps {
  initialOpen?: boolean;
  locale: Locale;
  /** Textos de la página y del drawer, ya en el idioma de la ruta. */
  dict: Dictionary["civilians"];
}

export function Civilians({ initialOpen = false, locale, dict }: CiviliansProps) {
  const [open, setOpen] = useState(initialOpen);
  const [values, setValues] = useState<SheetValues>({});
  // Cambiar la key remonta la hoja con los valores nuevos como estado inicial.
  const [version, setVersion] = useState(0);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generating, startTransition] = useTransition();
  const formId = useId();

  function load(next: SheetValues, text: string | null) {
    setValues(next);
    setVersion((n) => n + 1);
    setSummary(text);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError(null);
    startTransition(async () => {
      const result = await generateCivilian({ ...data, seed: Math.floor(Math.random() * 2 ** 31) }, locale);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      try {
        // El servidor manda el JSON compacto; acá se calcula todo lo demás (pericias, CA, PG, ataques…).
        const civilian = Civilian.fromPayload(result.civilian.payload);
        if (civilian.warnings.length && process.env.NODE_ENV !== "production") console.warn("[civilians] warnings:", civilian.warnings);
        load(civilian.toSheetValues({ locale }), civilian.summary(locale));
      } catch {
        setError(dict.drawer.invalidSheet);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <div className="ci-container flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <span className="eyebrow text-ink-soft">{dict.eyebrow}</span>
          <h1 className="display ci-h2">{dict.title}</h1>
          <p className="m-0 text-[19px] leading-snug text-pretty">{dict.lede}</p>
          <p aria-live="polite" className="eyebrow m-0 min-h-[1lh] text-oxblood">
            {summary}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.keys(values).length > 0 && (
            <Button variant="outline" onClick={() => load({}, null)}>
              {dict.blankSheet}
            </Button>
          )}
          <Button size="lg" onClick={() => setOpen(true)}>
            <Sparkles aria-hidden="true" />
            {dict.generateWithAi}
          </Button>
        </div>
      </div>

      {/* Pestaña fija en el borde derecho: el generador queda a mano aunque se baje por la hoja. */}
      <Button
        variant="default"
        onClick={() => setOpen(true)}
        className="fixed top-1/2 right-0 z-40 hidden -translate-y-1/2 rounded-r-none px-3 py-5 [writing-mode:vertical-rl] md:inline-flex"
      >
        <Sparkles aria-hidden="true" className="rotate-90" />
        {dict.generateWithAi}
      </Button>

      <main className="mx-auto max-w-[1100px] px-4 pb-6">
        <Dnd2024Sheet key={version} initial={values} locale={locale} style={{ display: "flex", flexDirection: "column", gap: 32 }} />
      </main>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <span className="eyebrow text-ink-soft">{dict.drawer.eyebrow}</span>
            <SheetTitle>{dict.drawer.title}</SheetTitle>
            <SheetDescription>{dict.drawer.description}</SheetDescription>
          </SheetHeader>

          <form id={formId} onSubmit={submit} className="flex flex-col gap-5 px-6 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${formId}-description`}>{dict.drawer.descriptionLabel}</Label>
              <Textarea
                id={`${formId}-description`}
                name="description"
                maxLength={500}
                rows={4}
                placeholder={dict.drawer.descriptionPlaceholder}
              />
            </div>

            <Separator className="bg-sepia/40" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PARAMETERS.map((p) => (
                <div key={p.name} className="flex flex-col gap-2">
                  <Label htmlFor={`${formId}-${p.name}`}>{dict.drawer[p.name]}</Label>
                  <NativeSelect id={`${formId}-${p.name}`} name={p.name} defaultValue="">
                    <NativeSelectOption value="">{dict.drawer.letAiDecide}</NativeSelectOption>
                    {p.options.map((id) => (
                      <NativeSelectOption key={id} value={id}>
                        {(dict.options[p.name] as Record<string, string>)[id]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              ))}
            </div>

            {error && (
              <p role="alert" className="m-0 text-oxblood">
                {error}
              </p>
            )}
          </form>

          <SheetFooter>
            <Button type="submit" form={formId} size="lg" disabled={generating}>
              <Sparkles aria-hidden="true" />
              {generating ? dict.drawer.generating : dict.drawer.submit}
            </Button>
            <p className="m-0 text-center text-[15px] text-ink-soft">{dict.drawer.trialNotice}</p>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
