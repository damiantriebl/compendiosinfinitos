---
title: Web (apps/web)
sidebar_label: Visión general
sidebar_position: 1
description: Qué es apps/web, cómo está armada, por qué el navegador nunca habla con la API y qué archivo se documenta en qué página.
---

`apps/web` es el sitio público de Compendios Infinitos: la portada del compendio, los seis tomos (Personajes, Forja, Herbolario, Arcana, Dotes y Bestiario; el Herbolario es una pestaña de Arcana), el generador de personajes con su hoja de D&D 2024 editable, los retratos, la biblioteca de lo guardado, los links compartidos, el ingreso con cuenta y algunas páginas de desarrollo de la hoja. Está en tres idiomas (es, en, pt) con URLs traducidas.

Esta sección documenta **todos** los archivos trackeados de `apps/web`. Al final de esta página hay una tabla que dice en qué página se explica cada uno.

## Stack

| Pieza | Versión (de `apps/web/package.json`) | Para qué |
| --- | --- | --- |
| Next.js (App Router) | `16.5.0` | Rutas, Server Components, Server Actions, Route Handlers, `proxy.ts` (el ex middleware) |
| React / React DOM | `19.3.1` | UI. Se usan `useActionState`, `useTransition`, `useLayoutEffect` |
| Tailwind CSS | `^4.3.5` vía `@tailwindcss/postcss` | Utilidades. Los tokens vienen de `@repo/ui` |
| `@neon/auth` | `^0.8.2` | Cuentas (Neon Auth, un Better Auth administrado por Neon) |
| `lucide-react` | `^1.87.0` | Íconos de interfaz (`Check`, `ChevronDown`, `Sparkles`, `Paintbrush`…) |
| `@repo/i18n` | workspace | Idiomas, rutas traducidas, `translate` |
| `@repo/rules` | workspace | Motor de reglas: `Character.fromPayload`, `Dice`, tablas de clases |
| `@repo/character-sheet` | workspace | La hoja de personaje (`Dnd2024Sheet`, primitivas SVG) |
| `@repo/ui` | workspace | Design system: botones, tarjetas, drawer, tokens y `globals.css` |
| Playwright | `1.65.2` | Tests end-to-end (`e2e/`) |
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
│   ├── account.ts                # GET /cuenta: plan, cupo diario y cupo de retratos (solo servidor)
│   ├── library.ts                # lecturas de la biblioteca, links compartidos y parecidos (solo servidor)
│   ├── portraits.ts              # tipos de retrato y URLs de imagen de este sitio (servidor y cliente)
│   ├── portrait-proxy.ts         # pasa las imágenes de FastAPI al navegador (solo servidor)
│   ├── same-origin.ts            # defensa contra CSRF de los Route Handlers que cambian algo
│   ├── cards.ts                  # tipos y topes de las tarjetas (conjuros, dotes, herbolario, Forja)
│   ├── forge.ts                  # categorías, secciones y unidades de la Forja
│   └── auth/
│       ├── server.ts             # Neon Auth del lado del servidor (perezoso), getSessionUser
│       └── client.ts             # useSignedIn() para el navegador
├── app/
│   ├── favicon.ico
│   ├── api/auth/[...path]/route.ts                  # proxy de Neon Auth en /api/auth/*
│   ├── api/characters/generate/route.ts             # generar un personaje: reenvía el stream SSE de FastAPI
│   ├── api/characters/[id]/portrait/route.ts        # GET imagen del retrato, POST pedirlo
│   ├── api/characters/[id]/portrait/bust/route.ts   # GET la cabeza recortada (miniatura de la biblioteca)
│   ├── api/characters/[id]/portrait/status/route.ts # GET estado del retrato y cupo
│   ├── api/shared/[token]/portrait/route.ts         # GET el retrato de un personaje compartido, sin sesión
│   └── [lang]/                   # raíz real de la app (no hay app/layout.tsx)
│       ├── layout.tsx            # <html lang>, fuentes, Header/Footer, texturas
│       ├── page.tsx              # portada
│       ├── globals.css           # layout propio (clases ci-*)
│       ├── dictionaries.ts       # getLocale, getDictionary, pageMetadata
│       ├── dictionaries/{es,en,pt}.json
│       ├── _compendium/          # piezas compartidas (carpeta privada: no es ruta)
│       ├── characters/           # tomo principal: hoja + generador + guardar + retrato; [id] = personaje guardado
│       ├── library/              # biblioteca: lo que guardó el usuario
│       ├── shared/[token]/       # hoja compartida en solo lectura
│       ├── sign-in/              # ingresar / crear cuenta / cerrar sesión
│       ├── sheet/                # /hoja redirige; primitivas y páginas dev de la hoja
│       ├── arcana/               # tomo: conjuros (y herbarium/, la pestaña Herbolario)
│       ├── feats/                # tomo: dotes
│       ├── forge/                # tomo: la Forja, cinco pestañas
│       ├── herbarium/ spells/    # redirigen a /arcana/herbarium y a /arcana
│       └── bestiary/             # el único tomo "en preparación"
├── e2e/                          # tests de Playwright
└── public/                       # logo, láminas de la portada y restos del template
```

## Reglas de la casa

:::warning La web llama a la API solo desde el servidor
Ningún componente del navegador hace `fetch` a FastAPI. Todo pasa por Server Actions (`characters/generate.ts`, `characters/actions.ts`, `arcana/actions.ts`, `library/actions.ts`) y por Route Handlers de `app/api/`: la generación de personajes (el navegador le hace `fetch` desde `characters/stream.ts` y recibe el stream SSE) y los retratos (pedirlo, consultar el estado y ver la imagen). Todos usan `apiFetch` de `lib/api.ts`. Así la URL de la API (`API_URL`, sin prefijo `NEXT_PUBLIC_`) y el JWT de la sesión no viajan en el bundle del cliente. Ver [Autenticación](./auth.md).
:::

- **El idioma no se pasa por props en el servidor.** Cualquier Server Component lo lee con `getLocale()` (que usa `lang()` de `next/root-params`). Los Client Components reciben el idioma y su parte del diccionario como props. Las Server Actions reciben el idioma como argumento, porque `next/root-params` no funciona dentro de ellas; los Route Handlers que devuelven texto (la generación y el `POST` del retrato) lo reciben como `locale` en el cuerpo JSON (tampoco funciona en Route Handlers, que además viven fuera de `[lang]`).
- **Las carpetas usan el segmento canónico en inglés** (`characters`, `sign-in`, `sheet`); la URL pública usa el traducido (`/es/personajes`). Lo resuelve `proxy.ts`. Ver [Rutas e idiomas](./routing-and-i18n.md).
- **Código en inglés, comentarios y textos en español.** Los textos visibles salen de los diccionarios JSON o de objetos `Localized` en el servidor.

## Server Components, Client Components y Server Actions en este repo

| Tipo | Cómo se reconoce | Archivos | Qué puede hacer |
| --- | --- | --- | --- |
| Server Component | Sin directiva (es lo que se asume) | `layout.tsx`, todas las `page.tsx`, `_compendium/frame.tsx`, `_compendium/tome-page.tsx`, `_compendium/tome-tabs.tsx`, `_compendium/decorations.tsx`, `_compendium/tomes.tsx`, `arcana/arcana-tabs.tsx`, `forge/forge-page.tsx`, `characters/similar-characters.tsx` | Leer el idioma (`getLocale`), cargar diccionarios, leer cookies con `getSessionUser`: lo hacen `sign-in/page.tsx`, `characters/page.tsx`, `arcana/page.tsx`, `arcana/herbarium/page.tsx`, `feats/page.tsx` y `forge/forge-page.tsx` |
| Client Component | `"use client"` arriba de todo | `characters/characters.tsx`, `characters/character-portrait.tsx`, `characters/point-buy-dialog.tsx`, `characters/ability-methods-dialog.tsx`, `sign-in/sign-in-form.tsx`, `library/item-actions.tsx`, `shared/[token]/shared-sheet.tsx`, `_compendium/account-link.tsx`, `_compendium/nav-links.tsx`, `_compendium/language-switcher.tsx`, `_compendium/sheet-portrait.tsx`, `_compendium/foreign-service-worker.tsx`, `sheet/dev/header/header-dev.tsx`, `arcana/card-browser.tsx`, `arcana/card-editor.tsx`, `arcana/card-view.tsx`, `lib/auth/client.ts` | Estado, efectos, eventos. Reciben idioma y textos por props |
| Server Action | `"use server"` arriba del archivo | `characters/generate.ts` (solo `fetchQuota`), `characters/actions.ts`, `arcana/actions.ts`, `library/actions.ts`, `sign-in/actions.ts` | Corren en el servidor cuando el cliente las llama. Acá viven las llamadas a Neon Auth y a FastAPI |
| Route Handler | `route.ts` | `app/api/auth/[...path]/route.ts`, `app/api/characters/generate/route.ts`, `app/api/characters/[id]/portrait/route.ts` (`GET` y `POST`), `.../portrait/bust/route.ts`, `.../portrait/status/route.ts`, `app/api/shared/[token]/portrait/route.ts` | Reenvía `/api/auth/*` a Neon Auth. `POST /api/characters/generate` genera un personaje y reenvía el stream SSE de FastAPI. Los de retratos piden el retrato, informan el estado y pasan las imágenes. Los que cambian algo (`generate` y el `POST` del retrato) no traen la defensa contra CSRF de las acciones, así que piden cuerpo JSON y `Origin` del mismo host (`isSameOriginJson`, `lib/same-origin.ts`) |
| Proxy | `proxy.ts` en la raíz de la app | `proxy.ts` | Corre antes de cada pedido que no sea `_next`, `api` ni archivo con extensión |

:::note Archivos "de servidor" sin directiva
`lib/api.ts`, `lib/auth/server.ts`, `lib/account.ts`, `lib/library.ts`, `lib/portrait-proxy.ts`, `characters/mock.ts` y `characters/mock-stream.ts` no llevan directiva: son módulos comunes que solo se importan desde código de servidor. `lib/portraits.ts` tampoco, pero ese lo importan los dos lados a propósito (no importa nada del servidor). `characters/api-errors.ts` y `characters/contract.ts` tampoco, y los importan los dos lados: los Route Handlers en el servidor, `characters.tsx` y `stream.ts` en el navegador (`api-errors.ts` solo depende de `@repo/i18n`). `api-errors.ts` no puede llevar `"use server"` porque exporta constantes (un archivo de Server Actions solo puede exportar funciones async). Ninguno importa `server-only`, así que la protección contra importarlos desde el cliente depende de la disciplina. Sumar `import "server-only"` en `lib/api.ts` y `lib/auth/server.ts` es una mejora pendiente (la [spec de la web contra la API](../specs/characters-web-api.md) ya lo pedía para `lib/api.ts`).
:::

## Mapa de módulos

```mermaid
flowchart LR
  subgraph Navegador
    CH["characters.tsx (cliente)"]
    STR["characters/stream.ts (cliente)"]
    CP["character-portrait.tsx (cliente)"]
    SIF["sign-in-form.tsx (cliente)"]
    AL["account-link.tsx / nav-links.tsx (cliente)"]
    LS["language-switcher.tsx (cliente)"]
    AC["lib/auth/client.ts"]
  end
  subgraph Servidor_Next [Servidor Next]
    PX["proxy.ts"]
    LAY["[lang]/layout.tsx"]
    DICT["dictionaries.ts"]
    GEN["characters/generate.ts (action: fetchQuota)"]
    GR["api/characters/generate/route.ts"]
    PR["api/characters/[id]/portrait/* (route)"]
    PP["lib/portrait-proxy.ts"]
    SO["lib/same-origin.ts"]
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
  CH --> CP
  CH --> RULES
  CH --> SHEET
  CH --> UI
  GEN -->|"vía lib/account.ts"| API
  STR -->|"POST, SSE"| GR
  STR --> ERR
  CP -->|"POST, GET estado e imagen"| PR
  PR --> SO
  PR --> PP
  PP --> API
  GR --> SO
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

## Por qué así

### El navegador nunca habla con la API

- **Por qué:** la URL de FastAPI (`API_URL`) y el JWT de Neon Auth se quedan en el servidor de Next. El navegador solo conoce rutas del propio sitio; `apiFetch` (`lib/api.ts`) agrega el `Bearer` del lado del servidor. Vale también para las imágenes: los retratos los sirve FastAPI, y `lib/portrait-proxy.ts` (`proxyPortrait`) los pasa tal cual, con `content-type`, `cache-control`, `etag` y `x-content-type-options`, y reenvía `If-None-Match` para que un 304 no traiga cuerpo. Por eso los `<Image>` de retratos van con `unoptimized` y apuntan a `/api/characters/{id}/portrait…` o `/api/shared/{token}/portrait`, no a la API.
- **Qué se descartó:** llamar a FastAPI directo desde el cliente (con `NEXT_PUBLIC_API_URL` y CORS), que exponía el token al JavaScript de la página y obligaba a mantener CORS en la API.
- **Consecuencia o costo:** cada pedido hace un salto más (navegador → Next → FastAPI) y cada endpoint que necesita el cliente tiene su Server Action o su Route Handler espejo. Web y API tienen que usar el mismo Neon Auth: si no, todo da 401.

### Server Actions para casi todo, Route Handlers para lo lento y lo que hace stream

- **Por qué:** las Server Actions traen la defensa contra CSRF y el tipado de punta a punta, y alcanzan para guardar, buscar, compartir o marcar favoritos. Pero Next corre las acciones **de a una**: pedir un retrato tarda varios segundos, y como acción bloquearía el «Guardar» de la ficha mientras tanto (lo dice el comentario de `app/api/characters/[id]/portrait/route.ts`). Y la generación necesita un stream: una Server Action devuelve un solo valor al final, mientras que la hoja se llena a medida que el modelo escribe (eventos SSE `stage`, `partial`, `done`, `error`).
- **Qué se descartó:** generar con una Server Action que espere el personaje completo (la primera versión, `characters/generate.ts`, que hoy solo conserva `fetchQuota`; el stream llegó en `7e215b3`, «la hoja se llena en vivo al generar con IA», #18), y pedir el retrato con una acción (los Route Handlers de retratos son de `3a73b4e`).
- **Consecuencia o costo:** los Route Handlers no traen la defensa contra CSRF de las acciones, así que los que cambian algo la reimplementan con `isSameOriginJson` (`lib/same-origin.ts`): exigir `Content-Type: application/json` fuerza un preflight de CORS en un pedido de otro sitio, y el `Origin`, si viene, tiene que ser este host. Tampoco tienen `next/root-params`: el idioma viaja en el cuerpo JSON.

### La sesión de la cabecera se lee en el cliente

- **Por qué:** la cabecera vive en el layout raíz. Si el layout leyera las cookies, **todas** las páginas pasarían a dinámicas y se perdería el prerender por idioma de la portada, el Bestiario o las páginas de la hoja. Por eso `AccountLink` («Ingresar» / «Mi cuenta») y `NavLinks` (que muestra «Biblioteca» solo con sesión) son Client Components que leen la sesión con `useSignedIn()` en el navegador.
- **Qué se descartó:** `getSessionUser()` en `Header`, que es lo directo pero vuelve dinámico el sitio entero.
- **Consecuencia o costo:** antes de hidratar el botón dice «Ingresar» y «Biblioteca» no aparece, aunque haya sesión; se corrige un instante después. Las páginas que sí necesitan la sesión para decidir qué renderizar (Arcana, Dotes, Herbolario, la Forja, Personajes, Ingresar) la leen ellas mismas con `getSessionUser()` y son dinámicas.

## Páginas de esta sección

| Página | Qué cubre |
| --- | --- |
| [Rutas e idiomas](./routing-and-i18n.md) | `proxy.ts`, layout raíz, `dictionaries.ts` y los JSON |
| [Páginas y rutas](./pages.md) | Cada `page.tsx`: qué muestra, si es estática o dinámica, URLs por idioma |
| [Layout y componentes](./layout-components.md) | `_compendium/*` y `globals.css` |
| [Generador de personajes](./characters-generator.md) | `characters/*`: contrato, mock, Server Actions, stream de generación, hoja, retrato |
| [Biblioteca y links compartidos](./library-and-sharing.md) | `library/*`, `shared/[token]/*`, `lib/library.ts` |
| [Autenticación](./auth.md) | `lib/auth/*`, `lib/api.ts`, `api/auth`, `sign-in/*` |
| [Tests end-to-end](./testing.md) | Playwright: config, setup y cada spec |
| [Configuración](./configuration.md) | `package.json`, configs de Next/TS/ESLint/PostCSS/shadcn, variables de entorno |

Documentos relacionados fuera de esta sección: [Internacionalización](../i18n.md), [Flujo de retratos](../architecture/flow-portrait.md), [Retratos en la API](../api/portraits.md), [Despliegue](../deployment.md), [Glosario](../glossary.md), [Spec de cuentas y cupos](../specs/auth-and-limits.md) y [Spec web contra API de personajes](../specs/characters-web-api.md).

## Cobertura: archivo → página

Todos los archivos que `git ls-files apps/web` lista (141).

| Archivo | Página |
| --- | --- |
| `apps/web/.env.example` | [Configuración](./configuration.md) |
| `apps/web/.gitignore` | [Configuración](./configuration.md) |
| `apps/web/.hallmark/.gitignore` | [Configuración](./configuration.md) |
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
| `apps/web/lib/auth/client.ts` | [Autenticación](./auth.md) |
| `apps/web/lib/auth/server.ts` | [Autenticación](./auth.md) |
| `apps/web/lib/same-origin.ts` | [Autenticación](./auth.md) y [Por qué así](#server-actions-para-casi-todo-route-handlers-para-lo-lento-y-lo-que-hace-stream) |
| `apps/web/lib/account.ts` | [Autenticación](./auth.md) y [Generador de personajes](./characters-generator.md) |
| `apps/web/lib/library.ts` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/lib/portraits.ts` | [Generador de personajes](./characters-generator.md) y [Flujo de retratos](../architecture/flow-portrait.md) |
| `apps/web/lib/portrait-proxy.ts` | [Flujo de retratos](../architecture/flow-portrait.md) y [Por qué así](#el-navegador-nunca-habla-con-la-api) |
| `apps/web/lib/cards.ts` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/lib/forge.ts` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/api/auth/[...path]/route.ts` | [Autenticación](./auth.md) |
| `apps/web/app/api/characters/generate/route.ts` | [Generador de personajes](./characters-generator.md) y [streaming con SSE](../ai/generation-endpoint.md#streaming-con-sse) |
| `apps/web/app/api/characters/[id]/portrait/route.ts` | [Flujo de retratos](../architecture/flow-portrait.md) |
| `apps/web/app/api/characters/[id]/portrait/bust/route.ts` | [Flujo de retratos](../architecture/flow-portrait.md) |
| `apps/web/app/api/characters/[id]/portrait/status/route.ts` | [Flujo de retratos](../architecture/flow-portrait.md) |
| `apps/web/app/api/shared/[token]/portrait/route.ts` | [Flujo de retratos](../architecture/flow-portrait.md) y [Biblioteca y links compartidos](./library-and-sharing.md) |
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
| `apps/web/app/[lang]/_compendium/foreign-service-worker.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/forge-icons.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/frame.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/language-switcher.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/nav-links.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/sheet-portrait.tsx` | [Layout y componentes](./layout-components.md) y [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/_compendium/tome-icons.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/tome-page.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/_compendium/tome-tabs.tsx` | [Layout y componentes](./layout-components.md#tome-tabstsx) |
| `apps/web/app/[lang]/_compendium/tomes.tsx` | [Layout y componentes](./layout-components.md) |
| `apps/web/app/[lang]/arcana/actions.ts` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/arcana/arcana-tabs.tsx` | [Páginas y rutas](./pages.md#herbolario-applangarcanaherbarium) |
| `apps/web/app/[lang]/arcana/browser-page.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-browser.tsx` | [Páginas y rutas](./pages.md#arcana-applangarcana) |
| `apps/web/app/[lang]/arcana/card-editor.tsx` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/arcana/card-forms/feat-form.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-forms/forge-form.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/arcana/card-forms/herb-form.tsx` | [Páginas y rutas](./pages.md#herbolario-applangarcanaherbarium) |
| `apps/web/app/[lang]/arcana/card-forms/registry.ts` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-forms/shared.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-forms/spell-form.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-parts.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/card-view.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/arcana/dev/tome-tabs/page.tsx` | [Layout y componentes](./layout-components.md#tome-tabstsx) |
| `apps/web/app/[lang]/arcana/herbarium/page.tsx` | [Páginas y rutas](./pages.md#herbolario-applangarcanaherbarium) |
| `apps/web/app/[lang]/arcana/page.tsx` | [Páginas y rutas](./pages.md#arcana-applangarcana) |
| `apps/web/app/[lang]/arcana/rich-text.tsx` | [Páginas y rutas](./pages.md#lo-que-comparten-arcana-y-dotes) |
| `apps/web/app/[lang]/bestiary/page.tsx` | [Páginas y rutas](./pages.md#tomo-en-preparación-bestiary) |
| `apps/web/app/[lang]/characters/[id]/page.tsx` | [Páginas y rutas](./pages.md#personaje-guardado-applangcharactersid) y [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/characters/ability-methods-dialog.tsx` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/actions.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/api-errors.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/character-portrait.tsx` | [Generador de personajes](./characters-generator.md) y [Flujo de retratos](../architecture/flow-portrait.md) |
| `apps/web/app/[lang]/characters/characters.tsx` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/contract.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/fonts.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/generate.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/layout.tsx` | [Páginas y rutas](./pages.md#personajes-applangcharacters) |
| `apps/web/app/[lang]/characters/mock-stream.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/mock.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/page.tsx` | [Páginas y rutas](./pages.md#personajes-applangcharacters) |
| `apps/web/app/[lang]/characters/point-buy-dialog.tsx` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/characters/similar-characters.tsx` | [Generador de personajes](./characters-generator.md) y [Flujo de personajes parecidos](../architecture/flow-similar-characters.md) |
| `apps/web/app/[lang]/characters/stream.ts` | [Generador de personajes](./characters-generator.md) |
| `apps/web/app/[lang]/feats/page.tsx` | [Páginas y rutas](./pages.md#dotes-applangfeats) |
| `apps/web/app/[lang]/forge/page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/armor/page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/gear/page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/magic-items/page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/trinkets/page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/forge-page.tsx` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/forge/forge-format.ts` | [Páginas y rutas](./pages.md#forja-applangforge) |
| `apps/web/app/[lang]/herbarium/page.tsx` | [Páginas y rutas](./pages.md#herbolario-applangarcanaherbarium) |
| `apps/web/app/[lang]/library/actions.ts` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/library/describe.ts` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/library/item-actions.tsx` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/library/page.tsx` | [Biblioteca y links compartidos](./library-and-sharing.md) y [Páginas y rutas](./pages.md#biblioteca-applanglibrary) |
| `apps/web/app/[lang]/shared/[token]/layout.tsx` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/shared/[token]/page.tsx` | [Biblioteca y links compartidos](./library-and-sharing.md) y [Páginas y rutas](./pages.md#hoja-compartida-applangsharedtoken) |
| `apps/web/app/[lang]/shared/[token]/shared-sheet.tsx` | [Biblioteca y links compartidos](./library-and-sharing.md) |
| `apps/web/app/[lang]/sheet/layout.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sheet/page.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sheet/primitives/page.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sheet/dev/abilities/page.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sheet/dev/header/page.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sheet/dev/header/header-dev.tsx` | [Páginas y rutas](./pages.md#la-hoja-applangsheet) |
| `apps/web/app/[lang]/sign-in/actions.ts` | [Autenticación](./auth.md) |
| `apps/web/app/[lang]/sign-in/page.tsx` | [Autenticación](./auth.md) y [Páginas y rutas](./pages.md#ingresar-applangsign-inpagetsx) |
| `apps/web/app/[lang]/sign-in/sign-in-form.tsx` | [Autenticación](./auth.md) |
| `apps/web/app/[lang]/spells/page.tsx` | [Páginas y rutas](./pages.md#conjuros-applangspells) |
| `apps/web/e2e/ability-scores.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/auth.setup.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/auth.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/cards.spec.ts` | [Tests end-to-end](./testing.md) y [Tarjetas del usuario](../specs/user-cards.md) |
| `apps/web/e2e/character-sheet.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/characters-blank.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/characters-save.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/characters.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/feats.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/forge-sheet.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/forge.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/herbarium.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/i18n.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/library.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/portrait.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/sheet-inputs.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/spells.spec.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/e2e/stars.ts` | [Tests end-to-end](./testing.md) |
| `apps/web/public/logo-infinito.svg` | [Configuración](./configuration.md) |
| `apps/web/public/los-tomos.svg` | [Layout y componentes](./layout-components.md#tome-iconstsx) |
| `apps/web/public/farolera.webp` | [Páginas y rutas](./pages.md#portada-applangpagetsx) |
| `apps/web/public/cenizo.webp` | [Páginas y rutas](./pages.md#portada-applangpagetsx) |
| `apps/web/public/Infinity logo with fountain pen nib.png` | [Configuración](./configuration.md) |
| `apps/web/public/file-text.svg` | [Configuración](./configuration.md) |
| `apps/web/public/globe.svg` | [Configuración](./configuration.md) |
| `apps/web/public/next.svg` | [Configuración](./configuration.md) |
| `apps/web/public/turborepo-dark.svg` | [Configuración](./configuration.md) |
| `apps/web/public/turborepo-light.svg` | [Configuración](./configuration.md) |
| `apps/web/public/vercel.svg` | [Configuración](./configuration.md) |
| `apps/web/public/window.svg` | [Configuración](./configuration.md) |

`apps/web/e2e/similar-characters.spec.ts` y `apps/web/turbo.json` existen pero todavía no están commiteados, así que
no entran en la cuenta. `turbo.json` declara las variables de entorno del `build` (ver
[Configuración](./configuration.md) y [Monorepo](../getting-started/monorepo.md#turbojson)).
