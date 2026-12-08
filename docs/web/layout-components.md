---
title: Layout y componentes compartidos
sidebar_label: Layout y componentes
sidebar_position: 4
description: Las piezas de _compendium (cabecera, pie, tarjetas de tomo, selector de idioma, decoraciones) y los estilos propios de globals.css.
---

`app/[lang]/_compendium/` junta lo que comparten las páginas: el marco (cabecera y pie), las tarjetas de los tomos, la página genérica de tomo, el selector de idioma, el botón de cuenta y las decoraciones SVG. El guion bajo la convierte en **carpeta privada** del App Router: no genera rutas.

Los componentes base (botones, tarjetas, separador, menú desplegable, drawer, inputs) y los tokens de color y tipografía vienen de `@repo/ui`. Acá solo queda lo propio del sitio.

## Resumen de archivos

| Archivo | Tipo | Exporta | Lo usan |
| --- | --- | --- | --- |
| `frame.tsx` | Server Components async | `Header`, `Footer`, `TomeIndex`, `FeaturedTomeCard` | `layout.tsx` (cabecera y pie), `page.tsx` (tomos) |
| `header-bar.tsx` | Client Component | `HeaderBar` | `Header` |
| `language-switcher.tsx` | Client Component | `LanguageSwitcher` | `Header` |
| `account-link.tsx` | Client Component | `AccountLink` | `Header` |
| `decorations.tsx` | Componentes sin estado (sirven en servidor y cliente) | `Texture`, `WavyRule`, `Waves` | `layout.tsx`, `page.tsx`, `frame.tsx`, `tome-page.tsx`, `characters.tsx` |
| `foreign-service-worker.tsx` | Client Component | `ForeignServiceWorkerCleanup` | `layout.tsx`. Compendios no usa service workers: si aparece uno en el origen (de otra app que corrió en `localhost:3000`), lo desregistra, borra Cache Storage y recarga una vez. Sin esto, un service worker ajeno con cache-first sobre `/_next/static` servía CSS de otra versión |
| `tome-page.tsx` | Server Component | `TomePage`, `TomeHero`, `tomeMetadata` | `bestiary` (`TomePage`); Arcana, Dotes y la Forja (`TomeHero`) |
| `tome-tabs.tsx` | Componente sin estado (Server Component) | `TomeTabs`, `TomeSection`, `TomeTabsProps` | Arcana (`arcana-tabs.tsx`, forma `aside`) y la Forja (`forge-page.tsx`, forma `row`) |
| `forge-icons.tsx` | Datos | `FORGE_ICONS` | Las pestañas de la Forja: un ícono de línea por categoría |
| `tomes.tsx` | Datos | `TomeId`, `Tome`, `TOMES`, `TOMES_WITH_GENERIC_PAGE` | `frame.tsx`, `page.tsx`, `tome-page.tsx` |
| `fill.ts` | Función pura | `fill` | `sheet/primitives/page.tsx` |

## Cómo se arma la pantalla

```mermaid
flowchart TD
  L["layout.tsx: html + body"] --> F["div.ci-frame"]
  F --> PF["ParchmentFilters (@repo/ui): filtros SVG"]
  F --> T1["Texture layer=stains (z-index 0)"]
  F --> H["Header (frame.tsx)"]
  F --> P["children: la página"]
  F --> FT["Footer (frame.tsx)"]
  F --> T2["Texture layer=grain (z-index 5)"]
  H --> HB["HeaderBar (cliente)"]
  HB --> B["Brand: logo + nombre"]
  HB --> NAV["nav: un link por tomo"]
  HB --> ACT["acciones"]
  ACT --> LS["LanguageSwitcher (cliente)"]
  ACT --> CC["Link Crear personaje"]
  ACT --> AL["AccountLink (cliente)"]
```

## `frame.tsx`

Todos sus componentes son **Server Components async**: cada uno lee `getLocale()` y `getDictionary()` por su cuenta, en vez de recibirlos por props.

