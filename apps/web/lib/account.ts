/**
 * La cuenta del usuario contra FastAPI (`GET /cuenta`): plan y cupo diario de planillas generadas. Solo servidor.
 */
import { read } from "./library";

/** Coincide con `AccountRead` de `apps/api/accounts/models.py`. */
export interface Account {
  user_id: string;
  email: string | null;
  plan: "free" | "pro";
  plan_expires_at: string | null;
  daily_limit: number;
  used_today: number;
  remaining_today: number;
  /** Cuándo vuelve a cero el contador (00:00 UTC del día siguiente). */
  resets_at: string;
}

export const getAccount = () => read<Account>("/cuenta");

/** Horas que faltan para `resets_at`, redondeadas para arriba (al menos 1). */
export function hoursUntil(iso: string, now = Date.now()): number {
  return Math.max(1, Math.ceil((Date.parse(iso) - now) / 3_600_000));
}
