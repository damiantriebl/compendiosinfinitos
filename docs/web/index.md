---
title: Web (apps/web)
sidebar_label: Visión general
sidebar_position: 1
description: Qué es apps/web, cómo está armada y qué archivo se documenta en qué página.
---

`apps/web` es el sitio público de Compendios Infinitos: la portada del compendio, los cinco tomos (Personajes, Forja, Herbolario, Arcana y Bestiario), el generador de personajes con su hoja de D&D 2024 editable, el ingreso con cuenta y algunas páginas de desarrollo de la hoja. Está en tres idiomas (es, en, pt) con URLs traducidas.

Esta sección documenta **todos** los archivos trackeados de `apps/web`. Al final de esta página hay una tabla que dice en qué página se explica cada uno.

## Stack

| Pieza | Versión (de `apps/web/package.json`) | Para qué |
| --- | --- | --- |
| Next.js (App Router) | `16.3.8` | Rutas, Server Components, Server Actions, Route Handlers, `proxy.ts` (el ex middleware) |
| React / React DOM | `19.2.8` | UI. Se usan `useActionState`, `useTransition`, `useLayoutEffect` |
| Tailwind CSS | `^4.3.5` vía `@tailwindcss/postcss` | Utilidades. Los tokens vienen de `@repo/ui` |
| `@neon/auth` | `^0.8.2` | Cuentas (Neon Auth, un Better Auth administrado por Neon) |
| `lucide-react` | `^1.80.0` | Íconos (`Sparkles`, `Check`, `ChevronDown`) |
| `@repo/i18n` | workspace | Idiomas, rutas traducidas, `translate` |
| `@repo/rules` | workspace | Motor de reglas: `Character.fromPayload`, `Dice`, tablas de clases |
| `@repo/character-sheet` | workspace | La hoja de personaje (`Dnd2024Sheet`, primitivas SVG) |
| `@repo/ui` | workspace | Design system: botones, tarjetas, drawer, tokens y `globals.css` |
| Playwright | `1.63.0` | Tests end-to-end (`e2e/`) |
| TypeScript | `7.0.2` | Tipos (`next typegen && tsc --noEmit`) |

La API de datos es FastAPI (`apps/api`), y la web la llama **solo desde el servidor**.

## Estructura de carpetas

```text
apps/web/
├── proxy.ts                      # idioma + rutas traducidas (corre antes de cada pedido)
├── next.config.js                # transpilePackages de los paquetes del monorepo
├── playwright.config.ts          # e2e: proyectos setup + chromium, servidor en :3100
├── lib/
│   ├── api.ts                    # apiFetch: fetch del servidor a FastAPI con el JWT
│   └── auth/
│       ├── server.ts             # Neon Auth del lado del servidor (perezoso)
│       └── client.ts             # useSignedIn() para el navegador
├── app/
│   ├── favicon.ico
│   ├── api/auth/[...path]/route.ts   # proxy de Neon Auth en /api/auth/*
│   ├── api/characters/generate/route.ts  # generar un personaje: reenvía el stream SSE de FastAPI
│   └── [lang]/                   # raíz real de la app (no hay app/layout.tsx)
│       ├── layout.tsx            # <html lang>, fuentes, Header/Footer, texturas
│       ├── page.tsx              # portada
│       ├── globals.css           # layout propio (clases ci-*)
│       ├── dictionaries.ts       # getLocale, getDictionary, pageMetadata
│       ├── dictionaries/{es,en,pt}.json
│       ├── _compendium/          # piezas compartidas (carpeta privada: no es ruta)
│       ├── characters/           # tomo principal: hoja + generador + guardar
│       ├── sign-in/              # ingresar / crear cuenta / cerrar sesión
│       ├── sheet/                # /hoja redirige; primitivas y páginas dev de la hoja
│       ├── arcana/               # tomo: tarjetas de conjuros y dotes del usuario
│       ├── forge/ herbarium/ bestiary/   # tomos "en preparación"
├── e2e/                          # tests de Playwright
└── public/                       # logo y restos del template
```