| Componente | Qué renderiza | Detalles |
| --- | --- | --- |
| `Brand` (local) | Logo `/logo-infinito.svg` + nombre del sitio, link a `/{lang}` | Tamaño `large` (56 px) o `small` (44 px). El alto sale de la proporción del SVG (654/1495). `priority` solo en el grande. `alt=""` porque el nombre ya está al lado |
| `Header` | Cabecera con fondo de papel rasgado (`surface-torn`) y un `HeaderBar` con tres hijos: `Brand`, el `nav` de tomos y las acciones | El `nav` tiene un link por cada entrada de `TOMES` (`href(locale, "/" + id)`, variante `nav`). Las acciones van de los links de texto a los botones: "Conjuros", `LibraryLink`, el selector de idioma, `AccountLink` hacia `/sign-in` y, cerrando la fila, "Crear personaje" (abre el generador con `GENERATE_PARAM`). El menú va en Garamond, sin mayúsculas; sobre la banda marrón el hover es crema con subrayado (`--link-hover`), porque el oxblood no se lee ahí |
| `Footer` | Líneas `Waves`, `Brand` chico y "Volver arriba" | "Volver arriba" es un `<a href="#">` |
| `TomeIndex` | Los tomos que no son el destacado, como el índice de un libro (`<ol class="ci-index">`): una fila por tomo con ícono, nombre, línea de puntos y descripción | Recibe `tomes` y `labelledBy` (el id del título de la sección). Toda la fila es el link, así que su nombre accesible es "nombre + descripción" |
| `FeaturedTomeCard` | Tarjeta grande del tomo destacado | Dos acciones: "Generar con IA" (`path?generar`) y "Hoja en blanco" (`path`). El título también es link |

## `header-bar.tsx`

Client Component. La fila de la cabecera es una grilla de tres áreas (`brand nav actions`). Cuando el menú no entra en una sola fila, tiene que bajar a una fila propia. Eso depende del largo de los textos en cada idioma, y CSS no lo puede medir. Por eso `HeaderBar`:

1. en `useLayoutEffect`, mide el ancho **natural** de la marca (con sus márgenes: el izquierdo le deja lugar al sello), de cada link del menú (más los `gap`) y de las acciones, y lo compara con el ancho disponible de la barra (sin el padding);
2. pone `data-layout="inline"` si entra con 1 px de margen (para que el redondeo no lo haga oscilar), o `"stacked"` si no;
3. vuelve a medir con un `ResizeObserver` sobre la barra y cuando terminan de cargar las fuentes web (`document.fonts.ready`).

Como mide anchos naturales y no si el menú ya se partió, también vuelve a `inline` cuando hay lugar. Espera exactamente tres hijos (marca, menú, acciones); si falta alguno, no hace nada.

Antes de hidratar no hay `data-layout`, y `globals.css` usa una media query (`max-width: 1480px`, el ancho al que el menú en español deja de entrar) como aproximación. Debajo de 620 px todo pasa a una columna, haya o no `data-layout`.

## `language-switcher.tsx`

Client Component: un menú desplegable (`DropdownMenu` de `@repo/ui`, sobre Base UI), para poder sumar idiomas sin rehacer la cabecera.

- La cabecera vive en el layout, que no sabe la ruta actual. El selector lee la URL con `usePathname()`, saca la ruta canónica con `parsePath` y arma con `alternates` el link a **la misma página** en cada idioma. Funciona con la URL traducida y con la canónica.
- El disparador muestra el código (`ES`) y su nombre accesible es `Idioma (ES)` (contiene el texto visible, como pide WCAG).
- Cada opción es un link de verdad: `DropdownMenuLinkItem` con `render={<Link href lang hrefLang aria-current />}` y `closeOnClick`. Navega sin JavaScript propio.
- El idioma actual lleva `aria-current="page"` y una tilde (`Check`) en color `oxblood`. A los demás la tilde se les oculta con `invisible` para que el texto quede alineado.
- El teclado lo resuelve el menú: Enter o Espacio abren, las flechas recorren y Escape cierra y devuelve el foco al disparador. Lo prueba `e2e/i18n.spec.ts`.

## `account-link.tsx`

Client Component. Muestra "Ingresar" sin sesión y "Mi cuenta" con sesión. Los dos llevan a `/sign-in`. Lee la sesión **en el navegador** con `useSignedIn()` (ver [Autenticación](./auth.md)): si el layout leyera la cookie en el servidor, todas las páginas dejarían de ser estáticas. Mientras carga muestra "Ingresar".

## `decorations.tsx`

SVG decorativos, todos con `aria-hidden`:

| Componente | Props | Qué dibuja |
| --- | --- | --- |
| `Texture` | `layer: "stains" \| "grain"` | Una capa a pantalla completa con un patrón que aplica los filtros `ci-stain` (1200 px, opacidad 0.55, debajo de todo) o `ci-grain` (320 px, encima de todo). Los filtros los define `ParchmentFilters` de `@repo/ui`. El rectángulo base tiene `fillOpacity` 0.001: solo existe para que el filtro tenga dónde pintar |
| `Waves` | `style?`, `className?` | Nueve líneas topográficas a todo el ancho (viewBox 1440 × 240, `preserveAspectRatio="none"`). Sin `className` usa `ci-waves` (posición absoluta) |
| `WavyRule` | `className?` | Filete ondulado para dividir secciones: dos de las líneas de `Waves` a escala de divisor. `vectorEffect="non-scaling-stroke"` mantiene el trazo en 1 px aunque se estire |

## `tome-page.tsx`

