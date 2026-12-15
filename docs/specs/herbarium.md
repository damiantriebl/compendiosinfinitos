# Spec: Herbolario dentro de Arcana, y en el equipo de la hoja

:::info Estado
**Implementada.** La API (tablas `herbs` y `herb_favorites`, migración `2b4c389683dc`, seed de 40 entradas, rutas
`/herbolario`) entró el 2026-12-07 (`ca3dd6a`); la carga en el equipo por id (`33842d0`) y la pestaña en Arcana
(`c8d2ce9`), el mismo día. Llegó a `main` con el PR #22 el 2026-12-08.

**Cómo funciona hoy:** [Catálogo de la API](../api/catalog.md).

**Qué cambió respecto del plan:** se hizo como está escrito. Después, la [Forja](forge.md) amplió `extra.gear_refs`
con referencias con tipo (`{ "<nombre>": { "forge": 7 } }`); un número pelado sigue siendo del Herbolario. Lo de
«Después» sigue pendiente.
:::

**Estado:** implementado · **Fecha:** 2026-12-07 · **Relacionada:** [user-cards](user-cards.md),
[spells-and-feats](spells-and-feats.md)

## Contexto

- **Arcana y Dotes ya son buscadores de tarjetas** ([user-cards](user-cards.md)). Comparten casi toda la web:
  - la lista por secciones con filtros (`apps/web/app/[lang]/arcana/card-browser.tsx`, `browser-page.tsx`);
  - el modal para leer (`card-view.tsx`) y el editor (`card-editor.tsx`);
  - las acciones contra la API (`actions.ts`);
  - la estrella y el borrado.
- **En la API, cada tipo tiene su tabla con la SRD y las tarjetas de los usuarios** (`spells`, `feats` en
  `apps/api/catalog/models.py`), más su tabla de favoritos. Las rutas están en `apps/api/catalog/routes.py`.
- **El tomo Herbolario es un «próximamente»** (`apps/web/app/[lang]/herbarium/page.tsx` → `TomePage`). En el home se
  describe así: «Hierbas, raíces, venenos, ungüentos y plasmas».
- **En la hoja, el equipo es texto.** `Equipo` (`equipment`, página 2) es un área de texto, y en el payload es
  `gear: string[]`.
- **Las dotes ya resuelven el caso parecido.** Son un área de texto con un botón «Agregar dote» que busca en el catálogo
  y agrega una línea (`FeatsField` en `packages/character-sheet/src/sections/catalog-fields.tsx`). Al guardar,
  `idByName` (`packages/rules/src/refs.ts`) convierte en id cada línea que es el nombre de una dote del `catalog`.

## Qué se quiere

Quien juega o dirige quiere consultar venenos, pociones y hierbas igual que consulta conjuros, escribir los suyos, y
**cargarlos en el equipo del personaje**. Arcana pasa a tener **dos pestañas: Conjuros y Herbolario**, y Herbolario
funciona igual que Conjuros.

### Objetivos

1. En la cabecera de Arcana, en el espacio vacío a la derecha del título, un selector con dos opciones:
   **Conjuros** (lo de hoy) y **Herbolario**.
2. Herbolario es un buscador como Conjuros:
   - trae la SRD, las tarjetas de la comunidad, mis favoritos y mis tarjetas;
   - filtra por nombre, categoría y origen;
   - abre una entrada para leerla;
   - crea, edita, borra y publica tarjetas propias;
   - marca favoritos con estrella.
3. Las entradas de la SRD (venenos, pociones, aceites, elixires y similares) vienen cargadas y traducidas al español y
   al portugués.
4. En la hoja, el cuadro **Equipo** suma un botón **«Agregar del herbolario»**, que funciona como «Agregar dote». Lo
   elegido se guarda por id en el personaje, así que si edito mi tarjeta, cambia en todos mis personajes.

### No objetivos (para después)

- **El «cajón de sastre»:** un drawer donde caen conjuros, equipo y pociones para ubicarlos después en la hoja. Este
  diseño lo deja preparado porque todo se guarda por id, pero no lo construye.
