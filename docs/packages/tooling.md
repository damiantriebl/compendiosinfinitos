---
title: "Tooling del monorepo: turbo, pnpm, ESLint y TypeScript"
sidebar_label: Tooling
sidebar_position: 18
description: Cómo se orquestan lint, tipos, tests y build con Turborepo y pnpm, y qué configuran @repo/eslint-config y @repo/typescript-config.
---

Esta página junta lo que no es código de producto pero decide si un cambio pasa la CI: el workspace de pnpm, las
tareas de Turborepo (`turbo.json`), la configuración compartida de ESLint (`packages/eslint-config`) y la de
TypeScript (`packages/typescript-config`). La API en Python tiene su propio tooling (uv, pytest) y queda afuera del
grafo de turbo en la CI.

## Cómo se usa

Requisitos: **Node 24 o más** (`engines.node: ">=24"` en el `package.json` raíz) y **pnpm 11**
(`packageManager: "pnpm@11.25.0"`; con `corepack enable` se usa esa versión exacta).

| Comando | Qué corre |
|---|---|
| `pnpm lint` | `turbo run lint`: `eslint . --max-warnings 0` en cada paquete (en `apps/web`, `eslint --max-warnings 0`). |
| `pnpm check-types` | `turbo run check-types`: `tsc --noEmit` (en `apps/web`, `next typegen && tsc --noEmit`). |
| `pnpm test` | `turbo run test`: Vitest en `rules`, `i18n` y `character-sheet`, y `uv run pytest` en `apps/api`. |
| `pnpm build` | `turbo run build`: `next build` en `apps/web` y `docusaurus build` en `apps/docs`. |
| `pnpm dev` | `turbo run dev`: los `dev` de web, API y docs a la vez, con la interfaz `tui` de turbo. |
| `pnpm format` | `prettier --write "**/*.{ts,tsx,md}"` (no lo corre la CI). |
| `pnpm --filter <paquete> <script>` | Un script de un solo paquete, sin turbo. |

La CI (`.github/workflows/ci.yml`, job `web`) corre `pnpm exec turbo run lint check-types test build
--filter=!@repo/api` con Node 24; la API va en otro job con uv.

## El flujo paso a paso

```mermaid
flowchart TD
  CMD["pnpm test (raíz)"] --> TURBO["turbo run test"]
  TURBO --> WS["pnpm-workspace.yaml: apps/*, packages/*"]
  WS --> GRAPH["grafo de paquetes (dependencies workspace:*)"]
  GRAPH --> DEP["^check-types: tsc --noEmit en las dependencias"]
  DEP --> T1["test en @repo/i18n"]
  DEP --> T2["test en @repo/rules"]
  DEP --> T3["test en @repo/character-sheet"]
  TURBO --> CACHE{"¿hash igual a una corrida anterior?"}
  CACHE -->|"sí"| REPLAY["repite los logs de la caché"]
  CACHE -->|"no"| RUN["corre el script del paquete"]
```

1. El script raíz (`package.json`) llama a `turbo run <tarea>`.
2. turbo lee `pnpm-workspace.yaml` (`apps/*` y `packages/*`) y arma el grafo de paquetes con las dependencias
   `workspace:*` de cada `package.json`.
3. Para cada paquete que tiene ese script, mira `dependsOn` en `turbo.json`: `^tarea` significa "primero esta tarea
   en las dependencias del paquete". Un paquete sin el script (por ejemplo `@repo/ui` sin `test`) se saltea.
4. Calcula un hash con los archivos de entrada (`inputs`, por defecto todo lo versionado del paquete), el
   `package.json`, el lockfile y `turbo.json`. Si ya lo vio, repite los logs y restaura los `outputs`; si no, corre
   el script.

## `turbo.json`

Turborepo 2.11.13 (resuelto desde el `devDependency` `turbo: ^2.11.13` del `package.json` raíz).

| Tarea | Configuración | Efecto |
|---|---|---|
| `build` | `dependsOn: ["^build"]`, `inputs: ["$TURBO_DEFAULT$", ".env*"]`, `outputs: [".next/**", "!.next/cache/**", "!.next/dev/**"]` | Construye primero las dependencias que tengan `build` (hoy ningún paquete de `packages/` lo tiene). Un cambio en los `.env*` del paquete invalida la caché. Guarda `.next` sin la caché ni lo de `next dev`. |
| `lint` | `dependsOn: ["^lint"]` | Lintea primero las dependencias. |
| `check-types` | `dependsOn: ["^check-types"]` | Chequea tipos primero en las dependencias. |
| `test` | `dependsOn: ["^check-types"]`, `outputs: []` | Antes de testear un paquete, chequea los tipos de sus dependencias. No guarda archivos, solo logs. |
| `dev` | `cache: false`, `persistent: true` | Nunca se cachea; es un proceso largo, así que ninguna tarea puede depender de él. |

