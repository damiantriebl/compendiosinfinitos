# Conjuros, dotes, herbolario, Forja y monstruos de la SRD

Arman `seeds/spells.json`, `seeds/feats.json`, `seeds/herbs.json`, `seeds/forge.json` y `seeds/monsters.json` desde
los PDF oficiales de Wizards of the Coast, publicados bajo CC-BY-4.0. La atribución está en el pie de la web.

- SRD 5.2.1 en inglés: https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf
- SRD 5.1 en español, solo para los nombres oficiales: https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_ES.pdf

```sh
pdftotext -enc UTF-8 SRD_CC_v5.2.1.pdf en.txt
python parse_spells_en.py en.txt en_spells.json        # 338 conjuros con stats, texto y clases
pdftotext -enc UTF-8 SRD_CC_v5.1_ES.pdf es.txt
python parse_spell_names_es.py es.txt es_names.json    # para revisar spell_names.tsv
python build_spell_seed.py en_spells.json spell_names.tsv spell_texts_es.json ../../seeds/spells.json
pnpm --filter @repo/api db:seed
```

## `spell_names.tsv`

Tiene una fila por conjuro: inglés, español y portugués.

- **Español:** el nombre oficial de la SRD 5.1 cuando el conjuro existe ahí (317 de 338). Los 21 conjuros nuevos de
  2024 llevan una traducción propia.
- **Portugués:** traducción propia, porque no hay una SRD oficial en portugués.
- **Los conjuros que ya estaban en el seed:** conservan su id y su nombre (la traducción 2024 que eligió el proyecto),
  porque los personajes guardados apuntan a esos ids.

## `spell_texts_es.json`

La traducción al español de los textos de los 338 conjuros. La clave es el nombre en inglés, y cada entrada trae los
campos que el inglés tiene:

- `description`;
- `higher_levels`;
- `material_text`;
- `casting_time` y `duration`, solo donde el patrón de `short()` no alcanza: los 8 tiempos de lanzamiento largos
  («1 reacción, que hacés cuando…») y una duración.

Si una entrada falta, el script conserva lo que ya tenía el seed.

Criterios de la traducción:

- Voseo, como el resto del sitio.
- Los términos de `docs/glossary.md` («puntos de golpe», «tirada de salvación», «acción adicional», «acción de
  Magia», «asalto», «criatura voluntaria», «el DM»).
- Pies a metros (5 pies = 1,5 m), libras a kilos y monedas en po/pp/pc.
- Los nombres de otros conjuros, como en `spell_names.tsv`.
- Párrafos: los mismos que el inglés, separados por una línea en blanco.
- Dados: exactamente los mismos que el inglés.

**Telekinesis:** el PDF de la SRD 5.2.1 corta la descripción a mitad de frase («such as manipulating a simple tool,»).
El español la completa como el texto de Mage Hand, de la misma SRD. El inglés queda como viene en el PDF.

## Qué queda en inglés

La API cae al inglés para lo que no tiene traducción. El español está completo. En portugués falta:

- Las descripciones, salvo las de los 23 conjuros originales, que tienen un resumen.
- El texto de «a niveles superiores».
- Los componentes materiales.
- Los 8 tiempos de lanzamiento largos y una duración.

En los dos idiomas, el tiempo de lanzamiento, el alcance (en metros: 5 pies = 1,5 m) y la duración se traducen por
patrones.

## Dotes

```sh
python build_feat_seed.py en.txt ../../seeds/feats.json   # usa el mismo en.txt de arriba
pnpm --filter @repo/api db:seed
```

- Las 17 dotes de la SRD 5.2.1 ya estaban en el seed, con resúmenes. El script reemplaza solo el inglés: la descripción
  completa (un párrafo por beneficio) y el requisito.
- Conserva los ids, los nombres y los textos en español y portugués. Esas descripciones siguen siendo resúmenes.
- Verifica que estén las 17 y que la categoría, el requisito y «Repeatable» coincidan con el seed. Si la SRD cambia,
  falla en lugar de escribir algo a medias.

## Herbolario

```sh
python build_herb_seed.py en.txt herb_names.tsv herb_texts.json ../../seeds/herbs.json   # el mismo en.txt
python build_herb_seed.py en.txt herb_names.tsv - -                                       # solo muestra el inglés
pnpm --filter @repo/api db:seed
```

