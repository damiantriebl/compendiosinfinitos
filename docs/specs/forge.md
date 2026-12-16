# Spec: la Forja (armas, armaduras, objetos mágicos, baratijas y objetos no mágicos)

:::info Estado
**Implementada.** La API (tablas `forge_items` y `forge_favorites`, migración `aee28022b195`, seed de la SRD en es y pt
armado con `scripts/srd/build_forge_seed.py`, rutas `/forja`) entró el 2026-12-07 (`9819186`); la hoja
(`packages/character-sheet/src/sections/forge-fields.tsx`) y la web con sus cinco pestañas, el mismo día (`c5726a4`,
`9824b29`). Llegó a `main` con el PR #23 el 2026-12-08.

**Cómo funciona hoy:** [Catálogo de la API](../api/catalog.md).

**Qué cambió respecto del plan:** Armas y Armaduras se muestran en una sola tabla por pestaña, como en el libro, en
vez de la grilla de tarjetas (`5bd5a13`, `7013b1c`). Si una tarjeta en uso deja de ser arma o armadura, su referencia
pasa al equipo (`74d60fc`). El seed quedó en 517 entradas, no las ~600 estimadas. La armadura y el escudo ya
sobreviven al guardar: el «Contexto» de abajo describe cómo estaba todo antes.
:::

**Estado:** implementada · **Fecha:** 2026-12-07 · **Relacionada:** [herbarium](herbarium.md),
[user-cards](user-cards.md)

## Contexto

- **El tomo Forja es un «próximamente»** (`apps/web/app/[lang]/forge/page.tsx` → `TomePage`). En el home dice
  «Armas, armaduras y herrajes».
- **El Herbolario ya resolvió casi todo** ([herbarium](herbarium.md)):
  - el buscador compartido (`CardBrowser`, `card-view`, `card-editor`, `actions.ts`), con la SRD, la comunidad, los
    favoritos y las tarjetas propias;
  - la carga en el Equipo por id (`gear: (string | { herb: id })[]`, con `extra.gear_refs`);
  - las pestañas en la cabecera de un tomo (`arcana-tabs.tsx`).

  La decisión 10 del herbolario dejó prevista una referencia `{ "forge": 7 }` en el equipo.
- **En las reglas, armas y armaduras ya existen como tablas** (`packages/rules/src/tables.ts`):
  - `WEAPONS` tiene 26 armas y `ARMOR` 12 armaduras;
  - el payload guarda `weapons` (id de `WEAPONS` o un arma propia en línea), `armor` (id de `ARMOR`) y `shield`;
  - la hoja calcula el ataque y la CA.
- **Hoy la armadura y el escudo se pierden al guardar desde la hoja.** `fromSheetValues` no los lee, y un test lo da
  por sentado.

## Qué se quiere

Quien juega o dirige quiere consultar armas, armaduras y objetos igual que consulta conjuros, escribir los suyos, y
**cargarlos en el personaje**: en el Equipo, en la tabla de armas con el ataque calculado y en la armadura, que mueve la
CA.

### Objetivos

1. **La Forja tiene cinco pestañas:** Armas, Armaduras, Objetos mágicos, Baratijas y Objetos no mágicos. Cada una es un
   buscador como el Herbolario: SRD, comunidad, favoritos, mis tarjetas, crear, editar, borrar, publicar y estrella.
2. **La SRD 5.2.1 viene completa y traducida al español y al portugués:** ~600 entradas, con nombres y textos.
3. **En la hoja:**
   - **Equipo:** «Agregar de la forja», al lado de «Agregar del herbolario».
   - **Armas y trucos de daño:** «Agregar de la forja» busca armas y llena una fila con el ataque calculado.
   - **Armadura:** un control junto a la CA elige la armadura de la Forja, y la CA se recalcula. La armadura y el escudo
     sobreviven al guardar.
4. **Todo se guarda por id:** si edito mi tarjeta, cambia en todos mis personajes.

### No objetivos (para después)

- Armas y armaduras **mágicas** en la tabla de armas o en la CA, con su bono. Por ahora van solo al Equipo.
- Cantidades en el equipo («Flechas ×20» que siga apuntando al id), peso cargado y capacidad de carga.
- Que el generador con IA elija objetos de la Forja por id. Hoy escribe ids de `WEAPONS` y `ARMOR` y el equipo como
  texto, y así sigue.
- Unir el tesoro de la hoja 3 (`items`, `potions`, `scrolls`, tirado en `loot.ts`) con la Forja.
- La sintonización como campo del payload (los tres casilleros de la hoja 2 siguen siendo texto).
- Una fábrica de rutas en la API: se hace aparte, cuando llegue el Bestiario.
- El Bestiario.