## Reglas de la casa

:::warning La web llama a la API solo desde el servidor
Ningún componente del navegador hace `fetch` a FastAPI. Todo pasa por Server Actions (`characters/generate.ts`, `characters/actions.ts`, `arcana/actions.ts`) y, para generar un personaje, por el Route Handler `app/api/characters/generate/route.ts` (el navegador le hace `fetch` desde `characters/stream.ts` y recibe el stream SSE). Todos usan `apiFetch` de `lib/api.ts`. Así la URL de la API (`API_URL`, sin prefijo `NEXT_PUBLIC_`) y el JWT de la sesión no viajan en el bundle del cliente. Ver [Autenticación](./auth.md).
:::

- **El idioma no se pasa por props en el servidor.** Cualquier Server Component lo lee con `getLocale()` (que usa `lang()` de `next/root-params`). Los Client Components reciben el idioma y su parte del diccionario como props. Las Server Actions reciben el idioma como argumento, porque `next/root-params` no funciona dentro de ellas; la ruta de generación lo recibe como `locale` en el cuerpo JSON (tampoco funciona en Route Handlers, y esta vive fuera de `[lang]`).
- **Las carpetas usan el segmento canónico en inglés** (`characters`, `sign-in`, `sheet`); la URL pública usa el traducido (`/es/personajes`). Lo resuelve `proxy.ts`. Ver [Rutas e idiomas](./routing-and-i18n.md).
- **Código en inglés, comentarios y textos en español.** Los textos visibles salen de los diccionarios JSON o de objetos `Localized` en el servidor.

## Server Components, Client Components y Server Actions en este repo

| Tipo | Cómo se reconoce | Archivos | Qué puede hacer |
| --- | --- | --- | --- |
| Server Component | Sin directiva (es lo que se asume) | `layout.tsx`, todas las `page.tsx`, `_compendium/frame.tsx`, `_compendium/tome-page.tsx`, `_compendium/decorations.tsx`, `_compendium/tomes.tsx` | Leer el idioma (`getLocale`), cargar diccionarios, leer cookies (solo `sign-in/page.tsx` vía `getSessionUser`) |
| Client Component | `"use client"` arriba de todo | `characters/characters.tsx`, `sign-in/sign-in-form.tsx`, `_compendium/account-link.tsx`, `_compendium/header-bar.tsx`, `_compendium/language-switcher.tsx`, `sheet/dev/header/header-dev.tsx`, `arcana/card-browser.tsx`, `arcana/card-editor.tsx`, `lib/auth/client.ts` | Estado, efectos, eventos. Reciben idioma y textos por props |
| Server Action | `"use server"` arriba del archivo | `characters/generate.ts` (solo `fetchQuota`), `characters/actions.ts`, `arcana/actions.ts`, `sign-in/actions.ts` | Corren en el servidor cuando el cliente las llama. Acá viven las llamadas a Neon Auth y a FastAPI |
| Route Handler | `route.ts` | `app/api/auth/[...path]/route.ts`, `app/api/characters/generate/route.ts` | Reenvía `/api/auth/*` a Neon Auth. `POST /api/characters/generate` genera un personaje y reenvía el stream SSE de FastAPI: una Server Action devuelve un solo valor al final, y la hoja se llena mientras el modelo escribe. Como no trae la defensa contra CSRF de las acciones, pide cuerpo JSON y `Origin` del mismo host |
| Proxy | `proxy.ts` en la raíz de la app | `proxy.ts` | Corre antes de cada pedido que no sea `_next`, `api` ni archivo con extensión |

