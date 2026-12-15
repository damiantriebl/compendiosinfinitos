---
title: Layout y componentes compartidos
sidebar_label: Layout y componentes
sidebar_position: 4
description: Las piezas de _compendium (cabecera, menú, pie, tarjetas de tomo, íconos, selector de idioma, retrato, decoraciones) y los estilos propios de globals.css.
---

`app/[lang]/_compendium/` junta lo que comparten las páginas: el marco (cabecera y pie), el menú de tomos, las tarjetas y los íconos de los tomos, la página genérica de tomo, las pestañas de secciones, el selector de idioma, el botón de cuenta, el retrato dentro de la hoja y las decoraciones SVG. El guion bajo la convierte en **carpeta privada** del App Router: no genera rutas.

Los componentes base (botones, tarjetas, separador, menú desplegable, drawer, diálogo, inputs) y los tokens de color y tipografía vienen de `@repo/ui`. Acá solo queda lo propio del sitio.

## Resumen de archivos

| Archivo | Tipo | Exporta | Lo usan |
| --- | --- | --- | --- |
| `frame.tsx` | Server Components async | `Header`, `Footer`, `TomeIndex`, `FeaturedTomeCard` | `layout.tsx` (cabecera y pie), `page.tsx` (tomos) |
| `nav-links.tsx` | Client Component | `NavLinks`, `NavItem` | `Header` |
| `language-switcher.tsx` | Client Component | `LanguageSwitcher` | `Header` |
| `account-link.tsx` | Client Component | `AccountLink` | `Header` |
| `decorations.tsx` | Componentes sin estado (sirven en servidor y cliente) | `Texture`, `WavyRule`, `Waves`, `Ground`, `GroundProps` | `layout.tsx`, `page.tsx`, `frame.tsx`, `tome-page.tsx`, `characters.tsx` y sus diálogos y los `card-forms/*` |
| `foreign-service-worker.tsx` | Client Component | `ForeignServiceWorkerCleanup` | `layout.tsx`. Compendios no usa service workers: si aparece uno en el origen (de otra app que corrió en `localhost:3000`), lo desregistra, borra Cache Storage y recarga una vez. Sin esto, un service worker ajeno con cache-first sobre `/_next/static` servía CSS de otra versión |
| `tome-page.tsx` | Server Component | `TomePage`, `TomeHero`, `tomeMetadata` | Arcana, Herbolario, Dotes, la Forja, el Bestiario y la página dev de pestañas (`TomeHero`); `TomePage` no la usa ningún tomo |
| `tome-tabs.tsx` | Componente sin estado (Server Component) | `TomeTabs`, `TomeSection`, `TomeTabsProps` | Arcana (`arcana-tabs.tsx`, forma `aside`) y la Forja (`forge-page.tsx`, forma `row`) |
| `tome-icons.tsx` | Componentes SVG | `CharactersIcon`, `ForgeIcon`, `HerbariumIcon`, `ArcanaIcon`, `FeatsIcon`, `BestiaryIcon` | `tomes.tsx` (el `icon` de cada tomo) |
| `forge-icons.tsx` | Datos | `FORGE_ICONS` | Las pestañas de la Forja: un ícono de línea por categoría |
| `tomes.tsx` | Datos | `TomeId`, `Tome`, `TOMES`, `TOMES_WITH_GENERIC_PAGE`, `ICON_STROKE` | `frame.tsx`, `page.tsx`, `tome-page.tsx`, `arcana-tabs.tsx`, `library/page.tsx` |
| `sheet-portrait.tsx` | Client Component | `SheetPortrait`, `SheetPortraitLabels` | `characters.tsx` y `shared/[token]/page.tsx` |
| `fill.ts` | Función pura | `fill` | `sheet/primitives/page.tsx`, `sign-in/page.tsx`, `shared/[token]/page.tsx`, `characters.tsx`, `character-portrait.tsx`, `point-buy-dialog.tsx` |

