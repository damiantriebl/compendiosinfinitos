import {
  ALINEAMIENTOS, ATRIBUTOS, LISTA_PERICIAS, NOMBRES_ATRIBUTO, PERICIAS, TAMANOS,
  type Alineamiento, type Atributo, type Pericia, type Tamano,
} from "./tablas";

export class ErrorFicha extends Error {
  override name = "ErrorFicha";
}

/** Sin tildes, minúsculas, solo letras/números/barra: "Juego de Manos" → "juegodemanos". */
export const normalizarClave = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9/]/g, "");

export const conSigno = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

const POR_ATRIBUTO = new Map<string, Atributo>(
  ATRIBUTOS.flatMap((a) => [[normalizarClave(a), a], [normalizarClave(NOMBRES_ATRIBUTO[a]), a]] as const),
);
const POR_PERICIA = new Map<string, Pericia>(
  LISTA_PERICIAS.flatMap((p) => [[normalizarClave(p), p], [normalizarClave(PERICIAS[p].nombre), p]] as const),
);

/** Acepta un objeto o un string JSON (lo que devuelva el modelo o el fetch). */
export function objeto(raw: unknown): Record<string, unknown> {
  let valor = raw;
  if (typeof valor === "string") {
    try { valor = JSON.parse(valor); } catch { throw new ErrorFicha("El JSON de la ficha no es válido."); }
  }
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw new ErrorFicha("Se esperaba un objeto.");
  return valor as Record<string, unknown>;
}

export function texto(raw: unknown, max = 2000): string | undefined {
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().slice(0, max);
  return t || undefined;
}

/** Lista de strings: acepta array, "a, b; c" o un valor suelto. Sin vacíos ni duplicados. */
export function lista(raw: unknown): string[] {
  if (raw == null) return [];
  const crudo = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[,;\n]/) : [raw];
  const limpio = crudo
    .filter((x): x is string | number => typeof x === "string" || typeof x === "number")
    .map((x) => String(x).trim())
    .filter(Boolean);
  return [...new Set(limpio)];
}

export function entero(raw: unknown, min: number, max: number, porDefecto: number, campo: string, avisos: string[]): number {
  if (raw == null || raw === "") return porDefecto;
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) {
    avisos.push(`${campo}: «${String(raw)}» no es un número; queda en ${porDefecto}.`);
    return porDefecto;
  }
  const acotado = Math.min(max, Math.max(min, n));
  if (acotado !== n) avisos.push(`${campo}: ${n} fuera de rango; queda en ${acotado}.`);
  return acotado;
}

/** Busca una clave de tabla sin importar tildes ni mayúsculas ("paladin" → "Paladín"). */
export function buscarEn<K extends string>(tabla: Record<K, unknown>, raw: unknown): K | undefined {
  if (typeof raw !== "string") return undefined;
  const buscada = normalizarClave(raw);
  return (Object.keys(tabla) as K[]).find((k) => normalizarClave(k) === buscada);
}

/** Atributos: { FUE: 10, … } (acepta "fuerza", "Fue") o un array de 6 en orden FUE…CAR. Obligatorios, 1–30. */
export function leerAtributos(raw: unknown, avisos: string[]): Record<Atributo, number> {
  const valores: Partial<Record<Atributo, number>> = {};
  if (Array.isArray(raw)) {
    if (raw.length !== 6) throw new ErrorFicha("atr: se esperaban 6 valores.");
    ATRIBUTOS.forEach((a, i) => (valores[a] = Number(raw[i])));
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      const a = POR_ATRIBUTO.get(normalizarClave(k));
      if (a) valores[a] = Number(v);
      else avisos.push(`atr: atributo desconocido «${k}».`);
    }
  }
  const faltan = ATRIBUTOS.filter((a) => !Number.isFinite(valores[a]));
  if (faltan.length) throw new ErrorFicha(`atr: faltan ${faltan.join(", ")}.`);
  const salida = {} as Record<Atributo, number>;
  for (const a of ATRIBUTOS) salida[a] = entero(valores[a], 1, 30, 10, `atr.${a}`, avisos);
  return salida;
}

/** Pericias por acrónimo o nombre ("PER", "percepcion", "Percepción"). Ignora y avisa las desconocidas. */
export function leerPericias(raw: unknown, campo: string, avisos: string[]): Pericia[] {
  const salida = new Set<Pericia>();
  for (const item of lista(raw)) {
    const p = POR_PERICIA.get(normalizarClave(item));
    if (p) salida.add(p);
    else avisos.push(`${campo}: pericia desconocida «${item}».`);
  }
  return [...salida];
}

export function leerListaAtributos(raw: unknown, campo: string, avisos: string[]): Atributo[] {
  const salida = new Set<Atributo>();
  for (const item of lista(raw)) {
    const a = POR_ATRIBUTO.get(normalizarClave(item));
    if (a) salida.add(a);
    else avisos.push(`${campo}: atributo desconocido «${item}».`);
  }
  return [...salida];
}

/** "2d6" → { cantidad: 2, caras: 6 }. */
export function leerDados(raw: unknown): { cantidad: number; caras: number } | undefined {
  if (typeof raw !== "string") return undefined;
  const m = /^\s*(\d{1,2})\s*d\s*(\d{1,3})\s*$/i.exec(raw);
  return m ? { cantidad: Number(m[1]), caras: Number(m[2]) } : undefined;
}

/** Promedio de una tirada, redondeado hacia abajo como en los bloques oficiales. */
export const promedio = (cantidad: number, caras: number, mod = 0) => Math.floor((cantidad * (caras + 1)) / 2) + mod;

/** Alineamiento por acrónimo ("LN") o nombre ("legal neutral"). */
export function leerAlineamiento(raw: unknown): Alineamiento | undefined {
  if (typeof raw !== "string") return undefined;
  const acr = raw.trim().toUpperCase();
  if (acr in ALINEAMIENTOS) return acr as Alineamiento;
  const n = normalizarClave(raw);
  return (Object.keys(ALINEAMIENTOS) as Alineamiento[]).find((k) => normalizarClave(ALINEAMIENTOS[k]) === n);
}

/** Tamaño por acrónimo ("G") o nombre ("Grande"). */
export function leerTamano(raw: unknown): Tamano | undefined {
  if (typeof raw !== "string") return undefined;
  const acr = raw.trim().toUpperCase();
  if (acr in TAMANOS) return acr as Tamano;
  const n = normalizarClave(raw);
  return (Object.keys(TAMANOS) as Tamano[]).find((k) => normalizarClave(TAMANOS[k].nombre) === n);
}