- Un «Ver» por línea en el equipo de la hoja, para abrir la tarjeta.
- Que el generador con IA elija objetos del herbolario por id. Hoy escribe el equipo como texto y así sigue.
- Unir las pociones del tesoro (página 3, `potions`, tiradas en `loot.ts`) con el herbolario.
- Reglas de elaboración o cosecha (kit de herbolario o de envenenador), cantidades en el equipo, peso.
- Forja y Bestiario.

### Anti-objetivos (sería un fracaso aunque funcione)

- Que un personaje guardado deje de abrir, o pierda equipo. `gear` con texto tiene que seguir siendo válido.
- Que borrar una tarjeta deje un id suelto en un personaje.
- Duplicar el buscador: Herbolario usa los mismos componentes que Conjuros y Dotes, no una copia.

## Enfoques considerados (para la hoja)

En los dos, Arcana queda igual. Solo cambia cómo entra el herbolario en la hoja.

| | A. En el Equipo, como las dotes (**elegido**) | B. Tabla propia en la hoja 3, como los conjuros |
| --- | --- | --- |
| Qué ve quien juega | «Agregar del herbolario» en el cuadro Equipo; lo elegido es una línea más del equipo | Una sección «Herbolario» con filas: nombre con buscador, categoría, precio y «Ver» |
| Payload | `gear` acepta ids además de texto | Un campo nuevo, más su sección en la hoja 3 |
| Trabajo | Reutiliza el mecanismo de las dotes | Más del doble: una sección nueva, y la hoja 3 aparecería en más casos |
| En contra | Sin «Ver» por línea (por ahora) | Las pociones quedan en dos lugares (equipo y herbolario) |

Se eligió **A** porque los venenos y las pociones son equipo, y ahí es donde los busca un jugador. Es la mitad del
trabajo, y el «Ver» o el cajón de sastre se pueden sumar después sin rehacer nada.

## Decisiones

### Del usuario

1. Herbolario es una **pestaña dentro de Arcana**, al lado de Conjuros. El selector va **en la cabecera, en el
   espacio vacío a la derecha del título** (no en una barra aparte debajo).
2. Funciona **igual que Conjuros**: SRD, comunidad, favoritos, tarjetas propias, publicar y estrella.
3. Se carga en la hoja, **en el Equipo**, como las dotes (enfoque A).

### Propias (revisarlas)

4. **Las rutas.** Conjuros sigue en `/{lang}/arcana`. Herbolario va en una ruta hija, traducida:
   - `/es/arcana/herbolario`, `/en/arcana/herbarium` y `/pt/arcana/herbario`;
   - la ruta del tomo, `/{lang}/herbolario`, redirige ahí (como `/conjuros` redirige a Arcana) y conserva los
     parámetros;
   - la tarjeta «Herbolario» del home y el link del menú de tomos siguen existiendo y llegan a esa pestaña por la
     redirección.
5. **Las categorías, en este orden de secciones:**

   | Categoría | id | Qué va en ella |
   | --- | --- | --- |
   | Venenos | `poison` | Los de la SRD y el veneno básico |
   | Pociones | `potion` | Pociones, elixires y filtros de la SRD, y la antitoxina |
   | Ungüentos | `ointment` | Los aceites de la SRD (afilado, eterealidad, resbaladizo), que se aplican sobre algo |
   | Hierbas | `herb` | Solo tarjetas de los usuarios |
   | Raíces | `root` | Solo tarjetas de los usuarios |
   | Plasmas | `plasm` | Solo tarjetas de los usuarios |

   Como en Dotes, las secciones vacías no se muestran.
6. **En el código, el tipo se llama `herb`**, aunque incluya pociones y venenos: es el nombre del tomo. El
   `CardKind` queda `"spell" | "feat" | "herb"`, y la tabla es `herbs`. Las rutas de la API van en español, como las
   demás: `/herbolario`.
7. **Un elemento del equipo se convierte en id solo si es exactamente el nombre** de una entrada que está en el
   `catalog`, con la misma comparación que usa `idByName`. «Poción de curación ×2» queda como texto; las cantidades
   son para después.
8. **El portugués va completo** (nombres y textos). Son pocas entradas, a diferencia de los 338 conjuros, donde el
   portugués quedó a medias.
