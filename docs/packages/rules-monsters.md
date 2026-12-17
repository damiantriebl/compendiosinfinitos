---
title: "Monstruos y criaturas: creature.ts y monster.ts"
sidebar_label: Monstruos y criaturas
sidebar_position: 5
description: La base común Creature (puntuaciones, skills, saving throws, valores fijados y versión del payload) y Monster, que arma el bloque de estadísticas de un monstruo en tres idiomas.
---

`creature.ts` define `Creature`, la clase abstracta que comparten personajes y monstruos: puntuaciones, skills con
proficiency y expertise, saving throws, iniciativa, percepción pasiva, valores fijados (`over`) y la versión del
payload. `monster.ts` define `Monster`, que lee el payload compacto de un monstruo y arma su bloque de estadísticas
en español, inglés o portugués. El motor de monstruos está completo y probado: arma, letra por letra, los 330 bloques
en inglés de la SRD 5.2.1. Lo usa la ficha de cada criatura del Bestiario de la web; la API guarda los payloads de la
SRD en la tabla `monsters`, pero todavía no tiene rutas para leerlos.

## Cómo se usa

```ts
import { Monster } from "@repo/rules";

const cenizo = Monster.fromPayload({
  name: "Cenizo", size: "L", type: "Monstruosidad", align: "N", cr: "5",
  ac: 15, ac_note: "armadura natural", hd: 10,
  abilities: { STR: 19, DEX: 12, CON: 16, INT: 4, WIS: 14, CHA: 6 },
  prof: ["PER", "STE"], senses: { tremorsense: 18 }, speed: { walk: 12, burrow: 6 },
  actions: [
    { name: "Multiataque", desc: "Hace dos ataques de Pisotón." },
    { name: "Pisotón", dice: "2d8", dmg: "bludgeoning" },
  ],
});
const block = cenizo.toStatBlock();
block.line;   // "Monstruosidad grande, neutral"
block.hp;     // "85 (10d10 + 30)"
block.senses; // "Sentido sísmico 18 m; Percepción pasiva 15"
block.actions[1].text;
// "Ataque cuerpo a cuerpo: +7, alcance 1,5 m. Impacto: 13 (2d8 + 4) de daño contundente."
```

(Es el monstruo de `rules.test.ts`.)

## El flujo

```mermaid
flowchart LR
  raw["JSON compacto (MonsterPayload)"] --> from["Monster.fromPayload"]
  from --> base["Creature.readBase: v, over, abilities, prof, expertise, saves"]
  from --> own["size, type, cr, ac, hd, speed, senses, actions…"]
  base --> m["Monster"]
  own --> m
  m --> block["toStatBlock(locale)"]
  m --> json["toJSON()"]
```

1. `Monster.fromPayload(raw)` → `asObject` (acepta objeto o string JSON) y `Creature.readBase` para lo común.
2. Lee lo propio: `readSize` (si no lo reconoce, `M` con aviso), `readCr` (acepta `0.25` como `"1/4"`; si no es un
   valor de `CHALLENGE_RATINGS`, `"0"` con aviso), `readType` (id de `CREATURE_TYPES` o nombre en cualquier idioma; si
   no, el texto tal cual con aviso), velocidades y sentidos (de 0 a 300 m, de a medio metro; caminar arranca en 9),
   listas de idiomas y resistencias, rasgos y acciones.
3. Las reglas son getters: `proficiencyBonus` y `xp` salen del valor de desafío; `hitDie`, del tamaño; `hp`, de la
   cantidad de dados y el modificador de CON.
4. `toStatBlock(locale, { unit })` arma el `MonsterStatBlock`: todo string, todo calculado, con distancias en la
   unidad pedida; por defecto, pies («ft.») en inglés y metros en español y portugués.
5. `toJSON()` devuelve el payload compacto, sin claves en `undefined`, estable en ida y vuelta.

## `creature.ts`: la base común

`Creature` es abstracta: las subclases definen `proficiencyBonus` (personajes: por nivel; monstruos: por valor de
desafío), `saveProficiencies` y `toJSON`. El constructor es `protected`.

