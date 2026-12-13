---
title: Rutas e idiomas
sidebar_label: Rutas e idiomas
sidebar_position: 2
description: Cómo proxy.ts elige el idioma y traduce las URLs, y cómo el layout y los diccionarios leen el idioma en el servidor.
---

La web está en tres idiomas (`es`, `en`, `pt`) y cada URL pública lleva el prefijo del idioma y los segmentos traducidos: `/es/personajes`, `/en/characters`, `/pt/personagens`. Las carpetas de `app/[lang]/` usan siempre el segmento **canónico en inglés** (`characters`). Lo que une las dos cosas es `apps/web/proxy.ts`, con las funciones de `@repo/i18n`.

El contrato completo entre paquetes (tabla de segmentos, terminología por idioma, distancias) está en [Internacionalización](../i18n.md). Esta página explica la parte de `apps/web`.

## Piezas

| Archivo | Tipo | Qué hace |
| --- | --- | --- |
| `apps/web/proxy.ts` | Proxy de Next 16 | Decide idioma, redirige o reescribe la URL y recuerda el idioma en la cookie `NEXT_LOCALE` |
| `apps/web/app/[lang]/layout.tsx` | Server Component (layout raíz) | `<html lang>`, fuentes, metadata por defecto, `generateStaticParams` de los tres idiomas |
| `apps/web/app/[lang]/dictionaries.ts` | Módulo de servidor | `getLocale`, `getDictionary`, `pageMetadata`, tipo `Dictionary` |
| `apps/web/app/[lang]/dictionaries/es.json` | Datos | Textos en español. **Define el tipo** de los tres |
| `apps/web/app/[lang]/dictionaries/en.json` | Datos | Textos en inglés |
| `apps/web/app/[lang]/dictionaries/pt.json` | Datos | Textos en portugués de Brasil |

Funciones de `@repo/i18n` que se usan acá: `parsePath`, `canonicalizePath`, `localizePath`, `href`, `alternates`, `negotiateLocale`, `isLocale`, `LOCALES`, `DEFAULT_LOCALE` (`es`), `HTML_LANG` (`pt` se publica como `pt-BR`), `LOCALE_COOKIE` (`NEXT_LOCALE`), `GENERATE_PARAM` y `hasGenerateParam`.

## Tabla de rutas

| Carpeta canónica | es | en | pt |
| --- | --- | --- | --- |
| `/` | `/es` | `/en` | `/pt` |
| `/characters` | `/es/personajes` | `/en/characters` | `/pt/personagens` |
| `/sign-in` | `/es/ingresar` | `/en/sign-in` | `/pt/entrar` |
| `/sheet` | `/es/hoja` | `/en/sheet` | `/pt/ficha` |
| `/sheet/primitives` | `/es/hoja/primitivas` | `/en/sheet/primitives` | `/pt/ficha/primitivas` |
| `/sheet/dev/abilities` | `/es/hoja/dev/atributos` | `/en/sheet/dev/abilities` | `/pt/ficha/dev/atributos` |
| `/sheet/dev/header` | `/es/hoja/dev/cabecera` | `/en/sheet/dev/header` | `/pt/ficha/dev/cabecalho` |
| `/forge` | `/es/forja` | `/en/forge` | `/pt/forja` |
| `/forge/armor` | `/es/forja/armaduras` | `/en/forge/armor` | `/pt/forja/armaduras` |
| `/forge/magic-items` | `/es/forja/objetos-magicos` | `/en/forge/magic-items` | `/pt/forja/itens-magicos` |
| `/forge/trinkets` | `/es/forja/baratijas` | `/en/forge/trinkets` | `/pt/forja/bugigangas` |
| `/forge/gear` | `/es/forja/objetos-no-magicos` | `/en/forge/gear` | `/pt/forja/itens-comuns` |
| `/herbarium` | `/es/herbolario` | `/en/herbarium` | `/pt/herbario` |
| `/arcana` | `/es/arcana` | `/en/arcana` | `/pt/arcana` |
| `/feats` | `/es/dotes` | `/en/feats` | `/pt/talentos` |
| `/bestiary` | `/es/bestiario` | `/en/bestiary` | `/pt/bestiario` |