Son 40 entradas (`docs/specs/herbarium.md`):

- **Venenos:** los 14 de muestra de Gameplay Toolbox › Poison, más el veneno básico del equipo («Poison, Basic» en el
  PDF; en el seed, «Basic Poison», como dice su propio texto). El PDF no dice de qué tipo es el veneno básico: queda
  como `injury`, porque se aplica a un arma.
- **Pociones:** la antitoxina del equipo y los objetos mágicos de categoría *Potion*. Los tres aceites (afilado,
  etereidad, resbaladizo) van como ungüentos (`ointment`). Las pociones de curación y de fuerza de gigante son una
  sola entrada, con sus variantes en la descripción.
- **`herb_names.tsv`:** fija el id, la categoría, el precio, el tipo de veneno, la rareza y los nombres. **Los ids no
  cambian**: los personajes los guardan en el equipo (`{"herb": 3}`). El español es el nombre oficial de la SRD 5.1
  cuando la entrada existe ahí; si no (el elixir de salud, la picadura de araña, el veneno básico y las pociones de
  invulnerabilidad, longevidad y vitalidad), una traducción propia. El portugués es traducción propia.
- **`herb_texts.json`:** las descripciones en español y portugués, completas, con los mismos criterios que los
  conjuros (voseo, glosario, metros, mismos párrafos y dados). Las tablas del PDF (fuerza de gigante, curación,
  resistencia) salen desordenadas del `pdftotext`: el script las escribe a mano, una fila por párrafo.
- **Lo que revisa el script:** que estén las 40; que el precio, el tipo y la rareza del TSV coincidan con el PDF; que
  cada traducción tenga los mismos párrafos, dados y CD que el inglés, sin palabras en inglés ni pies; y que ningún
  nombre tenga `,`, `;` ni saltos de línea, porque el equipo de la hoja se separa con esos. Si algo no cierra, no
  escribe.

## Forja

Desde `apps/api`, con `uv run`, porque el script valida con los modelos de la API (`catalog/models.py`):

```sh
uv run python scripts/srd/build_forge_seed.py --dump gear > gear.en.json   # el inglés de un lote, para traducir
uv run python scripts/srd/build_forge_seed.py --check gear                 # valida forge_texts/gear.json
uv run python scripts/srd/build_forge_seed.py --en-only                    # seeds/forge.json provisorio, solo en inglés
uv run python scripts/srd/build_forge_seed.py                              # valida todo y escribe seeds/forge.json
pnpm --filter @repo/api db:seed
```

`--en-text` cambia la ruta de `en.txt` (por defecto, `C:/tmp/srd/en.txt`). Son 517 entradas (`docs/specs/forge.md`):

| Pestaña (`category`) | Secciones | Ids |
| --- | --- | --- |
| Armas (`weapon`) | 10 `simple_melee`, 4 `simple_ranged`, 18 `martial_melee`, 6 `martial_ranged` | 1001–1038, en el orden de la tabla Weapons |
| Armaduras (`armor`) | 3 `light`, 5 `medium`, 4 `heavy`, 1 `shield` | 2001–2013, en el orden de la tabla Armor |
| Objetos mágicos (`magic`) | 234, sin pociones | 3001+, de `forge_magic.py` |
| Baratijas (`trinket`) | 100 `trinket` | 4001–4100: 4000 más la tirada del d100 (el 00 es 4100) |
| Objetos no mágicos (`gear`) | 65 `adventuring_gear`, 5 `ammunition`, 4 `focus`, 7 `pack`, 25 `tool`, 8 `mount`, 11 `vehicle`, 7 `ship` | 5001+, ver abajo |

**Los ids no cambian nunca:** los personajes los guardan (`{"forge": 1019}`). Una entrada nueva toma un id libre al
final de su bloque; ninguna se renumera.

### `forge_equipment.tsv`

Una fila por entrada que no es mágica. Las columnas:

- `id`, `lot` (el lote de traducción), `category`, `section` y `en` (el nombre en inglés, ya sin comas).
- `cost` y `weight`, escritos como en el PDF («1,500 GP», «1/4 lb.», «58½ lb.», «Varies», «—»). El script los pasa a
  `cost_cp` (1 po = 100 pc) y `weight_lb`; «Varies» y «—» quedan en null.
- `srd`: el nombre en el PDF cuando no es el de `en` («Bottle, Glass»). En las baratijas, la frase de la tabla, que es
  su descripción.
- `data`: lo que la tabla del PDF dice de la entrada, con sus columnas separadas por ` | `.
  - En las armas, «daño | propiedades | dominio»: `1d8 Piercing | Ammunition (Range 80/320; Bolt), Loading, Two-Handed | Slow`.
  - En las armaduras, «CA | Fuerza | sigilo»: `16 | Str 13 | Disadvantage`.
  - En las monturas, la capacidad de carga.
  - En los barcos, «velocidad | tripulación | pasajeros | carga | CA | PG | umbral de daño».
- `rules_id`: la clave de `WEAPONS` o `ARMOR` (`packages/rules/src/tables.ts`), solo si la entrada está ahí (columna «en
  `WEAPONS`/`ARMOR`» del glosario). El escudo no lleva.

Las tablas salen desordenadas de `pdftotext`: el TSV las escribe a mano y el script las compara, columna por columna,
con los bloques del PDF (nombres, daño, propiedades, dominio, CA, Fuerza, sigilo, peso y precio). Las 34 primeras
baratijas salen numeradas; las otras 66, pegadas en dos bloques, y se comparan enteras.

**Los ids de los objetos no mágicos** dejan huecos para sumar después:

| Sección | Ids | Orden |
| --- | --- | --- |
| `adventuring_gear` | 5001–5065 | El de la tabla Adventuring Gear (alfabético, con el nombre del PDF) |
| `ammunition` | 5201–5205 | El de la tabla Ammunition |
| `focus` | 5251–5254 | El de la tabla Adventuring Gear |
| `pack` | 5301–5307 | El de la tabla Adventuring Gear |
| `tool` | 5401–5425 | El del PDF: los 17 de artesano y los 8 de «Other Tools» |
| `mount` | 5601–5608 | El de la tabla Mounts and Other Animals |
| `vehicle` | 5701–5711 | El de la tabla Tack, Harness, and Drawn Vehicles; la barda (Barding) al final |
| `ship` | 5801–5807 | El de la tabla Airborne and Waterborne Vehicles |

Decisiones:

- **Nombres sin coma:** «Bottle, Glass» → Glass Bottle; «Case, Crossbow Bolt» → Crossbow Bolt Case; «Case, Map or
  Scroll» → Map or Scroll Case; «Clothes, Fine» → Fine Clothes; «Clothes, Traveler's» → Traveler's Clothes;
  «Lantern, Bullseye» → Bullseye Lantern; «Lantern, Hooded» → Hooded Lantern; «Pot, Iron» → Iron Pot; «Ram,
  Portable» → Portable Ram; «Spikes, Iron» → Iron Spikes; «Bullets, Firearm» → Firearm Bullets; «Bullets, Sling» →
  Sling Bullets; «Horse, Draft» → Draft Horse; «Horse, Riding» → Riding Horse. Son los nombres que la propia SRD usa
  en sus textos. «Feed per day» y «Stabling per day» quedan como Feed (per day) y Stabling (per day).
- **Afuera:** Antitoxin, Basic Poison y Potion of Healing están en el herbolario; Spell Scroll va en los mágicos.
- **Munición:** una entrada por tipo, con el precio y el peso del lote. La descripción dice la cantidad y el estuche.
- **Focos:** Arcane Focus, Druidic Focus y Holy Symbol son una tarjeta cada uno, con sus variantes en una tabla
  Markdown (escrita a mano en `FOCUS_VARIANTS` y comparada con el PDF). Component Pouch también va en `focus`.
- **Herramientas:** la descripción tiene «Ability», «Utilize», «Craft» y «Variants», un párrafo cada uno; el peso va
  en `weight_lb`. Gaming Set y Musical Instrument son una tarjeta cada una, con sus variantes en «Variants».