9. **El Equipo sigue separado por comas, como hoy.**
   - `Character` lo escribe unido con «, » y lo lee con `asList`, que parte por `,`, `;` y salto de línea
     (`packages/rules/src/normalize.ts`). Ni el cuadro ni el PDF cambian de aspecto.
   - Por eso **el nombre de una entrada del herbolario no puede tener `,`, `;` ni saltos de línea**, en ningún idioma.
     La API lo rechaza con 422, el editor lo avisa antes de guardar y el builder del seed falla si una entrada lo
     tiene. Sin esa regla, una tarjeta «Raíz de mandrágora, molida» se partiría en dos al guardar y perdería el id
     sin aviso.
   - La SRD en inglés dice «Poison, Basic»; en el seed el nombre en inglés queda «Basic Poison», como dice su propio
     texto.
10. **En `gear`, una entrada del herbolario es una referencia con tipo: `{ "herb": 3 }`, no un entero pelado.**
    - Cada tabla tiene sus propios ids, y un conjuro y una dote pueden tener el mismo número (`lib/cards.ts`). El
      equipo es una lista mezclada: más adelante pueden caer objetos de la Forja o del cajón de sastre.
    - Con el tipo en la referencia, esos se suman (`{ "forge": 7 }`) sin migrar los personajes guardados. Con un
      entero pelado habría que migrarlos.
11. **Una línea que se llama igual que dos entradas** (mi tarjeta y una de la SRD) apunta a la que se eligió. Se guarda
    en una clave oculta de la hoja, `extra.gear_refs`, igual que `extra.feat_refs` en las dotes
    (`packages/rules/src/character.ts`).

## Modelo de datos

### `herbs` (nueva, `apps/api/catalog/models.py`)

Sigue el patrón de `spells` y `feats`: la SRD con ids fijos por debajo de `FIRST_CARD_ID` y las tarjetas con dueño
desde 1.000.000, con el mismo `CHECK` (`_card_range_check`), la misma columna de id (`_card_id_column`) y el mismo
dueño (`_owner_column`).

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `integer` PK, identidad desde 1.000.000 | La SRD inserta su id fijo |
| `owner_id` | `uuid` null → `accounts.user_id`, `ON DELETE CASCADE`, con índice | Vacío en la SRD |
| `category` | `varchar(20)` | `poison`, `potion`, `ointment`, `herb`, `root` o `plasm` |
| `names` | `jsonb` | Por idioma |
| `descriptions` | `jsonb` | Por idioma, en párrafos separados por una línea en blanco |
| `cost_gp` | `integer` null | Precio de una dosis en po, si la fuente lo da |
| `rarity` | `varchar(20)` null | `common`, `uncommon`, `rare`, `very_rare`, `legendary` o `varies`; solo objetos mágicos |
| `poison_type` | `varchar(20)` null | `contact`, `ingested`, `inhaled` o `injury`; solo venenos |
| `locale` | `varchar(5)` null | Idioma de la tarjeta; vacío en la SRD |
| `source` | `varchar(20)` | `srd-5.2` o `homebrew` |
| `published_at` | `timestamptz` null | Publicada para la comunidad desde esa fecha |
| `created_at`, `updated_at` | `timestamptz` null | |

### `herb_favorites` (nueva)

Igual que `spell_favorites`: PK `(user_id, card_id)`, `created_at`, índice por `card_id`, y las dos FK con
`ON DELETE CASCADE`.

### Migración

Una sola revisión de Alembic que **solo agrega** las dos tablas. No toca `spells`, `feats` ni `characters`, porque
`gear` vive dentro del JSON del payload. Hay que ensayarla con `db:rehearse`. Al mergear, «Migrar producción» la aplica
y carga el seed.

## Contenido de la SRD

Sale de la SRD 5.2.1 (CC-BY-4.0), del mismo `pdftotext` que usan los conjuros (`apps/api/scripts/srd/`):

| Grupo | Dónde está en la SRD | Entradas |
| --- | --- | --- |
| Venenos de muestra | Gameplay Toolbox › Poison › Sample Poisons | 14, con precio, tipo y efecto |
| Veneno básico y antitoxina | Equipment › Adventuring Gear | 2 |
| Pociones, elixires, filtros y aceites | Magic Items, categoría *Potion* | 24, con rareza |