Las cuatro pestañas de la Forja que no son Armas son subcarpetas de `forge/`: `/forja` es la de armas.

:::warning Un segmento traducido no se repite dentro de un idioma
`SEGMENTS` (en `packages/i18n/src/routes.ts`) se traduce segmento por segmento, y para leer una URL se usa un mapa por
idioma de segmento traducido → canónico (`TO_CANONICAL`), sin mirar en qué carpeta está. Si dos canónicos se
tradujeran igual en el mismo idioma, uno pisaría al otro. Entre idiomas sí pueden coincidir (`armaduras` es `armor` en
`es` y en `pt`). Los segmentos van además sin tildes ni mayúsculas (`objetos-magicos`), para que la URL no dependa de
cómo se codifiquen. Lo controla el test `never repeats a translated segment within a locale, and writes them without
accents` de `packages/i18n/src/i18n.test.ts`.
:::

El segmento `dev` no está en la tabla `SEGMENTS`, así que queda igual en los tres idiomas. Los segmentos viejos del tomo "Civiles" (`civiles`, `civis`, `civilians`) se leen como `characters` en cualquier idioma, para que los links viejos sigan andando.

El parámetro que abre el generador también está traducido: `?generar` (es), `?generate` (en), `?gerar` (pt). Al leer se acepta cualquiera de los tres (`hasGenerateParam`).

## `proxy.ts` paso a paso

Next 16 llama `proxy` a lo que antes era `middleware`. El archivo exporta la función `proxy(request)` y un `config.matcher`.

### Qué pedidos pasan por el proxy

```ts
matcher: ["/((?!_next|api|.*\\..*).*)"]
```

Quedan afuera los internos de Next (`/_next/...`), todo lo que empieza con `api` (en particular `/api/auth/*`, el proxy de Neon Auth) y cualquier ruta con un punto (archivos: `favicon.ico`, `.svg`, `.png`). Todo lo demás pasa.

### Paso 1: ruta sin prefijo de idioma

`parsePath(pathname)` devuelve `undefined` si el primer segmento no es `es`, `en` ni `pt`. En ese caso:

1. La ruta se **interpreta como española**: `canonicalizePath(pathname, "es")` (`/personajes` → `/characters`).
2. Se elige el idioma preferido (`preferredLocale`):
   1. la cookie `NEXT_LOCALE`, si tiene un idioma válido;
   2. si no, `negotiateLocale(Accept-Language)`, que respeta los pesos `q` y compara solo la parte base (`pt-BR` → `pt`);
   3. si nada coincide, `es`.
3. Redirección (307 por defecto de `NextResponse.redirect`) a `href(idioma, canónica)`, **conservando la query**.

Este paso **no** escribe la cookie: la escribe la respuesta siguiente, que ya tiene prefijo.

:::note La query al redirigir
`redirectUrl` clona `request.nextUrl` y cambia solo el `pathname`. Next reserializa la query, así que `?generar` sale como `?generar=`. Da igual: `hasGenerateParam` solo mira si la clave existe. El nombre del parámetro no se traduce al redirigir (`/personajes?generar` con el navegador en inglés termina en `/en/characters?generar=`), y también funciona porque se acepta en cualquier idioma.
:::

### Paso 2: ruta con prefijo

Con prefijo, `parsePath` devuelve `{ locale, canonical, localized }`. Por ejemplo `/pt/personagens` da `{ locale: "pt", canonical: "/characters", localized: "/personagens" }`. Después se calcula `translated = localizePath(canonical, locale)`, la URL pública correcta para ese idioma.

| Condición | Respuesta | Ejemplo |
| --- | --- | --- |
| `localized !== translated` | **Redirección** a `href(locale, canonical)` | `/es/characters` → `/es/personajes`. `/es/hoja/primitives` (mezcla) → `/es/hoja/primitivas`. `/es/civiles` → `/es/personajes` |
| `localized === translated` y `localized !== canonical` | **Rewrite** a `/${locale}${canonical}`: la URL del navegador no cambia y Next sirve la carpeta canónica | `/es/personajes` se sirve desde `app/[lang]/characters` |
| Igual en todo | `NextResponse.next()` | `/en/characters`, `/es`, `/es/arcana` |

