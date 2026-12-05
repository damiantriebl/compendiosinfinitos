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
| `arcana/page.tsx` | `/es/arcana` | `/en/arcana` | `/pt/arcana` | Dinámico (lee la sesión y `searchParams`) | Tomo: mis tarjetas de conjuros y dotes |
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

## Arcana: `app/[lang]/arcana/`

Las tarjetas de conjuros y dotes que escribe el usuario ([spec](../specs/user-cards.md)). Arriba, `TomeHero` con el
ícono, el nombre y una bajada propia (`dict.cards.lede`). Abajo, según la sesión:

- **Sin sesión:** una tarjeta que invita a ingresar (`dict.cards.signInTitle`, `signInText`) con link a `/sign-in`.
- **La API no responde:** `dict.library.apiDown` con un botón para reintentar.
- **Con sesión:** `ArcanaShelf` (`shelf.tsx`, Client Component): una sección por tipo con «+ Nuevo conjuro» o
  «+ Nueva dote» y la lista de tarjetas (`listLibrary(100, "spell")` y `listLibrary(100, "feat")`). Cada tarjeta
  tiene «Editar» y «Eliminar», con la confirmación en el lugar, como en la biblioteca.

`?editar=spell-1000003` (`EDIT_PARAM` de `@repo/i18n`: `editar` o `edit`, que se acepta en cualquier idioma) abre esa
tarjeta en el modal, si es propia. Lo usa la biblioteca para abrir una tarjeta; al cerrar, la URL vuelve a
`/arcana`.

| Archivo | Qué tiene |
| --- | --- |
| `page.tsx` | Server Component: sesión, listas y `?editar=` |
| `shelf.tsx` | `ArcanaShelf`: la grilla, abrir, editar y borrar (`deleteItem` de `library/actions.ts`). Después de guardar, `router.refresh()` |
| `card-editor.tsx` | `CardDialog`: el modal con la tarjeta, sobre el `Dialog` de `@repo/ui`. Lo usan Arcana y la hoja de `/personajes` (el «+ Crear» del buscador). Sin sesión muestra la invitación a ingresar |
| `actions.ts` | Server Actions: `searchCatalog`, `readCard`, `readCatalogEntry` y `saveCard`, con `apiFetch`. Los errores 401, 404, 409 y 422 se traducen a mensajes por idioma |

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
