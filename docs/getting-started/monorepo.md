---
title: Estructura del monorepo
sidebar_label: Monorepo
sidebar_position: 4
description: Carpetas, workspaces de pnpm, dependencias entre paquetes, tareas de turbo.json y convenciones de idioma.
---

El repo es un monorepo de **Turborepo 2** con **pnpm 11**. Tiene tres apps (`apps/web` en TypeScript, `apps/api` en
Python y `apps/docs`, el sitio de Docusaurus que sirve esta documentación) y seis paquetes internos en `packages/`.

## Árbol de carpetas

Primer y segundo nivel de lo que está versionado (sin `node_modules`, `.venv`, `.next` ni `.turbo`).

```text
compendiosinfinitos/
├── .github/
│   ├── workflows/              ci.yml, neon-preview.yml, migrate-production.yml
│   ├── dependabot.yml          Actualizaciones semanales agrupadas (npm, uv) y mensuales (actions)
│   └── pull_request_template.md
├── apps/
│   ├── web/                    Next.js 16 (workspace "web")
│   │   ├── app/                [lang]/ (todas las páginas) y api/ (route handlers: proxy de Neon Auth,
│   │   │                       generar por SSE y los retratos)
│   │   ├── lib/                api.ts (apiFetch), auth/ (server.ts, client.ts), library.ts, cards.ts, forge.ts,
│   │   │                       portraits.ts y otros helpers del servidor
│   │   ├── e2e/                Tests de Playwright
│   │   ├── public/             Logo e íconos
│   │   ├── proxy.ts            Idioma y rutas traducidas
│   │   ├── next.config.js      transpilePackages de los paquetes internos
│   │   ├── playwright.config.ts
│   │   └── package.json, tsconfig.json, eslint.config.js, postcss.config.mjs, components.json
│   ├── api/                    FastAPI (workspace "@repo/api")
│   │   ├── app.py              La app: registra los routers y /health
│   │   ├── settings.py         Variables de entorno (pydantic-settings)
│   │   ├── db.py               engine y SessionDep
│   │   ├── payloads.py         Validación contra schemas/*.schema.json
│   │   ├── embedder.py         El embedder común de OpenAI (vectores de 1536 dimensiones)
│   │   ├── observability.py    Trazas en LangSmith (apagadas salvo LANGSMITH_TRACING + clave)
│   │   ├── studio.py           Los grafos character y portrait para LangGraph Studio
│   │   ├── langgraph.json      Config de `langgraph dev` (apunta a studio.py)
│   │   ├── auth/               Verificación del JWT de Neon Auth (TokenVerifier, CurrentUser)
│   │   ├── accounts/           accounts, generation_usage, cupo diario, GET /cuenta
│   │   ├── agents/             Pipeline de generación: POST /personajes/generar (personaje, conjuros y dotes,
│   │   │                       dados, botín, snapshots parciales)
│   │   ├── characters/         Tabla characters, CRUD /personajes, compartir, publicar, personajes parecidos
│   │   ├── catalog/            Conjuros, dotes, Herbolario y Forja (/conjuros, /dotes, /herbolario, /forja),
│   │   │                       cartas de usuario, favoritos, el seed y los vectores de conjuros
│   │   ├── library/            GET /biblioteca y GET /compartidos/{token}
│   │   ├── portraits/          Retratos: grafo de LangGraph, proveedores (Gemini, MAI, mock), cupo mensual
│   │   │                       y almacenamiento (disco o Vercel Blob)
│   │   ├── character_sheet/    fields.py (generado desde @repo/character-sheet)
│   │   ├── schemas/            character.schema.json, monster.schema.json y loot-tables.json (generados desde
│   │   │                       @repo/rules)
│   │   ├── migrations/         env.py y versions/ de Alembic
│   │   ├── seeds/              spells.json, feats.json, herbs.json y forge.json
│   │   ├── scripts/            rehearse_migration.py, seed.py, embed.py y srd/ (pipeline PDF de la SRD → seeds)
│   │   ├── assets/             hoja-dnd-2024.pdf
│   │   ├── tests/              pytest
│   │   └── pyproject.toml, uv.lock, alembic.ini, vercel.json, package.json, .env.example
│   └── docs/                   Docusaurus (workspace "docs"): sirve la carpeta docs/ de la raíz
├── packages/
│   ├── rules/                  @repo/rules: motor de reglas y esquema del payload (src/)
│   ├── character-sheet/        @repo/character-sheet: la hoja (src/, source/ con el mapa, scripts/ de codegen)
│   ├── i18n/                   @repo/i18n: idiomas, translate, rutas traducidas, negociación (src/)
│   ├── ui/                     @repo/ui: componentes estilo shadcn y estilos globales (src/)
│   ├── eslint-config/          @repo/eslint-config: base, next-js y react-internal
│   └── typescript-config/      @repo/typescript-config: base.json, nextjs.json, react-library.json
├── docs/                       Esta documentación y las specs
├── scripts/
│   └── dev.ps1                 Levanta web + API (pnpm dev:all)
├── AGENTS.md, CLAUDE.md        Convenciones del proyecto y guía para agentes de IA
├── README.md, README.es.md, PRODUCT.md, LICENSE
├── package.json                Scripts de la raíz, packageManager y engines
├── pnpm-workspace.yaml         apps/* y packages/*
├── pnpm-lock.yaml
├── turbo.json
└── .npmrc, .gitignore
```

