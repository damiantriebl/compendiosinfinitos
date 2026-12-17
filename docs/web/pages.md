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
| `characters/page.tsx` | `/es/personajes` | `/en/characters` | `/pt/personagens` | Dinámico (lee la sesión y `searchParams`) | Tomo principal: hoja + generador |
| `characters/[id]/page.tsx` | `/es/personajes/{id}` | `/en/characters/{id}` | `/pt/personagens/{id}` | Dinámico (lee el personaje con la sesión) | Un personaje guardado, para seguir editándolo |
| `library/page.tsx` | `/es/biblioteca` | `/en/library` | `/pt/biblioteca` | Dinámico (lee la sesión y `searchParams`) | Biblioteca: lo que guardó el usuario |
| `shared/[token]/page.tsx` | `/es/compartido/{token}` | `/en/shared/{token}` | `/pt/compartilhado/{token}` | Dinámico (lee el link en la API, sin sesión) | Hoja compartida en solo lectura |
| `sign-in/page.tsx` | `/es/ingresar` | `/en/sign-in` | `/pt/entrar` | Dinámico (lee la sesión) | Ingresar / mi cuenta |
| `forge/page.tsx` | `/es/forja` | `/en/forge` | `/pt/forja` | Dinámico (lee la sesión y `searchParams`) | Tomo: la Forja, pestaña Armas |
| `forge/armor/page.tsx` | `/es/forja/armaduras` | `/en/forge/armor` | `/pt/forja/armaduras` | Dinámico | Forja, pestaña Armaduras |
| `forge/magic-items/page.tsx` | `/es/forja/objetos-magicos` | `/en/forge/magic-items` | `/pt/forja/itens-magicos` | Dinámico | Forja, pestaña Objetos mágicos |
| `forge/trinkets/page.tsx` | `/es/forja/baratijas` | `/en/forge/trinkets` | `/pt/forja/bugigangas` | Dinámico | Forja, pestaña Baratijas |
| `forge/gear/page.tsx` | `/es/forja/objetos-no-magicos` | `/en/forge/gear` | `/pt/forja/itens-comuns` | Dinámico | Forja, pestaña Objetos no mágicos |
| `herbarium/page.tsx` | `/es/herbolario` | `/en/herbarium` | `/pt/herbario` | Redirige a `/arcana/herbarium` con los mismos parámetros | — |
| `arcana/page.tsx` | `/es/arcana` | `/en/arcana` | `/pt/arcana` | Dinámico (lee la sesión y `searchParams`) | Tomo: buscador de conjuros (SRD, comunidad, favoritos y propios), pestaña Conjuros |
| `arcana/herbarium/page.tsx` | `/es/arcana/herbolario` | `/en/arcana/herbarium` | `/pt/arcana/herbario` | Dinámico (lee la sesión y `searchParams`) | Arcana, pestaña Herbolario: venenos, pociones y ungüentos |
| `arcana/dev/tome-tabs/page.tsx` | `/es/arcana/dev/tome-tabs` | `/en/arcana/dev/tome-tabs` | `/pt/arcana/dev/tome-tabs` | Dinámico (lee `?actual=`) | Desarrollo: las dos formas de `TomeTabs` |
| `feats/page.tsx` | `/es/dotes` | `/en/feats` | `/pt/talentos` | Dinámico (lee la sesión y `searchParams`) | Tomo: buscador de dotes (SRD, comunidad, favoritas y propias) |
| `spells/page.tsx` | `/es/conjuros` | `/en/spells` | `/pt/magias` | Redirige a `/arcana` con los mismos parámetros | — |
| `bestiary/page.tsx` | `/es/bestiario` | `/en/bestiary` | `/pt/bestiario` | Dinámico (lee `searchParams`) | Tomo: el listado de las criaturas, con filtros |
| `bestiary/[creature]/page.tsx` | `/es/bestiario/204-tarasca` | `/en/bestiary/204-tarrasque` | `/pt/bestiario/204-tarrasque` | Dinámico (lee la criatura de la API; redirige un slug equivocado y los links viejos) | Bestiario: una criatura, hoja sola o doble página |
| `sheet/page.tsx` | `/es/hoja` | `/en/sheet` | `/pt/ficha` | Redirección | Lleva a Personajes |
| `sheet/primitives/page.tsx` | `/es/hoja/primitivas` | `/en/sheet/primitives` | `/pt/ficha/primitivas` | Estático | Desarrollo: muestrario |
| `sheet/dev/abilities/page.tsx` | `/es/hoja/dev/atributos` | `/en/sheet/dev/abilities` | `/pt/ficha/dev/atributos` | Estático | Desarrollo: atributos |
| `sheet/dev/header/page.tsx` | `/es/hoja/dev/cabecera` | `/en/sheet/dev/header` | `/pt/ficha/dev/cabecalho` | Estático | Desarrollo: cabecera |

"Estático" quiere decir que la página no lee nada del pedido (ni cookies, ni headers, ni query), así que con el `generateStaticParams` del layout se genera en el build una vez por idioma. El idioma sale de `next/root-params`, que no vuelve dinámica la página.