La página "en preparación" de los tomos que todavía no tienen contenido propio.

| Export | Qué hace |
| --- | --- |
| `tomeMetadata(id)` | Devuelve una función `generateMetadata` que arma `pageMetadata("/" + id, { title, description })` con los textos del tomo |
| `TomeHero({ id, lede?, aside?, below? })` | Server Component: el encabezado del tomo, con ícono, nombre y descripción (o `lede`, si viene). `aside` va a la derecha en pantallas anchas (el selector de Arcana); `below`, debajo de todo, a todo el ancho y antes de las olas (la fila de pestañas de la Forja). Lo usan `TomePage`, Arcana, Dotes y la Forja |
| `TomePage({ id })` | Server Component: `TomeHero`, tarjeta "En preparación" y link de vuelta a `/{lang}#tomes` |
| `findTome(id)` (local) | Busca el tomo en `TOMES_WITH_GENERIC_PAGE`; si no está (por ejemplo `characters`), `notFound()` |

:::note Por qué no hay `[tome]`
Cada tomo tiene su carpeta estática que reexporta esto con su id. No se usa un segmento dinámico `app/[lang]/[tome]` a propósito: con rutas traducidas, al precargar, el router de Next confundía `/es/ingresar` (la URL no coincide con la carpeta, el proxy la reescribe a `/es/sign-in`) con `/es/[tome]` y pedía un tomo inexistente.
:::

## `tome-tabs.tsx`

`TomeTabs` es el selector de secciones de un tomo cuando cada sección es **una página propia**: cada opción es un
`Link` a `href(locale, path)`, no estado del cliente, así que funciona sin JavaScript y cada pestaña tiene su URL, su
metadata y su botón «atrás».

| Prop | Qué es |
| --- | --- |
| `label` | El nombre del `<nav>` («Secciones de la Forja») |
| `sections` | `TomeSection[]` en orden: `{ path, icon, name, line }`. `path` es la ruta canónica (`/forge/armor`) e identifica a la sección; `icon`, un ícono de línea (`FORGE_ICONS`); `line`, el renglón de abajo del nombre |
| `current` | La ruta de la página actual: esa pestaña lleva `aria-current="page"`, el borde oxblood y la sombra de abajo. Las otras van con borde sepia sobre el papel a medias |
| `locale` | Para armar los links traducidos |
| `variant` | `aside`: dos opciones grandes, una al lado de la otra, para el `aside` de `TomeHero` (Arcana: Conjuros y Herbolario). `row`: una tarjeta por sección en una fila a todo el ancho, para el `below` de `TomeHero` (la Forja, con cinco) |

En pantallas angostas la fila `row` se desplaza en horizontal. La pestaña actual lleva
`scroll-initial-target: nearest`, así la fila arranca mostrándola (en un teléfono, «Baratijas» no queda escondida a la
derecha). Es solo CSS: donde el navegador no lo soporta, la fila arranca desde la primera.

`app/[lang]/arcana/dev/tome-tabs/page.tsx` es una página de desarrollo con las dos formas.

## `tomes.tsx`

| Export | Qué es |
| --- | --- |
| `TomeId` | `"characters"`, `"forge"`, `"herbarium"`, `"arcana"`, `"feats"` o `"bestiary"`. Es el segmento canónico de la ruta y la clave en `dict.tomes` |
| `Tome` | `{ id, icon, featured?, hasOwnPage? }`. `icon` es un SVG de trazo, `featured` marca el tomo principal y `hasOwnPage` el que tiene página propia |
| `TOMES` | Los tomos en orden. Solo `characters` tiene `featured`; todos menos `bestiary` tienen `hasOwnPage` (la Forja con sus cinco pestañas; el Herbolario redirige a su pestaña de Arcana) |
| `TOMES_WITH_GENERIC_PAGE` | `TOMES` sin los que tienen página propia: hoy solo `bestiary`, que usa `TomePage` |

Los textos (nombre, descripción, contenido) no están acá sino en `dict.tomes[id]`. Algunos comentarios del archivo todavía hablan de una página genérica `/[tome]`, que ya no existe: hoy son carpetas estáticas.

## `fill.ts`

```ts
fill("Éxito {n}", { n: 1 }) // "Éxito 1"
```

Reemplaza cada `{clave}` de un texto del diccionario por el valor de esa clave. Si la clave no viene en `values`, deja el `{clave}` tal cual. Hoy solo lo usa `sheet/primitives/page.tsx`.

## `globals.css`

`app/[lang]/globals.css` importa `@repo/ui/globals.css` (tokens, tipografía, botones, tarjetas, superficies `surface-torn` y `surface-wash`) y agrega solo el layout de las páginas y la decoración que no es un componente. Casi todo va en `@layer components` para que las utilidades de Tailwind puedan pisarlo.