## Workspaces de pnpm

`pnpm-workspace.yaml` declara dos patrones: `apps/*` y `packages/*`. Cada carpeta con `package.json` es un
workspace. Las dependencias entre ellos usan el protocolo `workspace:*`, así pnpm enlaza la carpeta local en vez de
bajar algo del registro.

| Workspace | Carpeta | Lenguaje | Scripts |
| --- | --- | --- | --- |
| `compendiosinfinitos` (raíz) | `/` | — | `build`, `dev`, `dev:all`, `lint`, `test`, `format`, `check-types` |
| `web` | `apps/web` | TypeScript | `dev`, `build`, `start`, `lint`, `check-types`, `e2e` |
| `@repo/api` | `apps/api` | Python | `dev`, `test`, `db:migrate`, `db:revision`, `db:rehearse`, `db:seed`, `db:embed`, `studio` |
| `docs` | `apps/docs` | TypeScript (Docusaurus) | `dev`, `build`, `serve`, `clear` |
| `@repo/rules` | `packages/rules` | TypeScript | `test`, `check-types`, `lint`, `schema` |
| `@repo/character-sheet` | `packages/character-sheet` | TypeScript + React | `gen`, `test`, `check-types`, `lint` |
| `@repo/i18n` | `packages/i18n` | TypeScript | `test`, `check-types`, `lint` |
| `@repo/ui` | `packages/ui` | TypeScript + React | `lint`, `generate:component`, `check-types` |
| `@repo/eslint-config` | `packages/eslint-config` | JavaScript | — |
| `@repo/typescript-config` | `packages/typescript-config` | JSON | — |

`@repo/api` es un workspace de pnpm sin dependencias de Node: existe para que `turbo run dev` y `turbo run test`
también levanten y prueben la API. Sus dependencias reales están en `pyproject.toml` y `uv.lock`.

### Paquetes internos sin build

Los paquetes de TypeScript no se compilan por separado: su `exports` apunta directo al código fuente
(`"." : "./src/index.ts"`). La web los transpila al compilar, porque `next.config.js` los lista en
`transpilePackages` (`@repo/character-sheet`, `@repo/i18n`, `@repo/rules`, `@repo/ui`). Por eso ningún paquete tiene
script `build` y un cambio en un paquete se ve en la web sin pasos intermedios.

## Dependencias entre paquetes

Sacado de los `package.json`. Las flechas llenas son `dependencies`; las punteadas, `devDependencies`. Las flechas
gruesas no son dependencias de pnpm: son archivos que un paquete de TypeScript **genera** dentro de `apps/api`.

```mermaid
flowchart LR
  web["web (apps/web)"]
  api["@repo/api (apps/api, Python)"]
  rules["@repo/rules"]
  sheet["@repo/character-sheet"]
  i18n["@repo/i18n"]
  ui["@repo/ui"]
  eslint["@repo/eslint-config"]
  tsconfig["@repo/typescript-config"]

  web --> rules
  web --> sheet
  web --> i18n
  web --> ui
  rules --> i18n
  sheet --> i18n
  rules -.-> sheet

  web -.-> eslint
  web -.-> tsconfig
  rules -.-> eslint
  rules -.-> tsconfig
  sheet -.-> eslint
  sheet -.-> tsconfig
  i18n -.-> eslint
  i18n -.-> tsconfig
  ui -.-> eslint
  ui -.-> tsconfig

  rules ==>|"genera schemas/*.json"| api
  sheet ==>|"genera character_sheet/fields.py"| api
```

- **`@repo/i18n`** es la base: no depende de ningún otro paquete interno. Define `LOCALES`, `translate`, las rutas
  traducidas y `negotiateLocale`.
- **`@repo/rules`** usa `@repo/i18n` para los textos de las tablas. Tiene a `@repo/character-sheet` solo como
  dependencia de desarrollo (sus tests comparan las claves que escribe `toSheetValues` con las de la hoja).