:::note La cabecera no vuelve dinámicas las páginas
El botón "Ingresar" / "Mi cuenta" y el link "Biblioteca" de la cabecera leen la sesión **en el navegador** (`AccountLink` y `NavLinks`, los dos con `useSignedIn`). Si el layout leyera las cookies, todas las páginas pasarían a dinámicas. Las páginas que necesitan la sesión para decidir qué mostrar la leen ellas mismas con `getSessionUser()` (Personajes, Arcana, Herbolario, Dotes, la Forja e Ingresar). Ver [Layout y componentes](./layout-components.md) y [Por qué así](./index.md#la-sesión-de-la-cabecera-se-lee-en-el-cliente).
:::

## Portada: `app/[lang]/page.tsx`

Server Component. Exporta `generateMetadata` (sin `title`, así se usa el título por defecto del layout, que es el nombre del compendio) y la página `Home`.

| Sección | Contenido |
| --- | --- |
| Hero | Título "Compendios / Infinitos" (dos renglones en redonda, sin rótulo arriba), `Separator`, bajada y dos acciones: "Crear personaje" (link a `href(locale, "/characters")` + `?generar` / `?generate` / `?gerar`, abre el generador) y "Explorar los tomos" (ancla `#tomes`). A la derecha, la hoja de muestra (`SampleSheet`: un personaje ya escrito, con sus puntajes y su equipo) sobre la rosa de los vientos (`CompassRose`, SVG en línea) y las líneas topográficas `Waves` |
| Los tomos (`#tomes`) | A la izquierda, `FeaturedTomeCard` con el tomo destacado (Personajes); a la derecha, `TomeIndex` con los demás (`TOMES` de `_compendium/tomes.tsx`) como el índice de un libro: ícono, nombre, línea de puntos y descripción, con toda la fila como link. El índice deja afuera al Herbolario (`rest` filtra `herbarium`): vive dentro de Arcana y no tiene entrada propia, así que quedan Forja, Arcana, Dotes y Bestiario. Cada tomo lleva su ilustración: las siluetas de `_compendium/tome-icons.tsx`, separadas de la lámina `public/los-tomos.svg` (ver [Layout y componentes](./layout-components.md#tome-iconstsx)). En pantallas angostas el índice baja debajo de la tarjeta |
| Del bestiario | Dos fichas de muestra escritas en el diccionario (`home.lamplighter`, la Farolera, y `home.ashwalker`, el Cenizo) en dos columnas sobre la aguada: nombre y rasgos de un lado, descripción, nota y link del otro. Cada ficha lleva su lámina sin fondo (`public/farolera.webp`, `public/cenizo.webp`), más grande que la aguada para que se salga de ella: la Farolera va entre los rasgos y el texto y asoma por arriba (entre 861 y 1099px pasa a la derecha); el Cenizo va a la derecha, se sale por arriba y por la derecha y abajo calza en el borde. En el móvil la Farolera va después del texto y solo hunde los pies en las olas y el Cenizo no se sale, para no dar scroll horizontal. Cada ficha lleva a la página de su criatura (`creaturePath(331, …)` y `creaturePath(332, …)`: `/es/bestiario/331-farolera`, `/es/bestiario/332-cenizo`); «Ver todas las criaturas», al listado |

Componentes locales del archivo (no se exportan): `CompassRose` y `SampleSheet`. El piso de cada ficha es `Ground` (de `_compendium/decorations.tsx`): líneas topográficas generadas a partir de `seed`, `lines`, `amplitude`, `wavelength`, `perspective`, `flatten`, `dashEvery` y `dashes`; con los mismos valores sale siempre el mismo dibujo. La Farolera usa un camino ondulado (`seed={7}`) y el Cenizo un salar casi plano. Son decorativos y llevan `aria-hidden`.

:::note Contenido de muestra
Las dos criaturas de la portada son texto fijo del diccionario (`home.lamplighter`, `home.ashwalker`), aparte del relato
de sus páginas del Bestiario (`bestiary.creatures`). El nombre de cada una tiene que ser el de la base: con él se arma el
slug del link, y uno distinto costaría una redirección.
:::

## Personajes: `app/[lang]/characters/`

| Archivo | Tipo | Qué hace |
| --- | --- | --- |
| `page.tsx` | Server Component | `generateMetadata` con `characters.title` y `characters.description`. La página espera `searchParams`, `getLocale()`, `getDictionary()` y la sesión (`getSessionUser()`, con un `.catch` que la trata como «sin sesión» si Neon Auth no responde) en paralelo y renderiza `<Characters initialOpen={hasGenerateParam(search)} locale dict={dict.characters} cardsDict={dict.cards} siteName={dict.site.name} signedIn={user !== null} />` |
| `layout.tsx` | Layout | Una línea: `export { default } from "../sheet/layout"`. Reusa la tipografía y el fondo de la hoja de `/sheet` |
| `characters.tsx` y el resto | Ver [Generador de personajes](./characters-generator.md) | Hoja editable, drawer del generador, guardar, compra por puntos y métodos de tirada |
| `character-portrait.tsx` | Client Component | «Ilustrar personaje»: solo con la ficha guardada. `PortraitNote` es el aviso antes de la hoja (no sale al imprimir); muestra lo que cuesta y lo que queda del cupo antes del clic, pide el retrato con `POST /api/characters/{id}/portrait` y sondea `/api/characters/{id}/portrait/status` mientras se dibuja (cada 2 a 5 s). Cuando está listo avisa con `onReady` y `characters.tsx` pone la lámina **dentro de la hoja**, en el recuadro de la historia completa de la página 3, con `SheetPortrait` (`_compendium/sheet-portrait.tsx`). La misma lámina sale en `/compartido/{token}` y, recortada como busto, en la biblioteca. Ver [Flujo de retratos](../architecture/flow-portrait.md) y [Retratos](../api/portraits.md) |

Es **dinámica** porque lee `searchParams` y la sesión: `?generar` (o `?generate`, `?gerar`) abre el drawer del generador apenas carga. Lo usan el botón de la portada, el de la cabecera, el "Generar con IA" de la tarjeta destacada y el «Creá tu propio personaje» de la hoja compartida. La sesión decide si el drawer muestra el formulario del generador o la invitación a ingresar, y si «+ Crear» (tarjetas nuevas desde la hoja) abre el editor o invita a ingresar.

### Exportar a PDF

«Exportar PDF» (`export-pdf-button.tsx`) está en la barra de `/personajes` (deshabilitado mientras genera o con la hoja
vacía) y arriba de la hoja compartida. Llama a `window.print()`: el PDF lo arma el diálogo del navegador («Guardar como
PDF»), sin servidor. Mientras dura el diálogo, `document.title` es el nombre del personaje, así el archivo se llama así
por defecto; se restaura en `afterprint`.

- **Solo la hoja.** En `globals.css`, una regla de impresión oculta todo lo que no sea `.ci-sheet-stage`, sus
  ancestros o su contenido. Por eso no se marca cada elemento con `print:hidden`, y lo nuevo (diálogos, avisos) tampoco
  sale.
- **2 o 3 hojas.** El tamaño (`@page`, 603,12 × 774 pt, sin margen) y los saltos los pone `@repo/character-sheet`: una
  página del PDF por `.sheet-page`. La página 3 solo existe si el personaje tiene historia completa, tesoro o retrato
  (`ExtraPage`), y el botón «Agregar hoja de historia y tesoro» no se imprime.
- El PDF oficial (`apps/api/assets/hoja-dnd-2024.pdf`) no sirve para esto porque no tiene la página 3.
- E2E: `e2e/export-pdf.spec.ts` cuenta las páginas de `page.pdf()` (2 y después 3). Antes de `page.pdf()` hay que
  dejar `emulateMedia({ media: null })`: con `"screen"`, Chromium imprime con el CSS de pantalla.

### Imprimir conjuros

«Imprimir conjuros» (`spell-deck.tsx`) arma un mazo de cartas con los conjuros del personaje, para recortar. Está en la
barra de `/personajes`, deshabilitado sin filas de conjuros (`hasSpellRows`), y arriba de la hoja compartida
(`shared/[token]/shared-spells-button.tsx`, que lee las tarjetas por el token).

- **Qué conjuros.** Los de la hoja al tocar el botón, como se guardarían
  (`Character.fromSheetValues(...).spells`). Los que apuntan al catálogo se leen enteros (`readCard`, o
  `readSharedSpell`). Una fila escrita a mano sale con lo que tiene la fila (`inlineSpellCard`), con raya en lo que la
  hoja no guarda. El mazo va ordenado por nivel y después por nombre.
- **Formato.** Hojas A4 con 3 × 3 cartas de 63 × 88 mm (tamaño póker), con línea de corte. Cada hoja de frentes va
  seguida de su hoja de dorsos, **espejada por fila**: imprimiendo a doble faz con volteo por el borde largo, cada
  dorso cae detrás de su carta. El frente usa las mismas partes que la carta del modal (`spellParts`, `spellDetail` de
  `arcana/card-view.tsx`). El dorso lleva el nivel, la escuela y el nombre del sitio.
- **Texto que entra.** El mazo se monta en `<body>` fuera de la vista, con su tamaño real. `fitText` baja el texto de
  cada carta de 7 pt hasta 4,4 pt, hasta que entra. Si un conjuro larguísimo no entra ni así, se corta.
- **Impresión.** Mientras dura, `<html>` lleva `data-print="spells"`: en `globals.css` eso oculta todo salvo
  `.ci-deck`, y la regla de la hoja (`html:not([data-print])`) se apaga. El `@page` A4 lo inyecta el componente en un
  `<style>` y lo saca en `afterprint`: el de la hoja de personaje (603,12 × 774 pt) vale para todo el documento, y
  Chromium no respetó una página con nombre (`page: deck`) para ganarle.

## Personaje guardado: `app/[lang]/characters/[id]/`

Un personaje de la biblioteca, abierto en la misma hoja para seguir editándolo: «Guardar» lo reemplaza en vez de crear otro. Se llega desde la biblioteca y desde la tira de personajes parecidos.

1. `id` tiene que ser un uuid (`UUID`): cualquier otra cosa es 404 sin preguntarle a la API.
2. En paralelo pide el personaje (`getSavedCharacter(id, locale)` de `lib/library.ts`, que trae el payload y el `catalog` con los nombres de conjuros y dotes en el idioma de la página) y los parecidos (`getSimilarCharacters(id)`). Los parecidos no son críticos: si fallan, la tira no aparece.
3. Sin sesión redirige a `/sign-in`; si no existe (o es de otro), `notFound()`; si la API no responde, una tarjeta con «Reintentar».
4. La hoja se calcula **en el servidor**: `Character.fromPayload(payload).toSheetValues({ catalog, locale })`. El navegador recibe los valores listos, el resumen, el `catalog` (para que al guardar los nombres vuelvan a ser ids) y el estado del retrato.
5. Renderiza `<Characters … signedIn saved={saved} />` y abajo `SimilarCharacters` (`characters/similar-characters.tsx`, Server Component). Ver [Flujo de personajes parecidos](../architecture/flow-similar-characters.md).

`generateMetadata` usa el nombre del personaje como título y pone `robots: { index: false }`: es del usuario. Es un segmento dinámico **bajo** el segmento estático `characters`, que es lo que permite la regla de las rutas traducidas (ver [Rutas e idiomas](./routing-and-i18n.md#por-qué-no-hay-segmento-dinámico-tome)).

## Biblioteca: `app/[lang]/library/`

Todo lo que guardó el usuario: personajes y tarjetas (conjuros, dotes, herbolario y Forja). Es privada: sin sesión, `listLibrary` responde `signed-out` y la página redirige a `/sign-in`. `generateMetadata` agrega `robots: { index: false }`.

- Muestra de a 24 (`PAGE_SIZE`); «Ver más» suma otra tanda con `?n=`, hasta 96 (`MAX_SHOWN`). Pide uno de más para saber si hay otra tanda.
- Cada tarjeta lleva el ícono del tomo de su tipo (`KIND_TOME`), o el busto del retrato si el personaje tiene uno listo (`portraitBustUrl`, con `unoptimized` porque la ruta pide la sesión del visitante), una línea que describe el ítem (`describeItem`) y las acciones de `ItemActions` (abrir, compartir, publicar, borrar).
- Abrir lleva al personaje en `/characters/{id}` o a la tarjeta en su tomo con `?ver=` (un objeto de la Forja, directo a la pestaña de su categoría con `forgeTabPath`).

El detalle (acciones, compartir y publicar) está en [Biblioteca y links compartidos](./library-and-sharing.md).

## Hoja compartida: `app/[lang]/shared/[token]/`

Lo que ve quien recibe un link compartido: la hoja en solo lectura, sin cuenta. `getSharedItem(token, locale)` la pide a la API sin sesión; si el dueño dejó de compartir o la borró, 404, y si la API no responde, «Reintentar». Arriba van el nombre, el resumen, el aviso de solo lectura y un botón «Creá tu propio personaje» al generador. Si el retrato está listo, sale en la hoja con `SheetPortrait` y la URL `sharedPortraitUrl(token)` (`/api/shared/{token}/portrait`). `layout.tsx` reexporta `sheet/layout.tsx`, y la metadata pone `robots: { index: false, follow: false }`: es un link no listado. Ver [Biblioteca y links compartidos](./library-and-sharing.md).

## Ingresar: `app/[lang]/sign-in/page.tsx`

Server Component. Llama a `getSessionUser()` (ver [Autenticación](./auth.md)):

- **Sin sesión:** título, el texto `signIn.text` (cuenta para guardar y 3 planillas por día en el plan gratuito) y `SignInForm`.
- **Con sesión:** "Sesión iniciada como" + nombre o email, el plan y el cupo diario de planillas (`getAccount()` de `lib/account.ts`, `GET /cuenta`: usadas, límite, restantes y en cuántas horas se renueva, o "sin tope" en el plan `root`; si la API no responde, la línea no aparece), `SignOutForm` y un link "Volver al compendio".

Es **dinámica**: `getSessionUser` llama a `connection()` antes de leer la cookie. Excepción: si al hacer el build no están `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET`, `getSessionUser` devuelve `null` antes de `connection()` y la página se prerenderiza como estática (con el formulario). Es a propósito, para que el build de CI funcione sin secretos.

El botón "Mi cuenta" de la cabecera lleva a esta misma página.

## Conjuros: `app/[lang]/spells/`

Solo redirige a Arcana, con los mismos parámetros: los links viejos a `/conjuros?clase=wizard` siguen andando.

## Arcana: `app/[lang]/arcana/`

El buscador de conjuros ([spec](../specs/user-cards.md#comunidad-y-favoritos)). Arriba, `TomeHero` con
`dict.spells.lede` y, en su `aside`, `ArcanaTabs` (`arcana/arcana-tabs.tsx`) con la pestaña Conjuros marcada; abajo, el
formulario de filtros y la lista.

- Los filtros son un formulario GET: `?q=` (nombre), `?origen=` (`todos`, `srd`, `comunidad`, `favoritos`, `mios`;
  por defecto `todos`), `?clase=` (id en inglés, como `wizard`) y `?nivel=` (0–9). La API solo filtra por nivel máximo
  (`nivel_max`), así que `listSpells` (`arcana/actions.ts`) descarta los niveles menores.
- `favoritos` y `mios` sin sesión muestran una invitación a ingresar en lugar de la lista.
- `card-browser.tsx` (`CardBrowser`) es la lista del cliente. La página la arma por nivel, en el orden de la API, con la
  escuela a la derecha. Cada fila abre el `CardViewDialog`, con «Editar» y «Eliminar» si es propia. La estrella
  (`setFavorite`) cambia en el momento y después relee la lista (`router.refresh()`); sin sesión solo se ve la cuenta.
  «+ Nuevo conjuro» abre el `CardDialog`, que sin sesión invita a ingresar.
- `?ver=spell-21` abre un conjuro para leerlo; `?editar=spell-1000003`, uno propio en el editor. Al cerrar se sacan
  de la URL y quedan los filtros. Un `?ver=feat-…` o `?editar=feat-…` (link viejo) redirige al tomo de Dotes, y uno
  de herbolario, a la pestaña Herbolario.
- En la cabecera, Arcana es un link más del menú de tomos. No hay un link suelto a «Conjuros»: la clave
  `header.spells` sigue en los diccionarios, pero ningún componente la usa.

## Herbolario: `app/[lang]/arcana/herbarium/`

El Herbolario es un tomo propio en `TOMES` (con su nombre, su ícono y su URL `/herbolario`), pero su página es la
**segunda pestaña de Arcana** ([spec](../specs/herbarium.md)): venenos, pociones y ungüentos de la SRD, las entradas de
la comunidad, las favoritas y las propias.

- `herbarium/page.tsx` (el tomo, `/es/herbolario`) solo redirige a `/arcana/herbarium` con los mismos parámetros, como
  `spells/page.tsx` con `/conjuros`. Así funcionan los links viejos y el ícono del tomo.
- `ArcanaTabs` es el selector Conjuros / Herbolario: `TomeTabs` en su forma `aside`, con dos opciones grandes que son
  links (`/arcana` y `/arcana/herbarium`), cada una con el ícono de su tomo y un renglón de `dict.arcanaTabs`. Va en el
  `aside` de `TomeHero id="arcana"`, así que la pestaña Herbolario muestra el ícono y el nombre de Arcana arriba.
- Se arma como Dotes: formulario GET con `?q=`, `?categoria=` (una de `HERB_CATEGORIES` de `lib/cards.ts`) y
  `?origen=`; `listHerbs` (`arcana/actions.ts`) los pasa a la API. La lista es el mismo `CardBrowser` con una sección
  por categoría (sin las vacías), `?ver=herb-3` abre una entrada y `?editar=herb-1000003`, una propia.
- El formulario de la tarjeta es `herbForm` (`arcana/card-forms/herb-form.tsx`), registrado en `CARD_FORMS`.
- No tiene entrada en el menú de la cabecera ni en el índice de la portada: se llega desde Arcana.

**Por qué una pestaña con ruta propia:**

- **Por qué:** que el Herbolario sea una pestaña de Arcana, con el selector a la derecha del título, es una decisión
  del usuario (decisión 1 de la spec): funciona igual que Conjuros y comparte buscador, editor y vista. La ruta hija
  traducida (`/es/arcana/herbolario`) es la decisión 4: cada pestaña es una página, así tiene su URL, su metadata y su
  botón «atrás», y funciona sin JavaScript.
- **Qué se descartó:** pestañas con estado del cliente dentro de `/arcana`, y una barra de pestañas aparte debajo del
  título.
- **Consecuencia o costo:** el tomo `herbarium` sigue en `TOMES` (por su ícono, su texto y la URL vieja), pero el menú
  (`NAV_TOMES` en `frame.tsx`) y el índice de la portada lo filtran a mano. La spec decía que el link del menú seguía
  existiendo; el código lo sacó después.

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
| `page.tsx` | Arcana: sesión, filtros, `listSpells`, las secciones por nivel, `?ver=` y `?editar=`. La de Dotes (`feats/page.tsx`) es igual, con `listFeats` y las secciones por categoría; la del Herbolario (`arcana/herbarium/page.tsx`), con `listHerbs` |
| `arcana-tabs.tsx` | `ArcanaTabs`: el selector Conjuros / Herbolario (`TomeTabs` forma `aside`) |
| `card-forms/registry.ts` | `CARD_FORMS`: un formulario por tipo de tarjeta (`spellForm`, `featForm`, `herbForm`, `forgeForm`). Si un tipo de `CARD_KINDS` no tiene entrada, no compila. Lo usan `CardDialog` y `CardBrowser` |
| `card-forms/shared.tsx` | `CardFormSpec` (título, `goesToGear`, `draft`, `toInput`, `validate` y `Fields`) y piezas comunes (`oneOf`, `orNull`, `cellInput`, `Diamond`) |
| `card-forms/{spell,feat,herb,forge}-form.tsx` | El borrador, la conversión a lo que va a la API y los campos de cada tipo |
| `browser-page.tsx` | Lo que comparten las dos páginas: `FilterForm` (nombre, origen y los filtros propios como `children`), `SignInNotice`, `ApiDownNotice`, `toRow`, `parseOrigin` y `redirectMisplacedParam` |
| `card-browser.tsx` | `CardBrowser`: la lista de Arcana y de Dotes, por secciones, con estrella, leer, editar y borrar (`deleteItem` de `library/actions.ts`) |
| `card-editor.tsx` | `CardDialog`: el modal con la tarjeta, sobre el `Dialog` de `@repo/ui`. Lo usan Arcana y la hoja de `/personajes` (el «+ Crear» del buscador). Sin sesión muestra la invitación a ingresar |
| `card-view.tsx` | `CardViewDialog`: la tarjeta para leer, como una carta de conjuro de D&D 2024 (`.ci-card`, ver `docs/specs/user-cards.md`). `ownerClass` pone la clase del personaje en el pie (`sheetClass`). Recibe `load` para leerla (`readCard`, o `readSharedSpell` en un link compartido) y, en Arcana y Dotes, `onEdit` y `onDelete`. Lo usan Arcana, `/personajes` y la hoja compartida (el «Ver» de las filas de conjuros) |
| `card-parts.tsx` | `Cell` y `machineLabel`: las casillas del editor; la vista toma solo `machineLabel` |
| `rich-text.tsx` | `RichText`: el Markdown mínimo de las descripciones de la Forja (párrafos, tablas con `\|`, viñetas «• », `**negrita**` y `*itálica*`). Arma elementos de React, nunca HTML |
| `actions.ts` | Server Actions: `searchCatalog`, `readCard`, `readSharedSpell`, `readCatalogEntry`, `saveCard`, `listSpells`, `listFeats`, `listHerbs`, `listForge` y `setFavorite`, con `apiFetch`. Los errores 401, 404, 409 y 422 se traducen a mensajes por idioma |

Los tipos de la tarjeta, los topes de cada campo (los mismos que la API) y `cardParam`/`parseCardParam` están en
`apps/web/lib/cards.ts`.

## Forja: `app/[lang]/forge/`

El tomo de los objetos ([spec](../specs/forge.md)), con cinco pestañas, una por categoría: Armas (`/forge`),
Armaduras (`/forge/armor`), Objetos mágicos (`/forge/magic-items`), Baratijas (`/forge/trinkets`) y Objetos no mágicos
(`/forge/gear`). Las cinco `page.tsx` son iguales salvo la categoría:

```tsx
export function generateMetadata(): Promise<Metadata> {
  return forgeMetadata("armor");
}

export default function ForgeArmorPage({ searchParams }: PageProps<"/[lang]/forge/armor">) {
  return <ForgePage category="armor" searchParams={searchParams} />;
}
```

`ForgePage` (`forge/forge-page.tsx`) hace todo lo demás:

- Arriba, `TomeHero` con la bajada de la pestaña y, en `below`, la fila de pestañas (`TomeTabs` con `variant="row"`,
  ver [Layout y componentes](./layout-components.md#tome-tabstsx)). Cada pestaña es un link; la actual lleva
  `aria-current="page"`.
- Los filtros son un formulario GET: `?q=` (nombre), `?origen=` (los mismos valores que en Arcana) y `?seccion=` (solo
  si la categoría tiene más de una sección). En Objetos mágicos, además, `?rareza=` (exacta, con «varía» como una
  opción más) y `?sintonizacion=` (`si` o `no`). `listForge` (`arcana/actions.ts`) los pasa a la API como `categoria`,
  `seccion`, `rareza` y `sintonizacion`.
- La lista es el `CardBrowser`, con una sección por cada sección de la categoría en el orden de `FORGE_SECTIONS`
  (`apps/web/lib/forge.ts`), ordenada por nombre con `Intl.Collator` del idioma.
  - **Armas y armaduras van en una sola tabla, como en el libro**: un encabezado de columnas y, por sección, una fila
    de título que cruza la tabla (`CardTable`, con la prop `columns` del `CardBrowser` y `tableColumns`, `tableCells`
    y `tableWidths` de `forge-format.ts`). Las armas muestran daño, propiedades, dominio, peso y precio; las
    armaduras, CA, Fuerza, Sigilo, peso y precio. Cada sección es un `<tbody>` con nombre. Los anchos son fijos en %,
    así las columnas no bailan al filtrar. En móvil la tabla se desplaza y el nombre y los títulos quedan fijos.
  - **El resto va en grilla**, con el dato que más se busca a la derecha (`rowDetail`): la rareza de un mágico o el
    precio de los demás.
- «+ Nuevo objeto» abre el `CardDialog` con la categoría de la pestaña ya elegida (y la sección, si se está filtrando
  por una): es el `preset` del `CardBrowser`. Si se guarda un objeto de otra categoría, la página lleva a su pestaña con
  `?ver=forge-N`.
- En Objetos mágicos, un aviso con link al Herbolario (`/arcana/herbarium?categoria=potion`): las pociones viven ahí.
- `?ver=forge-1019` y `?editar=forge-…` abren la tarjeta como en Arcana. Si el objeto es de otra categoría, la página
  redirige a su pestaña (`/es/forja?ver=forge-2010`, una armadura, termina en `/es/forja/armaduras?ver=forge-2010`).
  Un `?ver=forge-…` en Arcana o en Dotes redirige a la Forja de la misma forma (`redirectMisplacedParam`).

| Archivo | Qué tiene |
| --- | --- |
| `forge/page.tsx` y `forge/{armor,magic-items,trinkets,gear}/page.tsx` | Una pestaña cada una: `forgeMetadata(categoría)` y `<ForgePage category … />` |
| `forge/forge-page.tsx` | `ForgePage` y `forgeMetadata`: filtros, secciones, pestañas, `?ver=`/`?editar=` y la redirección a la pestaña correcta |
| `forge/forge-format.ts` | Cómo se escribe un objeto en cada idioma: precio (`costText`), peso (`weightText`), alcance (`rangeText`), daño, propiedades, dominio, CA, tiempo de ponerse y quitarse, nombre de la sección y de la rareza (con género: «Anillo, raro», «Vara, rara»), y `rowDetail` |
| `arcana/card-forms/forge-form.tsx` | `forgeForm`: el formulario de la tarjeta, con los campos de cada categoría. Está en `CARD_FORMS` con `goesToGear: true` |
| `arcana/rich-text.tsx` | `RichText`: la descripción en la vista de la tarjeta |

### Unidades y monedas

La API guarda libras, pies y piezas de cobre (`weight_lb`, `range`, `cost_cp`). En `es` y `pt` la web muestra kg y m;
en `en`, lb y ft (`USES_METRIC` de `lib/forge.ts`). Las conversiones son las de las reglas en castellano: 1 lb = ½ kg y
5 ft = 1,5 m. El precio se muestra en la moneda más alta que da un número entero (`splitCost`): 5000 pc son «50 po»
(«50 gp» en inglés) y 50 pc, «5 pp». El formulario escribe en las unidades del idioma y guarda el valor original
(en libras o pies) mientras no se lo toque, así abrir y guardar una tarjeta no cambia nada por redondeo.

## Bestiario: `app/[lang]/bestiary/`

El listado de las criaturas de la base (las 330 de la SRD y las 2 de «Compendios», la Farolera y el Cenizo) con
filtros en la URL, y una página por criatura. Todo se arma al pedirlo, con la API sin sesión (`/bestiario`, ver
[Catálogo](../api/catalog.md#el-bestiario)) a través de `lib/bestiary.ts`. El aspecto de libro sale del lienzo de
Design «Bestiario — Compendios Infinitos».

| Archivo | Rol |
| --- | --- |
| `page.tsx` | El listado: `TomeHero`, el formulario, la cantidad, la tabla y el paginado de a 20. Una `pagina` más allá de la última redirige a la última; con la API caída, `ApiDownNotice` |
| `bestiary-filters.tsx` | `BestiaryFilterForm`: un formulario GET (`role="search"`). Arriba, nombre, VD desde y hasta, tipo, tamaño y orden; el resto (subtipo, CA, PG, alineamiento, movimiento, sentidos, idiomas, daños, condiciones, salvaciones, pericias, fuente, legendaria, guarida) en «Más filtros», un `<details>` que arranca abierto si alguno está puesto |
| `creature-table.tsx` | `CreatureTable`: una fila por criatura (VD, nombre, tipo, tamaño, CA, PG) con encabezados «VD n» cuando el orden es por VD. El `<summary>` de cada fila lleva una frase entera como `aria-label` («Murciélago, VD 0, bestia diminuta, CA 12, PG 1»), con tipo, tamaño y subtipo de `creatureKind` (de `@repo/rules`), con el orden y la concordancia de la línea del bloque. El listado no trae el enjambre ni el segundo tamaño, así que la fila no los dice (el Enjambre de murciélagos es «bestia grande») |
| `creature-row.tsx` | `CreatureRow` (cliente): el `<details>` de una fila. Al abrirse por primera vez pide la ficha a `/api/bestiary/{id}` |
| `stat-block.tsx` | `StatBlock`: acomoda el bloque ya calculado, en dos columnas de CSS cuando hay ancho. Muestra el equipo y las acciones adicionales si hay, y parte en párrafos (`\n`) los rasgos y acciones largos. `head={false}` saca la cabecera (nombre y línea). De `@repo/rules` importa solo tipos: también corre en el navegador |
| `[creature]/page.tsx` | La página de una criatura: `/es/bestiario/204-tarasca` |
| `creature-sheet.tsx` | `CreatureSheet`: la hoja sola de las criaturas sin relato |
| `creature-spread.tsx` | `CreatureSpread`: la doble página de las que tienen relato |
| `creatures.tsx` | `CREATURE_LORE` (la lámina y la clave del relato de 331 y 332) y `LEGACY_CREATURE_SEGMENTS` |
| `app/api/bestiary/[id]/route.ts` | La ficha de una fila, ya calculada, para el navegador |

### El listado

Los filtros viven en la URL con los mismos nombres que en la API (`?tipo=dragon&vd_min=17`), así un listado filtrado
se comparte con un link. `parseBestiaryFilters` se queda con los valores válidos (las tablas de `@repo/rules` que usa
también la API) e ignora el resto: una URL editada a mano muestra el listado sin ese filtro, no un error. Dentro de un
filtro los valores se suman; entre filtros, se cruzan. Sin resultados, la página lo dice y el link «Limpiar» del
formulario vuelve al listado entero.

### La ficha al abrir una fila

Cada fila es un `<details>`: sin JavaScript se abre igual y muestra el link «Ver página completa». Con JavaScript,
`CreatureRow` pide la ficha al Route Handler `/api/bestiary/{id}?lang=es`, que lee la criatura de la API, arma la ficha
con `monsterStatBlock` (`@repo/rules`, en el servidor) y devuelve el bloque ya resuelto. Así el motor de reglas no
entra al bundle del cliente. Las respuestas de las criaturas de la SRD y de «Compendios» llevan
`Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`; un id inválido o inexistente da 404 y la API caída,
502. En el navegador, cada ficha pedida queda en memoria: cerrar y volver a abrir la fila no pide nada. Si falla, la fila
muestra el error y «Reintentar».

### La página de una criatura

El segmento es `<id>-<slug>` (`creatureSegment` de `@repo/i18n`): solo el id decide la criatura y el slug es su nombre
en el idioma de la página: `204-tarasca` en `es`, `204-tarrasque` en `en`. La página se arma al pedirla:

- un slug que no es el de ese idioma (`/en/bestiary/204-tarasca`, `/es/bestiario/204`) redirige (308) al correcto;
- los links de antes del listado (`/es/bestiario/cenizo`, `/en/bestiary/ashwalker`, `/pt/bestiario/cinzento`)
  redirigen (308) a la criatura 332 (`LEGACY_CREATURE_SEGMENTS`);
- un id que no existe, o un segmento sin id (`/es/bestiario/farolera`), da 404;
- con la API caída, `ApiDownNotice`.

La metadata lleva el nombre («Tarasca — Bestiario»), el primer párrafo del relato o la línea y el VD como descripción,
y los `hreflang` armados con `names`: cada idioma apunta a su propio slug, no a una URL que redirigiría. El selector de
idioma de la cabecera, en cambio, arma el link desde la ruta: en `/es/bestiario/204-tarasca` lleva a
`/en/bestiary/204-tarasca`, que redirige una vez a `204-tarrasque`.

Arriba va `TomeHero` y un link «← Bestiario» al listado. Debajo, una de dos:

- **Hoja sola** (`CreatureSheet`), para las criaturas sin relato: el nombre, la línea («Aberración grande, legal malvada») y
  la ficha sin su cabecera, en el mismo papel que la doble página (`Card` rasgada, `.ci-spread__page`), centrada.
- **Doble página** (`CreatureSpread`), para las que están en `CREATURE_LORE`: a la izquierda, quién es (nombre,
  bajada, hábitat y tesoro, relato, la lámina, la primera tabla de tirada y una cita); a la derecha, cómo se juega
  (encuentro, la segunda tabla y la ficha). El pliegue del medio son las líneas topográficas `Waves` en vertical. Cada
  criatura ocupa dos folios, en el orden de sus ids (la Farolera, el 1 y el 2). Si la lámina es apaisada, va arriba del
  relato. Debajo de 1100px las dos páginas van una debajo de la otra.

El nombre y la ficha de las dos criaturas con relato salen de la base, como los de cualquier otra. El relato (bajada,
hábitat, tesoro, párrafos, tablas, encuentro y cita) sigue en el diccionario (`bestiary.creatures.lamplighter` y
`.ashwalker`), y la lámina, en `public/`.

Tests e2e (`e2e/bestiary.spec.ts`, con la API local y el seed cargado): el listado y sus filtros, los parámetros
inválidos, la página fuera de rango, la fila sin JavaScript, la ficha al abrir una fila (dos abiertas, sin pedirla dos
veces, «Reintentar»), la caché del Route Handler, la hoja sola, la doble página, las redirecciones de slug y de los
links viejos, el 404, los links de la portada y los `hreflang`.

## La hoja: `app/[lang]/sheet/`

### `sheet/layout.tsx`

Layout de todo `/sheet` (y de `/characters`, que lo reexporta). Importa `@repo/character-sheet/styles.css` y envuelve todo en un `div` con la clase `ci-sheet-on-parchment` (que en pantalla pinta la hoja sobre el pergamino: ver `globals.css` en [Layout y componentes](./layout-components.md)) y `position: relative; z-index: 1` para quedar por encima de la textura de manchas.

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
