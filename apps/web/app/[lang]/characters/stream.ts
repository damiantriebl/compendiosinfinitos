/**
 * Cliente de `POST /api/characters/generate`: lee el stream SSE y lo devuelve como eventos tipados.
 *
 * Siempre termina con `done` o `error`, salvo que se corte con la señal (el componente se desmontó): ahí termina sin
 * nada más. Si la conexión se corta a mitad de camino, avisa `error` con el mensaje de API caída.
 */
import { translate, type Locale } from "@repo/i18n";
import { API_DOWN, GENERATION_FAILED } from "./api-errors";
import type { GenerationEvent, GenerationWireEvent } from "./contract";

export async function* streamCharacter(
  data: Record<string, unknown>,
  locale: Locale,
  signal?: AbortSignal,
): AsyncGenerator<GenerationEvent> {
  const apiDown: GenerationEvent = { type: "error", error: translate(API_DOWN, locale) };
  let res: Response;
  try {
    res = await fetch("/api/characters/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data, locale }),
      signal,
    });
  } catch {
    if (!signal?.aborted) yield apiDown;
    return;
  }
  if (!res.ok || !res.body) {
    // Antes de empezar el stream, la ruta responde `{ error }` con el mensaje ya traducido.
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    yield typeof body?.error === "string" ? { type: "error", error: body.error, status: res.status } : apiDown;
    return;
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value.replaceAll("\r\n", "\n");
      // Un evento termina con una línea vacía; lo que queda después es el principio del siguiente.
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        const event = parseEvent(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (!event) continue;
        const read = readEvent(event, locale);
        yield read;
        if (read.type === "done" || read.type === "error") return;
      }
    }
  } catch {
    // La conexión se cortó (o la cortamos): se avisa solo si no fue a propósito.
  } finally {
    reader.releaseLock();
  }
  if (!signal?.aborted) yield apiDown;
}

const WIRE_EVENTS = new Set<string>(["stage", "partial", "done", "error"] satisfies GenerationWireEvent["event"][]);

/**
 * Un bloque `event: …` / `data: …` del stream. `null` si no se entiende: un comentario de keep-alive o un evento que
 * esta versión de la web no conoce.
 */
function parseEvent(block: string): GenerationWireEvent | null {
  let event = "";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (!WIRE_EVENTS.has(event) || !data.length) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) } as GenerationWireEvent;
  } catch {
    return null;
  }
}

function readEvent(wire: GenerationWireEvent, locale: Locale): GenerationEvent {
  switch (wire.event) {
    case "stage":
      return { type: "stage", stage: wire.data.stage };
    case "partial":
      return { type: "partial", payload: wire.data.payload };
    case "done":
      return { type: "done", character: wire.data };
    case "error":
      // El mensaje de la API es para el log (y está en español): al usuario, el de la web en su idioma.
      return { type: "error", error: translate(GENERATION_FAILED, locale) };
  }
}
