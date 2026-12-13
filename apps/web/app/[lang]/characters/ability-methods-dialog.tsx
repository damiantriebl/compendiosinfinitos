"use client";

import { ABILITY_METHODS, POINT_BUY_COSTS } from "@repo/rules";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@repo/ui/components/dialog";
import { WavyRule } from "../_compendium/decorations";
import type { Dictionary } from "../dictionaries";

interface AbilityMethodsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `dict.characters`: la guía está en `drawer.scoringGuide` y los nombres de los métodos en `options.scoring`. */
  dict: Dictionary["characters"];
}

/** Las puntuaciones de la compra de puntos, de 8 a 15, para la tabla de costos. */
const COST_ROWS = Object.entries(POINT_BUY_COSTS).map(([score, cost]) => ({ score: Number(score), cost }));

/** «¿Cómo funciona?» del drawer: los tres métodos para tirar las puntuaciones y la tabla de la compra de puntos. */
export function AbilityMethodsDialog({ open, onOpenChange, dict }: AbilityMethodsDialogProps) {
  const guide = dict.drawer.scoringGuide;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={guide.close} className="max-w-2xl gap-0 p-0">
        <article className="flex flex-col gap-5 px-[clamp(20px,4vw,36px)] pt-7 pb-6">
          <header className="flex flex-col gap-2 pr-10">
            <DialogTitle className="text-[clamp(26px,4.5vw,36px)]">{guide.title}</DialogTitle>
            <DialogDescription>{guide.description}</DialogDescription>
          </header>
          <WavyRule />
          {ABILITY_METHODS.map((method) => {
            const text = guide.methods[method];
            return (
              <section key={method} className="flex flex-col gap-2">
                <h3 className="typed-label m-0 text-oxblood">{dict.options.scoring[method]}</h3>
                <p className="m-0 text-[17px] leading-relaxed text-pretty">{text.how}</p>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px] text-ink-medium">
                  <dt className="font-semibold">{guide.rangeLabel}</dt>
                  <dd className="m-0">{text.range}</dd>
                  <dt className="font-semibold">{guide.whenLabel}</dt>
                  <dd className="m-0">{text.when}</dd>
                </dl>
                {method === "points" && (
                  <table className="mt-2 w-full border-collapse text-center text-[15px] tabular-nums">
                    <caption className="typed-label mb-2 text-left text-ink-medium">{guide.costTitle}</caption>
                    <tbody>
                      <tr>
                        <th scope="row" className="border border-sepia/50 px-2 py-1 text-left font-semibold">{guide.costScore}</th>
                        {COST_ROWS.map(({ score }) => (
                          <td key={score} className="border border-sepia/50 px-2 py-1">{score}</td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row" className="border border-sepia/50 px-2 py-1 text-left font-semibold">{guide.costPoints}</th>
                        {COST_ROWS.map(({ score, cost }) => (
                          <td key={score} className="border border-sepia/50 px-2 py-1">{cost}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                )}
              </section>
            );
          })}
        </article>
      </DialogContent>
    </Dialog>
  );
}