Las tres respuestas pasan por `remember(response, locale)`, que escribe la cookie `NEXT_LOCALE` con el idioma del prefijo: `path: "/"`, `maxAge` de un año (`COOKIE_MAX_AGE`) y `sameSite: "lax"`. Así, después de usar el selector de idioma, entrar a `/` lleva al último idioma visitado.

### Diagrama de decisión

```mermaid
flowchart TD
  A["Pedido entrante"] --> M{"¿Coincide con el matcher?"}
  M -- "No: _next, api o archivo con punto" --> Z["Next lo sirve sin pasar por el proxy"]
  M -- "Sí" --> P{"¿parsePath encuentra un idioma?"}
  P -- "No" --> C["canonicalizePath(ruta, es)"]
  C --> L{"¿Cookie NEXT_LOCALE válida?"}
  L -- "Sí" --> R1["Redirect a href(cookie, canónica) + query"]
  L -- "No" --> N["negotiateLocale(Accept-Language), si no es"]
  N --> R1
  P -- "Sí" --> T{"¿localized es la traducida?"}
  T -- "No" --> R2["Redirect a href(locale, canónica) + cookie"]
  T -- "Sí" --> K{"¿localized distinta de la canónica?"}
  K -- "Sí" --> RW["Rewrite a /locale/canónica + cookie"]
  K -- "No" --> NX["next() + cookie"]
```

### Ejemplos de punta a punta

| Pedido | Cookie / Accept-Language | Resultado |
| --- | --- | --- |
| `/` | `Accept-Language: pt-BR,pt;q=0.9,en;q=0.8` | Redirect a `/pt` |
| `/` | cookie `NEXT_LOCALE=en`, `Accept-Language: pt-BR` | Redirect a `/en` (la cookie gana) |
| `/personajes` | `Accept-Language: en-US` | Redirect a `/en/characters` |
| `/personajes?generar` | `Accept-Language: fr-FR` | Redirect a `/es/personajes?generar=` (francés no se ofrece) |
| `/civiles` | `Accept-Language: es-AR` | Redirect a `/es/personajes` |
| `/es/characters` | cualquiera | Redirect a `/es/personajes` y cookie `es` |
| `/pt/sheet/primitives` | cualquiera | Redirect a `/pt/ficha/primitivas` |
| `/es/personajes` | cualquiera | Rewrite interno a `/es/characters` y cookie `es` |
| `/en/characters` | cualquiera | `next()` y cookie `en` |
| `/es/hoja` | cualquiera | Rewrite a `/es/sheet`, cuya página redirige a `/es/personajes` |
| `/fr/personajes` | sin cookie, `Accept-Language: es` | `fr` no es idioma: se lee como ruta española sin prefijo y redirige a `/es/fr/personajes`, que termina en 404 |

La mayoría de estos casos están cubiertos por `e2e/i18n.spec.ts` (ver [Tests end-to-end](./testing.md)).

:::warning Toda respuesta con prefijo escribe la cookie
La cookie se escribe en cualquier respuesta con prefijo, no solo cuando se usa el selector. Abrir un link directo a `/en/...` cambia el idioma recordado. Hay que tenerlo en cuenta con pedidos que el usuario no ve, como los prefetch de `<Link>` hacia páginas de otro idioma (los links del selector de idioma). No hay test que cubra ese caso.
:::

### Por qué no hay segmento dinámico `[tome]`

Los tomos son carpetas estáticas (`forge/`, `herbarium/`, `arcana/`, `feats/`, `bestiary/`): los que todavía no tienen contenido usan `_compendium/tome-page.tsx`, y los que sí, su propia página (la Forja, una por pestaña). Con un `[tome]` al lado de `sign-in`, el router de Next, al precargar, confundía `/es/ingresar` (que el proxy reescribe a `/es/sign-in`) con `/es/[tome]` y pedía un tomo inexistente. Ver [Layout y componentes](./layout-components.md).