## Cómo se arma la pantalla

```mermaid
flowchart TD
  L["layout.tsx: html + body"] --> SW["ForeignServiceWorkerCleanup (cliente)"]
  L --> F["div.ci-frame"]
  F --> PF["ParchmentFilters (@repo/ui): filtros SVG"]
  F --> T1["Texture layer=stains (z-index 0)"]
  F --> H["Header (frame.tsx): header.ci-masthead"]
  F --> P["children: la página"]
  F --> FT["Footer (frame.tsx)"]
  F --> T2["Texture layer=grain (z-index 5)"]
  H --> TOP["div.ci-masthead__top"]
  TOP --> HB["HeaderBrand: logo + regla + nombre"]
  TOP --> ACT["div.ci-header__actions"]
  ACT --> LS["LanguageSwitcher (cliente)"]
  ACT --> AL["AccountLink (cliente)"]
  ACT --> CC["Link Crear personaje"]
  H --> NAV["nav.ci-nav: reglas dobles de borde a borde"]
  NAV --> NL["NavLinks (cliente): un link por tomo + Biblioteca con sesión"]
```

## `frame.tsx`

Todos sus componentes son **Server Components async**: cada uno lee `getLocale()` y `getDictionary()` por su cuenta, en vez de recibirlos por props.

| Componente | Qué renderiza | Detalles |
| --- | --- | --- |
| `HeaderBrand` (local) | La marca de la cabecera: el logo `/logo-infinito.svg` (180 × 79, con `preload`), una regla vertical y el nombre en dos líneas, «Compendios» e «Infinitos» | Link a `/{lang}` con `aria-label={dict.site.name}`; el logo va con `alt=""` y el nombre con `aria-hidden`, así se lee una sola vez. Las dos palabras del nombre están escritas en el código, no salen del diccionario |
| `Brand` (local) | Logo chico + nombre del sitio, link a `/{lang}` | Lo usa solo el pie, con `size="small"` (44 px). La rama `large` sigue en el código pero nada la usa |
| `Header` | `header.ci-masthead`: arriba, `HeaderBrand` a la izquierda y las acciones a la derecha; abajo, el `nav` de tomos | Las acciones son el selector de idioma, `AccountLink` hacia `/sign-in` y, cerrando la fila, el botón "Crear personaje" (abre el generador con `GENERATE_PARAM`). El `nav` (`aria-label={dict.header.tomesNav}`) lleva las reglas dobles de borde a borde de la página y los links en el ancho del contenido. Los ítems son `NAV_TOMES` (todos los `TOMES` menos `herbarium`, que vive dentro de Arcana) y, al final, «Biblioteca» con `signedInOnly: true` |
| `Footer` | Líneas `Waves`, `Brand` chico, "Volver arriba" y la atribución de la SRD | "Volver arriba" es un `<a href="#">`. Abajo, un párrafo con `dict.footer.srd`, el link a la licencia CC-BY-4.0 (`rel="license noopener"`) y `dict.footer.notAffiliated`: la licencia de la SRD 5.2 exige la atribución, y conjuros, dotes y reglas salen de ahí |
| `TomeIndex` | Los tomos que no son el destacado, como el índice de un libro (`<ol class="ci-index">`): una fila por tomo con ícono, nombre, línea de puntos y descripción | Recibe `tomes` y `labelledBy` (el id del título de la sección). Toda la fila es el link, así que su nombre accesible es "nombre + descripción" |
| `FeaturedTomeCard` | Tarjeta grande del tomo destacado | Dos acciones: "Generar con IA" (`path?generar`) y "Hoja en blanco" (`path`). El título también es link |

## `nav-links.tsx`

Client Component. Recibe los ítems ya armados en el servidor (`{ href, label, signedInOnly? }`) y hace solo lo que necesita del navegador:

1. **El link activo.** Con `usePathname()`, un ítem está activo si la ruta actual es la suya o empieza con la suya más `/`. El activo lleva `aria-current="page"`, va en oxblood y le cuelga una cinta de marcapáginas debajo de la regla (`.ci-nav__link[aria-current="page"]::after`). Como la comparación es por prefijo, `/es/personajes/{id}` marca Personajes y `/es/arcana/herbolario` marca Arcana.
2. **Biblioteca solo con sesión.** Filtra los `signedInOnly` con `useSignedIn()`.

Hasta 760 px el menú se desplaza en horizontal y la cinta se cortaría, así que se esconde y el activo se marca con subrayado.

**Por qué es cliente:**

- **Por qué:** la ruta actual y la sesión solo se pueden leer en el servidor desde la página, no desde el layout sin volverlo dinámico. Leyéndolas en el cliente, el layout sigue estático (lo dice el comentario del componente).
- **Qué se descartó:** la versión anterior, con `header-bar.tsx` (un `HeaderBar` que medía en `useLayoutEffect` si el menú entraba en la fila y ponía `data-layout="inline"` o `"stacked"`) y un `library-link.tsx` aparte. Las dos se borraron en `ab95e76`, cuando la cabecera pasó al diseño de papel claro con el menú en su propia fila entre reglas dobles: con el menú siempre abajo ya no hay nada que medir.
- **Consecuencia o costo:** antes de hidratar ningún link está marcado como activo por sesión: «Biblioteca» aparece un instante después.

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
| `Ground` | `GroundProps`: `seed`, `lines`, `amplitude`, `wavelength`, `perspective`, `flatten`, `dashEvery`, `dashes`, `style` | El piso de las fichas del bestiario de la portada: líneas topográficas generadas a partir de la semilla; con los mismos valores sale siempre el mismo dibujo |

## `tome-page.tsx`

El encabezado que usan todos los tomos y la página "en preparación" para un tomo sin contenido propio. Hoy todos los tomos tienen página propia, así que `TomePage` no la usa ninguno.

| Export | Qué hace |
| --- | --- |
| `tomeMetadata(id)` | Devuelve una función `generateMetadata` que arma `pageMetadata("/" + id, { title, description })` con los textos del tomo |
| `TomeHero({ id, lede?, aside?, below? })` | Server Component: el encabezado del tomo, con ícono, nombre y descripción (o `lede`, si viene). `aside` va a la derecha en pantallas anchas (el selector de Arcana); `below`, debajo de todo, a todo el ancho y antes de las olas (la fila de pestañas de la Forja). Lo usan Arcana, Herbolario, Dotes, la Forja, el Bestiario (con el índice de criaturas en `below`) y la página dev de pestañas |
| `TomePage({ id })` | Server Component: `TomeHero`, tarjeta "En preparación" y link de vuelta a `/{lang}#tomes` |
| `findTome(id)` (local) | Busca el tomo en `TOMES_WITH_GENERIC_PAGE`; si no está (por ejemplo `characters`), `notFound()` |