- **Monturas:** una tabla Markdown con tamaño, CA, PG y velocidad (de su bloque en Monsters) y capacidad de carga.
- **Arreos y vehículos:** las tres sillas de montar van separadas (tienen precio y regla propios), con su frase de
  «Saddles». Los vehículos de tiro llevan la regla de carga de «Mounts and Cargo». La barda (Barding) es una entrada
  con precio y peso variables. La comida y el establo por día no tienen descripción.
- **Barcos:** una tabla Markdown con sus datos y las notas de «Speed» y «Crew» que les tocan. El bote de remos pesa
  100 lb., como dice el texto.
- **Baratijas:** un nombre corto propio en inglés (de 2 a 5 palabras, sin `,` ni `;`), y la frase de la SRD como
  descripción.
- **Errores de `pdftotext`** que se corrigen en los textos: «11/2 pints» (1½), «10-footsquare» y «15foot».
- **Las armas y armaduras no tienen descripción:** sus datos van en `stats`.

### Mágicos

`forge_magic.py` (`magic_entries(en_text)`), `forge_magic.tsv` y `forge_magic_tables.py` dan los 234 objetos mágicos
con sus ids, lotes, rareza y sintonización. Si `forge_magic` no está o falla, `--dump`, `--check` y `--en-only` siguen
sin mágicos y lo avisan; el seed completo no se escribe.

### `forge_texts/<lote>.json`

Los textos en español y portugués, un archivo por lote: `weapons-armor-tools` (armas, armaduras y herramientas),
`gear` (el resto de los objetos no mágicos), `trinkets` y `magic-1` a `magic-5`. La clave es el id:

```json
{ "1019": { "_en": "Greatsword", "names": { "es": "Espadón", "pt": "Espada Grande" }, "descriptions": null } }
```

- `descriptions`, `base_item` y `attunement_by` llevan `{ "es", "pt" }` cuando el inglés tiene texto, y null cuando
  no. Las dos últimas pueden faltar fuera de los mágicos.
- Párrafos separados por una línea en blanco; las tablas en Markdown, con las mismas filas.
- Mismos criterios que los conjuros: voseo, `docs/glossary.md`, metros y kg, po/pp/pc.

**Lo que revisa `--check`** (y el modo completo, para todos los lotes):

- Que estén todos los ids del lote, sin sobrantes, y que `_en` coincida con el nombre en inglés (atrapa ids corridos).
- Nombres en es y pt: no vacíos, sin `,`, `;` ni saltos de línea, sin repetidos dentro de la Forja (contra los lotes
  que ya estén) y distintos de los de `seeds/herbs.json`.
- Cada texto contra el inglés: los mismos párrafos, dados (`1d8`), CD, bonos `+N` y filas de tabla; sin `feet`,
  `foot`, `ft`, `lb`, `pound`, «pies» ni «libras»; sin palabras en inglés sueltas. El tuteo en español es un aviso.

**El seed:** cada fila lleva `id`, `category`, `section`, `names`, `descriptions`, `base_item`, `attunement_by`,
`cost_cp`, `weight_lb`, `rarity`, `attunement`, `stats` y `source` (`srd-5.2`), en ese orden y todas con las mismas
claves, porque `_upsert` toma las columnas de la primera. `stats` pasa por `validate_forge_stats` y la sección tiene
que ser de su categoría. Si algo falla, no escribe nada.

## Monstruos

Desde `apps/api`, con `uv run`, porque el script valida contra `schemas/monster.schema.json` (`payloads.py`):

```sh
uv run python scripts/srd/build_monster_seed.py            # escribe seeds/monsters.json
uv run python scripts/srd/build_monster_seed.py --report   # además, lo que quedó como texto y por qué
pnpm --filter @repo/api db:seed
```

`--en-text` cambia la ruta de `en.txt` (por defecto, `C:/tmp/srd/en.txt`). Son los 330 bloques de estadísticas de la
SRD 5.2.1: los 235 de «Monsters A–Z» y los 95 de «Animals».

