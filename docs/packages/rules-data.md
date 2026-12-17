---
title: "Tablas y utilidades de @repo/rules"
sidebar_label: Tablas y utilidades
sidebar_position: 3
description: Las tablas de la SRD 2024, los dados con semilla, el formato por idioma, la lectura tolerante del payload, las referencias por id y las opciones de la hoja.
---

Estos módulos son la base sobre la que se apoyan `Character` y `Monster`: las tablas de reglas en los tres idiomas
(`tables.ts`), los dados reproducibles (`dice.ts`), el formato de números y distancias (`format.ts`), la lectura
tolerante de lo que manda el modelo (`normalize.ts`), las referencias a la base por id (`refs.ts`), el tesoro
(`loot.ts`) y las listas que la web le pasa a la hoja (`sheet-options.ts`). Todo se reexporta desde `@repo/rules`.

## Cómo se usa

```ts
import { Dice, mulberry32, findId, WEAPONS, formatDistance, readGearRefs, sheetOptions } from "@repo/rules";

findId(WEAPONS, "martillo ligero");          // "light_hammer"
findId(WEAPONS, "Adaga");                    // "dagger" (portugués)
formatDistance(9, "en");                     // "30 ft"
formatDistance(10.5, "es");                  // "10,5 m"
new Dice(mulberry32(7)).rollAbilityScores(); // misma semilla, mismas seis tiradas
readGearRefs(["Cuerda", { herb: 10 }, { forge: 7 }], []); // ["Cuerda", { herb: 10 }, { forge: 7 }]
sheetOptions("es").class;                    // las 12 clases de la SRD en orden alfabético y «Civil» al final
```

## Cómo se conectan

```mermaid
flowchart TD
  i18n["@repo/i18n (Locale, Localized)"] --> tables["tables.ts"]
  i18n --> format["format.ts"]
  tables --> normalize["normalize.ts"]
  format --> normalize
  normalize --> refs["refs.ts"]
  tables --> dice["dice.ts"]
  dice -->|Rng| loot["loot.ts"]
  tables --> scoring["scoring.ts"]
  tables --> options["sheet-options.ts"]
  refs --> character["character.ts / monster.ts"]
  normalize --> character
  tables --> character
```

1. `tables.ts` define cada tabla con su texto en los tres idiomas (`Localized` de `@repo/i18n`).
2. `normalize.ts` busca en esas tablas lo que escribió el modelo o la persona, en cualquier idioma, y avisa lo que
   corrige.
3. `refs.ts` lee las referencias a contenido de la base (conjuros, dotes, herbolario, Forja) y las resuelve con un
   `Catalog`.
4. `Character` y `Monster` usan las tres cosas para leer el payload y armar la hoja o el bloque de estadísticas.

## `tables.ts`

Las tablas de reglas de D&D 2024, con los nombres del glosario (`docs/glossary.md`): en inglés, los de la SRD 5.2; en
español, los oficiales de la SRD 5.1; en portugués, la terminología de Brasil. Cada entrada lleva su nombre como
`Localized` (`{ es, en, pt }`) armado con un helper `t(es, en, pt)`.

