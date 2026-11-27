import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { generar, leerCasillas, leerMapa, SALIDAS } from "../../scripts/gen.mjs";
import { CAMPOS, CAMPOS_POR_CLAVE, NOMBRE_ACCESIBLE } from "./campos.gen";

const RAIZ = resolve(__dirname, "../../../..");
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");

/** El python3 del sistema con pypdf; sin él se saltea la comparación de campos.py. */
const hayPypdf = (() => {
  try {
    execFileSync("python3", ["-I", "-c", "import pypdf"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe("campos generados", () => {
  test("son 410, con claves, pdfIds y nombres accesibles únicos", () => {
    expect(CAMPOS).toHaveLength(410);
    expect(new Set(CAMPOS.map((c) => c.key)).size).toBe(410);
    expect(new Set(CAMPOS.map((c) => c.pdfId)).size).toBe(410);
    expect(new Set(Object.values(NOMBRE_ACCESIBLE)).size).toBe(410);
    expect(Object.keys(CAMPOS_POR_CLAVE)).toHaveLength(410);
  });

  test("claves de tabla y formas", () => {
    expect(CAMPOS_POR_CLAVE["armas_y_trucos.3.dano_tipo"].label).toBe("Daño y tipo");
    const c = CAMPOS_POR_CLAVE["trucos_y_conjuros.12.concentracion"];
    expect(c.tipo).toBe("casilla");
    expect(c.forma).toBe("rombo");
    expect(NOMBRE_ACCESIBLE["armas_y_trucos.3.dano_tipo"]).toBe("Armas, fila 3, Daño y tipo");
  });

  test("regla de multilínea", () => {
    expect(CAMPOS_POR_CLAVE.equipo.multilinea).toBe(true);
    expect(CAMPOS_POR_CLAVE["armas_y_trucos.1.notas"].multilinea).toBe(false);
    expect(CAMPOS_POR_CLAVE["trucos_y_conjuros.1.notas"].multilinea).toBe(false);
    expect(CAMPOS_POR_CLAVE.nombre.multilinea).toBe(false);
  });

  test("regenerar da exactamente lo commiteado (ts y schema)", () => {
    const textos = generar(leerMapa(), null);
    expect(textos[SALIDAS.ts]).toBe(leer(SALIDAS.ts));
    expect(textos[SALIDAS.schema]).toBe(leer(SALIDAS.schema));
  });

  test.skipIf(!hayPypdf)("regenerar da exactamente lo commiteado (campos.py)", () => {
    const textos = generar(leerMapa(), leerCasillas());
    expect(textos[SALIDAS.py]).toBe(leer(SALIDAS.py));
    expect(textos[SALIDAS.pyInit]).toBe(leer(SALIDAS.pyInit));
  });
});