- **`@repo/character-sheet`** usa `@repo/i18n` para traducir rótulos.
- **`web`** usa los cuatro paquetes de código.
- **`@repo/api`** no importa nada de Node, pero consume archivos generados y commiteados:
  `apps/api/schemas/*.json` (el esquema del personaje, el del monstruo y `loot-tables.json`, de
  `pnpm --filter @repo/rules schema`) y
  `apps/api/character_sheet/fields.py` (de `pnpm --filter @repo/character-sheet gen`). Los tests de cada paquete
  fallan si lo commiteado no coincide con lo que se genera.

## `turbo.json`

```json
{
  "ui": "tui",
  "globalEnv": ["NODE_ENV"],
  "tasks": {
    "build": { "dependsOn": ["^build"], "inputs": ["$TURBO_DEFAULT$", ".env*"], "outputs": [".next/**", "!.next/cache/**", "!.next/dev/**"] },
    "lint": { "dependsOn": ["^lint"] },
    "check-types": { "dependsOn": ["^check-types"] },
    "test": { "dependsOn": ["^check-types"], "outputs": [] },
    "dev": { "cache": false, "persistent": true }
  }
}
```

El `^` en `dependsOn` significa "esta misma tarea (o la nombrada) en los paquetes de los que dependo, antes que en mí".

| Tarea | `dependsOn` | `inputs` | `outputs` | Qué implica |
| --- | --- | --- | --- | --- |
| `build` | `^build` | Los de siempre (`$TURBO_DEFAULT$`, los archivos versionados del paquete) más `.env*` | `.next/**` sin `.next/cache/**` ni `.next/dev/**` | Antes de construir la web se construyen sus dependencias (hoy ninguna tiene `build`). Cambiar un `.env` invalida la caché. Lo que se cachea es el build de Next, sin su caché interna ni lo de `next dev` |
| `lint` | `^lint` | Por defecto | Ninguno | Se lintea primero lo que está más abajo en el grafo (`i18n`, después `rules` y `character-sheet`, después `web`) |
| `check-types` | `^check-types` | Por defecto | Ninguno | Igual, para los tipos |
| `test` | `^check-types` | Por defecto | `[]` | Antes de testear un paquete se chequean los tipos de sus dependencias. No guarda archivos, solo los logs |
| `dev` | — | — | — | `cache: false` (nunca se cachea) y `persistent: true` (proceso que no termina: ninguna tarea puede depender de él) |

`"ui": "tui"` activa la interfaz de terminal de turbo. En Windows, con terminales anidadas, se usa `--ui=stream`
(ver [Entorno local](./local-setup.md)).

`"globalEnv": ["NODE_ENV"]` suma `NODE_ENV` al hash de todas las tareas: cambia el comportamiento de Next, Vite y
Docusaurus, así que un build con otro `NODE_ENV` no comparte caché.

Cambiar el `package.json` de la raíz, `turbo.json` o `pnpm-lock.yaml` invalida la caché de todas las tareas.

`apps/web` tiene su propio `turbo.json` (`"extends": ["//"]`) que le suma al `build` las variables que lee el servidor
de Next: `"env": ["API_URL", "GENERATOR", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET"]`. En el modo estricto de
turbo (el predeterminado) una variable que no está declarada no le llega a la tarea; además entran en el hash, así un
build hecho contra otra API o con el generador falso no se reutiliza desde la caché.

`apps/docs` tiene su propio `turbo.json` (`"extends": ["//"]`) que redefine el `build`: sus `outputs` son `build/**`
y sus `inputs` suman `$TURBO_ROOT$/docs/**`. El contenido vive en la carpeta `docs/` de la raíz, fuera del paquete:
sin esa línea, editar una página no invalidaría la caché del build.

## Convenciones de idioma (`AGENTS.md`)

| Qué | Idioma | Ejemplos |
| --- | --- | --- |
| Código: variables, funciones, tipos, clases, archivos, carpetas, clases CSS, custom properties, claves de datos, nombres de tests | Inglés | `generateCharacter`, `class_ids`, `--ink`, `characters/`, `describe("payload schemas")` |
| Comentarios, JSDoc, docstrings, mensajes de commit, documentación | Español | `"""Crea la cuenta en el primer pedido autenticado…"""` |
| Texto de interfaz y rutas públicas | El idioma del usuario (`es`, `en`, `pt`) | `/es/personajes`, "Guardar", `?generar` |
| Rutas de la API | Español (son públicas) | `/personajes`, `/conjuros`, `/dotes`, `/cuenta` |
| Términos de reglas | Inglés de la SRD 2024 | ability, skill, saving throw, proficiency, expertise |

El glosario completo, con la equivalencia en los tres idiomas, está en el [Glosario](../glossary.md). Las reglas de
rutas traducidas están en [Internacionalización](../i18n.md).

:::note Bloques que se regeneran solos
`AGENTS.md` tiene un bloque que agrega `turbo` cuando detecta un agente de IA, y `apps/web/AGENTS.md` uno que agrega
`next dev`. Los dos se vuelven a escribir si se borran: se dejan commiteados.
:::