- **`parse_monsters_en.py`** separa lo que imprime cada bloque (números, listas, rasgos y acciones con su texto) sin
  interpretar reglas. Corrige lo que `pdftotext` desordena: las tablas de atributos partidas, los guiones de corte de
  palabra, los párrafos de «Success:», «Failure:» y «Hit:» que quedan sueltos, y las listas de conjuros. También tres
  erratas de tipeo del PDF: el «Int 6 −2 2» del Young White Dragon, un «Con22» y el «(700 XP; …)» del Gold Dragon
  Wyrmling, con el orden al revés. Devuelve los guiones de las medidas que se pierden («5-footwide» → «5-foot-wide»,
  «15foot» → «15-foot»; `fix_distances`). Si un bloque no cierra, corta con el nombre del monstruo.
- **`build_monster_seed.py`** deduce las *decisiones* del payload desde lo impreso (`docs/packages/rules-monsters.md`):
  - saving throws, proficiency y expertise de skills a partir del bono (modificador + BC o + 2 × BC);
  - `over.init`, `over.hp` y `over.pp` solo cuando el cálculo no da lo impreso;
  - velocidades y sentidos en metros (5 ft = 1,5 m); las 5 velocidades con formas o con «Climb or Fly» van además
    como texto en `speed_text`;
  - resistencias, inmunidades y vulnerabilidades como ids de `DAMAGE_TYPES`, e inmunidades a condiciones como ids de
    `CONDITIONS`, para que se traduzcan;
  - `xp: 0` en los VD 0 que la SRD da con 0 PX, y `lair: true` en los que tienen PX en guarida;
  - al final, las distancias de la prosa como marcadores en metros con la forma inglesa (`mark_distances`): «30 feet»
    → `⟦9|feet⟧`, «60-foot» → `⟦18|foot⟧`, «120 ft» → `⟦36|ft⟧` (el punto queda afuera), «20/60 ft» → `⟦6/18|ft⟧`,
    «20+ feet» → `⟦6+|feet⟧`, «1 mile» → `⟦1500|mile⟧`. El motor los escribe en pies o en metros
    (`renderDistances`); en inglés y en pies vuelven a dar el texto del PDF. Las pulgadas («as narrow as 1 inch»)
    quedan como texto.
- **Acciones:** un ataque o una salvación se guarda estructurado (dados, tipo de daño, daño extra, alcance) solo si
  `render()`, que replica `resolveAction` en inglés, da el mismo texto que el PDF. Si no, queda `{ name, desc }` con
  el texto tal cual. Resultado: 505 estructuradas y 304 de texto (178 multiataques, 48 lanzamientos de conjuros, 44
  ataques con ventaja condicional, daño fijo como «Hit: 1» o «feet» en vez de «ft.», y 34 acciones de otro tipo).
- **`monster_names.tsv`:** `id` y `en`. Los ids van del 1 al 330 en el orden del PDF (Aboleth = 1, Lich = 130,
  Tarrasque = 204, Wolf = 330) y **no cambian nunca**: un monstruo nuevo toma el siguiente libre. Si la SRD trae un
  monstruo que el TSV no tiene, o al revés, el script corta. Los nombres traducidos viven en los lotes (abajo).
- **Ids reservados:** las criaturas propias del sitio (`seeds/monsters-compendios.json`, escrito a mano: la Farolera
  = 331 y el Cenizo = 332) usan ids que el TSV no puede tomar. `check_reserved_ids` corta el script si algún id de
  `monster_names.tsv` está en ese archivo; un monstruo nuevo de la SRD toma el siguiente id libre después de esos.
- **Al final**, `build_monster_seed.py` aplica los lotes de traducción (`merge_texts`): volver a armar el seed desde
  el PDF no borra las traducciones.
- **Erratas de la SRD** (`ERRATA`): cinco bloques donde lo impreso no cierra con los números del mismo bloque. El seed
  guarda lo que sí cierra:

  | Monstruo | Impreso | Lo que cierra |
  | --- | --- | --- |
  | Archmage | VD 12 (PX 8.000) | 8.400 PX, los del VD 12 |
  | Gray Ooze | Iniciativa −2 (13) | Con −2, el puntaje es 8 |
  | Invisible Stalker | Iniciativa +7 (22) | Con +7, el puntaje es 17 |
  | Shambling Mound | Stealth +3 | Con DEX 8 y BC +3, la proficiency da +2 |
  | Giant Frog | Stealth +4 | Con DEX 13 y BC +2, la proficiency da +3 |

