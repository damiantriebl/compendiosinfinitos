---
title: Páginas y rutas
sidebar_label: Páginas y rutas
sidebar_position: 3
description: Cada página de apps/web, qué renderiza, si se genera en el build o por pedido, y su URL en cada idioma.
---

Todas las páginas viven bajo `app/[lang]/`. Comparten el layout raíz (`app/[lang]/layout.tsx`: cabecera, pie y texturas de pergamino) y obtienen el idioma con `getLocale()` y los textos con `getDictionary()`. Cada una exporta `generateMetadata`, que usa `pageMetadata` para el título, la descripción, la URL canónica y los `hreflang` (ver [Rutas e idiomas](./routing-and-i18n.md)).

## Resumen

| Carpeta | URL es | URL en | URL pt | Render | Tipo |
| --- | --- | --- | --- | --- | --- |
| `page.tsx` | `/es` | `/en` | `/pt` | Estático (build) | Portada |
| `characters/page.tsx` | `/es/personajes` | `/en/characters` | `/pt/personagens` | Dinámico (lee `searchParams`) | Tomo principal: hoja + generador |
| `sign-in/page.tsx` | `/es/ingresar` | `/en/sign-in` | `/pt/entrar` | Dinámico (lee la sesión) | Ingresar / mi cuenta |
| `forge/page.tsx` | `/es/forja` | `/en/forge` | `/pt/forja` | Estático | Tomo en preparación |
| `herbarium/page.tsx` | `/es/herbolario` | `/en/herbarium` | `/pt/herbario` | Estático | Tomo en preparación |
| `arcana/page.tsx` | `/es/arcana` | `/en/arcana` | `/pt/arcana` | Dinámico (lee la sesión y `searchParams`) | Tomo: buscador de conjuros (SRD, comunidad, favoritos y propios) |
| `feats/page.tsx` | `/es/dotes` | `/en/feats` | `/pt/talentos` | Dinámico (lee la sesión y `searchParams`) | Tomo: buscador de dotes (SRD, comunidad, favoritas y propias) |
| `spells/page.tsx` | `/es/conjuros` | `/en/spells` | `/pt/magias` | Redirige a `/arcana` con los mismos parámetros | — |
| `bestiary/page.tsx` | `/es/bestiario` | `/en/bestiary` | `/pt/bestiario` | Estático | Tomo en preparación |
| `sheet/page.tsx` | `/es/hoja` | `/en/sheet` | `/pt/ficha` | Redirección | Lleva a Personajes |
| `sheet/primitives/page.tsx` | `/es/hoja/primitivas` | `/en/sheet/primitives` | `/pt/ficha/primitivas` | Estático | Desarrollo: muestrario |
| `sheet/dev/abilities/page.tsx` | `/es/hoja/dev/atributos` | `/en/sheet/dev/abilities` | `/pt/ficha/dev/atributos` | Estático | Desarrollo: atributos |
| `sheet/dev/header/page.tsx` | `/es/hoja/dev/cabecera` | `/en/sheet/dev/header` | `/pt/ficha/dev/cabecalho` | Estático | Desarrollo: cabecera |

"Estático" quiere decir que la página no lee nada del pedido (ni cookies, ni headers, ni query), así que con el `generateStaticParams` del layout se genera en el build una vez por idioma. El idioma sale de `next/root-params`, que no vuelve dinámica la página.

:::note La cabecera no vuelve dinámicas las páginas
El botón "Ingresar" / "Mi cuenta" de la cabecera lee la sesión **en el navegador** (`AccountLink` con `useSignedIn`). Si el layout leyera las cookies, todas las páginas pasarían a dinámicas. Ver [Layout y componentes](./layout-components.md).
:::

## Portada: `app/[lang]/page.tsx`

Server Component. Exporta `generateMetadata` (sin `title`, así se usa el título por defecto del layout, que es el nombre del compendio) y la página `Home`.

| Sección | Contenido |
| --- | --- |
| Hero | Paleta de colores decorativa, antetítulo, título "Compendios / Infinitos", `Separator`, bajada y dos botones: "Crear un personaje" (link a `href(locale, "/characters")` + `?generar` / `?generate` / `?gerar`, abre el generador) y "Abrir los tomos" (ancla `#tomes`). A la derecha, la rosa de los vientos (`CompassRose`, SVG en línea) y las líneas topográficas `Waves` |
| Los tomos (`#tomes`) | `FeaturedTomeCard` con el tomo destacado (Personajes) y una grilla `ci-tomes` de `TomeCard` con los otros cuatro (`TOMES` de `_compendium/tomes.tsx`) |
| Del bestiario | Dos fichas de muestra escritas en el diccionario (`home.lamplighter`, la Farolera, y `home.ashwalker`, el Cenizo) con láminas vacías (`Plate`, rayado `ci-hatched`), miniaturas y el SVG `SaltFlats`. Los links van a la página del Bestiario, que todavía está en preparación |

