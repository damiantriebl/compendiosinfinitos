---
title: Configuración de la web
sidebar_label: Configuración
sidebar_position: 8
description: Variables de entorno de apps/web, por qué API_URL no es NEXT_PUBLIC, y qué hace cada archivo de configuración (package.json, Next, TypeScript, ESLint, PostCSS, shadcn).
---

## Qué es y para qué

Todo lo que `apps/web` necesita para arrancar: cuatro variables de entorno (dónde está la API, qué Neon Auth usar, el
secreto de la cookie y si se genera con el mock) y un puñado de archivos de configuración heredados de los paquetes
compartidos. Los valores por ambiente (local, preview, producción) están en
[Ambientes](../operations/environments.md); el arranque desde cero, en
[Puesta en marcha local](../getting-started/local-setup.md).

## Cómo se usa

```powershell
# Opción 1: pnpm dev:all crea apps/web/.env.local desde .env.example si no existe
pnpm dev:all

# Opción 2: a mano
Copy-Item apps/web/.env.example apps/web/.env.local
```

Después completás `apps/web/.env.local`:

```dotenv
API_URL=http://127.0.0.1:8000
NEON_AUTH_BASE_URL=https://ep-XXXX.neonauth.c-2.sa-east-1.aws.neon.tech/neondb/auth
NEON_AUTH_COOKIE_SECRET=<32 caracteres o más, p. ej. openssl rand -base64 32>
# GENERATOR=mock
```

`.env.local` está en `.gitignore` (se ignora `.env*` salvo `.env.example`).

## Variables de entorno

Salen de `grep process.env` en `apps/web`. Todas se leen **solo en el servidor**; ninguna lleva `NEXT_PUBLIC_`.

| Variable | Obligatoria | Dónde se lee | Qué hace |
| --- | --- | --- | --- |
| `API_URL` | Sí | `lib/api.ts` → `apiFetch` (todo lo demás pasa por ahí) | URL de FastAPI. Sin ella, `apiFetch` tira `ApiUnreachable("Falta API_URL")` y las páginas muestran el aviso de API caída. Las specs de Playwright también la leen del entorno de la terminal (por defecto `http://127.0.0.1:8000`) para pedir `/health` |
| `NEON_AUTH_BASE_URL` | Sí (para sesión) | `lib/auth/server.ts` | Servidor de Neon Auth del **mismo branch** que la API. Se usa para crear la instancia de Auth y para pedir el JWT a `<base>/token` |
| `NEON_AUTH_COOKIE_SECRET` | Sí (para sesión) | `lib/auth/server.ts` | Secreto para firmar la cookie de sesión, de 32 caracteres o más |
| `GENERATOR` | No | `app/api/characters/generate/route.ts` | Con `mock`, la generación usa `mock-stream.ts`: no llama a la API, no gasta tokens ni cupo. Playwright lo pone solo |
| `NODE_ENV` | La pone Next | Varios | Fuera de `production` se loguean avisos de diagnóstico (`[auth] sin JWT para la API`, `[characters] save failed`, `[cards] read failed`) |

### Qué pasa si falta cada una

1. **Sin `API_URL`:** la web arranca, pero toda lectura de la API da `unavailable` y toda acción devuelve el mensaje
   de API caída.
2. **Sin las variables de Auth:** `getSessionUser()` devuelve `null` sin tirar (todo se ve como «sin sesión») y
   `getApiToken()` devuelve `null`. El primer pedido que necesite la instancia (el proxy `/api/auth/*`, ingresar)
   tira `Falta NEON_AUTH_BASE_URL: ver docs/deployment.md.`
3. **`next build` sin ninguna:** funciona. Es lo que pasa en CI.

## Por qué así

### `API_URL` no es `NEXT_PUBLIC_`

- **Por qué:** el navegador nunca habla con FastAPI. Solo el servidor de Next llama a la API (Server Components, Server
  Actions y los Route Handlers de `app/api/`), con `apiFetch`, que además agrega el JWT de la sesión. Una variable
  `NEXT_PUBLIC_` se copia en el bundle del cliente: expondría la URL de la API y no serviría para nada, porque el
  cliente no tiene cómo conseguir el JWT sin pasar por el servidor.
- **Qué se descartó:** que el navegador llame directo a FastAPI con CORS.
- **Consecuencia o costo:** todo lo que el cliente necesite de la API pasa por una Server Action o un Route Handler
  (por ejemplo `/api/characters/generate` para el stream, o `/api/characters/[id]/portrait` para la imagen del
  retrato). Ver [Autenticación](./auth.md).

### Las variables de Auth son perezosas

- **Por qué:** `createNeonAuth` tira si faltan, y `next build` importa todos los módulos. `lib/auth/server.ts` crea la
  instancia la primera vez que se usa, así el build de CI corre sin secretos.
- **Qué se descartó:** validar las variables al arrancar.
- **Consecuencia o costo:** un `.env.local` incompleto no falla al levantar `next dev`; falla (o se ve «sin sesión»)
  en el primer pedido.

### `.env.local` lo crea el script de dev