:::note Archivos "de servidor" sin directiva
`lib/api.ts`, `lib/auth/server.ts`, `characters/mock.ts` y `characters/mock-stream.ts` no llevan directiva: son módulos comunes que solo se importan desde código de servidor. `characters/api-errors.ts` y `characters/contract.ts` tampoco, y los importan los dos lados: el Route Handler en el servidor, `characters.tsx` y `stream.ts` en el navegador (`api-errors.ts` solo depende de `@repo/i18n`). `api-errors.ts` no puede llevar `"use server"` porque exporta constantes (un archivo de Server Actions solo puede exportar funciones async). Ninguno importa `server-only`, así que la protección contra importarlos desde el cliente depende de la disciplina. Sumar `import "server-only"` en `lib/api.ts` y `lib/auth/server.ts` es una mejora pendiente (la [spec de la web contra la API](../specs/characters-web-api.md) ya lo pedía para `lib/api.ts`).
:::

## Mapa de módulos

```mermaid
flowchart LR
  subgraph Navegador
    CH["characters.tsx (cliente)"]
    STR["characters/stream.ts (cliente)"]
    SIF["sign-in-form.tsx (cliente)"]
    AL["account-link.tsx (cliente)"]
    LS["language-switcher.tsx (cliente)"]
    AC["lib/auth/client.ts"]
  end
  subgraph Servidor_Next [Servidor Next]
    PX["proxy.ts"]
    LAY["[lang]/layout.tsx"]
    DICT["dictionaries.ts"]
    GEN["characters/generate.ts (action: fetchQuota)"]
    GR["api/characters/generate/route.ts"]
    SAVE["characters/actions.ts (action)"]
    ERR["characters/api-errors.ts"]
    MOCK["characters/mock.ts"]
    MS["characters/mock-stream.ts"]
    CON["characters/contract.ts"]
    SIA["sign-in/actions.ts (action)"]
    API["lib/api.ts"]
    AS["lib/auth/server.ts"]
    RH["api/auth/[...path]/route.ts"]
  end
  subgraph Paquetes
    I18N["@repo/i18n"]
    RULES["@repo/rules"]
    SHEET["@repo/character-sheet"]
    UI["@repo/ui"]
  end
  NA[("Neon Auth")]
  FA[("FastAPI")]

  PX --> I18N
  LAY --> DICT
  DICT --> I18N
  CH --> GEN
  CH --> STR
  CH --> SAVE
  CH --> RULES
  CH --> SHEET
  CH --> UI
  GEN -->|"vía lib/account.ts"| API
  STR -->|"POST, SSE"| GR
  STR --> ERR
  GR --> CON
  GR --> MS
  GR --> AS
  GR --> ERR
  GR --> API
  MS --> MOCK
  MOCK --> RULES
  SAVE --> API
  SAVE --> ERR
  SAVE --> RULES
  API --> AS
  API --> FA
  AS --> NA
  SIF --> SIA
  SIA --> AS
  AL --> AC
  AC --> RH
  RH --> AS
  LS --> I18N
```

## Páginas de esta sección

| Página | Qué cubre |
| --- | --- |
| [Rutas e idiomas](./routing-and-i18n.md) | `proxy.ts`, layout raíz, `dictionaries.ts` y los JSON |
| [Páginas y rutas](./pages.md) | Cada `page.tsx`: qué muestra, si es estática o dinámica, URLs por idioma |
| [Layout y componentes](./layout-components.md) | `_compendium/*` y `globals.css` |
| [Generador de personajes](./characters-generator.md) | `characters/*`: contrato, mock, Server Actions, stream de generación, hoja |
| [Autenticación](./auth.md) | `lib/auth/*`, `lib/api.ts`, `api/auth`, `sign-in/*` |
| [Tests end-to-end](./testing.md) | Playwright: config, setup y cada spec |
| [Configuración](./configuration.md) | `package.json`, configs de Next/TS/ESLint/PostCSS/shadcn, variables de entorno |

Documentos relacionados fuera de esta sección: [Internacionalización](../i18n.md), [Despliegue](../deployment.md), [Glosario](../glossary.md), [Spec de cuentas y cupos](../specs/auth-and-limits.md) y [Spec web contra API de personajes](../specs/characters-web-api.md).

## Cobertura: archivo → página

Todos los archivos que `git ls-files apps/web` lista (69).

