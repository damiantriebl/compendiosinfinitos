"use client";

import { Dnd2024Sheet, type SheetValues } from "@repo/character-sheet";
import { Civilian } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Separator } from "@repo/ui/components/separator";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/sheet";
import { Textarea } from "@repo/ui/components/textarea";
import { Sparkles } from "lucide-react";
import { useId, useState, useTransition, type SubmitEvent } from "react";
import { AGES, PROFESSIONS, SPECIES_OPTIONS, TONES } from "./contract";
import { generateCivilian } from "./generate";

/** Selects del drawer: `name` es la clave del JSON; `label`, el rótulo visible. */
const PARAMETERS = [
  { name: "species", label: "Especie", options: SPECIES_OPTIONS },
  { name: "profession", label: "Oficio", options: PROFESSIONS },
  { name: "age", label: "Edad", options: AGES },
  { name: "tone", label: "Tono", options: TONES },
] as const;

export function Civilians({ initialOpen = false }: { initialOpen?: boolean }) {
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
      const result = await generateCivilian({ ...data, seed: Math.floor(Math.random() * 2 ** 31) });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      try {
        // El servidor manda el JSON compacto; acá se calcula todo lo demás (pericias, CA, PG, ataques…).
        const civilian = Civilian.fromPayload(result.civilian.payload);
        if (civilian.warnings.length && process.env.NODE_ENV !== "production") console.warn("[civilians] warnings:", civilian.warnings);
        load(civilian.toSheetValues(), result.civilian.summary);
      } catch {
        setError("La ficha generada no es válida. Probá de nuevo.");
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <div className="ci-container flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <span className="eyebrow text-ink-soft">Tomo principal</span>
          <h1 className="display ci-h2">Civiles</h1>
          <p className="m-0 text-[19px] leading-snug text-pretty">
            Gente común para tu mesa: describí a quién necesitás y el compendio completa su hoja. También podés llenarla a mano.
          </p>
          <p aria-live="polite" className="eyebrow m-0 min-h-[1lh] text-oxblood">
            {summary}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.keys(values).length > 0 && (
            <Button variant="outline" onClick={() => load({}, null)}>
              Hoja en blanco
            </Button>
          )}
          <Button size="lg" onClick={() => setOpen(true)}>
            <Sparkles aria-hidden="true" />
            Generar con IA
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
        Generar con IA
      </Button>

      <main className="mx-auto max-w-[1100px] px-4 pb-6">
        <Dnd2024Sheet key={version} initial={values} style={{ display: "flex", flexDirection: "column", gap: 32 }} />
      </main>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <span className="eyebrow text-ink-soft">Generador</span>
            <SheetTitle>Nuevo civil</SheetTitle>
            <SheetDescription>
              Contá a quién buscás. Lo que dejes en «Que lo decida la IA» se inventa. Al generar se reemplaza lo que haya en la hoja.
            </SheetDescription>
          </SheetHeader>

          <form id={formId} onSubmit={submit} className="flex flex-col gap-5 px-6 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${formId}-description`}>Descripción</Label>
              <Textarea
                id={`${formId}-description`}
                name="description"
                maxLength={500}
                rows={4}
                placeholder="Herrera tuerta de un pueblo minero, desconfía de los magos…"
              />
            </div>

            <Separator className="bg-sepia/40" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PARAMETERS.map((p) => (
                <div key={p.name} className="flex flex-col gap-2">
                  <Label htmlFor={`${formId}-${p.name}`}>{p.label}</Label>
                  <NativeSelect id={`${formId}-${p.name}`} name={p.name} defaultValue="">
                    <NativeSelectOption value="">Que lo decida la IA</NativeSelectOption>
                    {p.options.map((o) => (
                      <NativeSelectOption key={o.id} value={o.id}>
                        {o.label}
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
              {generating ? "Generando…" : "Generar civil"}
            </Button>
            <p className="m-0 text-center text-[15px] text-ink-soft">Versión de prueba: por ahora el generador no usa IA real.</p>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
