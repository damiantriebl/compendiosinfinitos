/**
 * Retratos de personajes: los tipos de lo que responde FastAPI (`apps/api/portraits/models.py`) y las URLs de este
 * sitio que sirven la imagen. No importa nada del servidor: lo usan también los componentes de cliente.
 */

/** `pending` y `processing` son "se está dibujando"; `failed` deja pedirlo de nuevo. */
export type PortraitStatus = "pending" | "processing" | "ready" | "failed";

export interface Portrait {
  status: PortraitStatus;
  /** Sube con cada intento: va en la URL de la imagen, así el navegador puede cachearla para siempre. */
  version: number;
  /** Por qué falló (`content_rejected`, `generation_failed`, …); null si no falló. */
  error_code: string | null;
}

/** Cupo mensual de retratos de la cuenta. `limit` y `remaining` son `null` sin tope (plan `root`). */
export interface PortraitQuota {
  limit: number | null;
  used: number;
  remaining: number | null;
  /** Día 1 del mes siguiente, 00:00 UTC. */
  resets_at: string;
}

/** `POST /personajes/{id}/retrato` y `GET /personajes/{id}/retrato/estado`. `portrait` es null si nunca se pidió. */
export interface PortraitState {
  portrait: Portrait | null;
  quota: PortraitQuota;
}

export const isDrawing = (portrait: Portrait | null | undefined): boolean =>
  portrait?.status === "pending" || portrait?.status === "processing";

/** `GET`: la imagen, para su dueño. `POST`: pedir el retrato. Pide sesión. */
export const portraitPath = (characterId: string): string => `/api/characters/${encodeURIComponent(characterId)}/portrait`;

/** La imagen para su dueño, con la versión en la URL. */
export const portraitUrl = (characterId: string, version: number): string => `${portraitPath(characterId)}?v=${version}`;

/** La cabeza recortada de la lámina, en un cuadrado chico: la miniatura de la biblioteca. Para su dueño. */
export const portraitBustUrl = (characterId: string, version: number): string => `${portraitPath(characterId)}/bust?v=${version}`;

/** Cómo va el retrato y cuánto cupo queda (`PortraitState`). */
export const portraitStatusPath = (characterId: string): string => `${portraitPath(characterId)}/status`;

/** La imagen para quien tiene el link compartido. Deja de responder cuando se deja de compartir. */
export const sharedPortraitUrl = (token: string): string => `/api/shared/${encodeURIComponent(token)}/portrait`;

/** Proporción de la lámina (2:3) y su tamaño real, para reservar el lugar antes de que cargue. */
export const PORTRAIT_SIZE = { width: 832, height: 1248 } as const;
