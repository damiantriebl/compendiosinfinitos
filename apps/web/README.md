# `web`

El sitio de Compendios Infinitos: Next.js 16 (App Router) + React 19 + Tailwind 4. Tiene la portada del compendio,
los tomos (Personajes, Forja, Herbolario, Arcana, Dotes, Bestiario), el generador de personajes con la hoja de D&D
2024 editable, los retratos, la biblioteca, los links compartidos y el ingreso con cuenta (Neon Auth). Los datos y la
generación con IA están en la API de FastAPI (`apps/api`).

La documentación completa está en [`docs/web/`](../../docs/web/index.md).

## Levantarla

Desde la raíz del monorepo:

| Comando                 | Qué hace                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:all`          | Libera :3000 y :8000, crea `apps/web/.env.local` desde `.env.example` si falta y levanta web + API (`scripts/dev.ps1`) |
| `pnpm dev --filter web` | Solo la web, en `http://localhost:3000`. Para que ande hace falta la API corriendo (`pnpm --filter @repo/api dev`)     |
| `pnpm --filter web e2e` | Tests de Playwright (ver abajo)                                                                                        |

`lint` (`eslint --max-warnings 0`, con `@repo/eslint-config/next-js`), `check-types` (`next typegen && tsc --noEmit`) y
`build` corren con turbo desde la raíz: `pnpm lint`, `pnpm check-types`, `pnpm build`.

## Variables

Van en `apps/web/.env.local` (copiar de [`.env.example`](./.env.example)). Todas son **solo del servidor**: ninguna es
`NEXT_PUBLIC_`.

| Variable                  | Para qué                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `API_URL`                 | URL de FastAPI. En local, `http://127.0.0.1:8000`                                                 |
| `NEON_AUTH_BASE_URL`      | Neon Auth. Tiene que ser el **mismo** que usa la API, o toda llamada da 401                       |
| `NEON_AUTH_COOKIE_SECRET` | Secreto para firmar la cookie de sesión (32 caracteres o más)                                     |
| `GENERATOR`               | Opcional. Con `mock`, el generador falso: no llama a la API para generar, no gasta tokens ni cupo |

Las cuatro están declaradas en `build.env` de [`turbo.json`](./turbo.json): en el modo estricto de turbo, una variable
que no está ahí no le llega al build.

## El navegador nunca habla con la API

Solo el servidor de Next (Server Components, Server Actions y los Route Handlers de `app/api/`) llama a FastAPI, con
`apiFetch` de [`lib/api.ts`](./lib/api.ts). `apiFetch` agrega el JWT de Neon Auth como `Authorization: Bearer`
(`getApiToken` de `lib/auth/server.ts`), corta a los 15 s y convierte los errores de red en `ApiUnreachable`. Así la
URL de la API y el token nunca llegan al navegador. Lo que el navegador necesita en vivo (el stream de generación, los
retratos) pasa por un Route Handler de `app/api/`.

## Idiomas

`es` (por defecto), `en` y `pt`, sin librerías. Las páginas viven en `app/[lang]/` con carpetas de nombre canónico en
inglés (`app/[lang]/characters/`), pero la URL pública es la traducida (`/es/personajes`). [`proxy.ts`](./proxy.ts) (el
middleware de Next 16) usa las funciones de `@repo/i18n`:

- sin prefijo de idioma, redirige al de la cookie `NEXT_LOCALE`, al de `Accept-Language` o a español;
- con prefijo, redirige la URL canónica a la traducida y reescribe la traducida a la carpeta canónica;
- recuerda el idioma en la cookie.

Los textos de interfaz están en `app/[lang]/dictionaries/{es,en,pt}.json`. No pongas segmentos dinámicos en el primer
nivel de `app/[lang]/`: rompen la precarga de las URLs traducidas. El contrato completo está en
[`docs/i18n.md`](../../docs/i18n.md).

## Tests E2E

Playwright, en `e2e/`. `pnpm --filter web e2e` levanta `next dev` en :3100 con `GENERATOR=mock` (o reutiliza uno que
ya esté corriendo) y necesita:

- la API corriendo y `apps/web/.env.local` con el Neon Auth del mismo branch que la API;
- para la spec de retratos, la API con `PORTRAITS_BACKEND=mock`.

El proyecto `setup` (`e2e/auth.setup.ts`) crea una cuenta en Neon Auth y guarda la sesión en `e2e/.auth/user.json`
(ignorado por git); el resto de las specs arranca con esa sesión. Una spec suelta:
`pnpm --filter web exec playwright test e2e/forge.spec.ts`. E2E todavía no corre en la CI.

## Más documentación

- [Visión general](../../docs/web/index.md): stack, estructura de carpetas y qué archivo se documenta en qué página.
- [Configuración](../../docs/web/configuration.md): variables de entorno y archivos de configuración.
- [Autenticación](../../docs/web/auth.md): Neon Auth, la sesión y el JWT para la API.
- [Rutas e idiomas](../../docs/web/routing-and-i18n.md): `proxy.ts` y las URLs traducidas.
- [Páginas y rutas](../../docs/web/pages.md).
- [Layout y componentes compartidos](../../docs/web/layout-components.md).
- [Generador de personajes](../../docs/web/characters-generator.md).
- [Biblioteca y links compartidos](../../docs/web/library-and-sharing.md).
- [Tests](../../docs/web/testing.md).