- **Los scripts siguen el patrón de los conjuros:** un parser del texto en inglés, un TSV de nombres (`herb_names.tsv`)
  con el id fijo de cada entrada y los nombres en es y pt, un JSON con los textos traducidos y un builder que escribe
  `apps/api/seeds/herbs.json`. `db:seed` la carga con el mismo upsert idempotente.
- **Los ids son fijos.** Se asignan una vez en el TSV y no cambian entre reconstrucciones, porque los personajes
  guardados apuntan a ellos.
- **Las entradas con variantes quedan como una sola tarjeta:** *Potions of Healing* (normal, mayor, superior,
  suprema) y *Potion of Giant Strength* (por tipo de gigante), con la tabla de variantes en la descripción.
- **Nombres en español:** los oficiales de la SRD 5.1 en español cuando la entrada existe ahí; si no, traducción
  propia, como con los conjuros.
- **Textos:** traducidos al español y al portugués con un LLM y revisados automáticamente, como los conjuros: los
  mismos párrafos, los mismos dados, las mismas CD y nada de inglés sin traducir. Los términos salen de
  `docs/glossary.md`, en voseo, y los pies pasan a metros.

## API

Las mismas formas que `/dotes`, con la ruta `/herbolario`:

| Método y ruta | Qué hace |
| --- | --- |
| `GET /herbolario?q=&categoria=&origen=&locale=` | Lista resúmenes; `origen` es `srd`, `comunidad`, `favoritos`, `mios` o `todos` |
| `GET /herbolario/{id}?locale=` | La tarjeta completa |
| `POST /herbolario` | Crea una tarjeta propia (con sesión; tope de 500, como los otros tipos) |
| `PUT`, `DELETE /herbolario/{id}` | Edita o borra una tarjeta propia |
| `PUT`, `DELETE /herbolario/{id}/favorito` | Marca o desmarca la estrella |

- **El resumen** trae `id`, `name`, `category`, `mine`, `published`, `favorites` y `favorite`. **La tarjeta** suma
  `description`, `cost_gp`, `rarity` y `poison_type`.
- **Validación:**
  - `category` tiene que ser una de las seis;
  - `poison_type` solo se acepta con `category = poison`;
  - `rarity` es opcional en cualquier categoría;
  - el nombre no puede tener `,`, `;` ni saltos de línea (422).
- **Borrar una tarjeta en uso:** antes de borrarla, en los personajes del dueño, cada `{ "herb": id }` de `gear` se
  reemplaza por su nombre como texto. `_inline_copy_in_characters` hoy busca un entero; tiene que aprender a buscar la
  referencia con tipo.
- **El catálogo de un personaje:** `catalog_for` (`apps/api/catalog/lookup.py`) suma `herbs: {id: {name}}` con las
  referencias `{ "herb": id }` de `gear`, vistas por el dueño. `CatalogOut` suma el campo.
- **La biblioteca:** `Kind.herb` y una `Source` para las tarjetas propias, como `spell` y `feat`
  (`apps/api/library/`).

## Payload

En `packages/rules/src/schema.ts`, `gear` pasa de `list(str())` a una lista de referencias con tipo o textos (ver la
decisión 10):

```ts
gear: list({ anyOf: [obj({ herb: { type: "integer", minimum: 1 } }, ["herb"], "Entrada del herbolario."), str()] }),
```

- **Los personajes guardados no cambian:** una lista de textos sigue siendo válida.
- Se regeneran `apps/api/schemas/character.schema.json` (`pnpm --filter @repo/rules schema`) y los tipos.
- **Para el generador:** la proyección del esquema que recibe el modelo (`apps/api/agents/schemas.py`) deja `gear`
  como lista de textos, igual que hoy. El modelo no ve ids del herbolario.