### Tema y base

| Regla | Qué hace |
| --- | --- |
| `@theme { --container-compendium: 1248px }` | Ancho máximo del contenido (lo usa `.ci-container`) |
| `@layer base` en `html, body` | `overflow-x: clip`, para que las decoraciones a todo el ancho no generen scroll horizontal. Es `clip` y no `hidden`: `hidden` crea un contenedor de scroll y rompe los `position: sticky` |

### Clases propias `ci-*`

| Clase | Dónde se usa | Qué hace |
| --- | --- | --- |
| `ci-frame` | `layout.tsx` | Columna flex de alto mínimo 100vh, `overflow: hidden`, base de las capas |
| `ci-layer`, `ci-layer--back`, `ci-layer--grain` | `Texture` | Capas absolutas sin eventos de puntero, con `z-index` 0 y 5 |
| `ci-container` | Varias páginas | Contenedor centrado de 1248 px con 24 px de padding lateral |
| `ci-papyrus`, `ci-papyrus__paper` | Drawer del generador | Nota en "papiro" rasgado, girada -1.2°, con fibras cruzadas en gradientes. El borde roto sale del filtro `ci-deckle` de `surface-torn` |
| `ci-chips`, `ci-chip` | Tonos del generador | Botones-chip. Los estados salen de `aria-pressed` (fondo `oxblood` y un tilde dibujado con una máscara SVG) y de `:disabled` (opacidad 0.4) |
| `ci-waves` | `Waves` | Posición absoluta a todo el ancho |
| `ci-h2`, `ci-h3-large` | Títulos | Tamaños fluidos con `clamp`, en mayúsculas |
| `ci-header__bar`, `ci-header__actions`, `ci-brand`, `ci-brand__name`, `ci-nav` | Cabecera | Grilla `brand nav actions` y sus variantes `stacked`, por media query y por tamaño de pantalla (ver `HeaderBar`) |
| `ci-hero__body`, `ci-hero__text`, `ci-hero__title`, `ci-hero__lede`, `ci-hero__compass` | Portada y `TomePage` | Hero de dos columnas que se apilan |
| `ci-section-title` | Portada | Título de sección con línea inferior |
| `ci-tomes`, `ci-tome-featured` | Portada | Dos columnas: la tarjeta del tomo principal y el índice. Una sola columna hasta 900 px |
| `ci-index`, `ci-index__row`, `ci-index__icon`, `ci-index__name`, `ci-index__leader`, `ci-index__about` | `TomeIndex` | Una fila por tomo en una grilla alineada a la línea base; `ci-index__leader` es un `span` vacío cuyo borde punteado cae sobre el renglón. Al pasar el mouse la fila se aclara, el texto va a oxblood y el ícono se corre 4 px (sin transición con `prefers-reduced-motion`). Hasta 700 px, la descripción baja debajo del nombre y no hay puntos |
| `ci-sample`, `ci-sample__*` | `SampleSheet` de la portada | Hoja de muestra en papel rasgado, girada -1° |
| `ci-seal` | `Header` | Sello con el logo, colgado del borde roto. `--seal-clearance` (146 px) es el lugar que le dejan la marca y, cuando baja a su fila, el menú. En teléfono el sello mide 96 px y la fila deja libre el lugar de abajo |
| `ci-entry`, `ci-entry--art`, `ci-entry__tags`, `ci-entry__lead`, `ci-entry__note` | Fichas del bestiario en la portada | Grilla de dos columnas (5/7; con `--art`, 7/5 para el dibujo), rasgos a máquina, descripción destacada y nota |
| `ci-footer__row` | `Footer` | Fila del pie |
| `ci-sheet-on-parchment` | `sheet/layout.tsx` | Solo en pantalla: la hoja usa el tono del pergamino (`--sheet-paper: var(--parchment)`) y `.sheet-page` pasa a fondo transparente |

Todas las clases del archivo están en uso.

### Variables CSS que consume

| Variable | De dónde viene |
| --- | --- |
| `--ink`, `--ink-medium`, `--ink-soft`, `--oxblood`, `--oxblood-hover`, `--sepia`, `--paper`, `--cream`, `--parchment` | Tokens de `@repo/ui` |
| `--shade`, `--shade-deep`, `--foxing`, `--papyrus-*`, `--link-hover` | Tokens de `@repo/ui`: las sombras y los tostados del papel, el papiro del generador y el color de hover de los links. Ningún color va suelto en el CSS: las transparencias se arman con `color-mix()` sobre estos tokens |
| `--font-display`, `--font-serif` | `@repo/ui`, a partir de las `--typeface-*` que define el layout con `next/font` |
| `--sheet-paper` | `@repo/character-sheet` (se redefine acá) |
| `--seal-clearance` | Se define en `.ci-header--dark` |
