---
title: "Flujo: navegación e idiomas"
sidebar_label: Navegación e idiomas
sidebar_position: 2
description: Qué pasa desde que el navegador pide una URL hasta que la página muestra el botón de cuenta, pasando por proxy.ts, el layout y los diccionarios.
---

Este flujo sigue un pedido de página de punta a punta: el navegador pide una URL, `proxy.ts` decide el idioma y la
carpeta, el layout y la página se renderizan en el servidor con el diccionario de ese idioma, y en el navegador el
botón de cuenta consulta la sesión. El contrato de idiomas está en [Internacionalización](../i18n.md).

## Resumen

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant P as proxy.ts
  participant L as app/[lang]/layout.tsx
  participant D as dictionaries.ts
  participant Pg as characters/page.tsx
  participant AL as AccountLink (cliente)
  participant AR as /api/auth/[...path]
  participant NA as Neon Auth

  B->>P: GET /personajes (sin prefijo)
  P->>P: parsePath da undefined
  P->>P: preferredLocale lee cookie NEXT_LOCALE o Accept-Language
  P-->>B: 307 a /es/personajes
  B->>P: GET /es/personajes
  P->>P: parsePath da locale es, canonical /characters
  P->>P: rewrite a /es/characters y cookie NEXT_LOCALE=es
  P->>L: render de app/[lang]/characters
  L->>D: getLocale() con lang() de next/root-params
  D-->>L: es
  L->>D: getDictionary()
  D-->>L: es.json
  L->>Pg: children
  Pg->>D: getLocale(), getDictionary(), searchParams
  Pg->>Pg: getSessionUser() lee la cookie de sesión (solo esta página)
  Pg-->>L: Characters con locale, dict.characters, dict.cards, siteName y signedIn
  L-->>B: HTML con html lang=es, Header, página y Footer
  B->>B: hidratación de los Client Components
  AL->>AR: GET /api/auth/get-session (lo hace useSession)
  AR->>NA: reenvía con las cookies de sesión
  NA-->>AR: sesión o null
  AR-->>AL: sesión o null
  AL->>AL: useSignedIn da true o false
  AL-->>B: Mi cuenta o Ingresar