### Anti-objetivos (sería un fracaso aunque funcione)

- Que un personaje guardado deje de abrir, o que pierda equipo, armas o armadura.
- Que borrar una tarjeta deje un id suelto en un personaje del dueño.
- Duplicar el buscador, el editor o la vista: la Forja usa los mismos componentes que Conjuros, Dotes y Herbolario.
- Que `{ "herb": 7 }` y `{ "forge": 7 }` se confundan en algún lado: son tablas distintas con ids que se repiten.

## Decisiones

### Del usuario

1. **Las 5 pestañas van en una fila a todo el ancho, debajo de la cabecera** y antes del buscador. Cada una lleva
   ícono, nombre y una línea. En móvil, la fila se desplaza en horizontal. Arcana queda como está, con sus pestañas a
   la derecha del título.
2. **En la hoja: Equipo, tabla de armas y armadura** (ver «Hoja»).
3. **Las ~600 entradas completas en es y pt.**
4. **«Objetos no mágicos»** incluye equipo de aventurero, munición, focos, packs, herramientas, monturas, arreos,
   vehículos y barcos.
5. **Nombres oficiales de la SRD 5.1 en español en todos lados:** en la Forja, y también en `tables.ts` («Mandoble»
   pasa a «Espadón»). Los personajes guardan ids, así que no se rompen.
6. **Weapon Mastery se llama «dominio»** en español y «maestria» en portugués, porque «maestría» ya es expertise.
7. **Reach es «gran alcance»** y Range es «alcance», como en la SRD 5.1.

### Propias (revisarlas)

8. **Un solo tipo de tarjeta: `forge`.**
   - Usa una tabla `forge_items` (con `forge_favorites`), las rutas de API `/forja`, la referencia `{ "forge": id }` y
     el parámetro `?ver=forge-3001`.
   - `category` es la pestaña y `section` es la sección dentro de la pestaña.
   - Cinco tipos con cinco tablas duplicarían rutas, favoritos y uniones de tipos sin ganar nada: los objetos se
     parecen y se cargan igual.
9. **Las secciones, en este orden:**

   | Pestaña | `category` | `section` |
   | --- | --- | --- |
   | Armas | `weapon` | `simple_melee`, `simple_ranged`, `martial_melee`, `martial_ranged` |
   | Armaduras | `armor` | `light`, `medium`, `heavy`, `shield` |
   | Objetos mágicos | `magic` | `armor`, `weapon`, `ring`, `rod`, `scroll`, `staff`, `wand`, `wondrous` |
   | Baratijas | `trinket` | `trinket` |
   | Objetos no mágicos | `gear` | `adventuring_gear`, `ammunition`, `focus`, `pack`, `tool`, `mount`, `vehicle`, `ship` |

   - En los mágicos **no hay pociones**: las 24 de la SRD están en el Herbolario. Tampoco van a la Forja Antitoxin,
     Basic Poison ni Potion of Healing. Las secciones vacías no se muestran.
   - Los arreos y los vehículos de tiro van en `vehicle`, y los barcos y la aeronave en `ship`.
10. **Unidades.** Se guardan en libras, pies y piezas de cobre, y la web formatea según el idioma:
    - en es y pt, kg (1 lb = 0,5 kg, como la SRD 5.1) y metros (5 pies = 1,5 m);
    - en en, lb y pies;
    - las monedas con las abreviaturas del glosario (po, pp, pc…).

    En los datos no hay números que traducir; en los textos traducidos, sí (como en los conjuros).
11. **El filtro de rareza es exacto**, con «varía» como opción propia. Las rarezas son las del herbolario más
    `artifact`.
12. **En el código el tipo se llama `forge`**, como el tomo (el herbolario se llama `herb` por la misma razón). Las
    rutas de la API van en español: `/forja`.
13. **El nombre de una entrada no puede tener `,`, `;` ni saltos de línea**, por la misma razón que en el herbolario
    (decisión 9 de [herbarium](herbarium.md)). En la SRD hay nombres con coma, y se reescriben:
    - «Clothes, Fine» pasa a «Fine Clothes»;
    - «Armor, +1, +2, or +3» pasa a «Armor +1/+2/+3».