:::note Por qué no hay `[tome]`
Cada tomo tiene su carpeta estática. No se usa un segmento dinámico `app/[lang]/[tome]` a propósito: con rutas traducidas, al precargar, el router de Next confundía `/es/ingresar` (la URL no coincide con la carpeta, el proxy la reescribe a `/es/sign-in`) con `/es/[tome]` y pedía un tomo inexistente. Los segmentos dinámicos que sí hay (`characters/[id]`, `shared/[token]`) cuelgan de un segmento estático. Ver [Rutas e idiomas](./routing-and-i18n.md#por-qué-no-hay-segmento-dinámico-tome).
:::

## `tome-tabs.tsx`

`TomeTabs` es el selector de secciones de un tomo cuando cada sección es **una página propia**: cada opción es un
`Link` a `href(locale, path)`, no estado del cliente, así que funciona sin JavaScript y cada pestaña tiene su URL, su
metadata y su botón «atrás».

| Prop | Qué es |
| --- | --- |
| `label` | El nombre del `<nav>` («Secciones de la Forja») |
| `sections` | `TomeSection[]` en orden: `{ path, icon, name, line }`. `path` es la ruta canónica (`/forge/armor`) e identifica a la sección; `icon`, un ícono de línea (`FORGE_ICONS`) o el de un tomo; `line`, el renglón de abajo del nombre |
| `current` | La ruta de la página actual: esa pestaña lleva `aria-current="page"`, el borde oxblood y la sombra de abajo. Las otras van con borde sepia sobre el papel a medias |
| `locale` | Para armar los links traducidos |
| `variant` | `aside`: dos opciones grandes, una al lado de la otra, para el `aside` de `TomeHero` (Arcana: Conjuros y Herbolario). `row`: una tarjeta por sección en una fila a todo el ancho, para el `below` de `TomeHero` (la Forja, con cinco) |

En pantallas angostas la fila `row` se desplaza en horizontal. La pestaña actual lleva
`scroll-initial-target: nearest`, así la fila arranca mostrándola (en un teléfono, «Baratijas» no queda escondida a la
derecha). Es solo CSS: donde el navegador no lo soporta, la fila arranca desde la primera.

`app/[lang]/arcana/dev/tome-tabs/page.tsx` es una página de desarrollo con las dos formas (`?actual=armor` marca otra pestaña de la fila).

## `tome-icons.tsx`

Las ilustraciones de los tomos: una silueta rellena por tomo (`CharactersIcon`, `ForgeIcon`, `HerbariumIcon`, `ArcanaIcon`, `FeatsIcon`, `BestiaryIcon`), separadas de la lámina `public/los-tomos.svg` (commit `778e090`, «portada con los tomos ilustrados»). Son SVG en línea con `fill="currentColor"`, `aria-hidden` y `width`/`height` al 100 %: toman el color del texto y el tamaño se lo da quien los pone (`size-24` en la tarjeta destacada, `size-18` en `TomeHero`, `size-9` en la biblioteca).

- **En línea y no la lámina:** con `currentColor` cada ícono toma el color del texto de quien lo pone (en el índice de la portada, la fila entera pasa a oxblood al pasar el mouse). La lámina `public/los-tomos.svg` queda como fuente del dibujo: ninguna página la carga.
- Se usan en la tarjeta destacada y el índice de la portada, en `TomeHero`, en `ArcanaTabs` (Conjuros con el ícono de Arcana, Herbolario con el suyo) y en las tarjetas de la biblioteca (el ícono del tomo de cada tipo).

## `tomes.tsx`

| Export | Qué es |
| --- | --- |
| `TomeId` | `"characters"`, `"forge"`, `"herbarium"`, `"arcana"`, `"feats"` o `"bestiary"`: seis tomos. Es el segmento canónico de la ruta y la clave en `dict.tomes` |
| `Tome` | `{ id, icon, featured?, hasOwnPage? }`. `icon` es un componente de `tome-icons.tsx`, `featured` marca el tomo principal y `hasOwnPage` el que tiene página propia |
| `TOMES` | Los tomos en orden. Solo `characters` tiene `featured`; todos tienen `hasOwnPage` (la Forja con sus cinco pestañas; el Herbolario redirige a su pestaña de Arcana; el Bestiario, una criatura por página) |
| `TOMES_WITH_GENERIC_PAGE` | `TOMES` sin los que tienen página propia: hoy ninguno |
| `ICON_STROKE` | Los atributos comunes de los íconos de línea de las secciones (`forge-icons.tsx`): trazo de 1,5 sobre 48 × 48 |

El Herbolario está en `TOMES` (tiene nombre, ícono y URL propia) pero el menú de la cabecera (`NAV_TOMES` en `frame.tsx`) y el índice de la portada lo filtran: vive dentro de Arcana.

Los textos (nombre, descripción, contenido) no están acá sino en `dict.tomes[id]`. La página genérica es `TomePage` de `tome-page.tsx`, que reexporta la carpeta estática de cada tomo sin contenido propio; no hay un `/[tome]` dinámico.

## `sheet-portrait.tsx`

Client Component. `SheetPortrait` pone el retrato del personaje **dentro de la hoja**: llena el recuadro de la historia completa (página 3). Al tocarlo se abre en grande en un `Dialog` de `@repo/ui` (`.ci-lightbox`); en el visor, un clic acerca al doble sobre el punto tocado (con el teclado, al centro) y otro vuelve a la lámina entera.

| Prop | Qué es |
| --- | --- |
| `src` | `portraitUrl(...)` o `sharedPortraitUrl(...)` de `lib/portraits.ts`: rutas de este sitio, no archivos de `/public` |
| `alt` | El texto alternativo («Retrato de …») |
| `labels` | `open`, `zoomIn`, `zoomOut`, `close` |
| `watermark` | Lo que se imprime sobre el retrato (el nombre del sitio). En pantalla no se ve |
| `reveal`, `onRevealed` | Recién dibujado: lo trae a la vista una vez (sin animación con `prefers-reduced-motion`), porque la página 3 queda lejos del botón «Ilustrar» |

Las imágenes van con `unoptimized`: las sirve un Route Handler que pide la sesión (o el token del link), y el optimizador de Next las pediría sin las cookies del visitante. La API ya las guarda en WebP y al tamaño final. Ver [Flujo de retratos](../architecture/flow-portrait.md).

## `fill.ts`

```ts
fill("Éxito {n}", { n: 1 }) // "Éxito 1"
```

Reemplaza cada `{clave}` de un texto del diccionario por el valor de esa clave. Si la clave no viene en `values`, deja el `{clave}` tal cual. Lo usan `sheet/primitives/page.tsx`, `sign-in/page.tsx` (el cupo), `shared/[token]/page.tsx` (el `alt` del retrato), `characters.tsx`, `character-portrait.tsx` y `point-buy-dialog.tsx`.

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
| `ci-masthead`, `ci-masthead__top`, `ci-masthead__brand`, `ci-masthead__logo`, `ci-masthead__rule`, `ci-masthead__name`, `ci-masthead__kicker`, `ci-masthead__title` | `Header` y `HeaderBrand` | Cabecera de papel claro con sombra abajo. Arriba, una fila flex que se parte (`flex-wrap`) con la marca a la izquierda y las acciones a la derecha; el logo y el nombre escalan con `clamp` |
| `ci-header__actions` | `Header` | Fila flex de las acciones, que también se parte si no entra |
| `ci-nav`, `ci-nav__links`, `ci-nav__link` | `Header` y `NavLinks` | El menú entre dos reglas dobles (`4px double`) de borde a borde; links repartidos con `space-evenly`. El activo (`aria-current="page"`) va en oxblood, en negrita y con la cinta colgando (`::after` con `clip-path`). Hasta 760 px el menú se desplaza en horizontal, sin cinta y con subrayado |
| `ci-brand__name` | `Brand` del pie | Nombre en versalitas espaciadas. El `Link` de `Brand` también lleva `ci-brand`, que no tiene reglas |
| `ci-hero__body`, `ci-hero__text`, `ci-hero__title`, `ci-hero__lede`, `ci-hero__art`, `ci-hero__compass` | Portada y `TomeHero` | Hero de dos columnas que se apilan |
| `ci-section-title` | Portada | Título de sección con línea inferior |
| `ci-tomes`, `ci-tome-featured` | Portada | Dos columnas: la tarjeta del tomo principal y el índice. Una sola columna hasta 900 px |
| `ci-index`, `ci-index__row`, `ci-index__icon`, `ci-index__name`, `ci-index__leader`, `ci-index__about` | `TomeIndex` | Una fila por tomo en una grilla alineada a la línea base; `ci-index__leader` es un `span` vacío cuyo borde punteado cae sobre el renglón. Al pasar el mouse la fila se aclara, el texto va a oxblood y el ícono se corre 4 px (sin transición con `prefers-reduced-motion`). Hasta 700 px, la descripción baja debajo del nombre y no hay puntos |
| `ci-sample`, `ci-sample__*` | `SampleSheet` de la portada | Hoja de muestra en papel rasgado, girada -1° |
| `ci-entry`, `ci-entry--art`, `ci-entry--portrait`, `ci-entry__tags`, `ci-entry__lead`, `ci-entry__note`, `ci-entry__portrait`, `ci-entry__creature` | Fichas del bestiario en la portada | Grilla de dos columnas (con `--art`, para el dibujo a la derecha; con `--portrait`, la lámina de la Farolera entre los rasgos y el texto), rasgos a máquina, descripción destacada, nota y las láminas que se salen de la aguada |
| `ci-sheet-stage` | `characters.tsx` y `shared/[token]/page.tsx` | Contenedor de la hoja (`container-type: inline-size`). En pantalla ensancha la hoja un 1,5464 `cqw` por lado para que sus marcos, y no el margen del PDF, queden alineados con la cabecera |
| `ci-card`, `ci-card__title`, `ci-card__title-mark`, `ci-card__stats`, `ci-card__stat`, `ci-card__band`, `ci-card__body`, `ci-card__actions`, `ci-card__foot` | `CardViewDialog` (`arcana/card-view.tsx`) | La tarjeta abierta como carta de conjuro: marco del color del tipo (`--frame` por `data-kind`: `--oxblood`, `--sepia`, `--moss`, `--bronze`), cápsula del nombre, casillas con filetes del marco, banda en crema, panel de texto y pie. Proporción de naipe (63:88) como mínimo |
| `ci-sheet-portrait`, `ci-sheet-portrait__watermark` | `SheetPortrait` | El retrato en el recuadro de la página 3; la marca de agua solo sale al imprimir |
| `ci-lightbox`, `ci-lightbox__image` | `SheetPortrait` | El visor en grande; con `data-zoomed`, la lámina al doble con scroll |
| `ci-plate-note`, `ci-plate-note__icon`, `ci-plate-note__text`, `ci-plate-note__title`, `ci-plate-note__action` | `PortraitNote` de `character-portrait.tsx` | El aviso de «Ilustrar personaje» antes de la hoja: pincel, título, texto y acción |
| `ci-footer__row` | `Footer` | Fila del pie |
| `ci-sheet-on-parchment` | `sheet/layout.tsx` | Solo en pantalla: la hoja usa el tono del pergamino (`--sheet-paper: var(--parchment)`) y `.sheet-page` pasa a fondo transparente |

### Variables CSS que consume

| Variable | De dónde viene |
| --- | --- |
| `--ink`, `--ink-medium`, `--ink-soft`, `--oxblood`, `--oxblood-hover`, `--sepia`, `--paper`, `--cream`, `--parchment` | Tokens de `@repo/ui` |
| `--shade`, `--papyrus`, `--papyrus-light`, `--papyrus-dark`, `--papyrus-fiber`, `--papyrus-ink` | Tokens de `@repo/ui`: la sombra del papel y el papiro del generador. Ningún color va suelto en el CSS: las transparencias se arman con `color-mix()` sobre estos tokens |
| `--font-display`, `--font-serif`, `--font-mono`, `--font-sans` | `@repo/ui`, a partir de las `--typeface-*` que define el layout con `next/font` |
| `--sheet-line`, `--sheet-ink` | `@repo/character-sheet` |
| `--sheet-paper` | `@repo/character-sheet` (no se lee: se redefine acá, dentro de `.ci-sheet-on-parchment .sheet`) |