```

## 1. `proxy.ts`: idioma y ruta

`proxy.ts` es el equivalente de Next 16 al middleware. Corre antes de cualquier página para todas las rutas que
cumplen el `matcher`:

```ts
matcher: ["/((?!_next|api|.*\\..*).*)"]
```

Quedan afuera los internos de Next (`/_next/...`), todo lo que empieza con `api` (incluido el proxy de Auth
`/api/auth/*`) y cualquier ruta con un punto (`/favicon.ico`, `/logo-infinito.svg`).

### Funciones que usa (todas de `@repo/i18n`)

| Función | Archivo | Qué hace |
| --- | --- | --- |
| `parsePath(pathname)` | `packages/i18n/src/routes.ts` | Si el primer segmento es un idioma, devuelve `{ locale, canonical, localized }`. Si no, `undefined` |
| `canonicalizePath(path, locale)` | `routes.ts` | Segmento traducido → canónico (`personajes` → `characters`), con `LEGACY_SEGMENTS` (`civiles`, `civis`, `civilians` → `characters`) |
| `localizePath(canonical, locale)` | `routes.ts` | Al revés: canónico → traducido |
| `href(locale, canonical)` | `routes.ts` | Ruta pública completa: `href("es", "/characters")` → `/es/personajes` |
| `negotiateLocale(acceptLanguage)` | `packages/i18n/src/negotiate.ts` | Ordena las etiquetas de `Accept-Language` por `q` y devuelve el primer idioma soportado (`pt-BR` → `pt`), o `es` |
| `isLocale(value)` | `packages/i18n/src/locales.ts` | `true` si es `es`, `en` o `pt` |

Y dos funciones locales de `proxy.ts`:

- `preferredLocale(request)`: la cookie `NEXT_LOCALE` si es un idioma válido; si no, `negotiateLocale` sobre el header
  `accept-language`.
- `remember(response, locale)`: escribe la cookie `NEXT_LOCALE` con `path: "/"`, un año de vida y `sameSite: "lax"`.

### Las ramas

```mermaid
flowchart TD
  req["Pedido: pathname y query"] --> match{"¿Cumple el matcher?"}
  match -->|"no: /_next, /api, archivos con punto"| skip["Sigue sin pasar por el proxy"]
  match -->|"sí"| parse["parsePath(pathname)"]
  parse --> hasPrefix{"¿Empieza con es, en o pt?"}
  hasPrefix -->|"no"| r1["canonicalizePath(pathname, es)"]
  r1 --> r1b["preferredLocale: cookie NEXT_LOCALE, luego Accept-Language, luego es"]
  r1b --> r1c["Redirect 307 a href(idioma, canónica) con la misma query"]
  hasPrefix -->|"sí"| tr["translated = localizePath(canonical, locale)"]
  tr --> isTranslated{"¿localized === translated?"}
  isTranslated -->|"no"| r2["Redirect 307 a href(locale, canonical) y cookie"]
  isTranslated -->|"sí"| isCanonical{"¿localized === canonical?"}
  isCanonical -->|"no"| r3["Rewrite a /locale + canonical y cookie"]
  isCanonical -->|"sí"| r4["NextResponse.next() y cookie"]
```

| Rama | Condición | Respuesta | Cookie `NEXT_LOCALE` |
| --- | --- | --- | --- |
| 1. Sin prefijo | `parsePath` da `undefined` | Redirect (307) a `href(preferredLocale, canonicalizePath(pathname, "es"))`. La ruta sin prefijo se lee como española porque así eran las URLs viejas | No se escribe |
| 2a. Prefijo, URL no traducida | `localized !== localizePath(canonical, locale)` | Redirect (307) a `href(locale, canonical)` | Se escribe |
| 2b. Prefijo, URL traducida distinta de la carpeta | `localized === translated` y `localized !== canonical` | Rewrite a `/${locale}${canonical}`: la URL del navegador no cambia, Next sirve la carpeta canónica | Se escribe |
| 2c. Prefijo, URL igual a la carpeta | `localized === canonical` | `NextResponse.next()` | Se escribe |

`redirectUrl` clona `request.nextUrl`, así la query viaja en el redirect. Next la vuelve a serializar: `?generar`
llega como `?generar=`, que `hasGenerateParam` lee igual (solo mira si la clave existe).

### Ejemplos

| URL pedida | Situación | Rama | Resultado |
| --- | --- | --- | --- |
| `/` | Sin cookie, `Accept-Language: pt-BR,pt;q=0.9` | 1 | 307 → `/pt` |
| `/` | Cookie `NEXT_LOCALE=en` | 1 | 307 → `/en` (la cookie gana al header) |
| `/personajes?generar` | Sin cookie, navegador en español | 1 | 307 → `/es/personajes?generar=` |
| `/personajes` | Cookie `NEXT_LOCALE=en` | 1 | 307 → `/en/characters` |
| `/civiles` | Navegador en español | 1 | 307 → `/es/personajes` (segmento viejo) |
| `/es/characters` | — | 2a | 307 → `/es/personajes`, cookie `es` |
| `/pt/civis` | — | 2a | 307 → `/pt/personagens`, cookie `pt` |
| `/es/personajes` | — | 2b | Rewrite → `/es/characters` (carpeta `app/[lang]/characters`), cookie `es` |
| `/pt/ficha/primitivas` | — | 2b | Rewrite → `/pt/sheet/primitives` |
| `/es/ingresar` | — | 2b | Rewrite → `/es/sign-in` |
| `/en/characters` | — | 2c | Sigue, cookie `en` |
| `/es`, `/es/arcana` | — | 2c | Sigue (`arcana` es igual en los tres idiomas) |
| `/en/personajes` | Segmento de otro idioma | 2c | Sigue y da 404: `personajes` no es un segmento inglés ni uno viejo, así que no se traduce |
| `/fr/x` | `fr` no es un idioma | 1 | 307 → `/es/fr/x` (con navegador en español), que después da 404 |
| `/api/auth/get-session`, `/_next/static/…`, `/logo-infinito.svg` | — | — | El proxy no corre |

:::warning Sin segmentos dinámicos en el primer nivel
Los tomos (`characters`, `forge`, `herbarium`, `arcana`, `feats`, `bestiary`) son carpetas estáticas, cada una con
su página propia. Con un `[tome]` al lado de `sign-in`, la precarga de
`/es/ingresar` caería en `[tome]` (la URL traducida no coincide con la carpeta) y daría 404. Los dinámicos que hay
cuelgan de un segmento estático: `/es/personajes/{id}` (`characters/[id]`), `/es/compartido/{token}`
(`shared/[token]`) y `/es/bestiario/{criatura}` (`bestiary/[creature]`). Detalle en [Rutas e idiomas](../web/routing-and-i18n.md#por-qué-no-hay-segmento-dinámico-tome).
:::

## 2. `app/[lang]/layout.tsx`: el layout raíz

Con la URL ya reescrita a la carpeta canónica, Next renderiza `app/[lang]/layout.tsx` (`RootLayout`), que es el layout
raíz: no hay `app/layout.tsx`.

1. **`generateStaticParams()`** devuelve `LOCALES.map((lang) => ({ lang }))`: el build prerenderiza cada página en
   `es`, `en` y `pt`.
2. **`generateMetadata()`** llama a `getDictionary()` y arma `title: { default: dict.site.name, template: "%s · …" }`
   y la descripción del sitio.
3. **`RootLayout`**:
   - `const locale = await getLocale()`;
   - `<html lang={HTML_LANG[locale]}>` (`pt` → `pt-BR`), con la variable de la única fuente del sitio, `Manrope`
     de `next/font/google` (`--typeface-site`);
   - en el `<body>`, antes del marco, `ForeignServiceWorkerCleanup` (`_compendium/foreign-service-worker.tsx`);
   - dentro de `.ci-frame`: `ParchmentFilters` (filtros SVG de `@repo/ui`), `Texture layer="stains"`, `Header`, la
     página (`children`), `Footer` y `Texture layer="grain"`.

## 3. `dictionaries.ts`: idioma y textos en el servidor

`apps/web/app/[lang]/dictionaries.ts` sigue la guía de i18n de Next 16:

- **`getLocale()`**: `await lang()` de `next/root-params` lee el parámetro `[lang]` sin pasarlo por props. Si no es un
  idioma (`hasLocale`, que es `isLocale`), llama a `notFound()`.
- **`getDictionary()`**: importa `./dictionaries/{es,en,pt}.json` según `getLocale()`. Los JSON se cargan solo en el
  servidor. El tipo `Dictionary` sale de `es.json`: si a `en.json` o `pt.json` les falta una clave, falla la
  compilación.
- **`pageMetadata(canonical, meta)`**: la metadata de cada página. `alternates.canonical` es
  `href(locale, canonical)` y `alternates.languages` tiene la URL en cada idioma (`hreflang`, con `pt-BR`) más
  `x-default`, que apunta a la ruta española (`localizePath(canonical, "es")`, sin prefijo) para que el proxy
  redirija a cada visitante a su idioma.

:::note
`next/root-params` no funciona en Server Actions ni en Route Handlers. Por eso `saveCharacter` recibe el `locale` como
argumento, `authenticate` lo lee de un `<input type="hidden" name="locale">` y la ruta de generación
(`app/api/characters/generate/route.ts`, fuera de `[lang]`) lo recibe en el cuerpo JSON, `{ data, locale }`.
:::

## 4. El header

`Header` (`_compendium/frame.tsx`) es un Server Component async que vuelve a llamar a `getLocale()` y
`getDictionary()` (las dos son baratas: el import del JSON queda cacheado). Arma:

- `HeaderBrand`: logo, regla y nombre en dos líneas, con link a `href(locale)`.
- La navegación de tomos: un ítem por tomo menos el Herbolario (`NAV_TOMES`, que vive dentro de Arcana),
  `href(locale, "/" + t.id)` con el nombre de `dict.tomes[t.id].name`, y al final «Biblioteca» (`/library`) marcada
  `signedInOnly`. Los pinta `NavLinks` (cliente): marca el activo con `aria-current="page"` comparando con
  `usePathname()` y muestra «Biblioteca» solo si `useSignedIn()` da `true`.
- `LanguageSwitcher` (cliente): con `usePathname()` y `parsePath(pathname).canonical` arma `alternates(canonical)`,
  la misma página en los tres idiomas. Cada opción es un `<Link>` con `hrefLang`. Al navegar, la rama 2 del proxy
  deja la cookie `NEXT_LOCALE` con el idioma elegido.
- El botón **Crear personaje**: `href(locale, "/characters") + "?" + GENERATE_PARAM[locale]` (`?generar`,
  `?generate`, `?gerar`).
- `AccountLink` (cliente): ver el paso 6.

Como el largo de los textos cambia con el idioma, el menú va en su propia fila, entre dos reglas dobles, debajo de la
marca y las acciones; hasta 760 px se desplaza en horizontal. Ver
[Layout y componentes](../web/layout-components.md#nav-linkstsx).

## 5. La página

Ejemplo con `/es/personajes` → `app/[lang]/characters/page.tsx`:

1. `generateMetadata()` → `pageMetadata("/characters", { title, description })` con los textos de
   `dict.characters`.
2. `CharactersPage({ searchParams })` espera en paralelo `searchParams`, `getLocale()`, `getDictionary()` y la sesión
   (`getSessionUser()`, con un `.catch` que la trata como «sin sesión» si Neon Auth no responde). Leer la sesión acá
   vuelve dinámica a esta página, no al layout.
3. Devuelve `<Characters initialOpen={hasGenerateParam(search)} locale={locale} dict={dict.characters}
   cardsDict={dict.cards} siteName={dict.site.name} signedIn={user !== null} />`. `Characters` (`characters.tsx`) es un
   Client Component: recibe solo sus partes del diccionario (`characters` y `cards`), el nombre del sitio (la marca de
   agua del retrato) y el idioma por props. Si la URL trae `?generar`, `?generate` o `?gerar`, el drawer del generador
   arranca abierto; `signedIn` decide si muestra el formulario o la invitación a ingresar.
4. `characters/layout.tsx` reexporta `sheet/layout.tsx`, que suma los estilos de `@repo/character-sheet`. La letra
   de la hoja (`--sheet-font`) es Manrope, como la del sitio (`globals.css`).

## 6. Hidratación y botón de cuenta

El layout no lee cookies de sesión: si lo hiciera, todas las páginas dejarían de ser estáticas. La sesión se lee en el
navegador:

1. El HTML llega con `AccountLink` renderizado como **Ingresar** (`useSignedIn()` da `false` mientras carga).
2. React hidrata. `useSignedIn()` (`lib/auth/client.ts`) llama a `authClient.useSession()`; `authClient` sale de
   `createAuthClient()` de `@neon/auth/next`.
3. El hook pide la sesión a `/api/auth/get-session`. El proxy de i18n no corre (el `matcher` excluye `api`).
4. `app/api/auth/[...path]/route.ts` exporta `GET = authRoute("GET")`. `authRoute` (`lib/auth/server.ts`) crea la
   instancia de Neon Auth la primera vez (`getAuth()`) y delega en `getAuth().handler().GET`, que reenvía el pedido al
   Neon Auth del branch con las cookies `__Secure-neon-auth.*`.
5. Si hay usuario, `useSignedIn()` pasa a `true` y el botón dice **Mi cuenta**. Los dos casos apuntan a
   `href(locale, "/sign-in")`.

Ingresar y cerrar sesión terminan con una recarga completa (`window.location.assign`), así que la sesión se lee una vez
por carga de página. Ver [Autenticación](./flow-auth.md).

## Errores y bordes

| Situación | Qué pasa |
| --- | --- |
| Prefijo que no es idioma (`/fr`) | Rama 1: se agrega el idioma preferido adelante y la página da 404 |
| Segmento de otro idioma (`/en/personajes`) | Rama 2c y 404 |
| `lang()` no es un idioma (por ejemplo, un pedido que no pasó por el proxy) | `getLocale()` llama a `notFound()` |
| Falta una clave en `en.json` o `pt.json` | Falla `check-types` / `build` |
| Sin variables de Neon Auth | `/api/auth/*` falla (`requireEnv` tira) y el botón se queda en **Ingresar** |