| Miembro | Qué hace |
| --- | --- |
| `abilities`, `proficiencies`, `expertise`, `extraSaves`, `overrides`, `warnings` | Lo leído del payload, `readonly` |
| `Creature.modifier(score)` | `floor((score - 10) / 2)` |
| `mod(a)`, `save(a)` | Modificador y saving throw (con proficiency bonus si `a` está en `saveProficiencies`) |
| `skillValue(s)` | Modificador + proficiency bonus × 0, 1 o 2 (sin nada, con proficiency, con expertise) |
| `initiative` | `over.init` o el modificador de DEX |
| `passivePerception` | `over.pp` o `10 + skillValue("PER")` |
| `skillsAsText(locale)` | «Percepción +5, Sigilo +4»: solo las que tienen proficiency, en orden alfabético del idioma |
| `basePayload()` | La parte común de `toJSON`: `v`, `abilities` y, si hay, `prof`, `expertise`, `saves` y `over` |
| `Creature.readBase(o, warnings)` | La lectura común de los `fromPayload` |

Una skill en `expertise` sin proficiency se corrige en el constructor: se agrega la proficiency y se avisa.

`readBase` acepta las claves cortas viejas `ab` (por `abilities`) y `exp` (por `expertise`), por si el modelo las
emite. Las puntuaciones son obligatorias: sin ellas, `PayloadError`.

### `CreaturePayload`

Lo que comparten los dos payloads. Nada calculado, salvo lo que se fije en `over`.

| Clave | Tipo | Significado |
| --- | --- | --- |
| `v` | `number` | Versión del formato (`PAYLOAD_VERSION`) |
| `abilities` | `Record<Ability, number>` | Puntuaciones por acrónimo, 1–30. Obligatorias |
| `prof` | `Skill[]` | Skills con proficiency: `["ATH", "PER"]` |
| `expertise` | `Skill[]` | Skills con expertise (implican proficiency) |
| `saves` | `Ability[]` | Monstruos: todas sus saving throws con proficiency. Personajes: solo las que se suman a las de la clase |
| `over` | `Overrides` | Valores fijados a mano |

### `PAYLOAD_VERSION`

`PAYLOAD_VERSION = 1` viaja como `v`. Sube cuando el formato cambia de forma incompatible. Un payload con otra versión
se lee igual, como versión 1, con aviso (`v: versión 2 distinta de la 1; se lee como 1.`). El esquema la fija con
`const` ([JSON Schema](./rules-schema.md)).

### Valores fijados (`over`)

`OVERRIDE_KEYS = ["ac", "hp", "init", "pp", "speed"]`. Si vienen, ganan sobre el cálculo: un objeto mágico, una dote o
un rasgo raro que la regla general no cubre.

| Clave | Límites al normalizar |
| --- | --- |
| `ac` | 1–40 |
| `hp` | 1–9999 |
| `init` | −10–30 |
| `pp` | 1–50 |
| `speed` | 0–300 (metros) |

Un valor fuera de rango se acota con aviso. Una clave que no está en la lista se ignora con aviso
(`over: «str» no se puede fijar; se ignora.`).

`Creature` aplica `init` y `pp`. `Character` aplica además `ac`, `hp` y `speed`. `Monster` aplica `hp` (el promedio
de PG); su CA viaja siempre en `ac`, fuera de `over`.

## `monster.ts`: el bloque de estadísticas

### `MonsterPayload`

Además de lo común:

| Clave | Significado |
| --- | --- |
| `name`, `size`, `type`, `tag` | Nombre, tamaño (`SIZES`), tipo (`CREATURE_TYPES` o texto homebrew) y etiqueta entre paréntesis («Elfo») |
| `size_alt` | Segundo tamaño posible: «Medium or Small» |
| `swarm` | Enjambre: el tamaño de cada criatura que lo forma. `size` es el del enjambre («Medium Swarm of Tiny Beasts») |
| `align` | Alineamiento; si falta, `U` (sin alineamiento) |
| `cr` | Valor de desafío: `"1/4"`, `"5"` |
| `xp` | PX fijados, solo si no son los del VD: los VD 0 que no atacan dan 0 PX en vez de 10 |
| `ac`, `ac_note` | La CA y su nota («armadura natural»). La CA de un monstruo no se deduce: viaja |
| `hd` | Cantidad de dados de golpe; el dado sale del tamaño |
| `speed`, `senses` | Metros, de a medio metro (5 ft = 1,5 m), por tipo de movimiento (`walk`, `burrow`, `climb`, `fly`, `swim`) y por sentido (`blindsight`, `darkvision`, `tremorsense`, `truesight`) |
| `hover` | Con vuelo, puede quedarse suspendido: «Fly 90 ft. (hover)» |
| `speed_text` | La línea de velocidad como texto, cuando los números no alcanzan: formas («40 ft. (bear form only)») o «Climb or Fly 20 ft.». Reemplaza la línea calculada; `speed` sigue con los números |
| `sense_notes` | Nota de un sentido, entre paréntesis después de la distancia: `{ "darkvision": "unimpeded by magical Darkness" }` |
| `res`, `imm`, `vuln` | Ids de `DAMAGE_TYPES` (se traducen) o texto libre |
| `cond_imm` | Ids de `CONDITIONS` (se traducen) o texto libre |
| `langs`, `gear` | Idiomas y equipo que lleva: texto libre |
| `lair` | Tiene guarida: el bloque suma los PX en la guarida, que son los del VD siguiente |
| `traits`, `bonus`, `reactions`, `legendary` | `{ name, desc? }`. `bonus` son las acciones adicionales |
| `actions` | `ActionPayload[]` (ver abajo) |
| `desc` | Descripción |

### Acciones

Una `ActionPayload` es de tres tipos según lo que traiga:

- **Ataque** (con `dice`): bonificador = modificador + proficiency bonus, o `hit` si viene. La ability es `ability`, o
  DEX a distancia (`kind: "ranged"`) y STR cuerpo a cuerpo y en las armas arrojadizas (`kind: "both"`). El daño es el
  promedio de los dados más el modificador.
  - `reach`: metros (por defecto 1,5) o un texto que se muestra tal cual.
  - `range`: `[normal, largo]` en metros (por defecto 24/96), o un número solo para un alcance sin largo
    («range 120 ft.»).
  - `plus`: daños extra, sin modificador: «… Piercing damage plus 21 (6d6) Poison damage.».
  - `desc`: lo que sigue al daño. Si empieza con coma, sigue la misma oración («, and the target has the Prone
    condition.»); si no, va después de un punto.
- **Salvación** (con `save`): la CD es `save.dc`, o `8 + proficiency bonus + modificador de save.from` (por defecto, la
  ability más alta). El daño no suma modificador; `half: true` agrega «Éxito: mitad de daño.».
- **Texto** (sin ninguno): se muestra el `desc` (Multiataque, lanzamiento de conjuros).

```text
Tirada de salvación de Destreza: CD 14, cono de 9 m. Fallo: 21 (6d6) de daño de fuego. Éxito: mitad de daño.
Melee or Ranged Attack Roll: +7, reach 5 ft. or range 20/60 ft. Hit: 11 (2d6 + 4) Piercing damage.
```

Lo que viaja como texto (los `desc`, los rasgos) es la prosa de la SRD en inglés. Sin traducción se muestra así en
los tres idiomas: en español, el Tentáculo del Aboleth diría «Ataque cuerpo a cuerpo: +9, alcance 4,5 m. Impacto:
12 (2d6 + 5) de daño contundente. If the target is a Large…». Con `applyMonsterTexts` y los `texts` del seed (abajo),
la prosa sale en el idioma de la página.

### Reglas

| Getter o método | Regla |
| --- | --- |
| `proficiencyBonus`, `xp` | De `CHALLENGE_RATINGS[cr]` |
| `saveProficiencies` | Solo las del payload (`saves`) |
| `hitDie` | `SIZES[size].hitDie` (Diminuto d4 … Gargantuesco d20) |
| `hp` | `{ average, formula }`: `max(1, promedio(hd × dado) + hd × mod(CON))` o `over.hp`; fórmula «10d10 + 30» |
| `saveDc(save)` | La fijada o la calculada |
| `resolveAction(a, locale, unit?)` | El texto de una acción en el idioma, con los marcadores de distancia escritos |
| `typeName(locale)` | El tipo en el idioma, o el texto homebrew |

