---
title: "Personajes: character.ts"
sidebar_label: Personajes
sidebar_position: 2
description: La clase Character en detalle, con cada cálculo de la SRD 2024 tal como está implementado, la multiclase y la conversión a la hoja y de vuelta.
---

`packages/rules/src/character.ts` define `Character`, la ficha de un personaje jugador (o de un civil). Extiende
`Creature` (ver [Monstruos y criaturas](./rules-monsters.md#creaturets-la-base-común)), que aporta las puntuaciones,
las skills, los saving throws, la iniciativa y la percepción pasiva.

## Exports del archivo

| Export | Tipo | Descripción |
|---|---|---|
| `Character` | clase | La ficha. Constructor privado: se crea con `fromPayload` o `fromSheetValues` |
| `CharacterPayload` | interface | JSON compacto de un personaje (extiende `CreaturePayload`) |
| `ClassEntry` | interface | `{ id: string; lvl: number; sub?: string }`: una clase dentro de una multiclase, como viaja |
| `ClassLevel` | interface | `{ id: ClassId; level: number; subclass?: string }`: una clase ya normalizada |
| `CustomWeaponPayload` | interface | `{ name; dice; dmg: DamageType; props?: WeaponProperty[] }`: arma fuera de tabla |
| `ResolvedWeapon` | interface | `{ id?: WeaponId; forge?: number; name: Localized; data?: WeaponData; custom: boolean }`: arma ya resuelta (`forge` en las de la Forja, que sacan sus datos del `catalog`) |
| `ArmorRef` | type | `ArmorId \| ForgeRef`: la armadura puesta |
| `ArmorData` | interface | `{ type: ArmorType; ac: number }`: lo que importa de una armadura para la CA |
| `forgeWeaponData`, `forgeArmorData` | función | Convierten una tarjeta de la Forja (`ForgeInfo`) en `WeaponData` o `ArmorData` (ver [la Forja](#armas-armadura-y-equipo-de-la-forja)) |
| `HomebrewClass`, `classDataOf` | interface, función | Datos propios de una clase homebrew y su combinación con `GENERIC_CLASS` |
| `GENDERS`, `Gender` | tupla, type | `["male", "female", "nonbinary"]` |
| `SHEET_*_KEY` | constantes | Las claves ocultas `extra.*` de la hoja (ver [`fromSheetValues`](#fromsheetvalues)) |
| `SheetValuesRecord` | type | `Record<string, string \| boolean>`: valores de la hoja por clave |
| `SheetValuesOptions` | interface | `{ catalog?: Catalog; locale?: Locale }`: opciones de `toSheetValues` |
| `CANTRIP_MARK` | `Localized` | Marca de truco en la columna de nivel de conjuros: `T` (es), `C` (en), `T` (pt) |
| `COINS` | `readonly` tupla | `["cp", "sp", "ep", "gp", "pp"]` |
| `Coin` | type | Una de las monedas de `COINS` |

Constantes internas (no exportadas): `WEAPON_ROWS = 6` (filas de armas de la hoja), `SPELL_ROWS = 30` (filas de
conjuros), `MAX_LEVEL = 20` y `NO_SUBCLASS = "—"` (marca de "sin subclase" dentro de una multiclase en la hoja).

## `CharacterPayload`

Además de los campos comunes de `CreaturePayload` (`v`, `abilities`, `prof`, `expertise`, `saves`, `over`; ver
[Monstruos y criaturas](./rules-monsters.md#creaturepayload)):

| Clave | Tipo | Obligatoria | Significado y normalización |
|---|---|---|---|
| `name` | `string` | sí | Nombre. Se recorta a 80 caracteres; si falta: `"Sin nombre"` con aviso |
| `species` | `string` | sí | Id de `SPECIES` o nombre en cualquier idioma. Fuera de tabla se conserva el texto (40 caracteres) y se usan valores genéricos, con aviso |
| `bg` | `string` | no | Trasfondo, texto libre (40 caracteres) |
| `cls` | `string` o `ClassEntry[]` | sí | Clase 2024, `"civilian"` o una homebrew por su nombre (con `lvl` y `sub` en la raíz), o multiclase. Fuera de tabla se conserva el texto (40 caracteres) y se usan los datos de `GENERIC_CLASS`, con aviso |
| `sub` | `string` | no | Subclase, solo con una clase (40 caracteres) |
| `lvl` | `number` | no | Nivel 1–20, solo con una clase. Por defecto 1 |
| `weapons` | `(string \| CustomWeaponPayload \| ForgeRef)[]` | no | Ids de `WEAPONS` (o nombres en cualquier idioma), armas propias `{ name, dice, dmg, props? }` o armas de la Forja `{ forge: id }`. El esquema no acepta texto suelto, aunque `fromPayload` lo tolera |
| `armor` | `string \| ForgeRef` | no | Id de `ARMOR` (o su nombre) o `{ forge: id }`. Si no es ninguna de las dos, se ignora con aviso |
| `shield` | `boolean` | no | Solo `true` cuenta |
| `tools`, `langs` | `string[]` | no | Listas libres (aceptan también `"a, b; c"`) |
| `gear` | `GearRef[]` | no | Texto, `{ herb: id }` (herbolario) o `{ forge: id }` (Forja). Sin repetidos; una referencia rota se descarta con aviso (`readGearRefs`) |
| `traits` | `TraitPayload[]` | no | Rasgos propios (de clase, de oficio). Los de especie salen de la tabla |
| `feats` | `FeatRef[]` | no | Id entero de la base o `{ name, desc? }` |
| `spells` | `SpellRef[]` | no | Id entero de la base o `{ name, lvl, time?, range?, conc?, ritual?, mat?, notes? }` |
| `gender` | `Gender` | no | `male`, `female` o `nonbinary`, para el retrato. Un valor desconocido se descarta |
| `scoring` | `AbilityMethod` | no | Cómo se generaron las puntuaciones. Lo pone el código, nunca el modelo (ver [Puntuaciones](#puntuaciones-de-característica)) |
| `look` | `string` | no | Aspecto |
| `portrait` | `string` | no | Descripción visual en inglés para el retrato, con `{gender}`, `{species}` y `{class}` literales: el backend las resuelve |
| `story` | `string` | no | Historia y personalidad, en Markdown. Con historia larga, un resumen |
| `chronicle` | `string` | no | La historia completa, en Markdown (página 3). Solo con historia larga; hasta 12.000 caracteres |
| `items`, `potions`, `scrolls` | `string[]` | no | Objetos mágicos, pociones y pergaminos tirados en las tablas de tesoro (página 3, ver [equipo, historia y tesoro](../ai/loot-tables.md)) |
| `align` | `Alignment` | no | Id (`"LN"`) o nombre en cualquier idioma |
| `coins` | `Partial<Record<Coin, number>>` | no | Cada moneda se acota a 0–1.000.000 |

## Propiedades de `Character`

Todas `readonly`. Las listas se exponen como `readonly` y las clases normalizadas están congeladas
(`Object.freeze`).

| Propiedad | Tipo | Viene de |
|---|---|---|
| `name` | `string` | `name` |
| `species` | `string` | Id de `SPECIES`, o el texto si está fuera de tabla |
| `background` | `string \| undefined` | `bg` |
| `classes` | `readonly ClassLevel[]` | `cls` (+ `lvl` y `sub`). Al menos una; la primera es la clase inicial |
| `weapons` | `readonly ResolvedWeapon[]` | `weapons` |
| `armor` | `ArmorRef \| undefined` | `armor`: id de `ARMOR` o `{ forge: id }` |
| `shield` | `boolean` | `shield` |
| `tools`, `languages` | `readonly string[]` | `tools`, `langs` |
| `equipment` | `readonly GearRef[]` | `gear` |
| `gender` | `Gender \| undefined` | `gender` |
| `portrait` | `string \| undefined` | `portrait` |
| `traits` | `readonly TraitPayload[]` | `traits` |
| `feats` | `readonly FeatRef[]` | `feats` |
| `spells` | `readonly SpellRef[]` | `spells` |
| `appearance`, `backstory` | `string \| undefined` | `look`, `story` |
| `chronicle` | `string \| undefined` | `chronicle` |
| `magicItems`, `potions`, `scrolls` | `readonly string[]` | `items`, `potions`, `scrolls` |
| `alignment` | `Alignment \| undefined` | `align` |
| `scoring` | `AbilityMethod \| undefined` | `scoring`: cómo se generaron las puntuaciones (`standard`, `heroic`, `points`). Lo pone el código, nunca el modelo |
| `coins` | `Readonly<Record<Coin, number>>` | `coins` (las cinco monedas, en 0 si faltan) |

Heredadas de `Creature`: `abilities`, `proficiencies`, `expertise`, `extraSaves`, `overrides`, `warnings`.

## Entrada

### `fromPayload`

```ts
static fromPayload(raw: unknown): Character
```

Normaliza el JSON del modelo o de la API. Acepta un objeto o un string JSON. Tolera ids, nombres en cualquiera de los
tres idiomas, tildes y mayúsculas. Corrige y avisa; los avisos quedan en `warnings`, en español.

Pasos:

1. `asObject(raw)`: parsea si es string. Lanza `PayloadError` si no es JSON válido o no es un objeto.
2. `Creature.readBase`: versión, `over`, `abilities` (obligatorias: si faltan, `PayloadError`), `prof`, `expertise`,
   `saves`. Acepta las claves viejas `ab` y `exp`.
3. `name`, `species` (con `findId(SPECIES, …)`), clases (`readClasses`), `armor` (primero `readForgeRef`, después
   `findId(ARMOR, …)`).
4. Armas, una por una:
   - **string que está en la tabla** (por id o nombre en cualquier idioma) → `{ id, name, data, custom: false }`.
   - **string fuera de tabla** → `{ name: sameInAllLocales(texto), custom: true }`, sin `data`: se muestra pero no
     tiene ataque calculado. Con aviso.
   - **objeto `{ forge: id }`** → `{ forge, name: «forja #id», custom: false }`, sin `data`: los datos del ataque
     salen del `catalog` al mostrarla (`weaponData`). Con un id inválido se descarta con aviso.
   - **objeto `{ name, dice, dmg, props? }`** completo y válido → arma propia con `data` (categoría `simple`, dado,
     tipo de daño, propiedades reconocidas). Si le falta algo, se descarta con aviso.
5. Monedas: cada una con `asInt(…, 0, 1_000_000, 0)`.
6. `gear` (`readGearRefs`), `traits` (`readTraits`), `feats` (`readFeatRefs`), `spells` (`readSpellRefs`): ver
   [refs.ts](./rules-data.md#refsts).
7. `gender` y `scoring` (solo valores conocidos), `portrait`, `align` con `readAlignment`.

```ts
import { Character } from "@repo/rules";

const c = Character.fromPayload({
  name: "Dagna", species: "Enano", cls: "Paladín",
  abilities: { fuerza: 16, DEX: 10, con: 14, INT: 8, sab: 12, Carisma: 15 },
  weapons: ["Daga", "martillo ligero", "Silla rota"],
  armor: "Cuero tachonado",
});
c.classId;   // "paladin"
c.species;   // "dwarf"
c.weapons.map((w) => w.id); // ["dagger", "light_hammer", undefined]
c.warnings;  // ["weapons: «Silla rota» fuera de tabla; va sin ataque calculado."]
```

Valores por defecto cuando algo falla:

| Situación | Resultado | Aviso |
|---|---|---|
| Falta `name` | `"Sin nombre"` | `name: falta el nombre.` |
| Especie fuera de tabla | Se conserva el texto; tamaño M, 9 m, sin rasgos (`GENERIC_SPECIES`) | `species: «…» no está en la tabla; se usan tamaño M y 9 m.` |
| Clase fuera de tabla | Se conserva el nombre (homebrew): d8, sin salvaciones, armas sencillas (`GENERIC_CLASS`) | `cls: «…» no está en la tabla; se usa como homebrew (d8, sin salvaciones).` |
| Clase vacía o que no es texto | `civilian` | `cls: «…» no es una clase válida; se usa Civil.` |
| `armor` fuera de tabla y no es de la Forja | Sin armadura | `armor: «…» no está en la tabla ni es de la Forja; se ignora.` |
| Arma propia incompleta | Se descarta | `weapons: arma propia incompleta (name, dice, dmg); se descarta.` |
| Número fuera de rango | Se acota al límite | `campo: n fuera de rango; queda en x.` |

### Lectura de clases (`readClasses`, privado)

`cls` admite dos formas:

- **Una clase**: string (id o nombre) + `lvl` (1–20, por defecto 1) + `sub` en la raíz.
- **Multiclase**: array de `{ id, lvl, sub? }`, o de strings (cada string queda en nivel 1, con aviso
  `sin nivel; queda en 1`). El orden importa: la primera es la **clase inicial**.

Reglas de la multiclase:

1. Una clase fuera de tabla se conserva como homebrew, con aviso. Las vacías o que no son texto se descartan con
   aviso; si no queda ninguna, se usa `civilian`.
2. Una clase repetida suma sus niveles (aviso `repetida; se suman los niveles`) y conserva la primera subclase.
3. Si viene `lvl` en la raíz y no coincide con la suma, se ignora con aviso. Un `sub` en la raíz que no coincide con
   ninguna subclase de la lista también se ignora con aviso.
4. Si el total pasa de 20, se recorta **desde la última clase**, sin bajar ninguna por debajo de nivel 1.

Ejemplo (test "tolerant list"): `[{ Guerrero 12 }, { Nigromante 3 }, { fighter 2 }, { rogue 9 }]` queda en
`fighter 14, Nigromante 3, rogue 3` (nivel 20), con avisos por Nigromante (homebrew), por la clase repetida y por el
rango.

Las clases homebrew usan `classDataOf(id)`: los datos de `CLASSES[id]` o, si no está, `GENERIC_CLASS` con el nombre
igual en los tres idiomas. `CLASS_IDS` y `SRD_CLASS_IDS` (sin Civil) son el enum de clases; `classNames(locale)` da
los nombres de la SRD en orden alfabético del idioma y Civil al final, para el desplegable de la hoja.

Una homebrew puede traer sus datos en una entrada de lista: `{ id: "Artificiero", lvl: 3, hd: 10, saves: ["INT",
"CON"], cast: "INT" }` (`HomebrewClass` en `ClassLevel.homebrew`; `classDataOf(id, homebrew)` los combina con
`GENERIC_CLASS`). Un `hd` que no es 6/8/10/12 queda en 8, más de 2 salvaciones se recortan y un `cast` que no es un
atributo se ignora, con aviso; en una clase de tabla se ignoran. Con datos propios, `toJSON` saca `cls` en forma de
lista aunque sea una sola clase. En la hoja viajan en `extra.class_data` (`SHEET_CLASS_DATA_KEY`), por nombre.

Subclase y trasfondo se guardan como id de `SUBCLASSES` (las 12 de la SRD 5.2) y `BACKGROUNDS` (Acólito, Criminal,
Sabio, Soldado) si se reconocen en cualquier idioma; si no, como texto (homebrew). La hoja los muestra en su idioma.
`sheetOptions(locale)` arma las listas que la web le pasa a la hoja.

:::note Réplica en Python
`apps/api/characters/summary.py` replica estas reglas para derivar `class_ids` y `level` sin calcular la hoja.
Si cambia `readClasses`, hay que cambiar también `summarize()` y sus tests (`apps/api/tests/test_summary.py`).
:::

### `fromSheetValues`

```ts
static fromSheetValues(v: SheetValuesRecord, locale: Locale = DEFAULT_LOCALE, catalog: Catalog = {}): Character
```

Reconstruye el personaje desde las claves de la hoja (después de que la persona la editó) para mandarlo compacto.
`locale` es el idioma en que está escrita la hoja: clases, especie, armas y alineamiento se buscan primero en ese
idioma y después en los otros dos, y viajan como ids.

Cómo lee cada cosa:

| Dato | Claves de la hoja | Cómo |
|---|---|---|
| Puntuaciones | `str.score` … `cha.score` | Número; 10 si falta |
| Proficiency en skills | `{ability}.{key}_prof` | Casilla en `true` |
| Expertise | `{ability}.{key}` | No tiene casilla: se deduce si el valor escrito es `mod + 2 × proficiency bonus` (con el bonus del campo `level`) |
| Saving throws | `{ability}.save_prof` | Viajan todas las tildadas; `toJSON` descarta las de la clase al comparar |
| Clase | `class`, `subclass`, `level` | `"Guerrero 3 / Mago 2"` → multiclase; sin números, una sola clase con el nivel de `level`. Las subclases se separan por `/` y `"—"` es "sin subclase" |
| Especie | `species` | `findId(SPECIES, …, locale)`; si no está, el texto |
| Armas | `weapons_and_cantrips.{1-6}.name`, `.damage_type`, `.notes`, `extra.weapon_refs` | Por fila: la referencia de la fila si el nombre sigue siendo el suyo; si no, `findId(WEAPONS, …, locale)`; si no, un arma de la Forja con ese nombre exacto en el `catalog`; si no, **se rearma como arma propia con el daño de su fila** («1d4+2 perforante» → `dice: "1d4"`, `dmg: "piercing"`) y las propiedades de las notas. Solo queda como texto si la fila no trae un daño legible |
| Armadura | `extra.armor` (`SHEET_ARMOR_KEY`) | Un id de `ARMOR` o `{"forge": id}` en JSON. `extra.armor_name` es solo para mostrar y no se lee |
| Escudo | `extra.shield` (`SHEET_SHIELD_KEY`) | Casilla en `true` |
| Herramientas, idiomas | `tools`, `languages` | `asList` (separadas por coma, punto y coma o salto de línea) |
| Equipo | `equipment`, `extra.gear_refs` (`SHEET_GEAR_REFS_KEY`) | Por elemento: la referencia que le toca en `gear_refs` si el nombre sigue siendo el suyo; si no, el nombre exacto en `catalog.herbs` y después en `catalog.forge`; si no, texto. **Los nombres repetidos se resuelven por posición**: la primera «Cuerda» toma la primera referencia guardada con ese nombre, la segunda, la segunda. **Un número suelto en `gear_refs` es del herbolario** (el formato de antes de la Forja) |
| Rasgos | `class_features_col1` | Una línea por rasgo, `"Nombre: descripción"` (`traitFromLine`) |
| Dotes | `feats`, `extra.feat_refs` | Una línea por dote, como los rasgos. Una línea vuelve como id si `extra.feat_refs` la apunta a un id cuyo nombre en el `catalog` es el mismo, o si su nombre está en el `catalog` (`idByName`); si no, como dote en línea |
| Conjuros | `cantrips_and_spells.1` … `.30` (`name`, `level`, `casting_time`, `range`, `notes`, `concentration`, `ritual`, `material`), `extra.spell_refs` | Igual que las dotes, fila por fila: primero la referencia de la fila, después `idByName`, y si no, conjuro en línea |
| Aspecto, historia | `appearance`, `backstory_personality` | Texto |
| Historia completa | `chronicle` | Texto |
| Tesoro | `magic_items`, `potions`, `scrolls` | Un ítem por línea |
| Alineamiento | `alignment` | `readAlignment(…, locale)` |
| Monedas | `cp`, `sp`, `ep`, `gp`, `pp` | Número |
| Método de puntuaciones | `extra.scoring` (`SHEET_SCORING_KEY`) | `asAbilityMethod`: con `points`, la web muestra el rótulo y el editor de compra de puntos |
| Género, retrato | `extra.gender` (`SHEET_GENDER_KEY`), `extra.portrait` (`SHEET_PORTRAIT_KEY`) | Texto; un género desconocido se descarta |

Lo que no se reconstruye:

- **Valores fijados (`over`)**: no se leen `ac`, `hp_max`, `initiative`, etc.
- **Ids de conjuros y dotes que no están en el `catalog`**: vuelven como datos en línea. Por eso la web pasa el
  `catalog` que acumuló (el del personaje más lo que se eligió o se creó en el buscador).

Las claves ocultas `extra.spell_refs` (`SHEET_SPELL_REFS_KEY`, `{ "<fila>": id }`) y `extra.feat_refs`
(`SHEET_FEAT_REFS_KEY`, `{ "<nombre>": id }`) las escribe `toSheetValues` y las completa el buscador de la hoja.
Sirven para que una tarjeta del usuario que se llama igual que un conjuro de la SRD conserve su id. Si la persona
renombra la fila, la referencia deja de valer y la fila se guarda en línea (ver
[tarjetas del usuario](../specs/user-cards.md#hoja)).

La armadura y el escudo **sí** vuelven (por `extra.armor` y `extra.shield`, desde `c5726a4`), y también las
referencias de armas y equipo aunque no estén en el `catalog`. Lo prueba `round trip through the sheet keeps the
character, armor and shield included`.

#### Por qué así: claves ocultas `extra.*`

- **Por qué:** la hoja impresa no tiene dónde mostrar un id, una referencia a la Forja, el género o el método de
  puntuaciones. Sin guardarlos, cada guardado desde la hoja los perdería (antes de `c5726a4` pasaba con la armadura y
  el escudo).
- **Qué se descartó:** deducir todo del texto visible. Un nombre repetido en dos tablas («Cuerda») o una tarjeta que se
  llama igual que un conjuro de la SRD no se pueden distinguir por el nombre.
- **Consecuencia o costo:** una referencia vale mientras el nombre de la fila siga siendo el suyo. Si la persona la
  renombra, la fila pasa a homebrew (o a texto).

#### Por qué así: un arma fuera de tabla se rearma con su fila

- **Por qué:** el esquema solo acepta un id, `{ forge }` o el arma entera. Antes de `651521b` un arma fuera de tabla
  volvía como texto suelto y la API respondía 422: le pasaba al «Cuchillo de cocina» del generador falso en 144 de
  1200 personajes.
- **Qué se descartó:** aceptar texto suelto en el esquema, que dejaría armas sin ataque calculado.
- **Consecuencia o costo:** el formato de `damage_type` («1d4+2 perforante») es parte del contrato de ida y vuelta.
  Lo protegen los tests de `Weapons: out-of-table weapons survive the sheet`.

```ts
const c = Character.fromSheetValues(
  { name: "Ana", class: "Fighter 3 / Wizard 2", species: "Dwarf", alignment: "Chaotic Good" },
  "en",
);
c.classes.map((x) => [x.id, x.level]); // [["fighter", 3], ["wizard", 2]]
[c.species, c.alignment];              // ["dwarf", "CG"]
```

La web lo usa en la Server Action `saveCharacter` (`apps/web/app/[lang]/characters/actions.ts`):
`Character.fromSheetValues(sheet, lang, catalog).toJSON()`.

## Puntuaciones de característica

Las seis puntuaciones **las tira el código, nunca el modelo**. El modelo solo dice el orden (cuál quiere más alta);
el código tira con la semilla del pedido y le da la tirada más alta a la ability que el modelo puso primera. Hay tres
métodos (`ABILITY_METHODS` en `scoring.ts`), que la persona elige en el drawer del generador:

| Método | Regla |
| --- | --- |
| `standard` | 4d6 descartando el dado más bajo; la gente común (`civilian`), 3d6 |
| `heroic` | Siete grupos de 4d6 volviendo a tirar los 1 y con los 3 mejores; se descarta el grupo más bajo |
| `points` | Compra de 27 puntos con puntuaciones de 8 a 15. El generador reparte siempre `POINT_BUY_ARRAY` = `[15, 14, 13, 12, 10, 8]`, que cuesta justo 27 |

### El flujo

```mermaid
sequenceDiagram
  participant W as Web (drawer)
  participant A as API (agents/character.py)
  participant M as Modelo
  participant R as @repo/rules
  W->>A: POST /personajes/generar con scoring
  A->>M: paso 1 (el esquema no trae scoring)
  M-->>A: payload con abilities (solo importa el orden)
  A->>A: apply_scores: roll_scores(seed, clase, método) + assign_rolls
  A-->>W: payload con abilities tiradas y scoring
  W->>R: Character.fromPayload → toSheetValues (extra.scoring)
  Note over W: con scoring = points, la hoja muestra el editor de compra de puntos
  W->>R: withAbilityScores(hoja, puntuaciones nuevas)
  R-->>W: hoja recalculada sin pisar lo escrito a mano
```

1. `apps/api/agents/character.py` → `apply_scores`: toma el método del pedido (`scoring`, por defecto `standard`),
   tira con `roll_scores(seed, first_class(payload), method)` y reparte con `assign_rolls`, que ordena las abilities
   según los números que escribió el modelo. Pone `scoring` en el payload.
2. `apps/api/agents/abilities.py` es el **espejo en Python** de `dice.ts` y `scoring.ts`: mismas reglas, distinto
   generador (`random.Random`). `heroic_score` tira cada dado con `randint(2, 6)`, el mismo 1d5+1 que `heroicScore`.
3. En la web, `toSheetValues` escribe el método en `extra.scoring` y `fromSheetValues` lo devuelve: sobrevive a guardar.
4. Con `points`, `characters.tsx` muestra el editor de compra de puntos (`point-buy-dialog.tsx`). Lee las puntuaciones
   con `sheetAbilityScores(values)` (10 si un campo está vacío o no es un entero) y valida con `pointBuyCost` e
   `isPointBuy`.
5. Al aplicar, `withAbilityScores(values, scores, { locale, catalog })` (`sheet-scores.ts`) devuelve la hoja con las
   puntuaciones nuevas y todo lo que depende de ellas recalculado: modificadores, saving throws, skills, iniciativa, CA,
   PG, ataques, CD de conjuros.

### `scoring.ts`

| Export | Qué es |
| --- | --- |
| `ABILITY_METHODS`, `AbilityMethod` | `["standard", "heroic", "points"]` |
| `asAbilityMethod(raw)` | Un método conocido, o `undefined`: un valor inventado no rompe la ficha |
| `POINT_BUY_COSTS` | Costo de cada puntuación: 8 → 0, 9 → 1, … 13 → 5, 14 → 7, 15 → 9 |
| `POINT_BUY_BUDGET`, `POINT_BUY_MIN`, `POINT_BUY_MAX` | 27, 8 y 15 |
| `POINT_BUY_ARRAY` | `[15, 14, 13, 12, 10, 8]` |
| `pointBuyCost(scores)` | Lo que cuestan las seis, o `undefined` si alguna está fuera de 8–15 |
| `isPointBuy(scores)` | Todas entre 8 y 15 y sin pasarse de 27 |

### `sheet-scores.ts`

- `sheetAbilityScores(values)`: las puntuaciones escritas en la hoja (`str.score` … `cha.score`).
- `withAbilityScores(values, scores, { locale, catalog })`: arma la hoja dos veces con `Character.fromSheetValues` →
  `toSheetValues`, una con las puntuaciones de antes y otra con las nuevas, y compara. De las claves que cambian entre
  las dos, aplica **solo las que en la hoja seguían con el valor calculado**. Lo que la persona escribió a mano (unos
  PG actuales después de un golpe, un bonificador propio) se respeta. Unos PG actuales que estaban llenos suben con
  los máximos.

```ts
const after = withAbilityScores(sheet, { ...abilities, DEX: 8, CON: 15 }, { locale: "es" });
after["dex.mod"];   // "-1"
after.initiative;   // "-1"
after.hp_current;   // "3": estaba escrito a mano, no se toca
```

### Por qué así: el modelo ordena, el código tira

- **Por qué:** con la semilla, la tirada es reproducible y no depende del modelo, igual que el tesoro: el modelo no
  genera números que el código puede producir. Lo que sí aporta es el orden: qué ability le importa más a ese
  personaje.
- **Qué se descartó:** que el modelo escriba las puntuaciones finales. En la API tampoco se reparte por la `priority`
  fija de la clase: eso lo hace solo el mock (`Dice.assign`).
- **Consecuencia o costo:** las reglas viven dos veces (TypeScript para el mock y la web, Python para la API). Los dos
  archivos lo dicen en su comentario: si cambia una regla allá, cambia acá.

### Por qué así: recalcular sin pisar lo escrito a mano

- **Por qué:** una ida y vuelta entera por `Character` perdería lo que el payload no guarda (PG actuales, notas
  sueltas). Comparar las dos hojas calculadas dice exactamente qué depende de las puntuaciones.
- **Qué se descartó:** reemplazar la hoja entera por `toSheetValues` del personaje nuevo.
- **Consecuencia o costo:** cuesta dos expansiones completas de la hoja por cada cambio, y una clave calculada que la
  persona sobrescribió con el mismo valor que el cálculo se sigue tratando como calculada. Lo prueban los tests de
  `withAbilityScores`.

### Trampas

- Cambiar `POINT_BUY_ARRAY` o la regla heroica en un lado y no en el otro: el mock y la API dan personajes distintos.
- Que el modelo vea `scoring`: está en `LLM_OMIT` (`agents/character.py`) a propósito.

## Cálculos

Fórmulas tal como están implementadas. `mod(X)` es el modificador de la ability `X`; `PB` es el proficiency bonus.

### Modificador de ability (en `Creature`)

```text
modifier(score) = floor((score - 10) / 2)
```

`1 → -5`, `9 → -1`, `10 → 0`, `11 → 0`, `12 → +1`, `30 → +10`.

### Nivel y proficiency bonus

```text
level            = suma de los niveles de todas las clases
proficiencyBonus = 2 + floor((level - 1) / 4)
```

| Nivel | 1–4 | 5–8 | 9–12 | 13–16 | 17–20 |
|---|---|---|---|---|---|
| PB | +2 | +3 | +4 | +5 | +6 |

En multiclase el PB sale del **nivel total**, no del de cada clase.

### Saving throws

```text
saveProficiencies = saves de la clase inicial ∪ saves del payload (extraSaves)
save(X)           = mod(X) + (X ∈ saveProficiencies ? PB : 0)
```

En multiclase **no** se suman las salvaciones de las clases agregadas (regla 2024). `civilian` no tiene ninguna.
Las de `saves` del payload son las extra (por ejemplo, de una dote).

### Skills, proficiency y expertise (en `Creature`)

```text
skillValue(S) = mod(ability de S) + k × PB
  k = 2 con expertise · 1 con proficiency · 0 sin nada
```

Una skill en `expertise` sin proficiency se corrige: se agrega la proficiency y se avisa.

### Iniciativa y percepción pasiva (en `Creature`)

```text
initiative         = over.init ?? mod(DEX)
passivePerception  = over.pp   ?? 10 + skillValue("PER")
```

### Puntos de golpe

```text
hpMax = over.hp, o bien la suma por clase (en orden):
  clase inicial, primer nivel:   max(1, hitDie + mod(CON))
  cada nivel siguiente (de cualquier clase):
                                 max(1, hitDie / 2 + 1 + mod(CON))
```

Se usa siempre el promedio fijo, no se tira. Ejemplos de los tests: Civil 1 con CON 15 → `8 + 2 = 10`. Guerrero 5
con CON 15 → `10 + 2 + 4 × (5 + 1 + 2) = 44`. Guerrero 3 / Mago 2 con CON 15 →
`10 + 2 + 2 × (6 + 2) + 2 × (4 + 2) = 40`.

`hp_current` en la hoja arranca igual a `hp_max`.

### Hit dice

```text
hitDice = niveles agrupados por dado, del dado mayor al menor: "3d10 + 2d6"
```

### Entrenamiento con armas y armaduras (`training`)

```text
armor, shields, weapons = los de la clase inicial completos
  + para cada clase agregada: lo que da su campo `multiclass` en CLASSES
```

Devuelve `{ armor: Set<ArmorType>; shields: boolean; weapons: Set<WeaponCategory> }`. Ejemplo: Mago 1 / Guerrero 1
tiene armadura ligera y media, escudos y armas marciales (lo que aporta Guerrero como clase agregada), pero no
armadura pesada.

### Clase de armadura (`ac` y `armorClass(catalog)`)

`ac` es `armorClass()` sin catálogo. `armorClass(catalog)` resuelve además las armaduras de la Forja (ver
[la Forja](#armas-armadura-y-equipo-de-la-forja)); sin catálogo, una armadura de la Forja cuenta como 10 + DEX, sin
defensa sin armadura.

```text
ac = over.ac, o bien:
  sin armadura:
    defensa sin armadura de la primera clase (en orden) que la tenga:
      Bárbaro: 10 + mod(DEX) + mod(CON) + escudo
      Monje:   10 + mod(DEX) + mod(WIS)   (solo sin escudo)
    si no:     10 + mod(DEX) + escudo
  con armadura:
    ligera: ac + mod(DEX)
    media:  ac + min(mod(DEX), 2)
    pesada: ac
    + escudo
escudo = 2 si shield, 0 si no
```

Decisiones no obvias:

- La defensa sin armadura **no se acumula**: vale la de la primera clase de la lista que la tenga. Monje 1 /
  Bárbaro 1 usa la del Monje; Bárbaro 1 / Monje 1, la del Bárbaro.
- El Monje la pierde con escudo (el código lo detecta porque la ability extra es `WIS`). Entonces queda
  `10 + mod(DEX) + 2`.
- No se verifica el entrenamiento: un personaje sin entrenamiento en armadura pesada igual suma su CA. Tampoco hay
  requisito de fuerza ni penalización de velocidad.

### Ataques con armas

```ts
attack(weapon: ResolvedWeapon, locale: Locale = "es", catalog: Catalog = {}): { bonus: number; damage: string } | undefined
```

```text
ability del ataque:
  con propiedad "ranged"  → mod(DEX)
  con "finesse"           → max(mod(STR), mod(DEX))
  si no                   → mod(STR)
bonus  = mod + (custom o isProficientWith(arma) ? PB : 0)
damage = "{dado}{mod con signo, si no es 0} {tipo de daño en locale}"
```

- Un arma sin datos (texto fuera de tabla, o de la Forja sin `catalog`) devuelve `undefined`: se muestra sin ataque.
- Las armas propias (`custom`) **siempre** suman proficiency.
- `isProficientWith(weapon)`: `true` si la categoría está en `training.weapons`, o si es marcial y tiene alguna de las
  propiedades de `martialIf` **de la clase inicial** (Monje: `light`; Pícaro: `finesse` o `light`).

Ejemplos de los tests (STR 10, DEX 16, Civil 1): daga `+5`, `1d4+3 perforante`; estoque `+3` (Civil no tiene
marciales); el Pícaro con estoque `+5`; el Monje con espada larga `+0`, `1d8 cortante`.

### Conjuros

```text
spellcastingAbility = la de la primera clase lanzadora, en orden
spellSaveDc         = 8 + PB + mod(spellcastingAbility)
spellAttackBonus    = PB + mod(spellcastingAbility)
```

Si ninguna clase lanza conjuros, los tres son `undefined` y la hoja no muestra esos campos. La hoja tiene un solo
campo de ability de lanzamiento, por eso en multiclase vale el de la primera clase lanzadora. No se calculan
espacios de conjuro ni conjuros preparados.

### Velocidad

```text
speed = over.speed ?? speed de la especie (en metros)
```

### Otros getters y métodos

| Miembro | Devuelve |
|---|---|
| `classId` | Id de la clase inicial |
| `classData` | `ClassData` de la clase inicial |
| `isMulticlass` | `classes.length > 1` |
| `speciesData` | `SPECIES[species]`, o `GENERIC_SPECIES` con el texto como nombre en los tres idiomas |
| `spellIds`, `featIds` | Ids enteros que hay que pedirle a la base antes de `toSheetValues({ catalog })` |
| `herbIds`, `forgeIds`, `gearIds(kind)` | Ids del herbolario y de la Forja (`forgeIds` junta equipo, armas y armadura, sin repetir) |
| `armorData(catalog)`, `armorName(locale, catalog)` | Tipo y CA base de la armadura puesta; su nombre («forja #7» si no está en el catálogo) |
| `weaponData`, `weaponName`, `weaponNotes` | Datos, nombre y notas de un arma, con el catálogo para las de la Forja |
| `classLabel(locale)` | `"Guerrero"` con una clase; `"Guerrero 3 / Mago 2"` en multiclase (`"Fighter 3 / Wizard 2"` en inglés) |
| `subclassLabel` | Subclases unidas con `" / "`; en multiclase, `"—"` en las que no tienen. `undefined` si ninguna tiene |
| `summary(locale)` | `"Dagna Picoroca · enano, civil 1"` o `"… · enano, guerrero 3 / mago 2"`, en minúsculas del idioma |

## Valores fijados (`over`)

`over` permite fijar `ac`, `hp`, `init`, `pp` y `speed` cuando no salen del cálculo normal (un objeto mágico, una
dote). Si vienen, ganan siempre:

```ts
const c = Character.fromPayload({ ...dagna, over: { ac: 17, hp: 30, init: 5, pp: 14, speed: 12 } });
[c.ac, c.hpMax, c.initiative, c.passivePerception, c.speed]; // [17, 30, 5, 14, 12]
```

Límites al normalizar: `ac` 1–40, `hp` 1–9999, `init` −10–30, `pp` 1–50, `speed` 0–300. Una clave desconocida se ignora
con aviso. Detalle en [creature.ts](./rules-monsters.md#valores-fijados-over).

## Salida

### `toJSON`

```ts
toJSON(): CharacterPayload
```

El payload compacto, sin nada calculado. Es lo que viaja por la API y lo que usa `JSON.stringify`.

- Con una clase: `cls` (id), `lvl` y, si hay, `sub`. En multiclase: `cls` como lista `{ id, lvl, sub? }` y sin `lvl`
  ni `sub` en la raíz.
- Siempre: `v`, `name`, `species`, `abilities`.
- Solo si tienen contenido: `bg`, `weapons` (id, `{ forge }`, nombre de texto o arma propia completa), `armor` (id o
  `{ forge }`), `shield` (solo `true`), `tools`, `langs`, `gear` (texto, `{ herb }` o `{ forge }`), `traits`, `feats`,
  `spells`, `prof`, `expertise`, `over`, `gender`, `scoring`, `look`, `portrait`, `story`, `chronicle`, `items`,
  `potions`, `scrolls`, `align` y `coins` (solo las monedas mayores que 0).
- `saves`: solo las que **no** da la clase inicial. Si un payload trae `saves: ["WIS", "STR"]` para un Guerrero,
  `toJSON` devuelve `saves: ["WIS"]`.

El orden es estable (skills en el orden de `SKILL_LIST`, abilities en el de `ABILITIES`), así que
`fromPayload(c.toJSON()).toJSON()` da lo mismo.

### `toSheetValues`

```ts
toSheetValues({ catalog = {}, locale = DEFAULT_LOCALE }: SheetValuesOptions = {}): SheetValuesRecord
```

Expande todo a las claves de la hoja de `@repo/character-sheet`. Los números se convierten a string; las casillas en
`false`, los `undefined` y los strings vacíos se omiten.

| Claves | Valor |
|---|---|
| `name`, `background` | Texto |
| `class`, `subclass` | `classLabel(locale)`, `subclassLabel` |
| `species` | Nombre de la especie en `locale` |
| `level`, `ac`, `hp_max`, `hp_current` | Números (`ac` con `armorClass(catalog)`) |
| `hit_dice_max` | `"3d10 + 2d6"` |
| `proficiency_bonus`, `initiative` | Con signo: `"+2"` |
| `speed` | `formatDistance(speed, locale)`: `"9 m"` o `"30 ft"` |
| `size` | Abreviatura del tamaño en `locale` (`M`, `P` en español para Pequeño, `S` en inglés) |
| `passive_perception` | Número |
| `{ab}.score`, `{ab}.mod`, `{ab}.save`, `{ab}.save_prof` | Por ability (`str`, `dex`, `con`, `int`, `wis`, `cha`) |
| `{ab}.{skill}`, `{ab}.{skill}_prof` | Por skill: `str.athletics`, `dex.sleight_of_hand`… |
| `weapons_and_cantrips.{1-6}.name`, `.attack_bonus_dc`, `.damage_type`, `.notes` | Primeras 6 armas: nombre, bonificador, daño, propiedades en `locale` |
| `class_features_col1` | Rasgos, `"Nombre: descripción"` por línea |
| `feats` | Dotes resueltas con el catálogo, `"Nombre: descripción"` por línea |
| `cantrips_and_spells.{1-30}.name`, `.level`, `.casting_time`, `.range`, `.concentration`, `.ritual`, `.material`, `.notes` | Primeros 30 conjuros. Nivel 0 se escribe con `CANTRIP_MARK[locale]` |
| `species_traits` | Visión en la oscuridad (si tiene, con distancia en `locale`) + rasgos de la especie |
| `armor_light`, `armor_medium`, `armor_heavy`, `shields` | Casillas de entrenamiento |
| `weapons` | Categorías con entrenamiento: `"Sencillas, Marciales"` |
| `tools`, `languages`, `equipment` | Listas unidas con `", "` |
| `spellcasting_ability`, `spellcasting_mod`, `spell_save_dc`, `spell_attack_bonus` | Solo si hay ability de lanzamiento |
| `appearance`, `backstory_personality`, `alignment` | Texto (alineamiento en `locale`) |
| `chronicle` | Texto (página 3) |
| `magic_items`, `potions`, `scrolls` | Una línea por ítem (página 3) |
| `cp`, `sp`, `ep`, `gp`, `pp` | Solo si son mayores que 0 |
| `extra.armor`, `extra.armor_name`, `extra.shield` | Armadura (id o `{"forge":id}`), su nombre en `locale` y el escudo |
| `extra.weapon_refs`, `extra.gear_refs` | Referencias a la Forja y al herbolario por fila o por nombre |
| `extra.spell_refs`, `extra.feat_refs`, `extra.class_data` | Ids de conjuros y dotes; datos de clases homebrew |
| `extra.gender`, `extra.portrait`, `extra.scoring` | Género, descripción para el retrato y método de puntuaciones |

Hay un test que verifica que **todas** las claves que produce `toSheetValues` existen en `FIELDS` de
`@repo/character-sheet`, en los tres idiomas (ver [Tests](./rules-testing.md)).

## `Catalog`: conjuros y dotes de la base

Los conjuros y dotes viajan como ids enteros de la base (`spells: [3, 18]`). Para mostrarlos, la app pide a la base
los ids de `spellIds` y `featIds` y arma un `Catalog` (definido en [refs.ts](./rules-data.md#refsts)):

```ts
const c = Character.fromPayload({ ...dagna, cls: "wizard", spells: [10, 999], feats: [1] });
c.spellIds; // [10, 999]
const catalog = {
  spells: { 10: { name: "Descarga de fuego", lvl: 0, time: "1 acción", range: "36 m" } },
  feats: { 1: { name: "Alerta", desc: "+competencia a la iniciativa." } },
};
const v = c.toSheetValues({ catalog });
v["cantrips_and_spells.1.name"];  // "Descarga de fuego"
v["cantrips_and_spells.1.level"]; // "T" (en inglés, "C")
v["cantrips_and_spells.2.name"];  // "999": un id que no está se muestra tal cual
v.feats;                          // "Alerta: +competencia a la iniciativa."
```

Los conjuros y dotes homebrew viajan en línea y no necesitan catálogo. El mismo `Catalog` trae `herbs` y `forge`
para el equipo, las armas y la armadura (`herbIds` y `forgeIds` dicen qué pedir).

## Armas, armadura y equipo de la Forja

Las tarjetas de la Forja ([spec](../specs/forge.md)) entran al personaje como referencias `{ forge: id }` en
`weapons`, `armor` y `gear`. El payload guarda solo el id; los datos para calcular salen del `catalog.forge`.

- **Armas**: `forgeWeaponData(info)` convierte la tarjeta en `WeaponData`. La sección da la categoría para la
  proficiency (`simple_*` o `martial_*`) y si es a distancia (`*_ranged` suma `ranged`: ataca con DEX); las propiedades
  reconocidas pasan a `WEAPON_PROPERTIES`. Devuelve `undefined` si no es un arma o le faltan el daño o su tipo. Las
  notas de la fila incluyen el alcance y el dado de versátil («munición (24/96 m), recarga»); sin datos, «sin ataque
  calculado».
- **Armadura**: `forgeArmorData(info)` toma la sección como tipo (`light`, `medium`, `heavy`) y `stats.ac` como CA base.
  Un escudo o un objeto mágico no cuentan como armadura acá.
- **Equipo**: en la hoja se ve el nombre del catálogo, o «forja #7» si no está.

Sin catálogo, todo sigue funcionando: el nombre es «forja #7», el arma no tiene ataque y la armadura cuenta como 10 +
DEX. La referencia sobrevive a la hoja por las claves `extra.*`.

### Por qué así: la referencia, no los datos

- **Por qué:** el payload guarda decisiones, no números. Si una tarjeta de la Forja se corrige, todas las fichas que la
  usan se recalculan solas.
- **Qué se descartó:** copiar el daño y las propiedades al payload al elegir el arma.
- **Consecuencia o costo:** mostrar la ficha necesita pedir los ids a la base (`forgeIds`). Si se borra una tarjeta
  en uso, en `weapons` queda un arma propia con su nombre (hasta 80 caracteres), y desde `3241ce7` también con munición
  y recarga.

## Multiclase: resumen

| Aspecto | Regla implementada |
|---|---|
| Nivel | Suma de las clases, acotada a 20 (se recorta desde la última) |
| Proficiency bonus | Por nivel total |
| Saving throws | Solo los de la clase inicial (+ `saves` extra) |
| PG | Dado máximo solo en el primer nivel de la clase inicial; promedio en el resto |
| Hit dice | Agrupados por dado: `"3d10 + 2d6"` |
| Entrenamiento | Completo de la clase inicial + campo `multiclass` de cada clase agregada |
| `martialIf` (Monje, Pícaro) | Solo si es la clase inicial |
| Defensa sin armadura | La de la primera clase que la tenga, sin acumular |
| Ability de lanzamiento | La de la primera clase lanzadora |
| Hoja | `class: "Guerrero 3 / Mago 2"`, `subclass: "champion / evoker"` (o `"— / evoker"`) |

## Ejemplo completo

```ts
import { Character } from "@repo/rules";

const c = Character.fromPayload({
  name: "Dagna Picoroca", species: "dwarf",
  cls: [{ id: "fighter", lvl: 3, sub: "champion" }, { id: "wizard", lvl: 2, sub: "evoker" }],
  abilities: { STR: 14, DEX: 10, CON: 15, INT: 12, WIS: 11, CHA: 8 },
  prof: ["ATH", "INV"],
});
c.level;             // 5
c.proficiencyBonus;  // 3
c.hitDice;           // "3d10 + 2d6"
c.spellcastingAbility; // "INT"
c.summary();         // "Dagna Picoroca · enano, guerrero 3 / mago 2"
c.summary("en");     // "Dagna Picoroca · dwarf, fighter 3 / wizard 2"
c.toSheetValues({ locale: "pt" }).class; // "Guerreiro 3 / Mago 2"

// Ida y vuelta por la hoja: el mismo payload.
Character.fromSheetValues(c.toSheetValues()).toJSON(); // igual a c.toJSON()
```