## `app/[lang]/layout.tsx`: el layout raíz

No hay `app/layout.tsx`: el layout raíz es `app/[lang]/layout.tsx`, y por eso `lang` es un **root param** que `next/root-params` puede leer desde cualquier Server Component.

| Export | Qué hace |
| --- | --- |
| `generateStaticParams()` | Devuelve `LOCALES.map((lang) => ({ lang }))`: las páginas se generan en el build para `es`, `en` y `pt` |
| `generateMetadata()` | Título por defecto `dict.site.name` ("Compendios Infinitos"), plantilla `%s · Compendios Infinitos` y `description` del diccionario |
| `default RootLayout` | `<html lang={HTML_LANG[locale]}>` con las variables de fuente, y un `<div className="ci-frame">` con `ParchmentFilters`, `Texture` (manchas), `Header`, la página, `Footer` y `Texture` (grano) |

Fuentes con `next/font/google`, expuestas como variables CSS en `<html>` y consumidas por los tokens de `@repo/ui` (`--font-display`, `--font-serif`, `--font-mono`):

| Fuente | Variable | Uso |
| --- | --- | --- |
| Bodoni Moda (normal e itálica) | `--typeface-bodoni` | Títulos (`display`) |
| EB Garamond (normal e itálica) | `--typeface-garamond` | Texto corrido |
| Courier Prime (400 y 700) | `--typeface-courier` | Rótulos tipo máquina de escribir |

Las otras fuentes se cargan más abajo: Montserrat en `sheet/layout.tsx` (hoja de personaje) y Caveat en `characters/fonts.ts` (notas manuscritas del generador). Ver [Páginas y rutas](./pages.md) y [Generador de personajes](./characters-generator.md).

## `app/[lang]/dictionaries.ts`

Sigue la guía de i18n de Next 16: diccionarios JSON cargados **solo en el servidor** con `import()` dinámico, uno por idioma.

| Export | Firma | Qué hace | Quién lo usa |
| --- | --- | --- | --- |
| `Dictionary` | `typeof import("./dictionaries/es.json")` | Tipo del diccionario. Sale de `es.json` | Client Components que reciben una parte por props (`characters.tsx`, `sign-in-form.tsx`, `header-dev.tsx`) y `sheet/primitives/page.tsx` |
| `hasLocale` | alias de `isLocale` | Valida un idioma | Solo `getLocale` (se exporta pero nadie más lo importa) |
| `getLocale()` | `Promise<Locale>` | `await lang()` de `next/root-params`; si el prefijo no es un idioma, `notFound()` | Layout, todas las páginas, `frame.tsx`, `tome-page.tsx` |
| `getDictionary()` | `Promise<Dictionary>` | Carga el JSON del idioma actual | Layout, páginas, `frame.tsx`, `tome-page.tsx` |
| `pageMetadata(canonical, { title?, description? })` | `Promise<Metadata>` | Título y descripción traducidos, `alternates.canonical` y `alternates.languages` (hreflang) | `generateMetadata` de cada página |

`next/root-params` solo funciona en Server Components: no en Client Components, Server Actions ni Route Handlers. Por eso `actions.ts` y `sign-in/actions.ts` reciben el idioma como argumento o como campo oculto del formulario, y la ruta de generación (`app/api/characters/generate/route.ts`, que además vive fuera de `[lang]`) lo recibe como `locale` en el cuerpo JSON.

### `pageMetadata` y hreflang

Para `pageMetadata("/characters", ...)` en portugués genera:

| Campo | Valor |
| --- | --- |
| `alternates.canonical` | `/pt/personagens` |
| `alternates.languages.es` | `/es/personajes` |
| `alternates.languages.en` | `/en/characters` |
| `alternates.languages["pt-BR"]` | `/pt/personagens` |
| `alternates.languages["x-default"]` | `/personajes` (sin prefijo: el proxy lo manda al idioma de cada visitante) |

Las claves de `languages` usan `HTML_LANG` (por eso `pt-BR`). El test `pages declare their alternates (hreflang) and canonical URL` lo verifica.