- **`Character`** (`packages/rules/src/character.ts`):
  - al leer, cada `{ "herb": id }` de `gear` se muestra con su nombre del `catalog.herbs`;
  - al guardar, cada elemento del equipo que es un nombre del `catalog.herbs` vuelve a ser `{ "herb": id }`, con
    `idByName` y `extra.gear_refs`, como las dotes con `extra.feat_refs`.
  - Una referencia que no está en el `catalog` (una tarjeta de otro usuario, o una que se borró) se conserva tal cual
    en el payload, como pasa con los conjuros.

## Web

### Arcana con pestañas

- **El selector va en la cabecera, a la derecha del título** (decisión 1). Hoy `TomeHero`
  (`apps/web/app/[lang]/_compendium/tome-page.tsx`) es una sola columna alineada a la izquierda, y la mitad derecha
  queda vacía.
  - `TomeHero` suma una prop opcional `aside`. Con ella, la cabecera pasa a dos columnas en pantallas anchas: a la
    izquierda lo de hoy (eyebrow, ícono, título, separador y bajada) y a la derecha el selector, centrado en vertical.
    En pantallas angostas el selector va debajo de la bajada. Los otros tomos no la pasan y no cambian.
  - Son **dos opciones grandes**, una al lado de la otra: el ícono, el nombre («Conjuros», «Herbolario») y una línea
    de qué hay (por ejemplo «338 de la SRD, la comunidad y los tuyos» y «Venenos, pociones y ungüentos»).
  - Son **links**, no estado del cliente: cada una es su ruta y su página. La elegida lleva `aria-current="page"` y
    se ve marcada; van dentro de un `<nav>` con nombre («Secciones de Arcana»).
  - El título sigue siendo «Arcana» en las dos. La bajada cambia: la de hoy en Conjuros y una propia en Herbolario.

  ```text
  TOMO
  ✦ ARCANA                                  ┌──────────────┐ ┌──────────────┐
  ─────────────────                         │ ✦ Conjuros   │ │ ❦ Herbolario │
  Los conjuros de la SRD, los que           │ 338 de la    │ │ Venenos,     │
  publicó la comunidad y los tuyos…         │ SRD y más    │ │ pociones…    │
                                            └──────────────┘ └──────────────┘
  ～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
  BUSCAR POR NOMBRE                ORIGEN   CLASE   NIVEL   [Filtrar]
  ```
- **Herbolario** (`apps/web/app/[lang]/arcana/herbarium/page.tsx`) se arma como `feats/page.tsx`:
  - `FilterForm` con nombre, categoría y origen (`?q=&categoria=&origen=`);
  - `CardBrowser` con una sección por categoría;
  - `?ver=herb-3` abre una entrada y `?editar=herb-1000001` abre una tarjeta propia en el editor;
  - un parámetro de conjuro o de dote redirige a su página (`redirectMisplacedParam`).
- **Lo compartido recibe el tipo nuevo, no se copia:**
  - `CardBrowser` acepta `basePath: "/arcana/herbarium"`;
  - `card-view.tsx` muestra la línea de datos de una entrada del herbolario: categoría y tipo, precio o rareza (por
    ejemplo «Veneno ingerido · 150 po» o «Poción rara»);
  - `card-editor.tsx` tiene el formulario del herbolario: nombre, categoría, precio en po, rareza, tipo de veneno
    (solo si es veneno) y descripción;
  - `actions.ts` y `lib/cards.ts` suman `herb`, con `parseCardParam` y `HERB_CATEGORIES`.
- **Textos:** todo el texto nuevo va en los tres diccionarios (`es`, `en`, `pt`), con una clave `herbarium` como la
  de `feats`.
- **Rutas:** `packages/i18n` tiene que traducir la ruta hija `arcana/herbarium` (el segmento `herbarium` ya está en
  `SEGMENTS`). La página del tomo, `herbarium/page.tsx`, pasa a redirigir.

### Hoja

- **El cuadro Equipo** (`equipment`, página 2) pasa a ser un `EquipmentField`, como `FeatsField`: el área de texto de
  siempre y, con picker y hoja editable, el botón **«Agregar del herbolario»** en la esquina.