**La comprobación completa** compara el bloque entero en inglés que arma el motor (`Monster.toStatBlock("en")`) con lo
impreso, monstruo por monstruo. Corre solo si se le pasa el JSON crudo:

```sh
python -X utf8 scripts/srd/parse_monsters_en.py C:/tmp/srd/en.txt C:/tmp/srd/monsters_en.json
SRD_MONSTERS=C:/tmp/srd/monsters_en.json pnpm --filter @repo/rules exec vitest run src/srd-monsters.test.ts
```

Saltea las erratas de arriba y la línea de VD del Gold Dragon Wyrmling (la del «(700 XP; …)» al revés). Sin
`SRD_MONSTERS`, el mismo archivo comprueba el seed: 330 filas con ids únicos, que todos se lean sin avisos y armen su
bloque en los tres idiomas, los textos exactos de algunos (Aboleth, Air Elemental, Mage, Werewolf, Barbed Devil,
Assassin, Gladiator, un enjambre) y los 330 traducidos al español y al portugués: sin avisos, sin «feet» ni
marcadores sin escribir, y con la unidad elegible.

### Traducciones de los monstruos

Los nombres y la prosa de los 330 (rasgos, acciones, `reach` de texto, idiomas, equipo, notas) en español y
portugués. Viven en 11 lotes versionados, `monster_texts/monsters-01.json` … `monsters-11.json`, con rangos de ids
fijos (`LOTS` en `monster_texts.py`), y se vuelcan en `seeds/monsters.json` como `names.es`/`names.pt` y `texts`. El
diseño está en `docs/superpowers/specs/2026-12-16-monster-translations-design.md`.

```sh
uv run python scripts/srd/monster_texts.py --dump monsters-01    # el inglés del lote, para el traductor
uv run python scripts/srd/monster_texts.py --check monsters-01   # valida un lote; sin nombre, todos los que hay
uv run python scripts/srd/monster_texts.py --write               # valida todos y vuelca names y texts en el seed
python -X utf8 scripts/srd/parse_monster_names_es.py C:/tmp/srd/es.txt C:/tmp/srd/es_monster_names.txt
```

- **Un lote** es `{ "<id>": { _en, _source_hash, names: {es, pt}, es: {…}, pt: {…} } }`. `es` y `pt` tienen la forma
  de `MonsterTexts` (`packages/rules/src/monster-texts.ts`): los mismos campos y largos que el inglés que da
  `english_texts`, con `null` en las posiciones de `res`/`imm`/`vuln`/`cond_imm` que son ids. Un lote que falta no
  frena nada: sus monstruos quedan en inglés.
- **`_source_hash`** es el sha256 del inglés que vio el traductor. Si el inglés cambia, `--check` avisa «traducción
  vieja» y se carga igual: el script de sincronización (pendiente) es el que retraduce. Si además ya no encaja con el
  inglés nuevo (por ejemplo, un arreglo del parser separó una acción), también es un aviso y ese idioma se carga en
  inglés hasta que se actualice; con el hash al día, no encajar es un error. `test_the_seed_matches_the_lots` falla si
  se editó un lote y no se corrió `--write`.
- **`check_texts`** (importable, para validar también lo que devuelva un modelo) exige: la misma forma y los topes de
  `fromPayload`; los mismos marcadores de distancia sin la forma inglesa (`⟦18|foot⟧` → `⟦18⟧`; `mile` y el `+` se
  conservan) y ninguna distancia a mano; los mismos dados y números (con coma decimal; «1 inch» → «2,5 cm» no se
  cuenta); los mismos párrafos y la coma inicial; los nombres de conjuros de `seeds/spells.json`, de condiciones de
  `CONDITIONS` y de equipo de la Forja; y nada de inglés suelto («the», «damage», «Saving Throw»…). Los nombres, no
  vacíos, sin `;` y sin repetirse en el idioma.
- **Los términos** están en `docs/glossary.md` («Bloque de estadísticas (monstruos)»). Los nombres en español son los
  oficiales de la SRD 5.1 cuando el monstruo existe ahí (`parse_monster_names_es.py` los lista); la prosa es la de la
  2024, traducida.