`"ui": "tui"` usa la interfaz interactiva de turbo (un panel por tarea) en vez de mezclar los logs.

`apps/docs/turbo.json` es una configuración de paquete (`extends: ["//"]`) que pisa `build` para Docusaurus:
`inputs: ["$TURBO_DEFAULT$", "$TURBO_ROOT$/docs/**"]` y `outputs: ["build/**"]`. Según la doc de turbo, los arrays
reemplazan a los de la raíz, no se suman.

:::note Variables de entorno
Según la doc instalada (`crafting-your-repository/using-environment-variables.mdx`), el modo por defecto es `strict`:
turbo filtra del entorno de cada tarea las variables que no están declaradas, salvo las que infiere por framework (en
Next, `NEXT_PUBLIC_*`), y las declaradas entran en el hash de la caché.

- La raíz declara `globalEnv: ["NODE_ENV"]`: cambia el comportamiento de todas las apps.
- `apps/web/turbo.json` (`extends: ["//"]`) declara en `build.env` lo que lee el servidor de Next: `API_URL`,
  `GENERATOR`, `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET`.

Las dos declaraciones las exige la regla `turbo/no-undeclared-env-vars`, que señala cada `process.env.X` que no está
en la config. Turbo no carga los `.env`: `.env*` en `inputs` solo cambia el hash; los lee Next.
:::

## pnpm workspaces

`pnpm-workspace.yaml` declara los paquetes (`apps/*`, `packages/*`) y la política de scripts de instalación de
pnpm 11, que pide decidir cada uno: `allowBuilds: { core-js: false }` (el script de `core-js`, que llega por
Docusaurus, solo imprime un aviso de donaciones).

Los paquetes internos se referencian con `workspace:*` y **no tienen paso de build**: exportan TypeScript
(`"exports": { ".": "./src/index.ts" }`) y lo transpila quien los usa. En `apps/web`, `transpilePackages` de
`next.config.js` lista `@repo/character-sheet`, `@repo/i18n`, `@repo/rules` y `@repo/ui`; en los tests, Vitest
transpila al vuelo. La doc de turbo los llama *Just-in-Time Packages*.

## `@repo/eslint-config`

Flat config de ESLint 10, en tres variantes que se importan por subruta:

| Export | Archivo | Qué arma | Lo usan |
|---|---|---|---|
| `./base` | `base.js` | Para `CODE_FILES` (`**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}`): `@eslint/js` y `typescript-eslint` recomendados (parser de TypeScript, sin información de tipos), `turbo/no-undeclared-env-vars` y `no-unused-vars` que ignora lo que empieza con `_`. Después `eslint-config-prettier` (apaga reglas de formato) y `only-warn`. Ignora `dist/**` y los `*.gen.ts`. | `packages/rules`, `packages/i18n` |
| `./react-internal` | `react-internal.js` | `base` + globals de navegador y service worker + `eslint-plugin-react-hooks` (`flat.recommended`). | `packages/character-sheet`, `packages/ui` |
| `./next-js` | `next.js` | `base` + los ignores de `eslint-config-next` (`.next/**`, `out/**`, `build/**`, `next-env.d.ts`) + globals + `@next/eslint-plugin-next` (`recommended` y `core-web-vitals`) + `react-hooks`. | `apps/web` |

Cada paquete tiene un `eslint.config.mjs` (en la web, `eslint.config.js`) de una línea que reexporta la variante.
`README.md` describe las tres variantes, quién las usa y qué arma `base.js`.

### `only-warn` + `--max-warnings 0`

- **Por qué:** `eslint-plugin-only-warn` baja todas las reglas a advertencia, así en el editor nada se pinta como
  error mientras se escribe. Todos los scripts `lint` corren con `--max-warnings 0`, así que en la CI cualquier
  advertencia rompe igual. Es la configuración que trae la plantilla de `create-turbo` (commit `46e3c9c`).
- **Qué se descartó:** reglas en `error`, que en la CI dan lo mismo y en el editor molestan más.
- **Consecuencia o costo:** no hay forma de tener una advertencia "tolerada": o se arregla o se desactiva la regla.