14. **Una referencia que no se resuelve se muestra con su tipo** («forja #7», «herbolario #7»), no con el número
    pelado. Así `{ "herb": 7 }` y `{ "forge": 7 }` no se pisan en `extra.gear_refs`.

## Modelo de datos

### `forge_items` (nueva, `apps/api/catalog/models.py`)

Sigue el patrón de `herbs`: la SRD con ids fijos por debajo de `FIRST_CARD_ID` y las tarjetas con dueño desde
1.000.000. Usa `_card_range_check`, `_card_id_column` y `_owner_column`.

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `integer` PK, identidad desde 1.000.000 | La SRD inserta su id fijo |
| `owner_id` | `uuid` null → `accounts.user_id`, `ON DELETE CASCADE`, con índice | Vacío en la SRD |
| `category` | `varchar(20)` | `ForgeCategory` |
| `section` | `varchar(20)` | Una de `FORGE_SECTIONS[category]` |
| `names` | `jsonb` | Por idioma |
| `descriptions` | `jsonb` null | Por idioma. Las armas y armaduras de la SRD no tienen texto propio |
| `base_item` | `jsonb` null | Por idioma, solo en mágicos: «Any Sword», «Any Medium or Heavy, Except Hide» |
| `attunement_by` | `jsonb` null | Por idioma, solo si `attunement`: «by a Wizard» |
| `cost_cp` | `integer` null | Precio en piezas de cobre (1 po = 100 pc) |
| `weight_lb` | `float` null | Peso en libras (hay ¼ y 58½) |
| `rarity` | `varchar(20)` null | `Rarity`, solo en mágicos |
| `attunement` | `boolean`, default `false` | Requiere sintonización; solo en mágicos |
| `stats` | `jsonb`, default `{}` | Ver abajo |
| `locale` | `varchar(5)` null | Idioma de la tarjeta; vacío en la SRD |
| `source` | `varchar(20)` | `srd-5.2` o `homebrew` |
| `published_at` | `timestamptz` null | Publicada para la comunidad desde esa fecha |
| `created_at`, `updated_at` | `timestamptz` null | |

### `stats` según la categoría

`STATS_BY_CATEGORY[category]` valida tanto el seed como las tarjetas. Lo que no corresponde da 422.

- **Arma, `WeaponStats`:**

  | Campo | Valores |
  | --- | --- |
  | `damage` | Texto con el patrón `^\d+(d\d+)?$`: «1d8», «2d6» o «1» (la cerbatana) |
  | `damage_type` | Un tipo de daño del glosario: `bludgeoning`, `piercing`, `slashing`… |
  | `mastery` | `cleave`, `graze`, `nick`, `push`, `sap`, `slow`, `topple`, `vex` o null |
  | `properties` | Lista de `{ id, range?, ammo?, dice?, unless_mounted? }`, sin `id` repetidos |
  | `rules_id` | Opcional: la clave de `WEAPONS` que equivale, para el test cruzado |

  - `id` es una de `ammunition`, `finesse`, `heavy`, `light`, `loading`, `reach`, `thrown`, `two_handed` o
    `versatile`.
  - `range: [normal, long]` en pies, solo con `ammunition` o `thrown`.
  - `ammo` es `arrow`, `bolt`, `bullet` o `needle`, solo con `ammunition`.
  - `dice` es el daño a dos manos, solo con `versatile`.
  - `unless_mounted: true` va solo con `two_handed` (la Lanza de caballería).

  Ejemplos:

  ```json
  { "damage": "1d8", "damage_type": "piercing", "mastery": "slow",
    "properties": [{ "id": "ammunition", "range": [80, 320], "ammo": "bolt" }, { "id": "loading" }, { "id": "two_handed" }],
    "rules_id": "light_crossbow" }
  ```
- **Armadura, `ArmorStats`:** `{ "ac": 16, "strength": 13, "stealth_disadvantage": true, "rules_id": "chain_mail" }`.
  - En el escudo, `ac` es el bono: 2.
  - Lo demás sale de `section`:
    - el tope de Destreza: ligera completa, media hasta 2, pesada sin Destreza;
    - los tiempos de ponerse y quitarse: 1/1 min, 5/1 min, 10/5 min, y el escudo una acción.
- **Mágicos, baratijas y objetos no mágicos:** `{}`. Los datos de monturas y barcos (velocidad, capacidad, tripulación)
  van en la descripción.

### `forge_favorites` (nueva)

Igual que `herb_favorites`: PK `(user_id, card_id)`, `created_at`, índice por `card_id` y las dos FK con
`ON DELETE CASCADE`.

### Migración

Una sola revisión de Alembic que **solo agrega** las dos tablas. Se ensaya con `db:rehearse`. Al mergear, «Migrar
producción» la aplica y carga el seed.

## Contenido de la SRD

Sale de la SRD 5.2.1 (CC-BY-4.0), del mismo `pdftotext` que usan los conjuros y el herbolario
(`apps/api/scripts/srd/README.md`). Los nombres oficiales en español salen de la SRD 5.1 en español.

| Pestaña | Ids fijos | Entradas | Dónde está en la SRD 5.2.1 |
| --- | --- | --- | --- |
| Armas | 1001+, en el orden de la tabla | 38 | Equipment › Weapons |
| Armaduras | 2001+, en el orden de la tabla | 13 | Equipment › Armor |
| Objetos mágicos | 3001+, alfabético | 234 (258 menos 24 pociones) | Magic Items A–Z |
| Baratijas | 4001–4100 (4000 + la tirada del d100) | 100 | Character Origins › Trinkets |
| Objetos no mágicos | 5001+ | ~81 de equipo, 25 herramientas, ~25 monturas, arreos, vehículos y barcos | Equipment › Tools, Adventuring Gear, Mounts and Vehicles |

- **Los ids son fijos.** Se asignan una vez en el TSV y no cambian entre reconstrucciones, porque los personajes
  guardados apuntan a ellos. Los huecos entre bloques dejan sumar entradas sin mover nada.
- **Las entradas con variantes quedan como una sola tarjeta,** con la tabla de variantes en la descripción:
  - Gaming Set y Musical Instrument;
  - las «+1/+2/+3» (Armor, Weapon, Shield, Ammunition, Wand of the War Mage…);
  - los objetos de «Rarity Varies».
- **Spell Scroll va solo en los mágicos.**
- **Las baratijas no tienen nombre en la SRD:** cada una es una frase. Llevan un nombre corto propio en los tres
  idiomas, y la frase es la descripción.
- **Textos:** traducidos al español y al portugués con un LLM y revisados automáticamente, como los del herbolario. Se
  respetan los mismos párrafos, dados, CD y bonos `+N`, y no queda nada de inglés sin traducir. Los términos salen de
  `docs/glossary.md`, en voseo; los pies pasan a metros y las libras a kg.

### Scripts (`apps/api/scripts/srd/`)

| Archivo | Qué hace |
| --- | --- |
| `build_forge_seed.py` | El builder: lee el texto en inglés, los TSV y los lotes traducidos, valida y escribe `apps/api/seeds/forge.json` |
| `forge_equipment.tsv` | Armas, armaduras, herramientas, equipo, monturas, vehículos y baratijas: id fijo, lote, categoría, sección, nombre en inglés y datos |
| `forge_magic.py`, `forge_magic.tsv`, `forge_magic_tables.py` | Parser de los mágicos, sus ids y las tablas que `pdftotext` desordena, escritas a mano |
| `forge_texts/<lote>.json` | Los textos traducidos de un lote. Cada agente de traducción escribe solo el suyo |

**El TSV:** cada fila tiene al menos `id`, `lot`, `category`, `section` y `en` (el nombre en inglés, ya sin comas).
El resto de las columnas (precio, peso, datos de arma o armadura, rareza, sintonización, nombre en el PDF) quedan a
criterio de quien escribe el parser.

**Los lotes de traducción:**

| Lote | Contenido |
| --- | --- |
| `weapons-armor-tools` | Armas, armaduras y herramientas |
| `gear` | Equipo de aventurero, munición, focos, packs, monturas, arreos, vehículos y barcos |
| `trinkets` | Baratijas |
| `magic-1` … `magic-5` | Mágicos, en cinco tramos alfabéticos de tamaño parecido |

**Formato de `forge_texts/<lote>.json`.** La clave es el id, como texto:

```json
{
  "1019": {
    "_en": "Greatsword",
    "names": { "es": "Espadón", "pt": "Espada Grande" },
    "descriptions": null
  },
  "3012": {
    "_en": "Bag of Holding",
    "names": { "es": "Bolsa de contención", "pt": "Bolsa Gulosa" },
    "descriptions": { "es": "…", "pt": "…" },
    "base_item": null,
    "attunement_by": null
  }
}
```

- `_en` es el nombre en inglés: el builder lo compara con el TSV para atrapar ids corridos.
- `descriptions`, `base_item` y `attunement_by` llevan texto cuando el inglés lo tiene, y null cuando no.
- Los párrafos se separan con una línea en blanco (`\n\n`).
- Las tablas van en Markdown, con las mismas filas que el inglés.

**Modos del builder:**

| Comando | Qué hace |
| --- | --- |
| `python build_forge_seed.py --dump <lote>` | Imprime en JSON, para traducir: `{ id: { "_en", "en": { "name", "description", "base_item", "attunement_by" } } }` |
| `python build_forge_seed.py --check <lote>` | Valida solo ese lote; sale con error y la lista de problemas si algo falla |
| `python build_forge_seed.py --en-only` | Escribe un `forge.json` provisorio solo en inglés, para probar la API y la web |
| `python build_forge_seed.py` | Valida todo y escribe `apps/api/seeds/forge.json`; no escribe nada si falla algo |

(Las rutas al texto de la SRD tienen valores por defecto en `C:/tmp/srd/`, y se pueden pasar como argumentos.)

**Validaciones del builder:**
- **Ids:** los mismos de siempre, y `_en` coincide con el nombre del TSV.
- **Traducciones:** los mismos párrafos, dados (`\d+d\d+`), CD y bonos `+N` que el inglés; sin pies ni libras en es y
  pt; sin palabras en inglés sueltas; aviso si aparece tuteo («puedes», «tienes»).
- **Nombres:**
  - sin `,`, `;` ni saltos de línea en ningún idioma;
  - sin repetidos dentro de la Forja en un mismo idioma;
  - ninguno igual a uno de `herbs.json`.
- **`stats`:** cumple `STATS_BY_CATEGORY`.
- **Forma de las filas:** **todas llevan las mismas claves**, aunque sean null, porque `_upsert` toma las columnas de la
  primera fila.

**Formato de `apps/api/seeds/forge.json`:** una lista de filas con `id`, `category`, `section`, `names`,
`descriptions`, `base_item`, `attunement_by`, `cost_cp`, `weight_lb`, `rarity`, `attunement`, `stats` y `source`
(`"srd-5.2"`). `db:seed` la carga con el mismo upsert idempotente.

## API

Las mismas formas que `/herbolario`, con la ruta `/forja`:

| Método y ruta | Qué hace |
| --- | --- |
| `GET /forja?q=&categoria=&seccion=&rareza=&sintonizacion=&origen=&locale=` | Lista resúmenes, ordenados por `(category, section, id)` |
| `GET /forja/{id}?locale=` | La tarjeta completa |
| `POST /forja` | Crea una tarjeta propia (con sesión; tope de 500, como los otros tipos) |
| `PUT`, `DELETE /forja/{id}` | Edita o borra una tarjeta propia |
| `PUT`, `DELETE /forja/{id}/favorito` | Marca o desmarca la estrella |

- **Parámetros del listado:**
  - `sintonizacion` es `si` o `no`;
  - `origen` es `srd`, `comunidad`, `favoritos`, `mios` o `todos`.
- **Lo que devuelve:**
  - **El resumen (`ForgeSummary`):** `id`, `category`, `section`, `name`, `mine`, `published`, `favorites`, `favorite`,
    `rarity`, `attunement`, `cost_cp`, `weight_lb` y `stats`.
  - **La tarjeta (`ForgeRead`):** suma `description` (null si no tiene), `base_item`, `attunement_by`, `source` y
    `locale`.
- **El cuerpo (`ForgeCardIn`):**

  | Campo | Regla |
  | --- | --- |
  | `name` | 80 caracteres, sin separadores |
  | `category`, `section` | Tienen que coincidir |
  | `description` | Opcional, hasta 6000 |
  | `base_item`, `attunement_by` | Opcionales, hasta 80 |
  | `cost_cp` | De 0 a 100.000.000 |
  | `weight_lb` | De 0 a 100.000 |
  | `rarity`, `attunement`, `stats` | |
  | `locale`, `published` | |
- **Validación (422):**
  - la sección no es de la categoría;
  - `stats` no cumple el esquema de su categoría;
  - `rarity`, `attunement` o `base_item` fuera de `magic`;
  - `attunement_by` sin `attunement`;
  - un nombre con separadores.
- **Borrar una tarjeta en uso,** en los personajes del dueño:
  - en `gear`, cada `{ "forge": id }` pasa al nombre como texto;
  - en `weapons`, pasa a un arma propia `{ name, dice, dmg, props }` con los datos de la tarjeta, para que siga teniendo
    ataque calculado (si la tarjeta no es un arma, pasa a texto);
  - en `armor`, la armadura se saca y su nombre va al final de `gear` como texto.

  No se toca ningún `{ "herb": id }`, aunque tenga el mismo número.
- **Editar una tarjeta en uso** que deja de ser arma (otra categoría) o armadura que se viste (otra categoría, o la
  sección pasa a escudo): en los personajes del dueño, su `{ "forge": id }` sale de `weapons` o de `armor` y va al
  final de `gear`. Sigue siendo la misma tarjeta, así que va la referencia y no el nombre. Sin esto, el ataque o la CA
  se perderían sin aviso.
- **El catálogo de un personaje:** `catalog_for` (`apps/api/catalog/lookup.py`) suma
  `forge: {id: {name, category, section, stats}}`.
  - Junta las referencias `{ "forge": id }` de `gear`, `weapons` y `armor`, vistas por el dueño.
  - `CatalogOut` suma el campo.
  - Los `stats` van porque la hoja calcula el ataque y la CA con ellos.
- **El generador:** la proyección del esquema para el modelo (`apps/api/agents/schemas.py`) saca las opciones
  `{ "herb" }` y `{ "forge" }` de `gear`, `weapons` y `armor`. El modelo sigue sin ver ids de tarjetas.
- **La biblioteca:** `Kind.forge` y una `Source`, con `details: {category, section}` (`apps/api/library/`).

## Payload

En `packages/rules/src/schema.ts`:

```ts
gear: list({ anyOf: [obj({ herb: id }, ["herb"], "Entrada del herbolario."), obj({ forge: id }, ["forge"], "Objeto de la Forja."), str()] }),
weapons: list({ anyOf: [oneOfEnum(keys(WEAPONS)), obj({ name, dice, dmg, props }, …, "Arma fuera de tabla."), obj({ forge: id }, ["forge"], "Arma de la Forja.")] }),
armor: { anyOf: [oneOfEnum(keys(ARMOR)), obj({ forge: id }, ["forge"], "Armadura de la Forja.")] },
```

- **Los personajes guardados no cambian:** todo lo de hoy sigue siendo válido.
- **Después de cambiar el esquema** se regeneran `apps/api/schemas/character.schema.json`
  (`pnpm --filter @repo/rules schema`) y los tipos.

### `Character` (`packages/rules/src/`)

- **`refs.ts`:**
  - `GearRef = string | { herb: number } | { forge: number }`.
  - `Catalog.forge?: Record<number, ForgeInfo>`, con `ForgeInfo = { name, category?, section?, stats? }`.
  - `readGearRefs` deduplica por tipo e id. Hoy descarta todo lo que no sea `{ herb }`, y eso es lo primero que se
    arregla.
- **Equipo:** igual que con el herbolario, para los dos tipos.
  - Al leer, el nombre sale del catálogo de cada tipo.
  - Al guardar, un nombre exacto vuelve a ser referencia. Primero se mira `extra.gear_refs`, después el herbolario y
    después la Forja.
  - En `extra.gear_refs`, los valores pasan a ser referencias con tipo: `{ "Cuerda": { "forge": 5054 } }`.
    Un número pelado (formato viejo) sigue significando herbolario.
- **Armas:**
  - Una fila de la tabla guarda su referencia en `extra.weapon_refs`, por número de fila (`{ "2": { "forge": 1019 } }`),
    como `extra.spell_refs`.
  - Al guardar, el orden es:
    1. la referencia de la fila, si el nombre sigue siendo el suyo;
    2. `WEAPONS` por nombre;
    3. un arma de la Forja por nombre exacto;
    4. si nada coincide, el texto.
  - El ataque sale de `catalog.forge[id].stats`:
    - las propiedades se pasan a las de `WEAPON_PROPERTIES` (se suman `ammunition` y `loading`);
    - las secciones `*_ranged` cuentan como a distancia;
    - `simple_*` y `martial_*` dan la categoría para la competencia.
  - Sin catálogo, el arma va sin ataque calculado, con un aviso.
- **Armadura y escudo:**
  - `armor` acepta `{ forge: id }`, y la CA sale de `stats.ac` y de la sección.
  - La hoja guarda la armadura en `extra.armor`: un id de `ARMOR` (`chain_mail`) o la referencia en JSON
    (`{"forge":2010}`).
  - El escudo sigue en `extra.shield`.
  - `toSheetValues` escribe las dos claves y `fromSheetValues` las lee. Así **la armadura y el escudo ya no se pierden
    al guardar desde la hoja**, y el test «round trip … except armor and shield» se actualiza.
- **`tables.ts`:** los nombres en español de `WEAPONS`, `ARMOR` y `WEAPON_PROPERTIES` pasan a los de la SRD 5.1, con
  `reach` = «gran alcance». Los ids no cambian.

## Hoja (`packages/character-sheet`)

- **`catalog.ts`:**
  - `CatalogKind` suma `"forge"`, y `CatalogHit` suma `section` y `rarity`;
  - `withRef` y `readRef` aceptan referencias con tipo;
  - la búsqueda del picker acepta un filtro (`{ category?, sections? }`).
- **Equipo:** `CatalogArea` recibe varias configuraciones. El cuadro muestra «Agregar del herbolario» y «Agregar de la
  forja» uno al lado del otro, sin pisarse y con íconos distintos.
- **Armas y trucos de daño** (`sections/page1/right-column.tsx`): «Agregar de la forja» busca solo armas. Elegir una
  llena la primera fila vacía (nombre, ataque, daño y notas) y anota la referencia en `extra.weapon_refs`.
- **Armadura** (`sections/page1/header.tsx`, sección de defensa): un control «Armadura» junto a la CA y el escudo.
  - Con la hoja editable, abre el buscador de armaduras ligeras, medias y pesadas, y tiene la opción «Sin armadura».
  - En solo lectura, muestra el nombre.
- **El cálculo.** La hoja no depende de `@repo/rules`, así que la web le pasa al picker una función
  `recompute(values)`. La función usa las reglas y devuelve **solo** la CA y la fila elegida, para no pisar lo que se
  escribió a mano en las otras.

## Web

### Pestañas en una fila

- **Un solo componente para las dos formas.** `_compendium/tome-tabs.tsx` es genérico: recibe secciones (ruta, ícono,
  nombre y línea), el nombre del `<nav>` y la forma.
  - `aside` es la de Arcana, a la derecha del título. `arcana-tabs.tsx` queda como un envoltorio sin cambios visibles.
  - `row` es la de la Forja: cinco tarjetas en una fila debajo de `TomeHero`, a todo el ancho. En pantallas angostas,
    la fila se desplaza en horizontal.
- **Cada opción es un link,** no estado del cliente: la elegida lleva `aria-current="page"` y el `<nav>` se llama
  «Secciones de la Forja».
- **El título es «Forja» en las cinco.** La bajada cambia por pestaña.
- **Cinco íconos nuevos**, con el estilo de los íconos de los tomos.

```text
TOMO
⚒ FORJA
─────────────────
Armas, armaduras y todo lo que sale del yunque…

┌──────────┐┌──────────┐┌──────────────┐┌──────────┐┌──────────────────┐
│⚔ Armas   ││⛨ Armaduras││✧ Objetos     ││❖ Baratijas││⚖ Objetos no      │
│38 de la  ││13 de la   ││mágicos       ││100 de la  ││mágicos           │
│SRD y más ││SRD y más  ││234 de la SRD ││SRD        ││Equipo, monturas… │
└──────────┘└──────────┘└──────────────┘└──────────┘└──────────────────┘
～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～～
BUSCAR POR NOMBRE      SECCIÓN   ORIGEN   [Filtrar]
```

### Rutas

| Pestaña | Ruta canónica | es | en | pt |
| --- | --- | --- | --- | --- |
| Armas | `/forge` | `/es/forja` | `/en/forge` | `/pt/forja` |
| Armaduras | `/forge/armor` | `/es/forja/armaduras` | `/en/forge/armor` | `/pt/forja/armaduras` |
| Objetos mágicos | `/forge/magic-items` | `/es/forja/objetos-magicos` | `/en/forge/magic-items` | `/pt/forja/itens-magicos` |
| Baratijas | `/forge/trinkets` | `/es/forja/baratijas` | `/en/forge/trinkets` | `/pt/forja/bugigangas` |
| Objetos no mágicos | `/forge/gear` | `/es/forja/objetos-no-magicos` | `/en/forge/gear` | `/pt/forja/itens-comuns` |

- **Los segmentos van en `SEGMENTS`** (`packages/i18n/src/routes.ts`), sin acentos. Un test controla que ningún
  segmento traducido se repita dentro de un idioma, porque `TO_CANONICAL` es un mapa global.
- **`tomes.tsx` pasa a `forge.hasOwnPage: true`.**

### Páginas

- **Una página compartida.** `forge/forge-page.tsx` sirve a las cinco `page.tsx`, y se arma como
  `arcana/herbarium/page.tsx`:
  - **`FilterForm`** con nombre, sección y origen (`?q=&seccion=&origen=`); en los mágicos suma rareza y
    sintonización (`?rareza=&sintonizacion=`).
  - **`CardBrowser`** con una sección por `section`. Dentro de cada sección se ordena por nombre en el idioma de la
    página (`Intl.Collator`).
  - **Parámetros de tarjeta:** `?ver=forge-3012` abre una tarjeta y `?editar=forge-1000001` abre una propia en el
    editor.
  - **Redirecciones de parámetros:**
    - un `?ver=` de un objeto de otra categoría redirige a su pestaña, solo si la categoría es distinta;
    - un parámetro de conjuro, dote o herbolario redirige a su página (`redirectMisplacedParam`).
  - **«Nueva»** abre el editor con la categoría de la pestaña.
  - **Los mágicos** avisan que las pociones están en el Herbolario, con un link.
- **Lo compartido recibe el tipo nuevo, no se copia:**
  - `card-editor.tsx` se parte en `arcana/card-forms/` (un formulario por tipo y lo común), con un registro por tipo,
    y suma el formulario de la Forja. Sus campos cambian según la categoría:
    - en un arma, daño, tipo, propiedades y dominio;
    - en una armadura, CA, Fuerza y sigilo;
    - en un mágico, rareza, sintonización y objeto base.
  - `card-view.tsx` muestra la línea de datos («Marcial cuerpo a cuerpo · 2d6 cortante · 50 po · 3 kg», «Armadura
    pesada · CA 16 · Fue 13 · Desventaja en Sigilo», «Objeto maravilloso, raro · requiere sintonización por un mago»).
  - `actions.ts`, `lib/cards.ts` y `lib/library.ts` suman `forge`.
  - Las ramas que hoy mandan un tipo desconocido a herbolario o a dote, sin que TypeScript avise, pasan a ser
    exhaustivas: `Record<CardKind, …>` o un `switch` con `never`.
- **La biblioteca** linkea a la pestaña de la categoría (`forgeTabPath(category)`).
- **Los textos** van en los tres diccionarios, con una clave `forge` como la de `herbarium`.

### Hoja en la web

En `characters.tsx`:
- el picker suma la Forja para el Equipo, las armas y la armadura;
- `recompute` usa `Character.fromSheetValues(…).toSheetValues(…)`;
- `grow()` conserva `catalog.forge`.

## Tests

- **API (pytest):**
  - los mismos casos que `test_herbarium_api.py`, para `/forja`;
  - el seed: el conteo por categoría, que los ids no cambien y que no haya nombres con separadores;
  - `stats` inválido por categoría (422);
  - borrar en uso: `gear` pasa a texto, `weapons` a un arma propia y `armor` sale al equipo, sin tocar un
    `{ "herb": id }` con el mismo número;
  - editar en uso: lo que deja de ser arma o armadura puesta va al equipo como referencia;
  - `catalog_for` con `weapons` y `armor`.
- **Reglas (Vitest):**
  - el equipo con `{ herb }` y `{ forge }` mezclados, con el mismo número y con el mismo nombre;
  - el `extra.gear_refs` viejo, con un número pelado;
  - un arma de la Forja, con el ataque calculado y la ida y vuelta;
  - una armadura de la Forja en la CA;
  - que armadura y escudo sobrevivan a la hoja;
  - el test cruzado de las armas y armaduras de `forge.json` contra `WEAPONS` y `ARMOR` (`rules_id`).
- **Hoja (Vitest):**
  - los dos botones del Equipo;
  - el botón de la tabla de armas;
  - el control de armadura;
  - sin picker o en solo lectura no hay botones.
- **i18n:** los segmentos nuevos y que no se repitan.
- **e2e (Playwright):**
  - las 5 pestañas con `aria-current`;
  - filtrar por sección y por rareza;
  - abrir «Espadón»;
  - crear un objeto mágico, publicarlo y ponerle estrella;
  - en la hoja, agregar al Equipo, a las armas y la armadura (la CA cambia); guardar, volver a abrir y borrar la
    tarjeta.

## Criterios de aceptación

1. `/es/forja` muestra el título «Forja» y la fila de cinco pestañas, con Armas marcada. Hay 38 armas en cuatro
   secciones.
2. Las otras pestañas tienen 13 armaduras, 234 objetos mágicos, 100 baratijas y unos 130 objetos no mágicos, en es, en
   y pt.
3. Con sesión, se crea un objeto mágico propio, se publica, otro usuario lo ve en «Comunidad» y le pone una estrella.
4. **En la hoja:**
   - «Agregar de la forja» en el Equipo agrega «Cuerda»;
   - en las armas, agrega un Espadón con su ataque;
   - una Cota de malla pone la CA en 16 (18 con escudo).

   Al guardar y volver a abrir, todo sigue ahí.
5. Si edito una tarjeta propia, mis personajes muestran el nombre nuevo. Si la borro, queda como texto o como arma
   propia.
6. Un personaje guardado antes del cambio abre y se guarda sin errores. El generador con IA sigue igual.

## Queda a criterio de quien lo construya

- El dibujo de las tarjetas de la fila de pestañas y de los cinco íconos.
- La posición exacta del control de armadura en la sección de defensa.
- Cómo se reparte el parser de la SRD entre scripts, y las columnas extra del TSV.
- Los nombres cortos de las baratijas.
