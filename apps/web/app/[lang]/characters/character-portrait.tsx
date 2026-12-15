"use client";

import { HTML_LANG, translate, type Locale } from "@repo/i18n";
import { Button } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { Paintbrush } from "lucide-react";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import {
  isDrawing,
  portraitPath,
  portraitStatusPath,
  type Portrait,
  type PortraitQuota,
  type PortraitState,
} from "../../../lib/portraits";
import { fill } from "../_compendium/fill";
import type { Dictionary } from "../dictionaries";
import { API_DOWN, PORTRAIT_FAILED } from "./api-errors";

/** Cada cuánto se pregunta cómo va el retrato: arranca rápido y afloja (suele tardar pocos segundos). */
const POLL_MIN_MS = 2000;
const POLL_MAX_MS = 5000;

interface CharacterPortraitProps {
  /** Id en la base: el retrato es de un personaje guardado. */
  characterId: string;
  /** Lo que ya trajo la página (`GET /personajes/{id}`); sin esto (recién guardado), se pregunta al montar. */
  initial?: Portrait | null;
  locale: Locale;
  dict: Dictionary["characters"]["portrait"];
  /**
   * El retrato está listo: la página lo pone en la hoja, junto a la historia completa. `fresh` dice que se terminó
   * de dibujar recién, con la ficha abierta (y no que ya estaba al abrirla).
   */
  onReady: (version: number, fresh: boolean) => void;
}

/** El estado del retrato y el cupo, o null si no se pudo leer (sin red, sin sesión, la API caída). */
async function readState(characterId: string, signal?: AbortSignal): Promise<PortraitState | null> {
  try {
    const res = await fetch(portraitStatusPath(characterId), { signal, cache: "no-store" });
    return res.ok ? ((await res.json()) as PortraitState) : null;
  } catch {
    return null;
  }
}

/**
 * El aviso que va antes de la hoja mientras no hay retrato: el pincel, un título, el texto y, a la derecha, la
 * acción. Al imprimir la ficha no sale: es una invitación, no parte del personaje.
 */
export function PortraitNote({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="ci-container print:hidden">
      {/* `grid` va como utilidad: le tiene que ganar al `flex` que trae la tarjeta. */}
      <Card surface="wash" className="grid ci-plate-note">
        <Paintbrush aria-hidden="true" strokeWidth={1.25} className="ci-plate-note__icon" />
        <div className="ci-plate-note__text">
          <h2 className="display ci-plate-note__title">{title}</h2>
          {children}
        </div>
        {action && <div className="ci-plate-note__action">{action}</div>}
      </Card>
    </section>
  );
}

/**
 * El retrato de un personaje guardado, hasta que está: el botón «Ilustrar personaje» (con lo que cuesta y lo que
 * queda del cupo) y el aviso mientras se dibuja. Es opcional y se dibuja una sola vez. Cuando está listo no dibuja
 * nada: avisa con `onReady` y la imagen va dentro de la hoja (`SheetPortrait`).
 *
 * El progreso vive en la API, no acá: cerrar la pestaña, recargar o abrir la ficha en otra pestaña encuentra la misma
 * generación. Este componente solo pregunta cómo va.
 */