### `files` explícito y `typescript-eslint` con TypeScript 6.0 propio

Hasta el 2026-12-14 el lint no revisaba ningún `.ts` ni `.tsx`. Ninguna variante declaraba `files`, y ESLint 10 en
flat config, sin `files`, solo toma `**/*.js`, `**/*.mjs` y `**/*.cjs`. En `packages/rules` lintaba 1 archivo (su
propia config) y en `apps/web` 3, todos de configuración. Las reglas de React hooks, las de Next y
`turbo/no-undeclared-env-vars` nunca habían corrido sobre el código. El parser de Babel con `preset-typescript` estaba
configurado, pero no se aplicaba a nada.

- **Por qué:** `base.js` exporta `CODE_FILES` y lo usa como `files` del bloque con las reglas. Los bloques de
  `next.js` y `react-internal.js` no declaran `files`, así que se aplican a todo lo que ya entra por `CODE_FILES`.
  Ahora se lintan 20 archivos en `rules`, 62 en `character-sheet` y 116 en la web.
- **Por qué un TypeScript aparte:** el repo usa TypeScript 7, el compilador nativo, que no trae la API de JavaScript
  (`ts.createSourceFile` no existe) que necesita el parser de `typescript-eslint` (pide `typescript <6.1`). Por eso
  `@repo/eslint-config` tiene `typescript@6.0.3` como devDependency propia: el parser lo resuelve desde ahí, y el
  type-check sigue con el TypeScript 7 de cada paquete. El lint no usa información de tipos: los tipos los revisa
  `check-types`.
- **Qué se descartó:** seguir con Babel, que parsea TypeScript pero no trae las reglas que entienden tipos (las
  versiones TS de `no-unused-vars` y `no-undef`), y lintear con información de tipos (`projectService`), que es más
  lento y también necesita la API de TypeScript.
- **Qué apareció al activarlo:** 28 avisos.
  - 23 eran variables de entorno sin declarar en turbo (ver la nota de arriba).
  - 4 eran `react-hooks/refs`: el panel del Catálogo, la Forja y el editor de Clase recibían `anchor={ref.current}`,
    leído durante el render. Ahora reciben la ref (`RefObject`) y leen `.current` en el manejador de «clic afuera».
  - 1 era un escape de más en una regex de `number-format.ts`.
- **Consecuencia o costo:** cuando `typescript-eslint` acepte TypeScript 7, se puede sacar el `typescript@6.0.3` de
  este paquete. Si se suma un paquete con otra extensión (`.vue`, `.astro`), hay que agregarla a `CODE_FILES`.

## `@repo/typescript-config`

Tres `tsconfig` para extender. El paquete no tiene código ni scripts (`package.json` solo con nombre y
`publishConfig`).

| Archivo | Extiende | Opciones |
|---|---|---|
| `base.json` | — | `strict`, `noUncheckedIndexedAccess`, `isolatedModules`, `moduleDetection: "force"`, `module`/`moduleResolution: "NodeNext"`, `target: "ES2022"`, `lib: ["es2022", "DOM", "DOM.Iterable"]`, `resolveJsonModule`, `esModuleInterop`, `skipLibCheck`, `declaration` y `declarationMap`, `incremental: false`. |
| `react-library.json` | `base.json` | `jsx: "react-jsx"`. |
| `nextjs.json` | `base.json` | Plugin `next`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `allowJs`, `jsx: "preserve"`, `noEmit`. |

Quién extiende qué, y qué pisa:

| Paquete | Extiende | Pisa |
|---|---|---|
| `apps/web` | `nextjs.json` | `strictNullChecks` (redundante con `strict`); incluye `.next/types/**/*.ts` (los genera `next typegen`). |
| `packages/character-sheet` | `react-library.json` | `module: "ESNext"`, `moduleResolution: "Bundler"`, `noEmit`; incluye `src`, `scripts` y `vitest.config.ts`. |
| `packages/ui` | `react-library.json` | `strictNullChecks`, `outDir: "dist"` (sin efecto: `check-types` es `tsc --noEmit`). |
| `packages/rules`, `packages/i18n` | `base.json` | `module: "ESNext"`, `moduleResolution: "Bundler"`, `noEmit`, `strictNullChecks`, `noUncheckedIndexedAccess`. |

TypeScript es la 7.0.2 en todo el monorepo.

## Por qué así

### `test` depende de `^check-types`, no de `^build`

