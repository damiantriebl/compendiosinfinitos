"use client";

import { HTML_LANG, translate, type Locale } from "@repo/i18n";
import { Button } from "@repo/ui/components/button";
import { Paintbrush } from "lucide-react";
import { useEffect, useState } from "react";
import {
  isDrawing,
  portraitPath,
  portraitStatusPath,
  portraitUrl,
  type Portrait,
  type PortraitQuota,
  type PortraitState,
} from "../../../lib/portraits";
import { fill } from "../_compendium/fill";
import { PortraitFigure } from "../_compendium/portrait-figure";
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
  /** Para el texto alternativo de la imagen. */
  name?: string;
  locale: Locale;
  dict: Dictionary["characters"]["portrait"];
  /** El nombre del sitio: la marca de agua de la lámina impresa. */
  watermark: string;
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
 * El retrato de un personaje guardado: el botón «Ilustrar personaje» (con lo que cuesta y lo que queda del cupo), el
 * aviso mientras se dibuja y la lámina cuando está. Es opcional y se dibuja una sola vez.
 *
 * El progreso vive en la API, no acá: cerrar la pestaña, recargar o abrir la ficha en otra pestaña encuentra la misma
 * generación. Este componente solo pregunta cómo va.
 */
export function CharacterPortrait({ characterId, initial, name, locale, dict, watermark }: CharacterPortraitProps) {
  const [portrait, setPortrait] = useState<Portrait | null>(initial ?? null);
  const [quota, setQuota] = useState<PortraitQuota | null>(null);
  // Ya se sabe cómo está el retrato (lo trajo la página o respondió la API): hasta entonces no se ofrece el botón.
  const [loaded, setLoaded] = useState(initial?.status === "ready");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawing = starting || isDrawing(portrait);

  // Al montar: el cupo (hay que mostrarlo antes del clic) y el estado, que pudo cambiar desde que se armó la página.
  // Con la lámina lista no hay nada que preguntar.
  useEffect(() => {
    if (initial?.status === "ready") return;
    const controller = new AbortController();
    void readState(characterId, controller.signal).then((state) => {
      if (controller.signal.aborted) return;
      if (state) {
        setPortrait(state.portrait);
        setQuota(state.quota);
      } else {
        setError(translate(API_DOWN, locale));
      }
      setLoaded(true);
    });
    return () => controller.abort();
  }, [characterId, initial?.status, locale]);

  // Mientras se dibuja, se pregunta cada tanto. Cada consulta hace avanzar la generación en la API. Con la pestaña
  // oculta no se pregunta: al volver se retoma enseguida.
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
      if (state) {
        setPortrait(state.portrait);
        setQuota(state.quota);
      }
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
        setPortrait(body.portrait ?? null);
        setQuota(body.quota);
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
      if (state) {
        setPortrait(state.portrait);
        setQuota(state.quota);
      }
      if (!isDrawing(state?.portrait) && state?.portrait?.status !== "ready") setError(failure);
    }
    setStarting(false);
  }

  if (portrait?.status === "ready") {
    return (
      <section aria-label={dict.title} className="ci-container pb-8">
        <PortraitFigure
          src={portraitUrl(characterId, portrait.version)}
          alt={name ? fill(dict.alt, { name }) : dict.title}
          watermark={watermark}
        />
      </section>
    );
  }

  const failed = portrait?.status === "failed";
  const exhausted = quota !== null && quota.remaining <= 0;
  const renews =
    quota && new Intl.DateTimeFormat(HTML_LANG[locale], { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(quota.resets_at));

  return (
    // Al imprimir la ficha, un botón no pinta nada.
    <section aria-label={dict.title} className="ci-container flex flex-col items-start gap-2 pb-8 print:hidden">
      <p className="typed-label m-0 text-ink-soft">{dict.title}</p>
      {drawing ? (
        <p role="status" className="m-0 max-w-[60ch] text-[17px]">
          {dict.drawing}
        </p>
      ) : (
        <>
          {/* El último intento falló: por qué, antes de ofrecer otro. */}
          {failed && !error && (
            <p role="alert" className="m-0 max-w-[60ch] text-oxblood">
              {portrait.error_code === "content_rejected" ? dict.rejected : dict.failed}
            </p>
          )}
          {error && (
            <p role="alert" className="m-0 max-w-[60ch] text-oxblood">
              {error}
            </p>
          )}
          <Button variant="outline" onClick={illustrate} disabled={!loaded || quota === null || exhausted}>
            <Paintbrush aria-hidden="true" />
            {failed ? dict.retry : dict.illustrate}
          </Button>
          {/* Lo que cuesta, antes del clic. */}
          {quota && (
            <p className="m-0 max-w-[60ch] text-ink-soft">
              {exhausted
                ? fill(dict.noQuota, { limit: quota.limit, date: renews ?? "" })
                : `${fill(dict.cost, { remaining: quota.remaining, limit: quota.limit })} ${dict.fromSaved}`}
            </p>
          )}
        </>
      )}
    </section>
  );
}
