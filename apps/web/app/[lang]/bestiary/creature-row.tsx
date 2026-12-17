"use client";

import type { Locale } from "@repo/i18n";
import type { MonsterStatBlock } from "@repo/rules";
import { Button } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { useState, type ReactNode, type SyntheticEvent } from "react";
import type { AbilityNames } from "../../../lib/bestiary";
import type { Dictionary } from "../dictionaries";
import { StatBlock } from "./stat-block";

export type RowLabels = Pick<Dictionary["bestiary"], "labels" | "statBlock" | "loading" | "loadError" | "retry">;

/** Lo que responde `GET /api/bestiary/{id}` (`app/api/bestiary/[id]/route.ts`). */
interface LoadedBlock {
  block: MonsterStatBlock;
  path: string;
}

type State = { status: "idle" } | { status: "loading" } | { status: "loaded"; block: MonsterStatBlock } | { status: "error" };

/**
 * Las fichas pedidas, por `${locale}:${id}`, a nivel de módulo: abrir, cerrar y volver a abrir una fila (o volver al
 * listado) no la pide de nuevo. Se guarda la promesa, no el resultado: una fila que se abre otra vez mientras carga
 * espera el mismo pedido.
 */
const requests = new Map<string, Promise<LoadedBlock>>();

function loadBlock(id: number, locale: Locale): Promise<LoadedBlock> {
  const key = `${locale}:${id}`;
  let request = requests.get(key);
  if (!request) {
    request = fetch(`/api/bestiary/${id}?lang=${locale}`).then(async (res) => {
      if (!res.ok) throw new Error(`GET /api/bestiary/${id}: ${res.status}`);
      return (await res.json()) as LoadedBlock;
    });
    requests.set(key, request);
  }
  return request;
}

/**
 * Una fila del listado que, la primera vez que se abre, pide su ficha. `summary` es el `<summary>` ya armado en el
 * servidor y `children`, el link a la página de la criatura, que está desde el principio: sin JavaScript (o si la ficha
 * no carga) sigue ahí.
 */
export function CreatureRow({
  id,
  locale,
  labels,
  abilities,
  summary,
  children,
}: {
  id: number;
  locale: Locale;
  labels: RowLabels;
  abilities: AbilityNames;
  summary: ReactNode;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>({ status: "idle" });

  const load = () => {
    setState({ status: "loading" });
    loadBlock(id, locale).then(
      ({ block }) => setState({ status: "loaded", block }),
      () => setState({ status: "error" }),
    );
  };

  const onToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
    if (event.currentTarget.open && state.status === "idle") load();
  };

  const retry = () => {
    requests.delete(`${locale}:${id}`);
    load();
  };

  return (
    <details className="ci-bestiary-row" onToggle={onToggle}>
      {summary}
      <div className="ci-bestiary-row__body" aria-busy={state.status === "loading"}>
        {state.status === "loading" && (
          <p role="status" className="m-0 text-ink-soft">
            {labels.loading}
          </p>
        )}
        {state.status === "error" && (
          <div role="alert" className="flex flex-wrap items-center gap-4">
            <p className="m-0">{labels.loadError}</p>
            <Button type="button" variant="outline" onClick={retry}>
              {labels.retry}
            </Button>
          </div>
        )}
        {state.status === "loaded" && (
          <Card surface="torn" className="ci-bestiary-row__sheet">
            <StatBlock
              block={state.block}
              labels={labels.labels}
              label={labels.statBlock.replace("{name}", state.block.name)}
              abilities={abilities}
            />
          </Card>
        )}
        {children}
      </div>
    </details>
  );
}