- **Por qué:** `scripts/dev.ps1` (paso 2) copia `.env.example` a `.env.local` si falta y avisa que hay que completar
  Neon Auth. Así `pnpm dev:all` arranca aunque sea la primera vez, con `API_URL` apuntando a la API local.
- **Qué se descartó:** fallar con un error si no existe.
- **Consecuencia o costo:** la copia queda con `NEON_AUTH_*` vacías hasta que las completes: la web anda, pero sin
  poder ingresar.

### `GENERATOR=mock` en la web, no en la API

- **Por qué:** el mock vive en la web (`mock.ts`, `mock-stream.ts`) para que Playwright y el trabajo de interfaz no
  dependan de la API ni del modelo. El Route Handler mira la variable **después** de chequear la sesión.
- **Qué se descartó:** un modo falso en FastAPI.
- **Consecuencia o costo:** con el mock igual hace falta sesión, y el mock no prueba el contrato real de la API.

## Archivos de configuración

| Archivo | Qué hace |
| --- | --- |
| `apps/web/.env.example` | Plantilla de las variables, con comentarios. Lo copia `scripts/dev.ps1` |
| `apps/web/package.json` | Scripts: `dev` (`next dev --port 3000`), `build`, `start`, `lint` (`eslint --max-warnings 0`), `check-types` (`next typegen && tsc --noEmit`: genera los tipos de rutas como `PageProps<"/[lang]/characters">` antes de chequear), `e2e` (`playwright test`). Next 16.5, React 19.3, `@neon/auth` |
| `apps/web/next.config.js` | `transpilePackages` con `@repo/character-sheet`, `@repo/i18n`, `@repo/rules` y `@repo/ui`: los paquetes exportan su `src/*.ts(x)` sin compilar, así que Next los transpila |
| `apps/web/tsconfig.json` | Extiende `@repo/typescript-config/nextjs.json`, suma el plugin `next` y `strictNullChecks` |
| `apps/web/turbo.json` | Configuración de turbo del paquete (`extends: ["//"]`, todavía sin commitear): le suma al `build` `env: ["API_URL", "GENERATOR", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET"]`. En el modo estricto de turbo una variable que no está ahí no le llega a la tarea, y además entran en el hash: un build contra otra API o con el mock no se reutiliza desde la caché. Ver [Monorepo](../getting-started/monorepo.md#turbojson) |
| `apps/web/eslint.config.js` | Reexporta `nextJsConfig` de `@repo/eslint-config/next-js`, que lintea `.js`, `.ts` y `.tsx` con typescript-eslint (ver [Tooling](../packages/tooling.md)) |
| `apps/web/postcss.config.mjs` | Solo `@tailwindcss/postcss` (Tailwind 4) |
| `apps/web/components.json` | Configuración de shadcn: estilo `base-nova`, CSS en `packages/ui/src/styles/globals.css`, componentes en `@repo/ui/components`, íconos `lucide` |
| `apps/web/playwright.config.ts` | Ver [Tests de la web](./testing.md) |
| `apps/web/proxy.ts` | El middleware de Next 16 (i18n). Ver [Rutas e idiomas](./routing-and-i18n.md) |
| `apps/web/AGENTS.md` y `CLAUDE.md` | Avisos para agentes: Next 16 cambió APIs y convenciones, hay que leer `node_modules/next/dist/docs/` antes de escribir código. El bloque lo escribe y vuelve a agregar `next dev` |
| `apps/web/README.md` | El README por defecto de `create-next-app`; no describe este proyecto |
| `apps/web/.gitignore` | Ignora `.env*` (salvo `.env.example`), `.next/`, `/e2e/.auth/` y `next-env.d.ts` |
| `apps/web/public/` | Logos e imágenes estáticas (`logo-infinito.svg`, `los-tomos.svg`, `cenizo.webp`, `farolera.webp`…) y los SVG que dejó la plantilla |

## Qué se hizo

- `4e5f3f2`: `transpilePackages` para los paquetes del monorepo.
- `26aaf53` (#11): Neon Auth en la web (`NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET`).
- `e16bf3c` (#15): `apps/web/.env.example` con las cuatro variables, al pasar al generador real (y `GENERATOR=mock`
  para no gastar tokens). En el mismo PR, `scripts/dev.ps1` empieza a crear `.env.local` si falta.

## Trampas

- **Mismo Neon Auth que la API.** Si `NEON_AUTH_BASE_URL` apunta a otro branch, todo da 401.
- **No agregar `NEXT_PUBLIC_API_URL`** «para el cliente»: rompe la regla de que el navegador no habla con la API.
- **`GENERATOR=mock` en producción** haría que nadie genere personajes de verdad (y sin gastar cupo). Va solo en
  local o en Playwright.
- **Una variable de entorno nueva que lea el servidor de Next** tiene que sumarse a `build.env` de
  `apps/web/turbo.json`: si no, turbo no se la pasa al `build` y el lint (`turbo/no-undeclared-env-vars`) avisa.
- **Un paquete nuevo de `packages/` que exporte TS sin compilar** tiene que sumarse a `transpilePackages`.
- **`check-types` necesita `next typegen`:** sin él, `PageProps<…>` y `RouteContext<…>` no existen y `tsc` falla.
