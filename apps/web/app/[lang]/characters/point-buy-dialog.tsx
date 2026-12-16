"use client";

import { translate, type Locale } from "@repo/i18n";
import {
  ABILITIES,
  ABILITY_INFO,
  Creature,
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  isPointBuy,
  pointBuyCost,
  type Ability,
} from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@repo/ui/components/dialog";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { WavyRule } from "../_compendium/decorations";
import { fill } from "../_compendium/fill";
import type { Dictionary } from "../dictionaries";

type Scores = Record<Ability, number>;

const ALL_EIGHT = Object.fromEntries(ABILITIES.map((a) => [a, POINT_BUY_MIN])) as Scores;

const withSign = (n: number) => (n >= 0 ? `+${n}` : String(n));

interface PointBuyProps {
  /** Las puntuaciones que hay ahora en la hoja. */
  scores: Scores;
  locale: Locale;
  /** Solo lectura (un link compartido) o generando: se ve el rótulo, pero no abre el editor. */
  readOnly?: boolean;
  onApply: (scores: Scores) => void;
  dict: Dictionary["characters"]["pointBuy"];
}

/**
 * El rótulo «Compra de puntos · 27/27» que va arriba de los atributos de la hoja, y el editor que abre: seis filas
 * con − y +, los puntos que quedan y «Aplicar». Siempre dentro de las reglas: de 8 a 15 y sin pasarse de 27.
 * Si alguien escribió a mano y ya no cumple, el rótulo dice «modificada» y el editor propone empezar de nuevo.
 */
export function PointBuy({ scores, locale, readOnly, onApply, dict }: PointBuyProps) {
  const [open, setOpen] = useState(false);
  const spent = pointBuyCost(scores);
  const valid = isPointBuy(scores);
  const label = valid ? fill(dict.trigger, { spent: spent ?? 0, budget: POINT_BUY_BUDGET }) : dict.modified;
  // Escala con la hoja: `--sheet-pt` es 1 pt de la página.
  const triggerClass =
    "inline-flex items-center rounded-full border border-sepia bg-paper px-[calc(5*var(--sheet-pt))] text-[calc(6*var(--sheet-pt))] leading-[calc(10*var(--sheet-pt))] font-semibold tracking-wide text-oxblood uppercase";

  if (readOnly) return <span className={triggerClass}>{label}</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${triggerClass} cursor-pointer transition-colors hover:bg-oxblood hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oxblood`}
      >
        {label}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={dict.close} className="max-w-lg gap-0 p-0">
          {/* Se monta al abrir: arranca siempre con lo que hay en la hoja. */}
          {open && (
            <PointBuyEditor
              initial={scores}
              locale={locale}
              dict={dict}
              onCancel={() => setOpen(false)}
              onApply={(next) => {
                setOpen(false);
                onApply(next);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PointBuyEditor({
  initial,
  locale,
  dict,
  onCancel,
  onApply,
}: {
  initial: Scores;
  locale: Locale;
  dict: Dictionary["characters"]["pointBuy"];
  onCancel: () => void;
  onApply: (scores: Scores) => void;
}) {
  const startsValid = isPointBuy(initial);
  const [draft, setDraft] = useState<Scores>(startsValid ? initial : ALL_EIGHT);
  const remaining = POINT_BUY_BUDGET - (pointBuyCost(draft) ?? 0);
  const changed = ABILITIES.some((a) => draft[a] !== initial[a]);
  const step = (ability: Ability, delta: 1 | -1) => setDraft((d) => ({ ...d, [ability]: d[ability] + delta }));
  // Lo que cuesta subir un punto más desde `score`.
  const nextCost = (score: number) => (POINT_BUY_COSTS[score + 1] ?? Infinity) - (POINT_BUY_COSTS[score] ?? 0);

  return (
    <article className="flex flex-col gap-5 px-[clamp(20px,4vw,32px)] pt-7 pb-6">
      <header className="flex flex-col gap-2 pr-10">
        <DialogTitle className="text-[clamp(26px,4.5vw,34px)]">{dict.title}</DialogTitle>
        <DialogDescription>{dict.description}</DialogDescription>
      </header>

      {/* Los puntos que quedan, grandes: es lo que se mira mientras se reparte. */}
      <p aria-live="polite" className="m-0 flex items-baseline justify-center gap-3">
        <span className="display text-[56px] leading-none tabular-nums text-oxblood">{remaining}</span>
        <span className="typed-label text-ink-medium">
          {dict.remaining} / {POINT_BUY_BUDGET}
        </span>
      </p>

      {!startsValid && (
        <p role="alert" className="m-0 border-l-2 border-oxblood pl-3 text-[15px] text-ink-medium">
          {dict.invalid}
        </p>
      )}

      <WavyRule />

      <table className="w-full border-collapse text-[17px] tabular-nums">
        <thead>
          <tr className="typed-label text-left text-ink-medium">
            <th scope="col" className="pb-2 font-normal">{dict.ability}</th>
            <th scope="col" className="pb-2 text-center font-normal">{dict.score}</th>
            <th scope="col" className="pb-2 text-center font-normal">{dict.modifier}</th>
            <th scope="col" className="pb-2 text-right font-normal">{dict.cost}</th>
          </tr>
        </thead>
        <tbody>
          {ABILITIES.map((a) => {
            const name = translate(ABILITY_INFO[a].name, locale);
            const score = draft[a];
            return (
              <tr key={a} className="border-t border-sepia/40">
                <th scope="row" className="py-2 text-left font-semibold">{name}</th>
                <td className="py-2">
                  <div className="flex items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={fill(dict.decrease, { ability: name })}
                      disabled={score <= POINT_BUY_MIN}
                      onClick={() => step(a, -1)}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <output aria-label={name} className="display w-8 text-center text-[24px]">
                      {score}
                    </output>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={fill(dict.increase, { ability: name })}
                      disabled={score >= POINT_BUY_MAX || nextCost(score) > remaining}
                      onClick={() => step(a, 1)}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                </td>
                <td className="py-2 text-center text-ink-medium">{withSign(Creature.modifier(score))}</td>
                <td className="py-2 text-right text-ink-medium">{POINT_BUY_COSTS[score]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <footer className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={() => setDraft(ALL_EIGHT)}>
          {dict.allEight}
        </Button>
        {startsValid && (
          <Button type="button" variant="ghost" disabled={!changed} onClick={() => setDraft(initial)}>
            {dict.reset}
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            {dict.cancel}
          </Button>
          <Button type="button" disabled={!changed || remaining < 0} onClick={() => onApply(draft)}>
            {dict.apply}
          </Button>
        </div>
      </footer>
    </article>
  );
}