export function CharacterPortrait({ characterId, initial, locale, dict, onReady }: CharacterPortraitProps) {
  const [portrait, setPortrait] = useState<Portrait | null>(initial ?? null);
  const [quota, setQuota] = useState<PortraitQuota | null>(null);
  // Ya se sabe cómo está el retrato (lo trajo la página o respondió la API): hasta entonces no se ofrece el botón.
  const [loaded, setLoaded] = useState(initial?.status === "ready");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawing = starting || isDrawing(portrait);

  /** Guarda el estado que respondió la API y, si la lámina ya está, lo avisa. */
  function apply(state: PortraitState, fresh: boolean) {
    setPortrait(state.portrait);
    setQuota(state.quota);
    if (state.portrait?.status === "ready") onReady(state.portrait.version, fresh);
  }
  // Lo mismo, para los efectos: `onReady` puede cambiar en cada render de la página y no tiene que reiniciarlos.
  const applyInEffect = useEffectEvent(apply);

  // Al montar: el cupo (hay que mostrarlo antes del clic) y el estado, que pudo cambiar desde que se armó la página.
  // Con la lámina lista no hay nada que preguntar.
  useEffect(() => {
    if (initial?.status === "ready") return;
    const controller = new AbortController();
    void readState(characterId, controller.signal).then((state) => {
      if (controller.signal.aborted) return;
      // Lista al abrir la ficha: la dibujaron en otra pestaña, o antes de que la página se armara.
      if (state) applyInEffect(state, false);
      else setError(translate(API_DOWN, locale));
      setLoaded(true);
    });
    return () => controller.abort();
  }, [characterId, initial?.status, locale]);

  // Mientras se dibuja, se pregunta cada tanto. Solo consulta: la generación corre en el pedido que la arrancó. Con la
  // pestaña oculta no se pregunta: al volver se retoma enseguida.
  const polling = !starting && isDrawing(portrait);
  useEffect(() => {
    if (!polling) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let busy = false;
    let delay = POLL_MIN_MS;

    async function tick() {
      timer = undefined;
      if (document.hidden || busy) return;
      busy = true;
      const state = await readState(characterId, controller.signal);
      busy = false;
      if (controller.signal.aborted) return;
      if (state) applyInEffect(state, true);
      delay = Math.min(delay + 1000, POLL_MAX_MS);
      timer = window.setTimeout(tick, delay);
    }
    function resume() {
      if (!document.hidden && timer === undefined) void tick();
    }

    timer = window.setTimeout(tick, delay);
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [polling, characterId]);

  async function illustrate() {
    setStarting(true);
    setError(null);
    let failure: string | null = null;
    try {
      const res = await fetch(portraitPath(characterId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const body = (await res.json().catch(() => null)) as (Partial<PortraitState> & { error?: string }) | null;
      if (res.ok && body?.quota) {
        apply({ portrait: body.portrait ?? null, quota: body.quota }, true);
      } else {
        failure = body?.error ?? translate(PORTRAIT_FAILED, locale);
      }
    } catch {
      failure = translate(API_DOWN, locale);
    }
    if (failure) {
      // El pedido pudo cortarse con la generación ya en marcha: si es así, se sigue esperando y no hay error que
      // mostrar. Si no, el estado trae el cupo al día (por ejemplo, agotado).
      const state = await readState(characterId);
      if (state) apply(state, true);
      if (!isDrawing(state?.portrait) && state?.portrait?.status !== "ready") setError(failure);
    }
    setStarting(false);
  }

  // Lista: va dentro de la hoja.
  if (portrait?.status === "ready") return null;

  if (drawing) {
    return (
      <PortraitNote title={dict.title}>
        <p role="status">{dict.drawing}</p>
      </PortraitNote>
    );
  }

  const failed = portrait?.status === "failed";
  const exhausted = quota !== null && quota.remaining !== null && quota.remaining <= 0;
  const renews =
    quota && new Intl.DateTimeFormat(HTML_LANG[locale], { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(quota.resets_at));

  return (
    <PortraitNote
      title={dict.title}
      action={
        <Button onClick={illustrate} disabled={!loaded || quota === null || exhausted}>
          <Paintbrush aria-hidden="true" />
          {failed ? dict.retry : dict.illustrate}
        </Button>
      }
    >
      {/* El último intento falló: por qué, antes de ofrecer otro. */}
      {failed && !error && (
        <p role="alert" className="text-oxblood">
          {portrait.error_code === "content_rejected" ? dict.rejected : dict.failed}
        </p>
      )}
      {error && (
        <p role="alert" className="text-oxblood">
          {error}
        </p>
      )}
      {/* Lo que cuesta, antes del clic. */}
      <p className="min-h-[1lh] text-ink-medium">
        {quota &&
          (quota.remaining === null || quota.limit === null
            ? dict.fromSaved
            : exhausted
              ? fill(dict.noQuota, { limit: quota.limit, date: renews ?? "" })
              : `${fill(dict.cost, { remaining: quota.remaining, limit: quota.limit })} ${dict.fromSaved}`)}
      </p>
    </PortraitNote>
  );
}
