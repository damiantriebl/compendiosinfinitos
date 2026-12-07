/**
 * El generador falso (`mock.ts`) contado como lo cuenta la API: etapas, instantáneas que crecen y al final `done`.
 * Lo usa la ruta de generación con `GENERATOR=mock`, así Playwright y el desarrollo ven la hoja llenarse sin gastar
 * cupo ni llamar al modelo.
 */
import type { CharacterPayload } from "@repo/rules";
import type { CharacterRequest, GenerationWireEvent } from "./contract";
import { generateCharacterMock } from "./mock";

/**
 * El orden en que escribe el modelo (`LLM_ORDER` en `apps/api/agents/character.py`); el resto va después. El tesoro
 * va con el nivel: la API lo tira apenas lo conoce.
 */
const WRITE_ORDER = ["name", "species", "cls", "sub", "lvl", "items", "potions", "scrolls", "bg", "abilities"];
/** Texto que el modelo escribe de a poco (`LIVE_TEXT` en la API). */
const LIVE_TEXT = new Set(["name", "look", "story", "chronicle"]);
/** Pedazos en los que se corta cada texto: alcanza para verlo crecer. */
const TEXT_STEPS = 4;
const THINKING_MS = 400;
const STEP_MS = 60;
const CHOOSING_MS = 300;

/** Un evento con el formato de `text/event-stream`. */
export function sseEvent({ event, data }: GenerationWireEvent): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function mockGenerationStream(request: CharacterRequest): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let cancelled = false;
  return new ReadableStream({
    async start(controller) {
      const send = (event: GenerationWireEvent) => {
        if (!cancelled) controller.enqueue(encoder.encode(sseEvent(event)));
      };
      const character = generateCharacterMock(request);
      const payload = character.payload as unknown as Record<string, unknown>;
      const keys = [...WRITE_ORDER.filter((key) => key in payload), ...Object.keys(payload).filter((key) => !WRITE_ORDER.includes(key))];

      send({ event: "stage", data: { stage: "thinking" } });
      await sleep(THINKING_MS);
      send({ event: "stage", data: { stage: "writing" } });

      const snapshot: Record<string, unknown> = { v: 1 };
      for (const key of keys) {
        if (cancelled) return;
        const value = payload[key];
        if (LIVE_TEXT.has(key) && typeof value === "string") {
          const size = Math.ceil(value.length / TEXT_STEPS);
          for (let end = size; end < value.length; end += size) {
            snapshot[key] = value.slice(0, end);
            send({ event: "partial", data: { payload: { ...snapshot } as Partial<CharacterPayload> } });
            await sleep(STEP_MS);
          }
        }
        snapshot[key] = value;
        send({ event: "partial", data: { payload: { ...snapshot } as Partial<CharacterPayload> } });
        await sleep(STEP_MS);
      }

      if (payload.cls !== "civilian") {
        send({ event: "stage", data: { stage: "choosing" } });
        await sleep(CHOOSING_MS);
      }
      send({ event: "done", data: character });
      if (!cancelled) controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });
}