### `toStatBlock(locale)`

Devuelve `MonsterStatBlock`, todo string:

| Campo | Ejemplo (inglés salvo que se diga) |
| --- | --- |
| `name`, `line` | «Large Aberration, Lawful Evil»; «Medium or Small Humanoid (Wizard), Neutral»; «Large Swarm of Tiny Beasts, Unaligned». En español y portugués, el tipo primero: «Aberración grande, legal malvada», «Enjambre grande de bestias diminutas, sin alineamiento» |
| `ac`, `hp`, `initiative` | «17», «150 (20d10 + 40)», «+7 (17)» |
| `speed` | «10 ft., Swim 40 ft.» («3 m, nadar 12 m»); «10 ft., Fly 90 ft. (hover)»; o `speed_text` tal cual |
| `abilities` | Puntuación, modificador y saving throw de cada una: `{ score: 18, mod: "+4", save: "+8" }` |
| `skills` | «History +12, Perception +10» |
| `senses` | Siempre con la percepción pasiva, separada con «; »: «Darkvision 120 ft. (unimpeded by magical Darkness); Passive Perception 18» |
| `languages` | La lista, o «None» («Ninguno», «Nenhum») si no hay |
| `resistances`, `vulnerabilities` | Los tipos de daño traducidos, o el texto libre |
| `immunities` | Daño «; » condiciones: «veneno, trueno; cansancio, agarrado, paralizado…» |
| `gear` | «Leather Armor, Shortbow» |
| `cr` | «10 (XP 5,900, or 7,200 in lair; PB +4)», con el separador de miles de `formatNumber` |
| `traits`, `actions`, `bonus`, `reactions`, `legendary` | `{ name, text }` |
| `description` | La descripción, si hay |

- La línea: en inglés, el orden y las mayúsculas de la SRD. En español y portugués el tipo va primero, con
  mayúscula, y el tamaño, el subtipo y el alineamiento, en minúscula; el tamaño y el alineamiento concuerdan en género
  con el tipo (`CREATURE_TYPES[t].gender`, `SIZES[s].feminine`, `ALIGNMENTS[a].feminine`): «Aberración grande, legal
  malvada», «Fada média, neutra». Un enjambre es masculino y sus criaturas concuerdan en plural con su tipo
  («Enjambre mediano de muertos vivientes diminutos»); un tipo fuera de tabla va en masculino. La parte sin el
  alineamiento la arma `creatureKind({ type, size, sizeAlt, tag, swarm }, locale)`, que devuelve `{ text, gender }`
  y que la web usa también en la frase de cada fila del Bestiario.
- Los tipos de daño van con mayúscula en inglés y en minúscula en español y portugués. En portugués los que son
  sustantivos llevan «de» («dano de fogo», pero «dano contundente»).
- Los negativos llevan el signo menos tipográfico (`−4`, no `-4`), como la SRD: en el ataque, la iniciativa, los
  modificadores, las saving throws, las skills y el BC.
- Las listas de daño y de condiciones salen en el orden en que vienen, que en la SRD es el alfabético inglés. No se
  reordenan por idioma.