- **El botón** abre el mismo diálogo de búsqueda que «Agregar dote» (`useCatalogCombobox`), con `kind: "herb"`.
  - Elegir una entrada agrega su nombre al final del equipo, separado por «, », y anota la elección en
    `extra.gear_refs`.
  - Si no está, «+ Crear entrada «x»» abre el editor del herbolario con ese nombre, como pasa con los conjuros y las
    dotes.
- **`catalog.ts`** suma `"herb"` a `CatalogKind`, la categoría en `CatalogHit` y `CatalogHerbInfo` (`{ name }`).
- **`characters.tsx`** pasa al picker las búsquedas del herbolario y suma al `catalog` lo que se elige, para que al
  guardar el nombre se convierta en referencia. Ojo: `grow()` hoy solo junta `catalog.spells` y `catalog.feats`, y
  tiene que sumar `herbs`.
- **`lib/cards.ts`:** el tipo de los resúmenes tiene que distinguir una dote de una entrada del herbolario. Las dos
  traen `category`, así que la forma sola no alcanza.

## Tests

- **API (pytest):** los mismos casos que `test_user_cards_api.py` y `test_community_cards_api.py`, para `/herbolario`:
  - listar con filtros y orígenes, leer, crear, editar, borrar, publicar y la estrella;
  - el tope de 500;
  - que no se vean las tarjetas privadas de otros;
  - borrar en uso: el id de `gear` pasa a texto;
  - `catalog_for` con ids en `gear`;
  - el seed: 40 entradas y ids sin cambios.
- **API, validación:** un nombre con `,`, `;` o salto de línea da 422; el seed no tiene ninguno.
- **Reglas (Vitest):**
  - `gear` con referencias y texto ida y vuelta por `Character`;
  - un elemento con cantidad queda como texto;
  - dos entradas con el mismo nombre se resuelven con `extra.gear_refs`;
  - el esquema acepta los personajes viejos.
- **Hoja (Vitest):** `EquipmentField` agrega la línea; sin picker o en solo lectura no hay botón.
- **e2e (Playwright):**
  - el selector de la cabecera de Arcana: pasar de una pestaña a la otra y que la marcada sea la de la página;
  - filtrar en Herbolario;
  - abrir un veneno de la SRD;
  - `/es/herbolario` redirige a `/es/arcana/herbolario`;
  - con la API levantada: crear una tarjeta, agregarla al equipo de un personaje, guardar y volver a abrir.

## Criterios de aceptación

1. En `/es/arcana`, a la derecha del título, se ven las opciones Conjuros y Herbolario, con Conjuros marcada, y la
   lista de conjuros sigue igual que hoy. En pantallas angostas el selector queda debajo de la bajada.
2. En `/es/arcana/herbolario` aparecen las 40 entradas de la SRD en español, en las secciones Venenos, Pociones y
   Ungüentos, y se pueden filtrar por nombre, categoría y origen.
3. Con sesión, se crea una hierba propia, se publica, otro usuario la ve en «Comunidad» y le pone una estrella.
4. En la hoja, «Agregar del herbolario» agrega «Ponzoña de serpiente» (nombre oficial de la SRD 5.1) al equipo. Al guardar y volver a abrir sigue ahí,
   y en el payload es `{ "herb": <id> }`.
5. Si edito el nombre de mi tarjeta, el equipo de mis personajes muestra el nombre nuevo. Si la borro, queda el nombre
   como texto.
6. Un personaje guardado antes del cambio abre y se guarda sin errores.
7. `/es/herbolario` redirige a `/es/arcana/herbolario`.

## Queda a criterio de quien lo construya

- El dibujo de las dos opciones del selector (borde, fondo de la marcada, tamaños), dentro del estilo de la cabecera.
  El lugar ya está decidido: a la derecha del título.
- La posición exacta del botón en el cuadro Equipo: en la esquina, como «Agregar dote».
- Cómo se reparte el parser de la SRD entre scripts.

## Después

- **El cajón de sastre:** un drawer donde caen conjuros, equipo y pociones, para ubicarlos después donde se quiera en
  la hoja.
- «Ver» por línea en el equipo, y cantidades (`×2`) que sigan apuntando al id.
- Que las pociones del tesoro apunten al herbolario.
- Que el generador elija venenos y pociones por id, en el paso 2.