:::note Sin `metadataBase`
Las URLs de `alternates` son relativas y el layout no define `metadataBase`. Next las completa con su base por defecto, que no es el dominio público. Para que `canonical` y `hreflang` salgan con el dominio de producción hay que sumar `metadataBase` en `layout.tsx`.
:::

## Los diccionarios JSON

Los tres archivos tienen 425 líneas y exactamente las mismas claves. El tipo `Dictionary` sale de `es.json`, y el mapa `dictionaries: Record<Locale, () => Promise<Dictionary>>` obliga a que `en.json` y `pt.json` lo cumplan: **si a uno le falta una clave, falla la compilación**. Una clave de más no falla (TypeScript no controla claves sobrantes en un JSON importado).

| Sección | Contenido | Quién la lee |
| --- | --- | --- |
| `site` | `name` ("Compendios Infinitos" en los tres) y `description` | `layout.tsx`, portada, `Brand` de `frame.tsx` |
| `header` | Rótulos del menú, "Crear personaje", "Ingresar" / "Mi cuenta", "Idioma" | `Header` de `frame.tsx` |
| `footer` | "Volver arriba" | `Footer` |
| `tomes` | Rótulos comunes y, por id de tomo, `name`, `description` y `contents` | Menú, tarjetas de tomo, `tome-page.tsx` |
| `home` | Textos de la portada, incluidas las dos criaturas de muestra (`lamplighter`, `ashwalker`) | `page.tsx` |
| `tome` | Página "En preparación" | `tome-page.tsx` |
| `signIn` | Formulario de ingreso | `sign-in/page.tsx` y `sign-in-form.tsx` |
| `characters` | Página de personajes, drawer del generador (`drawer`, con `drawer.stages`: lo que muestra el encabezado mientras genera; `drawer.equipment`, `drawer.backstory` y `drawer.extendedHint`: los selects de equipo y largo de la historia y su aviso de la tercera hoja; `drawer.scoring` y `drawer.scoringGuide`: el select del método de puntuaciones y el modal «¿Cómo funciona?»), rótulos de opciones (`options.setting`, `options.disposition`, `options.age`, `options.equipment`, `options.backstory`, `options.scoring`, `options.tone`) y el editor de compra de puntos de la hoja (`pointBuy`) | `characters/page.tsx` y `characters.tsx` |
| `sheetDev` | Títulos de las páginas de desarrollo, valores de ejemplo (`sample`) y rótulos del muestrario (`primitives`) | `sheet/primitives/page.tsx`, `sheet/dev/*` |
| `forge` | Las páginas de la Forja: `tabs` (por categoría: nombre, renglón, título, bajada y placeholder de la búsqueda), los filtros, la lista y el aviso de las pociones (`potionsBefore`, `potionsLink`, `potionsAfter`) | `forge/forge-page.tsx` |
| `cards.forge` | La tarjeta de un objeto: categorías, secciones (`sections` en plural para los títulos, `items` en singular para «Forja · Anillo»), rarezas, monedas, unidades, daño, propiedades, dominio, CA y tiempos de ponerse y quitarse. `feminine` lista las secciones de género femenino, para concordar la rareza («Vara, rara») | `card-view.tsx`, `forge-form.tsx`, `forge-format.ts`, `library/page.tsx` |

Los textos con huecos usan `{clave}` (`"Éxito {n}"`) y se completan con `fill` de `_compendium/fill.ts`.

:::tip Sumar un texto
Agregá la clave en `es.json` primero (eso cambia el tipo) y después en `en.json` y `pt.json`. `pnpm --filter web check-types` avisa si falta alguna. En portugués usá la terminología oficial de D&D en Brasil y en inglés la de la SRD 5.2; ver [Internacionalización](../i18n.md) y el [Glosario](../glossary.md).
:::

Los mensajes de error de las Server Actions y de la ruta de generación no están en los JSON: viven como objetos `Localized` en `characters/api-errors.ts` (entre ellos `GENERATION_FAILED`, que usan la ruta y `stream.ts` al leer el evento `error`), `characters/actions.ts` y `sign-in/actions.ts`, y se traducen con `translate(texto, idioma)`.