| Export | Contenido |
| --- | --- |
| `ABILITIES`, `ABILITY_INFO` | Las seis abilities por acrónimo (`STR`…`CHA`), con nombre y abreviatura por idioma (`FUE`, `STR`, `FOR`) |
| `SKILLS`, `SKILL_LIST` | 18 skills por acrónimo de 3 letras (`ATH`, `PER`…), con su ability y su clave de hoja (`athletics`) |
| `ALIGNMENTS` | 10 alineamientos (`LG`…`CE` y `U`, sin alineamiento), con su forma femenina en español y portugués (`feminine`: «Legal malvada», «Leal e Má») para la línea del bloque de una criatura |
| `SIZES` | 6 tamaños (`T`…`G`) con forma femenina en español y portugués (`feminine`: «Diminuta», «Miúda»), abreviatura de hoja por idioma y dado de golpe de criatura |
| `DAMAGE_TYPES`, `WEAPON_PROPERTIES`, `WEAPON_CATEGORIES` | 13 tipos de daño, 10 propiedades de arma y las categorías `simple` y `martial` |
| `WEAPONS` | 26 armas (subconjunto de la SRD): categoría, dado, tipo de daño y propiedades |
| `ARMOR`, `ARMOR_TYPES` | 12 armaduras sin el escudo, con tipo (`light`, `medium`, `heavy`) y CA base |
| `CLASSES`, `CLASS_IDS`, `SRD_CLASS_IDS`, `GENERIC_CLASS`, `classNames` | Las 12 clases de la SRD más `civilian`: dado de golpe, salvaciones, entrenamiento, ability de lanzamiento, defensa sin armadura, `priority` y aporte de multiclase |
| `HIT_DICE` | `[6, 8, 10, 12]`: los dados de golpe que acepta una clase homebrew |
| `SUBCLASSES`, `BACKGROUNDS` | Las 12 subclases de la SRD 5.2 (una por clase) y los 4 trasfondos |
| `SPECIES`, `GENERIC_SPECIES` | 10 especies con tamaño, velocidad y visión en la oscuridad en metros y rasgos por idioma |
| `CREATURE_TYPES`, `CHALLENGE_RATINGS` | 14 tipos de criatura, con su género en español y portugués (`gender`: «Fada» es femenino y «Feérico», masculino), y los 34 valores de desafío (de `0` a `30`, con `1/8`, `1/4` y `1/2`) con su proficiency bonus y PX |
| `CONDITIONS` | Las 15 condiciones de la SRD (`blinded`…`unconscious`), con el nombre por idioma; el español es el de la SRD 5.1. Las inmunidades a condiciones de los monstruos las guardan por id ([Monstruos](./rules-monsters.md)) |
| `sameInAllLocales(text)` | El mismo texto en los tres idiomas, para homebrew y nombres propios |
| `GrammaticalGender`, `Feminine`, `inGender(entry, gender, locale)` | El género gramatical (`m`, `f`) y la forma femenina de un adjetivo en español y portugués. `inGender` da el `name` del idioma, o la forma femenina si el género es `f` y el idioma no es el inglés |

Cada tabla termina en `as const satisfies Record<string, …>`: TypeScript saca los ids como tipo (`WeaponId`,
`ClassId`…) y a la vez verifica que cada fila tenga todos los campos.

`priority` de cada clase es el orden en que el mock reparte las tiradas (`Dice.assign`): la más alta va a la primera
ability de la lista.

### Por qué así: los ids en inglés y el texto aparte

- **Por qué:** el payload guarda ids estables (`light_hammer`, `fighter`) y la hoja los muestra en el idioma pedido.
  Cambiar una traducción no rompe ningún personaje guardado.
- **Qué se descartó:** guardar el nombre en el idioma en que se generó. Un personaje generado en español no se podría
  leer en inglés sin traducir texto libre.
- **Consecuencia o costo:** cada tabla tiene que traer los tres idiomas. `i18n.test.ts` verifica las hojas en los tres.

### Por qué así: las tablas son también el `enum` del esquema

- **Por qué:** `schema.ts` arma los `enum` del JSON Schema con `Object.keys` de estas tablas
  ([JSON Schema](./rules-schema.md)). Agregar un arma acá la agrega al esquema que valida la API y al que ve el
  modelo.
- **Qué se descartó:** mantener la lista de ids a mano en Python.
- **Consecuencia o costo:** cambiar una tabla obliga a regenerar `apps/api/schemas/*.json`; si no, `schema.test.ts`
  falla.

## `dice.ts`

Dados reproducibles. `Rng` es un generador en `[0, 1)`; `mulberry32(seed)` es un PRNG chico y determinístico. `Dice`
recibe el generador (por defecto `Math.random`):

| Método | Qué hace |
| --- | --- |
| `d(sides)`, `roll(count, sides)` | Un dado; varios dados |
| `fourD6DropLowest()` | 4d6 descartando el más bajo (3–18) |
| `threeD6()` | 3d6 directo |
| `heroicScore()` | 4d6 volviendo a tirar los 1 y con los 3 mejores (6–18) |
| `rollAbilityScores(method)` | Seis puntuaciones de mayor a menor. `"4d6"` (por defecto), `"3d6"` o `"heroic"`: en heroico se tiran siete y se descarta la peor |
| `Dice.assign(rolls, priority)` | Reparte seis tiradas siguiendo una prioridad de abilities. Lanza un error si no son 6 |

```ts
const dice = new Dice(mulberry32(9));
dice.rollAbilityScores("heroic"); // seis números entre 6 y 18, ordenados
Dice.assign([8, 15, 12, 14, 10, 13], CLASSES.wizard.priority);
// { INT: 15, CON: 14, DEX: 13, WIS: 12, CHA: 10, STR: 8 }
```

