/**
 * La cuenta del usuario contra FastAPI (`GET /cuenta`): plan, cupo diario de planillas generadas y cupo mensual de
 * retratos. Solo servidor.
 */
import { read } from "./library";

/** Coincide con `AccountRead` de `apps/api/accounts/models.py`. Los límites son `null` en el plan `root` (sin tope). */
export interface Account {
  user_id: string;
  email: string | null;
  plan: "free" | "pro" | "root";
  plan_expires_at: string | null;
  daily_limit: number | null;
  used_today: number;
  remaining_today: number | null;
  /** Cuándo vuelve a cero el contador (00:00 UTC del día siguiente). */
  resets_at: string;
  /** Retratos: cupo aparte, por mes calendario UTC. */
  monthly_portrait_limit: number | null;
  portraits_used: number;
  portraits_remaining: number | null;
  portraits_reset_at: string;
}

export const getAccount = () => read<Account>("/cuenta");

/** Horas que faltan para `resets_at`, redondeadas para arriba (al menos 1). */
export function hoursUntil(iso: string, now = Date.now()): number {
  return Math.max(1, Math.ceil((Date.parse(iso) - now) / 3_600_000));
}
