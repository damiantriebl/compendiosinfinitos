import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import onlyWarn from "eslint-plugin-only-warn";
import turboPlugin from "eslint-plugin-turbo";
import tseslint from "typescript-eslint";

/** Todo lo que es código: sin `files`, ESLint 10 solo revisa `.js`, `.mjs` y `.cjs`, y el TypeScript quedaba afuera. */
export const CODE_FILES = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"];

/**
 * Configuración compartida de ESLint para todo el repo.
 *
 * El parser es el de typescript-eslint, sin información de tipos (eso lo revisa `check-types`). Usa su propio
 * TypeScript 6.0 (devDependency de este paquete): el TypeScript 7 del repo es el compilador nativo y no trae la API de
 * JavaScript que el parser necesita.
 *
 * @type {import("eslint").Linter.Config[]}
 * */
export const config = defineConfig(
  // Lo que escribe un generador (`*.gen.ts`) no se lintea: se corrige en el generador.
  globalIgnores(["dist/**", "**/*.gen.ts"]),
  {
    files: CODE_FILES,
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: {
      turbo: turboPlugin,
    },
    rules: {
      "turbo/no-undeclared-env-vars": "warn",
      // Un `_` adelante marca a propósito lo que no se usa (argumentos posicionales, desestructurar para sacar algo).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  eslintConfigPrettier,
  {
    plugins: {
      onlyWarn,
    },
  },
);