| Archivo | Página |
| --- | --- |
| `apps/web/.gitignore` | [Configuración](./configuration.md) |
| `apps/web/AGENTS.md` | [Configuración](./configuration.md) |
| `apps/web/CLAUDE.md` | [Configuración](./configuration.md) |
| `apps/web/README.md` | [Configuración](./configuration.md) |
| `apps/web/components.json` | [Configuración](./configuration.md) |
| `apps/web/eslint.config.js` | [Configuración](./configuration.md) |
| `apps/web/next.config.js` | [Configuración](./configuration.md) |
| `apps/web/package.json` | [Configuración](./configuration.md) |
| `apps/web/postcss.config.mjs` | [Configuración](./configuration.md) |
| `apps/web/tsconfig.json` | [Configuración](./configuration.md) |
| `apps/web/playwright.config.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/proxy.ts` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/lib/api.ts` | [Autenticación](./auth.md) |
| `apps/web/lib/cards.ts` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/lib/auth/client.ts` | [Autenticación](./auth.md) |
| `apps/web/lib/auth/server.ts` | [Autenticación](./auth.md) |
| `apps/web/app/api/auth/[...path]/route.ts` | [Autenticación](./auth.md) |
| `apps/web/app/api/characters/generate/route.ts` | [Generador de personajes](./characters-generator.md) y [streaming con SSE](../ai/generation-endpoint.md#streaming-con-sse) |
| `apps/web/app/favicon.ico` | [Configuración](./configuration.md) |
| `apps/web/app/[lang]/layout.tsx` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/app/[lang]/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/globals.css` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/dictionaries.ts` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/app/[lang]/dictionaries/es.json` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/app/[lang]/dictionaries/en.json` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/app/[lang]/dictionaries/pt.json` | [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/app/[lang]/_compendium/account-link.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/decorations.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/fill.ts` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/frame.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/header-bar.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/language-switcher.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/tome-page.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/tomes.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/arcana/actions.ts` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/arcana/card-editor.tsx` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/arcana/page.tsx` | [Páginas y rutas](./pages.md#arcana-applangarcana) |
| `apps/web/app/[lang]/arcana/card-browser.tsx` | [Páginas y rutas](./pages.md#arcana-applangarcana) |
| `apps/web/app/[lang]/arcana/browser-page.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/feats/page.tsx` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/bestiary/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/forge/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/herbarium/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/characters/actions.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/api-errors.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/characters.tsx` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/contract.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/fonts.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/generate.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/layout.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/characters/mock.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/mock-stream.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/stream.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/layout.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/primitives/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/dev/abilities/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/dev/header/page.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sheet/dev/header/header-dev.tsx` | [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sign-in/actions.ts` | [Autenticación](./auth.md) |
| `apps/web/app/[lang]/sign-in/page.tsx` | [Autenticación](./auth.md) y [Páginas y rutas](./pages.md) |
| `apps/web/app/[lang]/sign-in/sign-in-form.tsx` | [Autenticación](./auth.md) |
| `apps/web/e2e/auth.setup.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/auth.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/cards.spec.ts` | [Tarjetas del usuario](../specs/user-cards.md) |
| `apps/web/e2e/character-sheet.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/characters-save.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/characters.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/i18n.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/public/logo-infinito.svg` | [Configuración](./configuration.md) |
| `apps/web/public/Infinity logo with fountain pen nib.png` | [Configuración](./configuration.md) |
| `apps/web/public/file-text.svg` | [Configuración](./configuration.md) |
| `apps/web/public/globe.svg` | [Configuración](./configuration.md) |
| `apps/web/public/next.svg` | [Configuración](./configuration.md) |
| `apps/web/public/turborepo-dark.svg` | [Configuración](./configuration.md) |
| `apps/web/public/turborepo-light.svg` | [Configuración](./configuration.md) |
| `apps/web/public/vercel.svg` | [Configuración](./configuration.md) |
| `apps/web/public/window.svg` | [Configuración](./configuration.md) |
