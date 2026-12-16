# `@repo/eslint-config`

Configuraciones compartidas de ESLint 10 (flat config) para el monorepo. No tiene build: cada config es un `.js` que
se importa por subruta. El detalle de las decisiones está en
[`docs/packages/tooling.md`](../../docs/packages/tooling.md#repoeslint-config).

## Qué exporta

| Subruta                              | Archivo             | Export                 | Qué arma                                                                                                                                                                                                                                                     | Lo usan                                   |
| ------------------------------------ | ------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `@repo/eslint-config/base`           | `base.js`           | `config`, `CODE_FILES` | Para `CODE_FILES`: `@eslint/js` y `typescript-eslint` recommended, `turbo/no-undeclared-env-vars` y `@typescript-eslint/no-unused-vars` que ignora lo que empieza con `_`. Después `eslint-config-prettier` y `only-warn`. Ignora `dist/**` y `**/*.gen.ts`. | `packages/rules`, `packages/i18n`         |
| `@repo/eslint-config/react-internal` | `react-internal.js` | `config`               | `base` + globals de navegador y service worker + `eslint-plugin-react-hooks` (`flat.recommended`)                                                                                                                                                            | `packages/ui`, `packages/character-sheet` |
| `@repo/eslint-config/next-js`        | `next.js`           | `nextJsConfig`         | `base` + los ignores de `eslint-config-next` (`.next/**`, `out/**`, `build/**`, `next-env.d.ts`) + globals + `@next/eslint-plugin-next` (`recommended` y `core-web-vitals`) + `react-hooks`                                                                  | `apps/web`                                |

`CODE_FILES` es `["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"]`.

## Cómo se usa

En el `package.json` de la app o el paquete, como devDependencies:

```json
{
  "scripts": { "lint": "eslint . --max-warnings 0" },
  "devDependencies": {
    "@repo/eslint-config": "workspace:*",
    "eslint": "10.16.0"
  }
}
```

Y un `eslint.config.mjs` de una línea que reexporta la variante (en `apps/web` se llama `eslint.config.js`; da igual,
porque todos los paquetes son `"type": "module"`):

```js
// Paquete sin React
import { config } from "@repo/eslint-config/base";
export default config;

// Paquete con React
import { config } from "@repo/eslint-config/react-internal";
export default config;

// App de Next
import { nextJsConfig } from "@repo/eslint-config/next-js";
export default nextJsConfig;
```

`pnpm lint` en la raíz corre el `lint` de cada paquete vía turbo.

## Decisiones

- **`files` explícito (`CODE_FILES`).** Sin `files`, ESLint 10 solo revisa `.js`, `.mjs` y `.cjs`: el TypeScript
  quedaba afuera y las reglas de hooks, de Next y de turbo nunca corrían sobre el código. Los bloques de
  `react-internal.js` y `next.js` no declaran `files`, así que se aplican a todo lo que ya entra por `CODE_FILES`. Si se
  suma otra extensión (`.vue`, `.astro`), hay que agregarla ahí.
- **Parser de `typescript-eslint`, sin información de tipos.** Reemplaza al de Babel con `preset-typescript`. Los
  tipos los revisa `check-types`; lintear con `projectService` sería más lento.
- **TypeScript 6.0.3 propio.** El repo usa TypeScript 7 (el compilador nativo), que no trae la API de JavaScript que
  necesita el parser, y `typescript-eslint` 8 pide `typescript <6.1`. Por eso este paquete tiene `typescript@6.0.3`
  como devDependency: el parser lo resuelve desde acá y el type-check de cada paquete sigue con TypeScript 7. Cuando
  `typescript-eslint` acepte TypeScript 7, se puede sacar.
- **Todo es advertencia, y ninguna se tolera.** `eslint-plugin-only-warn` baja las reglas a advertencia (en el editor
  nada se pinta de rojo mientras se escribe) y todos los scripts `lint` corren con `--max-warnings 0`, así que en la
  CI cualquier advertencia rompe igual.
- **Prettier formatea, ESLint no.** `eslint-config-prettier` va después de las reglas y apaga las de formato.
- **Variables de entorno declaradas en turbo.** `turbo/no-undeclared-env-vars` marca cada `process.env.X` que no esté
  en un `turbo.json` (lee el de la raíz y el de cada paquete). Por eso la raíz declara `globalEnv: ["NODE_ENV"]`
  (cambia el comportamiento de todas las apps, y un build con otro `NODE_ENV` no debe salir de la caché) y
  `apps/web/turbo.json` declara en `build.env` lo que lee el servidor de Next: `API_URL`, `GENERATOR`,
  `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET`. Además, en el modo estricto de turbo, una variable sin declarar no
  le llega a la tarea.
- **Lo generado no se lintea.** Los `*.gen.ts` se corrigen en su generador, no a mano.