Lo usa el generador falso de la web (`apps/web/app/[lang]/characters/mock.ts`). La API tira con su propio código en
Python (`apps/api/agents/abilities.py`, ver [Personajes](./rules-character.md#puntuaciones-de-característica)).

### Por qué así: la tirada heroica es 1d5+1

- **Por qué:** volver a tirar un 1 hasta que no sale da la misma distribución que tirar 1d5+1 (de 2 a 6, todos con la
  misma probabilidad). Así cada dado consume siempre **un** número del generador y cada grupo, cuatro: con la misma
  semilla, la misma tirada.
- **Qué se descartó:** un bucle que vuelve a tirar mientras salga 1. Consume una cantidad variable de números del
  generador y todo lo que se tira después con el mismo `Rng` cambia según cuántos 1 salieron.
- **Consecuencia o costo:** ninguno en la distribución. El test `heroic rolls six scores…` verifica que las seis
  tiradas son las mismas que siete grupos sueltos con la misma semilla, menos el peor.

### Por qué así: el generador se inyecta

- **Por qué:** con `mulberry32(seed)` el mock y los tests son reproducibles: la misma semilla da la misma ficha.
- **Qué se descartó:** usar `Math.random` adentro de `Dice`.
- **Consecuencia o costo:** quien quiera reproducir una ficha tiene que guardar la semilla. Las semillas de TypeScript
  y de Python no dan las mismas tiradas: son generadores distintos (`mulberry32` y `random.Random`).

## `format.ts`

Formato de números y distancias por idioma. Los datos se guardan **siempre en metros**.

| Export | Ejemplo |
| --- | --- |
| `metersToFeet(m)` | `9 → 30`, `10.5 → 35`, `1.5 → 5` (múltiplos de 5) |
| `formatNumber(n, locale)` | `1800 → "1,800"` (en), `"1.800"` (pt), con `HTML_LANG` como locale de `toLocaleString` |
| `defaultUnit(locale)` | `"ft"` en inglés, `"m"` en español y portugués (`DistanceUnit`) |
| `distanceValue(m, locale, unit?)` | Solo el número: `"10,5"` (es, pt) o `"35"` (en); con `unit`, en esa unidad |
| `distanceUnit(locale, { statBlock, unit })` | `"m"`; en pies `"ft"` (`"ft."` en los bloques de estadísticas, como la SRD), `"pies"`, `"pés"` |
| `formatDistance(m, locale, { statBlock, unit })` | `"9 m"`, `"30 ft"`, `"30 ft."`, `"30 pies"` |
| `renderDistances(text, locale, unit?)` | Escribe los marcadores de la prosa: `⟦9\|feet⟧` → «30 feet» / «9 meters»; `⟦18⟧` → «18 m» / «60 pies»; `⟦6+⟧` → «6+ m»; `⟦1500\|mile⟧` → «1 mile» / «1,5 km». Sin marcadores, el texto vuelve igual |
| `localePreference(locale)` | `[locale, ...el resto en el orden de LOCALES]`: el orden en que `normalize.ts` busca nombres |

### Por qué así: metros en los datos

- **Por qué:** la SRD en español y portugués usa metros (1,5 m = 5 ft). Guardar una sola unidad evita convertir dos
  veces y redondear mal.
- **Qué se descartó:** guardar pies, como la SRD en inglés.
- **Consecuencia o costo:** en inglés se redondea al múltiplo de 5 más cercano. `i18n.test.ts` («meters to feet…») lo
  verifica.

## `normalize.ts`

Lectura tolerante. Lo que manda el modelo (o lo que escribe una persona en la hoja) puede traer ids, nombres en
cualquiera de los tres idiomas, tildes o mayúsculas. Estas funciones corrigen, acotan y avisan; nunca rompen salvo que
no haya con qué armar la criatura.

| Export | Qué hace |
| --- | --- |
| `PayloadError` | El único error que se lanza: JSON inválido, no es un objeto o faltan puntuaciones |
| `normalizeKey(s)` | Sin tildes, minúsculas, solo letras, números y `/`: `"Juego de Manos"` → `"juegodemanos"` |
| `withSign(n)` | `+2`, `-1` |
| `asObject(raw)` | Acepta un objeto o un string JSON |
| `asText(raw, max = 2000)` | String recortado, o `undefined` si queda vacío |
| `asList(raw)` | Array, `"a, b; c"` o un valor suelto → lista sin vacíos ni repetidos |
| `asInt(raw, min, max, fallback, field, warnings)` | Entero acotado; avisa si no es número o si se salió del rango |
| `findId(table, raw, locale)` | Id de una tabla por id o por nombre en cualquier idioma |
| `readAbility`, `readAbilities`, `readAbilityList` | Abilities por acrónimo, nombre o abreviatura. `readAbilities` acepta `{ STR: 10 }` o un array de 6 y acota a 1–30 |
| `readSkill`, `readSkills` | Skills por acrónimo, clave de hoja o nombre |
| `readDice(raw)` | `"2d6"` → `{ count: 2, sides: 6 }` |
| `average(count, sides, mod)` | Promedio redondeado hacia abajo, como en los bloques oficiales |
| `readAlignment`, `readSize` | Por id o por nombre; `readSize` también por abreviatura de hoja si no choca con un id |

El corazón es `lookup` (privado), que `findId`, `readAbility`, `readSkill` y `readSize` comparten. La precedencia es:

1. El id tal cual (en inglés), comparado con `normalizeKey`.
2. Los textos en el idioma pedido.
3. Los textos en el resto de los idiomas, en el orden de `LOCALES` (es, en, pt).

```ts
readAbility("fuerza");   // "STR"
readAbility("FOR");      // "STR" (abreviatura en portugués)
readSize("G");           // "G": Gargantuesco por id, no la abreviatura de Grande
readSize("Grande");      // "L"
```

### Por qué así: corregir y avisar en vez de rechazar

- **Por qué:** el modelo se equivoca en detalles (un nombre en español, una tilde, una skill inventada). Rechazar todo
  el personaje por eso gasta una generación entera.
- **Qué se descartó:** validar estricto y fallar ante el primer error.
- **Consecuencia o costo:** cada corrección queda en `warnings` (en español) para loguear y para reintentar el prompt.
  La API igual valida contra el esquema completo antes de guardar ([JSON Schema](./rules-schema.md)).

### Por qué así: el id gana, después el idioma pedido

- **Por qué:** un mismo texto puede significar cosas distintas en dos idiomas. Con el idioma de la hoja primero, gana
  lo que quiso decir quien escribió.
- **Qué se descartó:** buscar en un orden fijo.
- **Consecuencia o costo:** el test `collisions: id first, then the requested language, then es → en → pt` lo fija.

## `refs.ts`

Referencias a contenido que vive en la base de datos y rasgos con nombre.

### Conjuros y dotes: `SpellRef` y `FeatRef`

En el payload un conjuro o una dote viaja como **id entero** de la base (`spells: [3, 18]`); si es homebrew y no está
en la base, viaja en línea con lo mínimo (`SpellInfo`: `name`, `lvl` y opcionales `time`, `range`, `conc`, `ritual`,
`mat`, `notes`; `FeatInfo`: `name` y `desc`).

- `readSpellRefs` y `readFeatRefs` leen la lista. Un id se acepta como número o como string numérico (`"3"`); se
  descartan los repetidos. Un objeto sin nombre se descarta con aviso. Un nivel de conjuro fuera de 0–9 queda en 0
  (truco), con aviso.
- `idsOf(refs)` devuelve los ids enteros: lo que hay que pedirle a la base.

### Tarjetas con tipo: `CardRef`, `ForgeRef` y `GearRef`

El equipo, las armas y la armadura pueden apuntar a tarjetas del herbolario o de la Forja. Esas referencias **llevan el
tipo**: `{ herb: 3 }` o `{ forge: 7 }`.

| Tipo | Forma |
| --- | --- |
| `CARD_KINDS` | `["herb", "forge"]` |
| `ForgeRef` | `{ forge: number }`: un arma, una armadura o un objeto de la Forja |
| `CardRef` | `{ herb: number } \| ForgeRef` |
| `GearRef` | `string \| CardRef`: un elemento del equipo |

Funciones:

- `cardRef(kind, id)`, `refKind(ref)`, `refId(ref)` y `refKey(ref)` (`"herb:7"`, `"forge:7"`).
- `readCardRef(raw)`: `undefined` si no tiene exactamente uno de los tipos con un id válido. `{ herb: 3, forge: 7 }`
  es ambigua y no se adivina.
- `readForgeRef(raw)`: lo mismo, solo `{ forge }`.
- `readGearRefs(raw, warnings)`: las referencias quedan como referencias; el texto se parte por `,`, `;` y salto de
  línea. Sin repetidos: el texto por texto y las referencias por tipo e id, así `{ herb: 7 }` y `{ forge: 7 }`
  conviven. Una referencia rota se descarta con aviso.
- `unresolvedName(ref, locale)` y `displayName(catalog, ref, locale)`: cómo se ve una referencia; si no está en el
  catálogo, con su tipo: «forja #7», «herbarium #7».
- `refName(catalog, ref)` y `refMatchesName(catalog, ref, name)`: si el nombre de una fila sigue siendo el de su
  referencia (el del catálogo, el «forja #7» en cualquier idioma o el id pelado de antes de la Forja).

### `Catalog`

Lo que la app trae de la base para resolver los ids de una ficha:

```ts
interface Catalog {
  spells?: Readonly<Record<number, SpellInfo>>;
  feats?: Readonly<Record<number, FeatInfo>>;
  herbs?: Readonly<Record<number, HerbInfo>>;   // { name }
  forge?: Readonly<Record<number, ForgeInfo>>;  // { name, category?, section?, stats? }
}
```

`ForgeInfo.stats` es `ForgeWeaponStats` (daño, tipo de daño, propiedades con alcance o munición, `rules_id`) o
`ForgeArmorStats` (CA, fuerza, desventaja en sigilo, `rules_id`): los mismos campos que `WeaponStats` y `ArmorStats` de
`apps/api/catalog/models.py`. `Character` los convierte con `forgeWeaponData` y `forgeArmorData`
([Personajes](./rules-character.md#armas-armadura-y-equipo-de-la-forja)).

### Referencias guardadas en la hoja

La hoja no conoce la base: guarda a qué id apunta cada fila en claves ocultas `extra.*`, en JSON.

- `readSheetRefs(raw)`: `{ "<fila o nombre>": id }` para `extra.spell_refs` y `extra.feat_refs`.
- `readSheetCardRefs(raw)` y `sheetCardRefs(entries)`: `{ "<nombre o fila>": { "forge": 7 } }` para
  `extra.gear_refs` y `extra.weapon_refs`. Una lista guarda varias referencias con el mismo nombre (una «Cuerda» del
  herbolario y otra de la Forja), en el orden en que aparecen. **Un número pelado es del herbolario**: es el formato
  de antes de la Forja.
- `idByName(entries)`: del nombre (como lo muestra la hoja) al id. Si dos ids comparten nombre, gana el primero.
- `spellRowId(spells, ref, name)`: a qué conjuro apunta una fila: a su referencia mientras el nombre siga siendo el de
  ese id; si no, al id que tenga ese nombre.
- `nameKey(name)` y `sameName(a, b)`: nombres comparables, sin mayúsculas ni espacios de más.

Un JSON roto en cualquiera de esas claves es como no tener referencias.

### Rasgos: `TraitPayload`

`{ name, desc? }`, para rasgos de clase, de oficio y de monstruo. `readTraits` acepta la lista o texto (una línea por
rasgo, `"Nombre: descripción"`); `traitFromLine` y `traitsAsText` hacen la conversión de ida y vuelta.

### Por qué así: ids enteros en vez de texto

- **Por qué:** un id ocupa uno o dos tokens; el texto de un conjuro, decenas. Además el modelo elige de un `enum` de
  ids que arma la API, así que no puede inventar un conjuro ([conjuros y dotes](../specs/spells-and-feats.md)).
- **Qué se descartó:** los uids de texto (`"sp_fire_bolt"`). Se cortaron: hoy un string no numérico no es id.
- **Consecuencia o costo:** para mostrar la ficha hay que pedirle a la base los ids (`spellIds`, `featIds`,
  `herbIds`, `forgeIds`) y armar el `Catalog`. Sin él, la hoja muestra el número.

### Por qué así: la referencia lleva el tipo

- **Por qué:** cada tabla tiene sus propios ids y se repiten entre tablas. El equipo mezcla tablas: con
  `{ herb: 7 }` y `{ forge: 7 }` no hay ambigüedad, y una tabla nueva se suma sin migrar personajes
  ([herbolario](../specs/herbarium.md), decisión 10).
- **Qué se descartó:** un entero pelado en `gear`, que no diría de qué tabla es.
- **Consecuencia o costo:** el formato viejo de `extra.gear_refs` (un número suelto) se sigue leyendo como del
  herbolario. El test `old gear_refs with a bare number still mean the herbarium` lo protege.

### Por qué así: una referencia sin resolver se muestra con su tipo

- **Por qué:** si la hoja mostrara «7» para las dos, al guardar no se sabría cuál era cuál
  ([Forja](../specs/forge.md), decisión 14).
- **Qué se descartó:** mostrar el id pelado, como antes de la Forja.
- **Consecuencia o costo:** `refMatchesName` acepta las tres formas (catálogo, «forja #7» en cualquier idioma e id
  pelado) para no perder referencias de hojas viejas.

## `loot.ts`

Las tablas de tesoro (objetos mágicos, pociones y pergaminos, de la A a la E), la receta según el nivel de equipo y
`rollLoot`. Detalle completo en [equipo, historia y tesoro](../ai/loot-tables.md).

- `rollLoot(lootRecipe(equipment, level), rng, locale)` tira toda la receta con un `Rng` de `dice.ts` y junta los
  repetidos («Poción de curación ×2»).
- `lootTablesJson()` es lo que lee Python: `loot.test.ts` lo escribe en `apps/api/schemas/loot-tables.json`
  ([JSON Schema](./rules-schema.md)).

## `sheet-options.ts`

`sheetOptions(locale)` arma las listas de los desplegables de la hoja desde las tablas. La hoja
(`@repo/character-sheet`) no conoce las reglas: la web le pasa esto como `options` (`characters.tsx`).

| Clave | Lista |
| --- | --- |
| `class` | `classNames(locale)`: las 12 de la SRD en orden alfabético del idioma y Civil al final |
| `subclass`, `subclass@<clase>` | Todas las subclases, y las de cada clase con `SUBCLASS_OPTIONS_PREFIX` + nombre de la clase en el idioma |
| `species`, `background` | Nombres en orden alfabético del idioma |
| `size`, `spellcasting_ability` | `SheetOption { value, label }`: la abreviatura se escribe en la hoja y el nombre se lee en la lista |
| `alignment` | Nombres en el orden de la tabla |

`class`, `subclass`, `species` y `background` aceptan texto libre (homebrew); `size`, `spellcasting_ability` y
`alignment` son cerradas.

## Qué se hizo

- `af32160`: payload v1 con referencias por id, valores fijados y el primer esquema.
- `713302b` y `a273599`: `@repo/i18n` y las tablas en los tres idiomas.
- `99de77f`: conjuros y dotes por id entero; los uids de texto dejan de valer.
- `ea438eb` (#19): `loot.ts`.
- `33842d0`: el equipo guarda entradas del herbolario por id.
- `c5726a4`: referencias con tipo (`{ herb }` / `{ forge }`), armas y armaduras de la Forja y nombres de la SRD 5.1 en
  `tables.ts`.
- `ab95e76`: `heroicScore` y `rollAbilityScores("heroic")`.

## Trampas

- **Renombrar o borrar un id de una tabla** rompe los personajes guardados con ese id. En armas y armaduras el
  esquema solo acepta ids de la tabla (o el arma entera, o `{ forge }`), así que dejan de validar; en clases, especies,
  subclases y trasfondos el id viejo pasa a leerse como texto homebrew, con datos genéricos. Agregar ids es seguro.
- **Cambiar un nombre en español de `WEAPONS` o `ARMOR`** sin cambiar el seed de la Forja: el test
  `Forge seed vs. the rules tables` compara los nombres de las filas con `rules_id` contra estas tablas.
- **Hacer que `heroicScore` consuma una cantidad variable de números** cambia todas las tiradas con semilla que vienen
  después (el tesoro del mock, por ejemplo).
- **Devolver un entero pelado en una referencia de equipo**: se leería como herbolario.
- **Repetir un nombre en `lookup`** (dos ids con el mismo texto en un idioma): gana el primero de la tabla en silencio.

## Archivos

| Archivo | Rol |
| --- | --- |
| `packages/rules/src/tables.ts` | Tablas de la SRD 2024 en tres idiomas |
| `packages/rules/src/dice.ts` | `Rng`, `mulberry32` y `Dice` |
| `packages/rules/src/format.ts` | Números y distancias por idioma |
| `packages/rules/src/normalize.ts` | Lectura tolerante y `PayloadError` |
| `packages/rules/src/refs.ts` | Referencias por id, `Catalog` y rasgos |
| `packages/rules/src/loot.ts` | Tablas de tesoro y receta |
| `packages/rules/src/sheet-options.ts` | Listas para los desplegables de la hoja |