Componentes locales del archivo (no se exportan): `CompassRose`, `Palette`, `Thumbnails`, `Plate`, `SaltFlats`. Son decorativos y llevan `aria-hidden`.

:::note Contenido de muestra
Las dos criaturas de la portada son texto fijo del diccionario: todavía no hay datos de bestiario.
:::

## Personajes: `app/[lang]/characters/`

| Archivo | Tipo | Qué hace |
| --- | --- | --- |
| `page.tsx` | Server Component | `generateMetadata` con `characters.title` y `characters.description`. La página espera `searchParams`, `getLocale()` y `getDictionary()` en paralelo y renderiza `<Characters initialOpen={hasGenerateParam(search)} locale dict={dict.characters} />` |
| `layout.tsx` | Layout | Una línea: `export { default } from "../sheet/layout"`. Reusa la tipografía y el fondo de la hoja de `/sheet` |
| `characters.tsx` y el resto | Ver [Generador de personajes](./characters-generator.md) | Hoja editable, drawer del generador, guardar |

Es **dinámica** porque lee `searchParams`: `?generar` (o `?generate`, `?gerar`) abre el drawer del generador apenas carga. Lo usan el botón de la portada, el de la cabecera y el "Generar con IA" de la tarjeta destacada.

## Ingresar: `app/[lang]/sign-in/page.tsx`

Server Component. Llama a `getSessionUser()` (ver [Autenticación](./auth.md)):

- **Sin sesión:** título, el texto `signIn.text` (cuenta para guardar y 3 planillas por día en el plan gratuito) y `SignInForm`.
- **Con sesión:** "Sesión iniciada como" + nombre o email, `SignOutForm` y un link "Volver al compendio".

Es **dinámica**: `getSessionUser` llama a `connection()` antes de leer la cookie. Excepción: si al hacer el build no están `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET`, `getSessionUser` devuelve `null` antes de `connection()` y la página se prerenderiza como estática (con el formulario). Es a propósito, para que el build de CI funcione sin secretos.

El botón "Mi cuenta" de la cabecera lleva a esta misma página.

## Conjuros: `app/[lang]/spells/`

Solo redirige a Arcana, con los mismos parámetros: los links viejos a `/conjuros?clase=wizard` siguen andando.

## Arcana: `app/[lang]/arcana/`