- **Por qué:** ningún paquete interno tiene `build`; se consumen como fuente. Esperar el `build` de las dependencias
  no haría nada, mientras que chequear sus tipos antes sí atrapa una dependencia rota antes de correr los tests del
  paquete que la usa. Lo agregó `1f069cb` junto con la tarea `test` y el script raíz `pnpm test`.
- **Qué se descartó:** `dependsOn: ["^build"]`, como en `build`, que con paquetes sin build no espera nada.
- **Consecuencia o costo:** `pnpm test` en un paquete hoja también corre `check-types` de sus dependencias.

### Paquetes sin build

- **Por qué:** sin paso de compilación no hay `dist` que se desincronice del código ni `tsc --watch` en desarrollo:
  Next y Vitest transpilan los paquetes como si fueran parte de la app.
- **Qué se descartó:** paquetes compilados con su propio `build`.
- **Consecuencia o costo:** turbo no puede cachear un build de esos paquetes (lo dice su doc), y cada consumidor tiene
  que saber transpilarlos: si una app nueva no los agrega a `transpilePackages`, falla al importar TypeScript.

### La API fuera del grafo en la CI

- **Por qué:** `apps/api` es un paquete de pnpm (`@repo/api`) para que `pnpm --filter @repo/api dev` y `pnpm test`
  funcionen en local, pero su tooling es Python. La CI lo excluye con `--filter=!@repo/api` y lo corre en un job con
  uv. El commit `1f069cb` cuenta además que Vercel detectaba turbo en la API y reemplazaba la instalación por
  `pnpm install` + `turbo run build`, así que la función salía sin FastAPI; se resolvió con comandos explícitos en
  `vercel.json`.
- **Qué se descartó:** que el job de Node instale uv.
- **Consecuencia o costo:** el job `web` no tiene `pypdf`, así que la comparación de `fields.py` de la hoja corre ahí
  solo si el `python3` del runner lo trae (ver [Tests de la hoja](./character-sheet-testing.md)).

## Qué se hizo

- `46e3c9c` plantilla de `create-turbo`: `eslint-config`, `typescript-config` y `turbo.json`.
- `1f069cb` CI/CD: tarea `test`, script raíz `pnpm test`, se borra el `apps/docs` de la plantilla.
- `26aaf53` vuelve `apps/docs`, ahora con Docusaurus, y su `turbo.json` de paquete.
- `92406ea` actualización agrupada de dependencias (Dependabot).

## Trampas

- **Una extensión fuera de `CODE_FILES`** no se lintea (ver arriba): ESLint la saltea sin avisar.
- **Una variable de entorno nueva** que la app lee en `build` tiene que sumarse a `build.env` de `apps/web/turbo.json`
  (o a `globalEnv` si vale para todas): en modo estricto turbo no se la pasa a la tarea, no entra en el hash de la
  caché y `turbo/no-undeclared-env-vars` deja un aviso que rompe el lint.
- **`apps/docs/turbo.json` reemplaza los arrays.** Si se agrega algo a `inputs` u `outputs` de `build` en la raíz,
  Docusaurus no lo hereda.
- **`pnpm --filter <paquete> test` no pasa por turbo**: no corre `^check-types` antes ni usa la caché.
- **`generate:component` de `@repo/ui`** (`turbo gen react-component`) no tiene generador: no existe
  `packages/ui/turbo/generators/`.

## Archivos

| Archivo | Rol |
|---|---|
| `package.json` (raíz) | Scripts que delegan en turbo, `packageManager`, `engines`, `prettier`, `turbo` y `typescript`. |
| `pnpm-workspace.yaml` | Paquetes del workspace y `allowBuilds`. |
| `turbo.json` | Tareas y su grafo. |
| `apps/docs/turbo.json` | `build` de Docusaurus con el contenido de `docs/` como entrada. |
| `apps/web/turbo.json` | `build.env`: las variables del servidor de Next que turbo le pasa al build. |
| `packages/eslint-config/base.js`, `react-internal.js`, `next.js` | Las tres variantes de ESLint. |
| `packages/eslint-config/package.json`, `README.md` | Exports por subruta y plugins (con `typescript@6.0.3` para el parser); README con las tres variantes. |
| `packages/typescript-config/base.json`, `react-library.json`, `nextjs.json` | Los tres `tsconfig` base. |
| `packages/typescript-config/package.json` | Solo el nombre del paquete. |
| `<paquete>/eslint.config.mjs`, `<paquete>/tsconfig.json` | Eligen la variante y pisan lo que haga falta. |