- **Unidad de distancia:** `toStatBlock(locale, { unit: "m" | "ft" })`. Lo calculado (velocidades, sentidos, alcances)
  usa `formatDistance`; la prosa (rasgos, acciones, `reach` de texto, idiomas, `speed_text`, notas de sentidos, listas
  de texto libre y descripción) pasa por `renderDistances`, que escribe los marcadores `⟦18⟧` del payload
  ([`format.ts`](./rules-data.md#formatts)). En español con pies sale «60 pies»; en inglés con metros, «18 meters» o
  «18-meter Cone».

### Traducciones: `applyMonsterTexts`

`applyMonsterTexts(payload, texts?)` (`monster-texts.ts`) pone una traducción (`MonsterTexts`) encima del payload,
campo por campo, y devuelve un payload nuevo sin tocar el original. Lo que falta o no encaja queda en inglés:

- un texto reemplaza solo si el original existe y la traducción es un string no vacío;
- una lista (`langs`, `gear`, rasgos, acciones…) solo si tiene el mismo largo; `null` en `res`/`imm`/`vuln`/`cond_imm`
  deja el id, que ya se traduce solo;
- en rasgos y acciones cambia `name`, y `desc` y `reach` solo donde el original es texto;
- `sense_notes`, solo de los sentidos que el payload tiene; un tipo equivocado se ignora.

```ts
const es = Monster.fromPayload(applyMonsterTexts(row.payload, { ...row.texts.es, name: row.names.es }));
es.toStatBlock("es", { unit: "ft" });
```

Las traducciones de la SRD están en la columna `texts` de `monsters` ([Base de datos](../database.md)); cómo se
generan y validan, en la sección «Traducciones de los monstruos» de `apps/api/scripts/srd/README.md`.

## Por qué así

### Una clase base común

- **Por qué:** las reglas de abilities, skills, saving throws, iniciativa y percepción pasiva son las mismas para un
  personaje y un monstruo. Lo único que cambia es de dónde sale el proficiency bonus.
- **Qué se descartó:** dos implementaciones separadas.
- **Consecuencia o costo:** `readBase` y `basePayload` tienen que servir a los dos payloads. Un cambio ahí cambia los
  dos esquemas.

### `over` en vez de números en el payload

- **Por qué:** todo lo calculable se calcula, pero a veces el cálculo normal no alcanza (un anillo de protección, una
  dote). `over` lo deja explícito como excepción (`af32160`).
- **Qué se descartó:** que el payload traiga la CA o los PG siempre. El modelo podría equivocarse al sumar, y un
  cambio de reglas no se propagaría a las fichas guardadas.
- **Consecuencia o costo:** `fromSheetValues` no lee `over` de la hoja ([Personajes](./rules-character.md#fromsheetvalues)):
  lo fijado se pierde al guardar desde la hoja.

### La CA del monstruo viaja

- **Por qué:** un monstruo tiene armadura natural; no hay de dónde deducir su CA.
- **Qué se descartó:** calcularla desde una armadura, como en los personajes.
- **Consecuencia o costo:** `over.ac` no hace nada en un monstruo.

### El bloque de estadísticas en el idioma pedido

- **Por qué:** el payload guarda ids y metros; el bloque se escribe al mostrarlo, con los textos fijos de la SRD en
  cada idioma (`TEXT`, `savingThrow`, `damagePhrase`).
- **Qué se descartó:** que el modelo escriba el bloque ya formateado.
- **Consecuencia o costo:** lo que viaja como texto libre (nombre, rasgos, idiomas, equipo, `reach` de texto, `desc`,
  `speed_text`, `sense_notes`) se muestra tal cual, sin traducir. Los daños y las condiciones se guardan por id
  justamente para que sí se traduzcan.

### Los monstruos de la SRD se reconstruyen, no se copian

- **Por qué:** el payload guarda decisiones (saving throws con proficiency, dados, tipo de daño) y el motor calcula
  el resto. Si el seed copiara los números impresos, un bloque podría decir una cosa y el motor otra.
- **Qué se descartó:** guardar el bloque impreso como texto, o los números calculados junto con las decisiones.
- **Consecuencia o costo:** `build_monster_seed.py` deduce las decisiones desde lo impreso y un test con el PDF
  (`srd-monsters.test.ts`, con `SRD_MONSTERS`) comprueba que el motor vuelva a dar los 330 bloques en inglés. Para que
  cierre, el motor reproduce la tipografía de la SRD (el signo «−», «; Passive Perception», el orden de los sentidos)
  y el payload ganó campos que solo existen por la SRD (`xp`, `speed_text`, `sense_notes`, `swarm`, `size_alt`). Lo
  que el motor no reproduce queda como texto (sección «Monstruos» de `apps/api/scripts/srd/README.md`).

## Estado

- El **Bestiario** de la web arma la ficha de cada criatura en el servidor con
  `Monster.fromPayload(applyMonsterTexts(…)).toStatBlock(locale)` (`monsterStatBlock` en `apps/web/lib/bestiary.ts`),
  con el payload que devuelve `/bestiario/{id}`: en la página de la criatura y en el Route Handler que le da la ficha
  a una fila del listado ([Páginas y rutas](../web/pages.md#bestiario-applangbestiary)).
- La API guarda los 330 monstruos de la SRD 5.2.1 y las 2 criaturas de «Compendios» (la Farolera y el Cenizo, en
  `seeds/monsters-compendios.json`) en la tabla `monsters` ([Base de datos](../database.md)), con los payloads
  validados contra `monster.schema.json` (`build_monster_seed.py` y `tests/test_monsters.py`), y sus nombres y prosa
  en español y portugués (`names` y `texts`). Los lee `/bestiario` ([Catálogo](../api/catalog.md#el-bestiario)).
- En los tests, `Monster` se ejercita en `rules.test.ts`, `i18n.test.ts` y `srd-monsters.test.ts` (el seed entero,
  y el PDF con `SRD_MONSTERS`), y en el e2e del Bestiario (`apps/web/e2e/bestiary.spec.ts`).

## Qué se hizo

- `9966aac`: identificadores en inglés y multiclase; desde ahí la base común vive en `creature.ts` y los monstruos en
  `monster.ts`.
- `af32160`: payload v1 con `over`, `hit` en ataques, `dc` en acciones con salvación y `traits` como `{ name, desc? }`.
- `a273599`: bloque de estadísticas en español, inglés y portugués.
- `7264417`: tipos de criatura como tabla (`CREATURE_TYPES`).
- Los 330 monstruos de la SRD 5.2.1 (rama `feat/bestiary-srd`): los campos nuevos del payload, `CONDITIONS`, la
  tipografía de la SRD en el bloque, la tabla `monsters` y su seed.

## Trampas

- **Cambiar `OVERRIDE_KEYS`** cambia el esquema de los dos payloads: hay que regenerar
  ([JSON Schema](./rules-schema.md)).
- **Subir `PAYLOAD_VERSION`** sin migrar: los payloads guardados con `v: 1` dejan de validar contra el `const` del
  esquema.
- **Cambiar `SPEEDS` o `SENSES`**: `schema.ts` los usa para las claves de `speed` y `senses`, y `Character` usa
  `SENSES.darkvision` en los rasgos de especie de la hoja. Su orden es el de la línea del bloque (el de la SRD:
  `walk`, `burrow`, `climb`, `fly`, `swim`; los sentidos en alfabético inglés): reordenarlos rompe la comparación con
  el PDF.
- **Cambiar un texto del bloque en inglés** (`TEXT`, `resolveAction`) sin correr el test con `SRD_MONSTERS`: el test
  de siempre solo fija unos pocos monstruos, y `build_monster_seed.py` replica `resolveAction` en Python (`render()`)
  para decidir qué acciones se estructuran. Si cambia uno, hay que cambiar el otro y regenerar el seed.
- Los tests `stat block with computed attacks`, `monster save actions…` y los tres de `i18n: monster stat block`
  fijan los textos exactos del bloque.

## Archivos

| Archivo | Rol |
| --- | --- |
| `packages/rules/src/creature.ts` | `Creature`, `CreaturePayload`, `PAYLOAD_VERSION`, `OVERRIDE_KEYS` |
| `packages/rules/src/monster.ts` | `Monster`, `MonsterPayload`, `MonsterStatBlock`, `SPEEDS`, `SENSES` |
| `packages/rules/src/tables.ts` | `CREATURE_TYPES`, `CHALLENGE_RATINGS`, `DAMAGE_TYPES`, `CONDITIONS` ([Datos](./rules-data.md)) |
| `packages/rules/src/srd-monsters.test.ts` | El seed entero y, con `SRD_MONSTERS`, la comparación con el PDF |
| `apps/api/schemas/monster.schema.json` | Esquema generado; la API valida con él el seed de monstruos |
| `apps/api/seeds/monsters.json` | Los 330 payloads de la SRD con sus ids fijos |
| `apps/api/scripts/srd/build_monster_seed.py`, `parse_monsters_en.py` | El pipeline PDF → seed |
