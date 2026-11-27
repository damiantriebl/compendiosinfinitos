/**
 * Cómo correr Python con pypdf para leer el PDF de la hoja.
 *
 * pypdf es dependencia de desarrollo de `apps/api` (lo maneja uv): `uv run --project apps/api python`
 * usa ese entorno, y lo crea o sincroniza si hace falta. Si uv no está instalado, se usa el python3 del
 * sistema, que tiene que tener pypdf instalado a mano.
 */
/* global process */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const API_DIR = resolve(import.meta.dirname, "../../../apps/api");

const hasUv = (() => {
  try {
    execFileSync("uv", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

/** Ejecuta `python -I <args>` y devuelve la salida estándar. `-I` aísla del entorno del usuario. */
export function runPython(args, options = {}) {
  const [command, prefix] = hasUv
    ? ["uv", ["run", "--quiet", "--project", API_DIR, "python"]]
    : ["python3", []];
  return execFileSync(command, [...prefix, "-I", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 16 * 1024 * 1024,
    env: process.env,
    ...options,
  });
}

/** Si hay un Python con pypdf disponible (por uv o por el sistema). */
export function hasPypdf() {
  try {
    runPython(["-c", "import pypdf"]);
    return true;
  } catch {
    return false;
  }
}