El buscador de conjuros ([spec](../specs/user-cards.md#comunidad-y-favoritos)). Arriba, `TomeHero` con
`dict.spells.lede`; abajo, el formulario de filtros y la lista.

- Los filtros son un formulario GET: `?q=` (nombre), `?origen=` (`todos`, `srd`, `comunidad`, `favoritos`, `mios`;
  por defecto `todos`), `?clase=` (id en inglés, como `wizard`) y `?nivel=` (0–9). La API solo filtra por nivel máximo
  (`nivel_max`), así que `listSpells` (`arcana/actions.ts`) descarta los niveles menores.
- `favoritos` y `mios` sin sesión muestran una invitación a ingresar en lugar de la lista.
- `card-browser.tsx` (`CardBrowser`) es la lista del cliente. La página la arma por nivel, en el orden de la API, con la
  escuela a la derecha. Cada fila abre el `CardViewDialog`, con «Editar» y «Eliminar» si es propia. La estrella
  (`setFavorite`) cambia en el momento y después relee la lista (`router.refresh()`); sin sesión solo se ve la cuenta.
  «+ Nuevo conjuro» abre el `CardDialog`, que sin sesión invita a ingresar.
- `?ver=spell-21` abre un conjuro para leerlo; `?editar=spell-1000003`, uno propio en el editor. Al cerrar se sacan
  de la URL y quedan los filtros. Un `?ver=feat-…` o `?editar=feat-…` (link viejo) redirige al tomo de Dotes.
- El header tiene un link a esta página («Conjuros»), junto a «Biblioteca».

## Dotes: `app/[lang]/feats/`

El buscador de dotes, igual que Arcana ([spec](../specs/user-cards.md#comunidad-y-favoritos)). Arriba, `TomeHero` con
`dict.feats.lede`; abajo, el formulario de filtros y la lista.

- Los filtros son un formulario GET: `?q=` (nombre), `?origen=` (los mismos valores que en Arcana) y `?categoria=`
  (`origin`, `general`, `fighting_style` o `epic_boon`). `listFeats` (`arcana/actions.ts`) los pasa tal cual a la API.
- El filtro de origen se rotula «Fuente» («Source», «Fonte»): «Origen» ya es una categoría de dote.
- La lista es el mismo `CardBrowser`, con una sección por categoría en el orden de `FEAT_CATEGORIES`. La API ordena
  por id: agrupar en la página deja las dotes propias (ids altos) en su categoría y no todas al final.
- Lo demás es como en Arcana: `favoritos` y `mios` sin sesión invitan a ingresar, la estrella, leer, editar y borrar.

### Lo que comparten Arcana y Dotes

`?ver=spell-21` (`VIEW_PARAM` de `@repo/i18n`: `ver` o `view`) abre esa tarjeta para leerla, también si es de la SRD.
La biblioteca lo usa para abrir una tarjeta. `?editar=spell-1000003` (`EDIT_PARAM`: `editar` o `edit`) la abre en el
editor, si es propia. Los dos nombres se aceptan en cualquier idioma. Al cerrar se sacan de la URL y quedan los
filtros. Si el parámetro es del otro tipo, la página redirige al tomo que le corresponde (`redirectMisplacedParam`): un
link viejo `/arcana?editar=feat-3` termina en `/dotes?editar=feat-3`, y `/dotes?ver=spell-21` en Arcana.

| Archivo | Qué tiene |
| --- | --- |
| `page.tsx` | Arcana: sesión, filtros, `listSpells`, las secciones por nivel, `?ver=` y `?editar=`. La de Dotes (`feats/page.tsx`) es igual, con `listFeats` y las secciones por categoría |
| `browser-page.tsx` | Lo que comparten las dos páginas: `FilterForm` (nombre, origen y los filtros propios como `children`), `SignInNotice`, `ApiDownNotice`, `toRow`, `parseOrigin` y `redirectMisplacedParam` |
| `card-browser.tsx` | `CardBrowser`: la lista de Arcana y de Dotes, por secciones, con estrella, leer, editar y borrar (`deleteItem` de `library/actions.ts`) |
| `card-editor.tsx` | `CardDialog`: el modal con la tarjeta, sobre el `Dialog` de `@repo/ui`. Lo usan Arcana y la hoja de `/personajes` (el «+ Crear» del buscador). Sin sesión muestra la invitación a ingresar |
| `card-view.tsx` | `CardViewDialog`: la tarjeta para leer, con el mismo aspecto que el editor. Recibe `load` para leerla (`readCard`, o `readSharedSpell` en un link compartido) y, en Arcana y Dotes, `onEdit` y `onDelete`. Lo usan Arcana, `/personajes` y la hoja compartida (el «Ver» de las filas de conjuros) |
| `card-parts.tsx` | `Cell` y `machineLabel`: las piezas que comparten el editor y la vista |
| `actions.ts` | Server Actions: `searchCatalog`, `readCard`, `readSharedSpell`, `readCatalogEntry`, `saveCard`, `listSpells`, `listFeats` y `setFavorite`, con `apiFetch`. Los errores 401, 404, 409 y 422 se traducen a mensajes por idioma |

Los tipos de la tarjeta, los topes de cada campo (los mismos que la API) y `cardParam`/`parseCardParam` están en
`apps/web/lib/cards.ts`.

## Tomos en preparación: `forge`, `herbarium`, `bestiary`

Los tres `page.tsx` son idénticos salvo el id:

```tsx
import { TomePage, tomeMetadata } from "../_compendium/tome-page";

export const generateMetadata = tomeMetadata("forge");

export default function Page() {
  return <TomePage id="forge" />;
}
```

`TomePage` muestra `TomeHero` (el ícono, el nombre del tomo y la descripción), una tarjeta "En preparación" con lo que va a tener (`dict.tome.comingSoonText` + `contents` del tomo con la primera letra en minúscula, según el idioma) y un link "Volver a los tomos" a `/{lang}#tomes`. Son estáticas.

Se usan carpetas fijas en vez de un `[tome]` dinámico por un problema de precarga con las rutas traducidas: ver [Layout y componentes](./layout-components.md).

## La hoja: `app/[lang]/sheet/`

### `sheet/layout.tsx`

Layout de todo `/sheet` (y de `/characters`, que lo reexporta). Carga **Montserrat** (400 a 700) con `next/font/google` en la variable `--sheet-font`, importa `@repo/character-sheet/styles.css` y envuelve todo en un `div` con la clase `ci-sheet-on-parchment` (que en pantalla pinta la hoja sobre el pergamino: ver `globals.css` en [Layout y componentes](./layout-components.md)) y `position: relative; z-index: 1` para quedar por encima de la textura de manchas.

### `sheet/page.tsx`: `/hoja`

Server Component sin contenido: `redirect(href(await getLocale(), "/characters"))`. La hoja de personaje vive en el tomo de Personajes; `/es/hoja` lleva a `/es/personajes` en el mismo idioma. Lo verifica el test `/es/hoja redirects to /es/personajes`.

### `sheet/primitives/page.tsx`: muestrario de primitivas

Página de **desarrollo** (tarea T4 de la hoja). Server Component que dibuja un fragmento de la página 1 de la hoja con primitivas de `@repo/character-sheet` (`Box`, `Heading`, `Caption`, `Band`, `Medallion`, `ArmorClassShield`, `AbilityCircle`, `Grid`, `SheetDefs`) y una capa de controles (`TextField`, `TextArea`, `Marker`) dentro de un `SheetProvider` con valores de ejemplo.

| Pieza | Qué hace |
| --- | --- |
| `c(key, label, bbox, extra)` | Arma un `Field` de ejemplo (texto, una línea, `pdfId: demo_<key>`, página 1, sección `demo`) |
| `checkbox(...)` y `area(...)` | Variantes de `c` para casillas (con `shape` círculo o rombo) y textos multilínea |
| `initialValues(sample)` | Valores de ejemplo: "Ilsa Brandavel", nivel 5, puntuaciones de Fuerza y Sabiduría, competencias y pericias (`extra.expertise.*`), rasgos y dotes del diccionario (`sheetDev.sample`) |
| `AbilityCard(...)` | Devuelve `{ svg, controls }` para una tarjeta de atributo con salvación y skills |
| `ARMOR_TRAINING_KEYS` | `armor_light`, `armor_medium`, `armor_heavy`, `shields` |

Abajo del fragmento hay una fila de variantes (biseles 0, 3 y 9, medallón, escudo simple, círculo sin caja, rejilla y puntos) y los seis estados de marcador (círculo y rombo: vacío, marcado y con pericia). Todos los rótulos salen de `sheetDev.primitives` y los que tienen huecos se completan con `fill`.

### `sheet/dev/abilities/page.tsx`: atributos (desarrollo)

Página de **desarrollo** de la tarea T5. Renderiza `CharacterSheet` con solo la decoración y los controles de las columnas izquierda y media de la página 1 (`AbilitiesDecoration` y `renderAbilities`), para compararla con la imagen de referencia `ov-1.png` sin depender del resto de las secciones. Usa el `INITIAL` fijo con las seis puntuaciones, salvaciones, skills, competencias y pericias.

Es un Server Component que pasa la función `renderAbilities` a `CharacterSheet`. Funciona porque `packages/character-sheet/src/sections/page1/abilities.tsx` es `"use client"`: la función viaja como referencia de cliente.

### `sheet/dev/header/page.tsx` y `header-dev.tsx`: cabecera (desarrollo)

`page.tsx` es un Server Component que lee el idioma y `sheetDev.sample` y renderiza `HeaderDev`. `header-dev.tsx` es un Client Component que arma los valores de ejemplo (nombre, trasfondo, clase, especie, subclase y los números de `NUMBERS`: nivel, PX, CA, escudo, puntos de golpe, hit dice y death saves) y renderiza `CharacterSheet` con `HeaderDecoration` y `renderHeader`, en un `main` de 838 px de ancho fijo.

:::warning Imports por ruta relativa al paquete
Las dos páginas dev importan módulos internos de la hoja con rutas relativas largas (`../../../../../../../packages/character-sheet/src/...`) porque `@repo/character-sheet` solo exporta `.`, `./fields` y `./styles.css`. Si se mueve la carpeta, se rompen.
:::

:::note Páginas de desarrollo en producción
Las tres páginas de `/sheet` (primitivas y dev) no tienen ninguna protección: se publican en producción, con metadata y `hreflang` como cualquier otra página.
:::
