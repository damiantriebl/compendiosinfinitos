# Glosario: identificadores en inglés

Fuente única para nombrar cosas en el código. La regla general está en `AGENTS.md`: identificadores, archivos,
CSS y claves de datos en inglés; comentarios, JSDoc, commits y texto de interfaz en español.

Para términos de reglas se usan los de la SRD 2024 en inglés. Cuando un dato se **muestra** al usuario, la tabla
guarda un `id` en inglés y un `name` en los tres idiomas del sitio (es · en · pt, ver `docs/i18n.md`): el código y el
JSON usan el `id`, la interfaz muestra el `name` del idioma de la página. La normalización acepta el id o el nombre
en cualquiera de los tres idiomas.

## Paquetes y carpetas

| Antes | Ahora |
|---|---|
| `packages/hoja` · `@repo/hoja` | `packages/character-sheet` · `@repo/character-sheet` |
| `packages/reglas` · `@repo/reglas` | `packages/rules` · `@repo/rules` |
| `apps/api/hoja/campos.py` | `apps/api/character_sheet/fields.py` |
| `@repo/hoja/estilos.css` | `@repo/character-sheet/styles.css` |
| `apps/web/app/_compendio/` | `apps/web/app/_compendium/` |
| `apps/web/app/[tomo]/` | `apps/web/app/[tome]/` |

Las **rutas públicas** no cambian (son contenido): `/personajes` (antes `/civiles`), `/ingresar`, `/hoja`, `/hoja/primitivas`,
`/hoja/dev/*`, los slugs `/forja`, `/herbolario`… y el parámetro `?generar`.

## Reglas de rol (dominio)

| Español | Inglés | Notas |
|---|---|---|
| atributo | ability | `ABILITIES`, `Ability` |
| FUE DES CON INT SAB CAR | STR DEX CON INT WIS CHA | acrónimos en el JSON y en el código |
| puntuación | score | |
| modificador | modifier (`mod`) | |
| tirada de salvación | saving throw (`save`) | |
| pericia / habilidad | skill | `SKILLS`, `Skill` |
| competencia | proficiency (`prof`) | |
| maestría (competencia doble) | expertise (`exp`) | |
| dominio (de arma) | weapon mastery (`mastery`) | No es «maestría»: esa es expertise |
| bonificador de competencia | proficiency bonus | |
| clase de armadura (CA) | armor class (`ac`) | |
| puntos de golpe (PG) | hit points (`hp`) | |
| dados de golpe (DG) | hit dice (`hd`) | |
| dado de golpe (de una clase) | hit die (`hitDie`; `hd` en una entrada de `cls`) | d6, d8, d10 o d12: `HIT_DICE` |
| subclase | subclass (`sub`) | `SUBCLASSES`: las 12 de la SRD 5.2; fuera de tabla, texto (homebrew) |
| trasfondo | background (`bg`) | `BACKGROUNDS`: los 4 de la SRD 5.2; fuera de tabla, texto (homebrew) |
| clase propia / homebrew | homebrew class (`HomebrewClass`) | fuera de tabla: viaja por su nombre; con `hd`, `saves`, `cast` en `cls` |
| iniciativa | initiative | |
| percepción pasiva | passive perception | |
| velocidad | speed | |
| tamaño | size | |
| especie | species | |
| trasfondo | background | |
| clase | class (`classId` como identificador; `class` es palabra reservada) | |
| subclase | subclass | |
| nivel | level | |
| alineamiento | alignment | |
| dote | feat | |
| rasgo | trait / feature | rasgo de clase = class feature |
| aptitud mágica | spellcasting ability | |
| CD de salvación de conjuros | spell save DC | |
| truco / conjuro | cantrip / spell | |
| espacio de conjuro | spell slot | |
| sintonización | attunement | |
| inspiración heroica | heroic inspiration | |
| valor de desafío (VD) | challenge rating (`cr`) | |
| PX | XP | |
| bestiario | bestiary | |
| criatura / monstruo | creature / monster | `Beast` NO: es un tipo de criatura |
| personaje (el generado, de cualquier clase) | character | El tomo, el generador y el payload (`Character`, `CharacterPayload`) |
| civil | civilian | Solo la clase de quien no tiene clase de aventurero (`cls: "civilian"`) |
| oficio | profession | |
| arma / armadura / escudo | weapon / armor / shield | |
| tipo de daño | damage type | |
| dado(s) | die / dice | |
| tirar | roll | |

### Acrónimos de pericias (skills)

| Acr. | Skill | Clave de hoja | Atributo |
|---|---|---|---|
| ATH | Athletics (Atletismo) | `athletics` | STR |
| ACR | Acrobatics (Acrobacias) | `acrobatics` | DEX |
| SLE | Sleight of Hand (Juego de manos) | `sleight_of_hand` | DEX |
| STE | Stealth (Sigilo) | `stealth` | DEX |
| ARC | Arcana (Conocimiento arcano) | `arcana` | INT |
| HIS | History (Historia) | `history` | INT |
| INV | Investigation (Investigación) | `investigation` | INT |
| NAT | Nature (Naturaleza) | `nature` | INT |
| REL | Religion (Religión) | `religion` | INT |
| MED | Medicine (Medicina) | `medicine` | WIS |
| PER | Perception (Percepción) | `perception` | WIS |
| INS | Insight (Perspicacia) | `insight` | WIS |
| SUR | Survival (Supervivencia) | `survival` | WIS |
| ANI | Animal Handling (Trato con animales) | `animal_handling` | WIS |
| DEC | Deception (Engaño) | `deception` | CHA |
| PRF | Performance (Interpretación) | `performance` | CHA |
| ITM | Intimidation (Intimidación) | `intimidation` | CHA |
| PRS | Persuasion (Persuasión) | `persuasion` | CHA |

`INT` queda reservado para Inteligencia, por eso Intimidation es `ITM`.

### Enumeraciones (id → texto que se muestra)

Tablas generadas desde `packages/rules/src/tables.ts` (y `monster.ts`): si cambian ahí, regenerar esta sección.
El portugués usa la terminología oficial de D&D en Brasil; el inglés, la SRD 5.2.

- **Categorías de arma:** `simple` · `martial`. **Tipos de armadura:** `light` · `medium` · `heavy`.
- **Monedas:** `cp` · `sp` · `ep` · `gp` · `pp` (cobre, plata, electro, oro, platino). En la hoja: es PC PP PE PO PPT,
  en CP SP EP GP PP, pt PC PP PE PO PL.
- **Distancias:** se guardan en metros; en inglés se muestran en pies (1,5 m = 5 ft). En la prosa de los monstruos
  van como marcadores (`⟦18⟧`, ver abajo) y el bloque se puede pedir en metros o en pies.

#### Atributos

Entre paréntesis, la abreviatura de cada idioma.

| id | es | en | pt |
|---|---|---|---|
| `STR` | Fuerza (FUE) | Strength (STR) | Força (FOR) |
| `DEX` | Destreza (DES) | Dexterity (DEX) | Destreza (DES) |
| `CON` | Constitución (CON) | Constitution (CON) | Constituição (CON) |
| `INT` | Inteligencia (INT) | Intelligence (INT) | Inteligência (INT) |
| `WIS` | Sabiduría (SAB) | Wisdom (WIS) | Sabedoria (SAB) |
| `CHA` | Carisma (CAR) | Charisma (CHA) | Carisma (CAR) |

#### Pericias

| acr. | es | en | pt |
|---|---|---|---|
| `ATH` | Atletismo | Athletics | Atletismo |
| `ACR` | Acrobacias | Acrobatics | Acrobacia |
| `SLE` | Juego de manos | Sleight of Hand | Prestidigitação |
| `STE` | Sigilo | Stealth | Furtividade |
| `ARC` | Conocimiento arcano | Arcana | Arcanismo |
| `HIS` | Historia | History | História |
| `INV` | Investigación | Investigation | Investigação |
| `NAT` | Naturaleza | Nature | Natureza |
| `REL` | Religión | Religion | Religião |
| `MED` | Medicina | Medicine | Medicina |
| `PER` | Percepción | Perception | Percepção |
| `INS` | Perspicacia | Insight | Intuição |
| `SUR` | Supervivencia | Survival | Sobrevivência |
| `ANI` | Trato con animales | Animal Handling | Lidar com Animais |
| `DEC` | Engaño | Deception | Enganação |
| `PRF` | Interpretación | Performance | Atuação |
| `ITM` | Intimidación | Intimidation | Intimidação |
| `PRS` | Persuasión | Persuasion | Persuasão |

#### Alineamientos

| id | es | en | pt |
|---|---|---|---|
| `LG` | Legal bueno | Lawful Good | Leal e Bom |
| `NG` | Neutral bueno | Neutral Good | Neutro e Bom |
| `CG` | Caótico bueno | Chaotic Good | Caótico e Bom |
| `LN` | Legal neutral | Lawful Neutral | Leal e Neutro |
| `N` | Neutral | Neutral | Neutro |
| `CN` | Caótico neutral | Chaotic Neutral | Caótico e Neutro |
| `LE` | Legal malvado | Lawful Evil | Leal e Mau |
| `NE` | Neutral malvado | Neutral Evil | Neutro e Mau |
| `CE` | Caótico malvado | Chaotic Evil | Caótico e Mau |
| `U` | Sin alineamiento | Unaligned | Sem tendência |

#### Tamaños

Entre paréntesis, la abreviatura que se escribe en la hoja.

| id | es | en | pt |
|---|---|---|---|
| `T` | Diminuto (D) | Tiny (T) | Miúdo (Mi) |
| `S` | Pequeño (P) | Small (S) | Pequeno (P) |
| `M` | Mediano (M) | Medium (M) | Médio (M) |
| `L` | Grande (G) | Large (L) | Grande (G) |
| `H` | Enorme (E) | Huge (H) | Enorme (E) |
| `G` | Gargantuesco (Ga) | Gargantuan (G) | Imenso (Im) |

#### Tipos de criatura

| id | es | en | pt |
|---|---|---|---|
| `aberration` | Aberración | Aberration | Aberração |
| `beast` | Bestia | Beast | Fera |
| `celestial` | Celestial | Celestial | Celestial |
| `construct` | Constructo | Construct | Constructo |
| `dragon` | Dragón | Dragon | Dragão |
| `elemental` | Elemental | Elemental | Elemental |
| `fey` | Feérico | Fey | Fada |
| `fiend` | Infernal | Fiend | Corruptor |
| `giant` | Gigante | Giant | Gigante |
| `humanoid` | Humanoide | Humanoid | Humanoide |
| `monstrosity` | Monstruosidad | Monstrosity | Monstruosidade |
| `ooze` | Cieno | Ooze | Limo |
| `plant` | Planta | Plant | Planta |
| `undead` | Muerto viviente | Undead | Morto-vivo |

#### Tipos de daño

| id | es | en | pt |
|---|---|---|---|
| `bludgeoning` | contundente | Bludgeoning | contundente |
| `slashing` | cortante | Slashing | cortante |
| `piercing` | perforante | Piercing | perfurante |
| `acid` | ácido | Acid | ácido |
| `cold` | frío | Cold | frio |
| `fire` | fuego | Fire | fogo |
| `force` | fuerza | Force | energia |
| `necrotic` | necrótico | Necrotic | necrótico |
| `psychic` | psíquico | Psychic | psíquico |
| `radiant` | radiante | Radiant | radiante |
| `lightning` | relámpago | Lightning | elétrico |
| `thunder` | trueno | Thunder | trovejante |
| `poison` | veneno | Poison | veneno |

#### Propiedades de arma

Los nombres en español son los de la SRD 5.1. «Alcance» es el de un arma a distancia (Range, «alcance 24/96 m»);
Reach es «gran alcance».

| id | es | en | pt |
|---|---|---|---|
| `ammunition` | munición | Ammunition | munição |
| `finesse` | sutil | Finesse | acuidade |
| `heavy` | pesada | Heavy | pesada |
| `light` | ligera | Light | leve |
| `loading` | recarga | Loading | recarga |
| `reach` | gran alcance | Reach | alcance |
| `thrown` | arrojadiza | Thrown | arremesso |
| `two_handed` | a dos manos | Two-Handed | duas mãos |
| `versatile` | versátil | Versatile | versátil |
| `ranged` | distancia | Ranged | distância |

`ranged` no es una propiedad de la SRD: `WEAPONS` la usa para marcar un arma a distancia (ataca con DES). En la Forja
lo dice la sección (`simple_ranged`, `martial_ranged`). El alcance (Range) va como dato de `ammunition` o `thrown`
(`range: [80, 320]`, en pies).

#### Dominios de arma (Weapon Mastery)

«Maestría» ya es expertise: la Weapon Mastery de 2024 se llama **dominio** («Dominio: derribar»).

| id | es | en | pt |
|---|---|---|---|
| `cleave` | hender | Cleave | trespassar |
| `graze` | rozar | Graze | raspar |
| `nick` | mellar | Nick | talhar |
| `push` | empujar | Push | empurrar |
| `sap` | debilitar | Sap | enfraquecer |
| `slow` | ralentizar | Slow | lentidão |
| `topple` | derribar | Topple | derrubar |
| `vex` | hostigar | Vex | atormentar |

#### Munición

| id | es | en | pt |
|---|---|---|---|
| `arrow` | flecha | Arrow | flecha |
| `bolt` | virote | Bolt | virote |
| `bullet` | bala | Bullet | bala |
| `needle` | aguja | Needle | agulha |

#### Forja: categorías y secciones

| `category` | es | `section` (es) |
|---|---|---|
| `weapon` | Armas | `simple_melee` cuerpo a cuerpo sencillas · `simple_ranged` a distancia sencillas · `martial_melee` cuerpo a cuerpo marciales · `martial_ranged` a distancia marciales |
| `armor` | Armaduras | `light` ligeras · `medium` medias · `heavy` pesadas · `shield` escudos |
| `magic` | Objetos mágicos | `armor` armaduras · `weapon` armas · `ring` anillos · `rod` varas · `scroll` pergaminos · `staff` bastones · `wand` varitas · `wondrous` objetos maravillosos |
| `trinket` | Baratijas | `trinket` baratijas |
| `gear` | Objetos no mágicos | `adventuring_gear` equipo de aventurero · `ammunition` munición · `focus` canalizadores · `pack` paquetes de equipo · `tool` herramientas · `mount` monturas · `vehicle` arreos y vehículos · `ship` barcos |

Rareza (`rarity`): común, infrecuente, raro, muy raro, legendario, artefacto y «varía». Sintonización = attunement.

**Unidades.** Los datos van en libras, pies y piezas de cobre (`weight_lb`, `range`, `cost_cp`). En es y pt se
muestran en kg (1 lb = 0,5 kg, como la SRD 5.1) y metros (5 pies = 1,5 m); en en, en lb y pies. Monedas: pc, pp, pe,
po, ppt (1 po = 100 pc).

#### Clases

| id | es | en | pt |
|---|---|---|---|
| `barbarian` | Bárbaro | Barbarian | Bárbaro |
| `bard` | Bardo | Bard | Bardo |
| `warlock` | Brujo | Warlock | Bruxo |
| `cleric` | Clérigo | Cleric | Clérigo |
| `druid` | Druida | Druid | Druida |
| `ranger` | Explorador | Ranger | Patrulheiro |
| `fighter` | Guerrero | Fighter | Guerreiro |
| `sorcerer` | Hechicero | Sorcerer | Feiticeiro |
| `wizard` | Mago | Wizard | Mago |
| `monk` | Monje | Monk | Monge |
| `paladin` | Paladín | Paladin | Paladino |
| `rogue` | Pícaro | Rogue | Ladino |
| `civilian` | Civil | Civilian | Civil |

#### Subclases (SRD 5.2)

| id | clase | es | en | pt |
|---|---|---|---|---|
| `berserker` | `barbarian` | Senda del Berserker | Path of the Berserker | Caminho do Berserker |
| `lore` | `bard` | Colegio del Conocimiento | College of Lore | Colégio do Conhecimento |
| `fiend` | `warlock` | Patrón Infernal | Fiend Patron | Patrono Ínfero |
| `life` | `cleric` | Dominio de la Vida | Life Domain | Domínio da Vida |
| `land` | `druid` | Círculo de la Tierra | Circle of the Land | Círculo da Terra |
| `hunter` | `ranger` | Cazador | Hunter | Caçador |
| `champion` | `fighter` | Campeón | Champion | Campeão |
| `draconic` | `sorcerer` | Hechicería Dracónica | Draconic Sorcery | Feitiçaria Dracônica |
| `evoker` | `wizard` | Evocador | Evoker | Evocador |
| `open_hand` | `monk` | Guerrero de la Mano Abierta | Warrior of the Open Hand | Guerreiro da Mão Aberta |
| `devotion` | `paladin` | Juramento de Devoción | Oath of Devotion | Juramento de Devoção |
| `thief` | `rogue` | Ladrón | Thief | Ladrão |

#### Trasfondos (SRD 5.2)

| id | es | en | pt |
|---|---|---|---|
| `acolyte` | Acólito | Acolyte | Acólito |
| `criminal` | Criminal | Criminal | Criminoso |
| `sage` | Sabio | Sage | Sábio |
| `soldier` | Soldado | Soldier | Soldado |

#### Especies

| id | es | en | pt |
|---|---|---|---|
| `aasimar` | Aasimar | Aasimar | Aasimar |
| `dragonborn` | Dracónido | Dragonborn | Draconato |
| `elf` | Elfo | Elf | Elfo |
| `dwarf` | Enano | Dwarf | Anão |
| `gnome` | Gnomo | Gnome | Gnomo |
| `goliath` | Goliat | Goliath | Golias |
| `human` | Humano | Human | Humano |
| `halfling` | Mediano | Halfling | Halfling |
| `orc` | Orco | Orc | Orc |
| `tiefling` | Tiefling | Tiefling | Tiefling |

#### Armas

Las 38 de la SRD 5.2.1, en el orden de su tabla. Los nombres en español son los oficiales de la SRD 5.1 (las que no
existen ahí, Mosquete y Pistola, son traducción propia). `WEAPONS` (`packages/rules/src/tables.ts`) tiene un
subconjunto con estos mismos nombres; el resto solo existe en la Forja, y su id es el que tendría en `WEAPONS`
(`stats.rules_id` solo va en las que están).

| id | es | en | pt | sección | en `WEAPONS`/`ARMOR` |
|---|---|---|---|---|---|
| `club` | Garrote | Club | Clava | `simple_melee` | sí |
| `dagger` | Daga | Dagger | Adaga | `simple_melee` | sí |
| `greatclub` | Garrote grande | Greatclub | Clava Grande | `simple_melee` | sí |
| `handaxe` | Hacha de mano | Handaxe | Machadinha | `simple_melee` | sí |
| `javelin` | Jabalina | Javelin | Azagaia | `simple_melee` | sí |
| `light_hammer` | Martillo ligero | Light Hammer | Martelo Leve | `simple_melee` | sí |
| `mace` | Maza | Mace | Maça | `simple_melee` | sí |
| `quarterstaff` | Bastón | Quarterstaff | Bordão | `simple_melee` | sí |
| `sickle` | Hoz | Sickle | Foice Curta | `simple_melee` | sí |
| `spear` | Lanza | Spear | Lança | `simple_melee` | sí |
| `dart` | Dardo | Dart | Dardo | `simple_ranged` | sí |
| `light_crossbow` | Ballesta ligera | Light Crossbow | Besta Leve | `simple_ranged` | sí |
| `shortbow` | Arco corto | Shortbow | Arco Curto | `simple_ranged` | sí |
| `sling` | Honda | Sling | Funda | `simple_ranged` | sí |
| `battleaxe` | Hacha de guerra | Battleaxe | Machado de Batalha | `martial_melee` | sí |
| `flail` | Mangual | Flail | Mangual | `martial_melee` | sí |
| `glaive` | Guja | Glaive | Glaive | `martial_melee` | — |
| `greataxe` | Hacha a dos manos | Greataxe | Machado Grande | `martial_melee` | sí |
| `greatsword` | Espadón | Greatsword | Espada Grande | `martial_melee` | sí |
| `halberd` | Alabarda | Halberd | Alabarda | `martial_melee` | sí |
| `lance` | Lanza de caballería | Lance | Lança de Montaria | `martial_melee` | — |
| `longsword` | Espada larga | Longsword | Espada Longa | `martial_melee` | sí |
| `maul` | Maza a dos manos | Maul | Malho | `martial_melee` | — |
| `morningstar` | Lucero del alba | Morningstar | Maça Estrela | `martial_melee` | — |
| `pike` | Pica | Pike | Pique | `martial_melee` | — |
| `rapier` | Estoque | Rapier | Rapieira | `martial_melee` | sí |
| `scimitar` | Cimitarra | Scimitar | Cimitarra | `martial_melee` | sí |
| `shortsword` | Espada corta | Shortsword | Espada Curta | `martial_melee` | sí |
| `trident` | Tridente | Trident | Tridente | `martial_melee` | — |
| `warhammer` | Martillo de guerra | Warhammer | Martelo de Guerra | `martial_melee` | sí |
| `war_pick` | Pico de guerra | War Pick | Picareta de Guerra | `martial_melee` | — |
| `whip` | Látigo | Whip | Chicote | `martial_melee` | sí |
| `blowgun` | Cerbatana | Blowgun | Zarabatana | `martial_ranged` | — |
| `hand_crossbow` | Ballesta de mano | Hand Crossbow | Besta de Mão | `martial_ranged` | — |
| `heavy_crossbow` | Ballesta pesada | Heavy Crossbow | Besta Pesada | `martial_ranged` | — |
| `longbow` | Arco largo | Longbow | Arco Longo | `martial_ranged` | sí |
| `musket` | Mosquete | Musket | Mosquete | `martial_ranged` | — |
| `pistol` | Pistola | Pistol | Pistola | `martial_ranged` | — |

#### Armaduras

Las 13 de la SRD 5.2.1. `ARMOR` tiene las 12 que no son el escudo, con estos mismos nombres.

| id | es | en | pt | sección | en `WEAPONS`/`ARMOR` |
|---|---|---|---|---|---|
| `padded` | Armadura acolchada | Padded Armor | Armadura Acolchoada | `light` | sí |
| `leather` | Armadura de cuero | Leather Armor | Armadura de Couro | `light` | sí |
| `studded_leather` | Armadura de cuero tachonado | Studded Leather Armor | Armadura de Couro Batido | `light` | sí |
| `hide` | Armadura de pieles | Hide Armor | Gibão de Peles | `medium` | sí |
| `chain_shirt` | Camisa de malla | Chain Shirt | Camisão de Malha | `medium` | sí |
| `scale_mail` | Cota de escamas | Scale Mail | Brunea | `medium` | sí |
| `breastplate` | Coraza | Breastplate | Peitoral | `medium` | sí |
| `half_plate` | Media armadura | Half Plate Armor | Meia-Armadura | `medium` | sí |
| `ring_mail` | Cota guarnecida | Ring Mail | Cota de Anéis | `heavy` | sí |
| `chain_mail` | Cota de malla | Chain Mail | Cota de Malha | `heavy` | sí |
| `splint` | Armadura de bandas | Splint Armor | Cota de Talas | `heavy` | sí |
| `plate` | Armadura de placas | Plate Armor | Armadura de Placas | `heavy` | sí |
| `shield` | Escudo | Shield | Escudo | `shield` | — |

#### Velocidades (bloque de monstruo)

Caminar va sin texto.

| id | es | en | pt |
|---|---|---|---|
| `walk` |  |  |  |
| `fly` | volar | Fly | voo |
| `swim` | nadar | Swim | natação |
| `climb` | trepar | Climb | escalada |
| `burrow` | excavar | Burrow | escavação |

#### Sentidos

| id | es | en | pt |
|---|---|---|---|
| `darkvision` | Visión en la oscuridad | Darkvision | Visão no Escuro |
| `blindsight` | Visión ciega | Blindsight | Percepção às Cegas |
| `truesight` | Visión verdadera | Truesight | Visão Verdadeira |
| `tremorsense` | Sentido sísmico | Tremorsense | Sentido Sísmico |

### Bloque de estadísticas (monstruos)

Los términos fijos para traducir la prosa de los monstruos de la SRD (`apps/api/scripts/srd/monster_texts/`). Están
alineados con lo que el motor ya imprime («Impacto», «Fallo», «Éxito: mitad de daño», «CD», «en su guarida»), con las
etiquetas de la ficha y con la criatura de muestra de la web. El chequeo de los lotes (`monster_texts.py`) exige
además los nombres de conjuros de `seeds/spells.json`, las condiciones de `CONDITIONS` y el equipo de la Forja.

- **Distancias:** nunca se escriben a mano. Van como marcador con los metros del inglés: `⟦18|foot⟧` en inglés se
  traduce `⟦18⟧`; `⟦6/18|ft⟧`, `⟦6/18⟧`; `⟦6+|feet⟧` («20+ feet»), `⟦6+⟧`; `⟦1500|mile⟧` queda igual. El motor los
  escribe en metros o en pies («18 m», «60 pies»). Las pulgadas no llevan marcador: «1 inch» es «2,5 cm».
- **Números:** los mismos que el inglés (dados, CD, bonos, usos, recargas, puntos de golpe), con coma decimal. Lo que
  el inglés escribe con letras («two attacks») va con letras.
- **Condiciones:** con su nombre de la tabla de condiciones, concordado en género y número («queda Derribada»).

| Inglés | Español | Portugués |
| --- | --- | --- |
| Multiattack | Ataque múltiple | Ataque múltiplo |
| Spellcasting | Lanzamiento de conjuros | Conjuração |
| spell save DC / spell attack | CD de salvación de conjuros / ataque de conjuro | CD de resistência de magia / ataque de magia |
| At Will / 1/Day Each / 3/Day | A voluntad / 1/día cada uno / 3/día | À vontade / 1/dia cada / 3/dia |
| Recharge 5–6 | Recarga 5–6 | Recarga 5–6 |
| Legendary Resistance (3/Day, or 4/Day in Lair) | Resistencia legendaria (3/día, o 4/día en su guarida) | Resistência lendária (3/dia, ou 4/dia no covil) |
| Legendary Action Uses: 3 (4 in Lair) | Usos de acciones legendarias: 3 (4 en su guarida) | Usos de ações lendárias: 3 (4 no covil) |
| Trigger: / Response: | Desencadenante: / Respuesta: | Gatilho: / Resposta: |
| Hit: / Failure: / Success: / Half damage | Impacto: / Fallo: / Éxito: / mitad de daño | Acerto: / Falha: / Sucesso: / metade do dano |
| the Prone condition | la condición Derribado | a condição Caído |
| Advantage / Disadvantage | ventaja / desventaja | vantagem / desvantagem |
| Bloodied | Ensangrentado | Sangrando |
| Hit Points / temporary Hit Points / Hit Point maximum | puntos de golpe / puntos de golpe temporales / máximo de puntos de golpe | pontos de vida / pontos de vida temporários / máximo de pontos de vida |
| Concentration | Concentración | Concentração |
| Emanation / Cone / Line / Sphere / Cube / Cylinder | emanación / cono / línea / esfera / cubo / cilindro | emanação / cone / linha / esfera / cubo / cilindro |
| Bonus Action / Reaction / Magic action | acción adicional / reacción / acción de Magia | ação bônus / reação / ação de Magia |
| Difficult Terrain / Total Cover / Half Cover | terreno difícil / cobertura total / media cobertura | terreno difícil / cobertura total / meia cobertura |
| Heavily Obscured / Lightly Obscured | muy oscuro / poco oscuro | muito obscurecido / levemente obscurecido |
| Long Rest / Short Rest | descanso largo / descanso corto | descanso longo / descanso curto |
| Exhaustion level | nivel de Cansancio | nível de Exaustão |
| Bite / Claw / Rend / Tail / Slam / Gore / Hooves / Sting / Talons / Ram | Mordisco / Garra / Desgarrar / Cola / Golpe / Cornada / Cascos / Aguijón / Garras / Embestida | Mordida / Garra / Dilacerar / Cauda / Pancada / Chifrada / Cascos / Ferrão / Garras / Investida |
| Magic Resistance / Amphibious / Water Breathing / Hold Breath | Resistencia a la magia / Anfibio / Respirar bajo el agua / Contener la respiración | Resistência à magia / Anfíbio / Respiração aquática / Prender a respiração |
| Pack Tactics / Pounce / Spider Climb / Shape-Shift / Flyby / Nimble Escape | Tácticas de manada / Abalanzarse / Trepar como una araña / Cambiar de forma / Vuelo rasante / Escape ágil | Táticas de matilha / Bote / Escalada de aranha / Mudança de forma / Voo rasante / Fuga ágil |
| Fire Breath (y los demás alientos) / Swallow / Parry / Death Burst / Sunlight Sensitivity | Aliento de fuego / Tragar / Parada / Estallido mortal / Sensibilidad a la luz del sol | Sopro de fogo / Engolir / Aparar / Explosão mortal / Sensibilidade à luz solar |

#### Rasgos y acciones que se repiten

Los nombres que aparecen en dos lotes o más. Los de armas usan el nombre de la Forja (Javelin → Jabalina / Azagaia,
Longbow → Arco largo / Arco Longo, Greatsword → Espadón / Espada Grande…) y los de conjuros, el de `seeds/spells.json`
(Invisibility → Invisibilidad / Invisibilidade, Misty Step → Paso brumoso / Passo Nebuloso, Teleport →
Teletransporte).

| Inglés | Español | Portugués |
| --- | --- | --- |
| Acid / Cold / Lightning / Steam / Slowing Breath | Aliento de ácido / de frío / de relámpago / de vapor / ralentizador | Sopro de ácido / de frio / elétrico / de vapor / lentificador |
| Agile / Air Form / Amorphous / Corrosive Form / Immutable Form | Ágil / Forma de aire / Amorfo / Forma corrosiva / Forma inmutable | Ágil / Forma de ar / Amorfo / Forma corrosiva / Forma imutável |
| Beak / Claws / Fist / Pincer / Pseudopod / Tentacle / Tentacles | Pico / Garras / Puño / Pinza / Seudópodo / Tentáculo / Tentáculos | Bico / Garras / Punho / Pinça / Pseudópode / Tentáculo / Tentáculos |
| Berserk / Bloodied Fury / Rampage / Roar / Stench | Frenesí / Furia ensangrentada / Desenfreno / Rugido / Hedor | Frenesi / Fúria sangrenta / Massacre / Rugido / Fedor |
| Charge / Constrict / Engulf / Leap / Reel / Split / Trample | Carga / Constreñir / Engullir / Salto / Arrastrar / Dividirse / Pisotear | Carga / Constringir / Engolfar / Salto / Puxar / Dividir-se / Pisotear |
| Coven Magic / Divine Aid / Divine Awareness / Pact Blade | Magia de aquelarre / Ayuda divina / Conciencia divina / Hoja del pacto | Magia de conciliábulo / Auxílio divino / Percepção divina / Lâmina do pacto |
| Demonic / Diabolical / Exalted / Fiendish Restoration | Restauración demoníaca / diabólica / exaltada / infernal | Restauração demoníaca / diabólica / exaltada / corruptora |
| Cunning Action / Earth Glide / Incorporeal Movement / Tunneler / Web Walker | Acción astuta / Deslizarse por la tierra / Movimiento incorpóreo / Excavador / Caminante de telarañas | Ação astuta / Deslizar pela terra / Movimento incorpóreo / Escavador / Andarilho da teia |
| Ethereal Sight / Frightful Presence / Petrifying Gaze / Mimicry | Vista etérea / Presencia aterradora / Mirada petrificante / Mímica | Visão etérea / Presença aterradora / Olhar petrificante / Mímica |
| Fire Aura / Hurl Flame / Illumination / Guiding Light / Storm Bolt | Aura de fuego / Arrojar llamas / Iluminación / Luz guía / Rayo de tormenta | Aura de fogo / Arremessar chamas / Iluminação / Luz guia / Raio da tempestade |
| Life Drain / Lightning Absorption / Regeneration / Siege Monster / Swarm | Drenar vida / Absorción de relámpagos / Regeneración / Monstruo de asedio / Enjambre | Drenar vida / Absorção elétrica / Regeneração / Monstro de cerco / Enxame |

#### Forma de la prosa

Lo que los once lotes resolvieron distinto y quedó unificado:

- **Idiomas:** en español van en minúscula salvo la primera palabra de la línea, como en la SRD 5.1 («Abisal, común,
  infernal; telepatía ⟦36⟧», «Entiende común y dracónico, pero no puede hablar»). En portugués, con mayúscula
  («Abissal, Comum, Infernal»). La telepatía no lleva el punto de «ft.».
- **Dialectos primordiales:** acuano, aurano, ígneo, terrano / Aquano, Aurano, Ignano, Terrano. Deep Speech es
  «habla de las profundidades» / «Dialeto Obscuro».
- **Después de una etiqueta** («Fallo:», «Éxito:», «Desencadenante:», «Falha:», «Gatilho:»…), minúscula, como imprime
  el motor («Éxito: mitad de daño»).
- **ability check:** prueba de atributo / teste de atributo.
- **Daño:** los tipos que son sustantivos llevan «de» («de daño de fuego», «de dano de fogo»), igual que el motor.
- **Nombres:** en español con mayúscula solo en la primera palabra («Dragón de oro adulto»); en portugués, en cada
  palabra salvo «de», «da», «do», «das», «dos» y «e» («Dragão de Ouro Adulto»). Si la criatura existía en la SRD 5.1
  en español, su nombre de ahí («Manto», «Lacero», «Aparición»), más la palabra que le sume la 2024 («Centinela
  azer», «Espada voladora animada», «Sacerdote acólito»).

## Términos de la app

Conceptos propios de Compendios Infinitos (no de la SRD). La columna «En el código» dice cómo se llaman en tablas,
rutas y tipos.

| Español | En el código | Qué es |
|---|---|---|
| método de puntuaciones | `scoring` · `AbilityMethod` (`packages/rules/src/scoring.ts`, espejo en `apps/api/agents/abilities.py`) | Cómo salen las seis puntuaciones. Lo fija el código, nunca el modelo |
| estándar | `standard` | 4d6 descartando el dado más bajo; la gente común (`civilian`) tira 3d6. **No** es el _standard array_ de la SRD |
| heroico | `heroic` | 7 grupos de 4d6, volviendo a tirar los 1 y descartando el dado más bajo; se descarta el grupo más bajo |
| compra de puntos | `points` · point buy (`POINT_BUY_COSTS`, `POINT_BUY_BUDGET`) | 27 puntos, puntuaciones de 8 a 15. El generador reparte `POINT_BUY_ARRAY` (15, 14, 13, 12, 10, 8, que cuesta justo 27 y coincide con el _standard array_ de la SRD) y la hoja ofrece el editor para redistribuir |
| Forja | `forge` · tabla `forge_items` · `/forja` · `{ forge: id }` | El tomo de armas, armaduras, objetos mágicos, baratijas y objetos no mágicos de la SRD, más las cartas propias. Ver [Forja: categorías y secciones](#forja-categorías-y-secciones) |
| Herbolario | `herbarium` (web) · `herbs` (tabla) · `/herbolario` · `{ herb: id }` | Plantas y venenos de la SRD. En la web es una pestaña de Arcana |
| carta (o tarjeta) de usuario | `owner_id` no nulo · id ≥ `FIRST_CARD_ID` (1 000 000) | Un conjuro, dote, entrada del Herbolario u objeto de la Forja que crea un usuario. Hasta 500 por tipo (`MAX_CARDS_PER_KIND`) |
| publicar | `published_at` · `POST /personajes/{id}/publicar` · `published` en el body de una carta | Hacer visible algo propio para otros usuarios: una carta aparece en la comunidad; un personaje, en los «personajes parecidos» de otros |
| comunidad | `?origen=comunidad` | Las cartas publicadas por cualquier usuario |
| favorito | tablas `spell_favorites`, `feat_favorites`, `herb_favorites`, `forge_favorites` · `PUT`/`DELETE …/favorito` · `?origen=favoritos` | La estrella que un usuario le pone a una carta |
| link compartido | `share_token` · `POST /personajes/{id}/compartir` · API: `GET /compartidos/{token}` · web: `/es/compartido/{token}` (`/en/shared`, `/pt/compartilhado`; carpeta `app/[lang]/shared/[token]`) | Un link secreto (22 caracteres URL-safe) para ver un personaje sin cuenta. Cortarlo también despublica |
| retrato | tabla `character_portraits` · `POST /personajes/{id}/retrato` | La lámina de cuerpo entero del personaje (832×1248, WebP), dibujada por Gemini, MAI o `mock` |
| busto | `GET /personajes/{id}/retrato/busto` · `to_bust` (`portraits/image.py`) | El recorte cuadrado de la cabeza que sale del retrato; la biblioteca lo usa de miniatura |
| embedding (vector) | `embedder.py` · tablas `character_embeddings`, `spell_embeddings` | La representación numérica de un texto: 1536 dimensiones con `text-embedding-3-small` de OpenAI, en pgvector. Sirve para los personajes parecidos y para los conjuros afines |
| conjuros afines | `rank_spells` (`catalog/embeddings.py`) · `RELATED_SPELLS` (`agents/choices.py`) | En el paso 2 de la generación, los 20 conjuros (5 trucos) más cercanos al texto del personaje van primero en cada casillero, con una línea de descripción. El `enum` de ids no cambia |
| personajes parecidos | `GET /personajes/{id}/parecidos` · `characters/similar.py` | Los personajes más cercanos por vector (1 − distancia coseno) entre los propios y los publicados |
| snapshot parcial | evento SSE `partial` · `agents/partial.py` | Una instantánea completa (no un delta) del JSON que el modelo va escribiendo, solo con las claves terminadas, para llenar la hoja en vivo |

## Claves de la hoja de personaje (`map.json` → `fields.gen.ts` → `fields.py`)

Las claves son datos: se renombran en `source/dnd-2024-sheet.map.json` y se regeneran con `pnpm --filter
@repo/character-sheet gen`. Los `label`/`title` del mapa son texto visible y quedan en español.

**Prefijos de atributo:** `fue.` → `str.` · `des.` → `dex.` · `con.` → `con.` · `int.` → `int.` · `sab.` → `wis.` · `car.` → `cha.`
**Sufijos:** `.puntuacion` → `.score` · `.mod` → `.mod` · `.salvacion` → `.save` · `.salvacion_comp` → `.save_prof` ·
`.<pericia>_comp` → `.<skill>_prof`. Pericias según la tabla de acrónimos (p. ej. `fue.atletismo` → `str.athletics`).

| Antes | Ahora | Antes | Ahora |
|---|---|---|---|
| `nombre` | `name` | `inspiracion_heroica` | `heroic_inspiration` |
| `trasfondo` | `background` | `rasgos_clase_col1` / `_col2` | `class_features_col1` / `_col2` |
| `clase` | `class` | `atributos_especie` | `species_traits` |
| `especie` | `species` | `dotes` | `feats` |
| `subclase` | `subclass` | `armadura_ligera` | `armor_light` |
| `nivel` | `level` | `armadura_media` | `armor_medium` |
| `px` | `xp` | `armadura_pesada` | `armor_heavy` |
| `ca` | `ac` | `escudos` | `shields` |
| `pg_actuales` | `hp_current` | `armas` | `weapons` |
| `pg_temp` | `hp_temp` | `herramientas` | `tools` |
| `pg_max` | `hp_max` | `aptitud_magica` | `spellcasting_ability` |
| `dg_gastados` | `hit_dice_spent` | `mod_aptitud_magica` | `spellcasting_mod` |
| `dg_max` | `hit_dice_max` | `cd_salvacion_conjuros` | `spell_save_dc` |
| `exito_1..3` | `death_success_1..3` | `bonif_ataque_conjuros` | `spell_attack_bonus` |
| `fallo_1..3` | `death_failure_1..3` | `nivel_N.total` | `slots_N.total` |
| `bonif_competencia` | `proficiency_bonus` | `nivel_N.gastado_K` | `slots_N.expended_K` |
| `iniciativa` | `initiative` | `aspecto` | `appearance` |
| `velocidad` | `speed` | `historia_personalidad` | `backstory_personality` |
| `tamano` | `size` | `alineamiento` | `alignment` |
| `percepcion_pasiva` | `passive_perception` | `idiomas` | `languages` |
| `sintonizacion_N` | `attunement_N` | `equipo` | `equipment` |
| `sintonizacion_N_activa` | `attunement_N_active` | `pc pp pe po ppt` | `cp sp ep gp pp` |

**Claves propias de la app (sin campo en el PDF):** `extra.shield` (escudo) · `extra.expertise.<clave>` (maestría
de una pericia) · `extra.class_data` (JSON con los datos de las clases propias, por nombre:
`{ "Artificiero": { "hd": 8, "saves": ["INT", "CON"], "cast": "INT" } }`; `SHEET_CLASS_DATA_KEY` en `@repo/rules`).
Las demás también tienen su constante `SHEET_*_KEY` en `packages/rules/src/character.ts`:

| Clave | Constante | Qué guarda |
|---|---|---|
| `extra.spell_refs` | `SHEET_SPELL_REFS_KEY` | JSON `{ "<fila>": id }`: a qué conjuro de la base apunta cada fila, para no confundir una carta del usuario con uno de la SRD del mismo nombre |
| `extra.feat_refs` | `SHEET_FEAT_REFS_KEY` | JSON `{ "<nombre>": id }`, igual para las dotes |
| `extra.gear_refs` | `SHEET_GEAR_REFS_KEY` | JSON del equipo con el tipo: `{ "<nombre>": { "forge": 7 } }`. Un número pelado es del Herbolario (el formato de antes de la Forja) y una lista guarda varias referencias con el mismo nombre |
| `extra.weapon_refs` | `SHEET_WEAPON_REFS_KEY` | JSON `{ "<fila>": { "forge": 1019 } }`: armas de la Forja en la tabla de armas |
| `extra.armor` | `SHEET_ARMOR_KEY` | La armadura puesta: un id de `ARMOR` (`chain_mail`) o `{"forge":2010}` |
| `extra.armor_name` | `SHEET_ARMOR_NAME_KEY` | El nombre de la armadura en el idioma de la hoja, solo para mostrar: al guardar no se lee |
| `extra.gender` | `SHEET_GENDER_KEY` | `male`, `female` o `nonbinary`. No está en la hoja impresa; lo usa el retrato |
| `extra.portrait` | `SHEET_PORTRAIT_KEY` | Descripción en inglés para el retrato, con `{gender}`, `{species}` y `{class}`. Viaja sin mostrarse |
| `extra.scoring` | `SHEET_SCORING_KEY` | Cómo se generaron las puntuaciones (`standard`, `heroic` o `points`); con `points`, la web ofrece el editor de compra de puntos |

**Tablas:** `armas_y_trucos.N.*` → `weapons_and_cantrips.N.*` y `trucos_y_conjuros.N.*` → `cantrips_and_spells.N.*`.
Celdas: `nombre` → `name` · `bonif_atq_cd` → `attack_bonus_dc` · `dano_tipo` → `damage_type` · `notas` → `notes` ·
`nivel` → `level` · `tiempo_lanzamiento` → `casting_time` · `alcance` → `range` · `concentracion` → `concentration` ·
`ritual` → `ritual` · `material` → `material`.

**Secciones:** `identidad` identity · `defensa` defense · `puntos_de_golpe` hit_points · `dados_de_golpe` hit_dice ·
`ts_contra_muerte` death_saves · `bonificador_competencia` proficiency_bonus · `stats_rapidas` quick_stats ·
`atributo_fue..car` ability_str..cha · `inspiracion_heroica` heroic_inspiration · `armas_y_trucos`
weapons_and_cantrips · `rasgos_de_clase` class_features · `atributos_de_especie` species_traits · `dotes` feats ·
`entrenamiento_equipo` equipment_training · `aptitud_magica` spellcasting · `espacios_de_conjuro` spell_slots ·
`trucos_y_conjuros` cantrips_and_spells · `aspecto` appearance · `historia_personalidad` backstory_personality ·
`idiomas` languages · `equipo` equipment · `monedas` coins.

**Página 3** (se agregó después del renombre, así que no tiene nombre anterior; campo y sección se llaman igual):
`chronicle` (historia completa, cuando la historia es larga) · `magic_items` (objetos mágicos) · `potions` (pociones) ·
`scrolls` (pergaminos). En el payload son `chronicle`, `items`, `potions` y `scrolls`.

## API de `@repo/character-sheet` (lo que consumen otros paquetes)

Tipos: `Campo` → `Field` (`tipo` → `type`: `"text" | "checkbox"`; `multilinea` → `multiline`; `pagina` → `page`;
`seccion` → `section`; `forma` → `shape`: `"circle" | "diamond"`; `rol` → `role`; `key`, `label`, `pdfId`, `bbox` igual),
`ClaveCampo` → `FieldKey`, `ValorCampo` → `FieldValue`, `HojaValores` → `SheetValues`, `Bbox`, `Forma` → `Shape`,
`InfoSeccion` → `SectionInfo`, `RenderCampo` → `RenderField`, `Alinear` → `Align`.

Constantes: `CAMPOS` → `FIELDS` · `CAMPOS_POR_CLAVE` → `FIELDS_BY_KEY` · `NOMBRE_ACCESIBLE` → `ACCESSIBLE_NAME` ·
`SECCIONES` → `SECTIONS` · `PAGINA_ANCHO/ALTO` → `PAGE_WIDTH/HEIGHT` · `PASO_RETICULA` → `GRID_STEP` ·
`ID_PUNTOS` → `DOTS_ID` · `ID_REJILLA` → `GRID_ID` · `CLAVE_ESCUDO` → `SHIELD_KEY` · `TEXTO_DESBORDE` → `OVERFLOW_TEXT` ·
`SECCIONES_ATRIBUTOS` → `ABILITY_SECTIONS` · `SECCIONES_CABECERA` → `HEADER_SECTIONS` ·
`SECCIONES_COLUMNA_DERECHA(_2)` → `RIGHT_COLUMN(_2)_SECTIONS` · `SECCIONES_CONJUROS` → `SPELL_SECTIONS` ·
`SECCIONES_ENTRENAMIENTO` → `TRAINING_SECTIONS`.

Componentes: `HojaDnd2024` → `Dnd2024Sheet` · `HojaPersonaje` → `CharacterSheet` · `HojaProvider` → `SheetProvider` ·
`Pagina` → `Page` · `CapaControles` → `ControlLayer` · `ConHoja` → `WithSheet` · `ControlGenerico` → `GenericControl` ·
`AreaTexto` → `TextArea` · `CampoTexto` → `TextField` · `Marcador` → `Marker` · `Banda` → `Band` · `Caja` → `Box` ·
`CirculoAtributo` → `AbilityCircle` · `DefsHoja` → `SheetDefs` · `Encabezado` → `Heading` · `EscudoCA` → `ArmorClassShield` ·
`Medallon` → `Medallion` · `Reticula` → `Grid` · `Rotulo` → `Caption` · `Decoracion*` → `*Decoration`
(`DecoracionPagina1` → `Page1Decoration`, `DecoracionAtributos` → `AbilitiesDecoration`, `DecoracionCabecera` →
`HeaderDecoration`, `DecoracionColumnaDerecha(2)` → `RightColumn(2)Decoration`, `DecoracionConjuros` →
`SpellsDecoration`, `DecoracionEntrenamiento` → `TrainingDecoration`). Las props `XxxProps` siguen al componente.

Funciones y hooks: `useCampo` → `useField` · `useHoja` → `useSheet` (`valores` → `values`, `setValor` → `setValue`) ·
props `inicial` → `initial`, `decoracion` → `decoration`, `numero` → `number` · `render*` → `renderPage1/2`,
`renderAbilities`, `renderHeader`, `renderRightColumn(2)`, `renderSpells`, `renderTraining` · `nombreAccesible` →
`accessibleName` · `clavePericia` → `skillKey` · `comoTexto` → `asText` · `estiloPosicion` → `positionStyle` ·
`posicion` → `position` · `unirClases` → `joinClasses` · `alinearCss` → `alignCss` · `anchoRotulo` → `captionWidth` ·
`tamanoLetra` → `fontSize` · `rellenoPapel/Tinta/Linea` → `paperFill/inkFill/lineFill` · `trazoLinea/Suave` →
`lineStroke/softStroke` · `rutaBiselada/Huso/Rombo` → `beveledPath/spindlePath/diamondPath` · `decorativo` →
`decorative` · `campoDePrueba` → `testField`. `pt` y `r2` quedan igual.

CSS: `.hoja` → `.sheet` · `.hoja-pagina` → `.sheet-page` · resto `.hoja-*` → `.sheet-*` en inglés ·
`--hoja-papel/tinta/linea/linea-suave/foco/fuente/pt/reticula` → `--sheet-paper/ink/line/line-soft/focus/font/pt/grid`.

## API de `@repo/rules`

| Antes | Ahora |
|---|---|
| `Ficha` (abstracta) | `Creature` |
| `FichaCivil` · `FichaCivilApi` | `Character` · `CharacterPayload` (primero `Civilian` · `CivilianPayload`) |
| `FichaBestia` · `FichaBestiaApi` | `Monster` · `MonsterPayload` |
| `FichaBaseApi` | `CreaturePayload` |
| `BloqueBestia` · `AccionResuelta` | `MonsterStatBlock` · `ResolvedAction` |
| `desdeApi` · `toJSON` | `fromPayload` · `toJSON` |
| `aHoja` · `desdeHoja` · `ValoresHoja` | `toSheetValues` · `fromSheetValues` · `SheetValuesRecord` |
| `aBloque` · `resolverAccion` | `toStatBlock` · `resolveAction` |
| `avisos` | `warnings` |
| `Dados` · `Azar` | `Dice` · `Rng` (`d`, `roll`, `fourD6DropLowest`, `threeD6`, `rollAbilityScores`, `Dice.assign`) |
| `ErrorFicha` | `PayloadError` |
| tablas: `ATRIBUTOS`, `PERICIAS`, `CLASES`, `ESPECIES`, `ARMAS`, `ARMADURAS`, `TAMANOS`, `ALINEAMIENTOS`, `VD` | `ABILITIES`, `SKILLS`, `CLASSES`, `SPECIES`, `WEAPONS`, `ARMOR`, `SIZES`, `ALIGNMENTS`, `CHALLENGE_RATINGS` |
| normalizar: `objeto texto lista entero buscarEn leer* conSigno promedio normalizarClave` | `asObject asText asList asInt findId read* withSign average normalizeKey` |

Archivos: `tablas.ts` tables · `normalizar.ts` normalize · `dados.ts` dice · `ficha.ts` creature · `ficha-civil.ts`
character (antes civilian) · `ficha-bestia.ts` monster · `reglas.test.ts` rules.test.

### JSON compacto (payload), versión 1

Regla: viaja solo lo que no se puede calcular. Si un valor calculable viene igual (en `over`, `hit` o `dc`),
gana sobre el cálculo. El esquema para Python y para el modelo se genera desde las tablas:
`pnpm --filter @repo/rules schema` escribe `apps/api/schemas/{character,monster}.schema.json` (y, desde
`loot.test.ts`, `loot-tables.json`).

**Común:** `v` (versión, hoy 1) · `abilities` (puntuaciones `{STR…CHA}`) · `prof` (skills con competencia) ·
`expertise` (skills con maestría) · `saves` (salvaciones con competencia: en monstruos todas, en personajes solo las
que se suman a las de la clase) · `over` `{ ac, hp, init, pp, speed }` (valores fijados a mano).

**Referencias a la base:** conjuros y dotes viajan como el **id entero** de la base (`spells: [3, 18]`), para no
gastar tokens y para que el modelo elija de un `enum` cerrado. Si es homebrew y no está en la base, viaja el dato
mínimo en línea: conjuro `{ name, lvl, time?, range?, conc?, ritual?, mat?, notes? }` (`SpellInfo`), dote
`{ name, desc? }` (`FeatInfo`). Las entradas del Herbolario y de la Forja viajan como `{ herb: id }` y
`{ forge: id }` (`CardRef` en `refs.ts`). La app trae de la base los `spellIds`, `featIds`, `herbIds` y `forgeIds` de
`Character` y se los pasa a `toSheetValues({ catalog })`. Los ids de la SRD son fijos (debajo de `FIRST_CARD_ID`,
1 000 000) y los de las cartas de usuario salen de una secuencia desde ahí.

**Character:** `name` · `species` · `bg` (id de `BACKGROUNDS` o texto) · `cls` (id de clase o nombre de una
homebrew, con `sub` y `lvl` en la raíz; o lista `[{ id, lvl, sub?, hd?, saves?, cast? }, …]`, la primera es la clase
inicial; `hd`/`saves`/`cast` solo en una homebrew, que con ellos viaja siempre en forma de lista) · `sub` (id de
`SUBCLASSES` o texto) · `lvl` · `weapons` (id de tabla, arma propia `{ name, dice, dmg, props? }` o
`{ forge: id }`) · `armor` (id de `ARMOR` o `{ forge: id }`) · `shield` · `tools` · `langs` · `gear` (texto,
`{ herb: id }` o `{ forge: id }`) · `traits` `[{ name, desc? }]` · `feats` · `spells` · `gender` · `scoring` (lo pone el
código, nunca el modelo) · `look` · `portrait` · `story` · `chronicle` · `items` · `potions` · `scrolls` · `align` ·
`coins` `{ cp, sp, ep, gp, pp }`.

**Monster:** `name` · `size` · `type` (id de tipo de criatura, o texto si es homebrew) · `tag` (texto entre
paréntesis después del tipo) · `align` · `cr` · `ac` · `ac_note` · `hd` · `speed` `{ walk, fly, swim, climb,
burrow }` · `senses` `{ darkvision, blindsight, truesight, tremorsense }` · `langs` · `res` · `imm` · `vuln` ·
`cond_imm` · `traits` `[{ name, desc? }]` · `actions` `[{ name, kind: "melee" | "ranged", ability?, hit?,
save?: { ability, dc?, from?, half? }, dice?, dmg?, reach?, desc? }]` · `reactions` · `legendary` · `desc`.

## `@repo/ui` y `apps/web`

Tokens: `--pergamino` → `--parchment` · `--papel` → `--paper` · `--aguada` → `--wash` · `--tinta` → `--ink` ·
`--tinta-media` → `--ink-medium` · `--tinta-suave` → `--ink-soft` · `--sepia` igual · `--acento` → `--oxblood` ·
`--acento-hover` → `--oxblood-hover` · `--crema` → `--cream` (utilidades: `bg-paper`, `text-ink`, `text-oxblood`…).
Fuentes de next/font: `--fuente-bodoni/garamond/courier` → `--typeface-bodoni/garamond/courier`.
Utilidades propias: `rotulo` → `eyebrow` → `typed-label` · `ficha-texto` → `mono-caps` → `typed` · `display` igual. (Las dos primeras dejaron
de ir en mayúsculas espaciadas: hoy son Courier en minúsculas, y ya no van como rótulo suelto arriba de un título.)
`--container-compendio` → `--container-compendium`.

`Card`: prop `superficie` → `surface` (`"torn" | "wash" | "plain"`), clases `superficie-rasgado/aguada` →
`surface-torn/wash`, `data-slot="card-superficie"` → `card-surface`. `FiltrosPergamino` → `ParchmentFilters`
(`filtros-pergamino.tsx` → `parchment-filters.tsx`). Los ids de filtro SVG (`ci-deckle`, `ci-wash-edge`, `ci-grain`,
`ci-stain`) ya están en inglés.

Clases `ci-*`: `marco` frame · `capa(--fondo/--grano)` layer(--back/--grain) · `contenedor` container · `ondas` waves ·
`h3-grande` h3-large · `cabecera__franja/__acciones` header__bar/__actions · `marca(__nombre)` brand(__name) ·
`portada__cuerpo/__texto/__titulo/__bajada/__rosa` hero__body/__text/__title/__lede/__compass · `paleta` palette ·
`seccion-titulo` section-title · `tomos/tomo` tomes/tome · `ficha__fila/__pie/__nota` entry__row/__footer/__note ·
`rayado` hatched · `lamina` plate · `miniaturas` thumbnails · `pie__fila` footer__row ·
`hoja-sobre-pergamino` sheet-on-parchment. `ci-nav` y `ci-h2` quedan.

Web: `_compendio/FiltrosPergamino.tsx` → `_compendium/decorations.tsx` (`Textura` → `Texture`, `Ondas` → `Waves`) ·
`Marco.tsx` → `frame.tsx` (`Marca` Brand, `Cabecera` Header, `Pie` Footer, `TarjetaTomo` TomeCard, `TarjetaDestacada`
FeaturedTomeCard) · `tomos.tsx` → `tomes.tsx` (`Tomo` Tome: `nombre` name, `descripcion` description, `contenido`
contents, `giro` tilt, `icono` icon, `destacado` featured, `paginaPropia` hasOwnPage; `TOMOS` TOMES,
`TOMOS_CON_PAGINA` TOMES_WITH_GENERIC_PAGE).
Personajes (antes Civiles; carpeta `characters/`): `contrato.ts` → `contract.ts` (`EntradaCivil` CharacterRequest
`{ description, species, profession, age, tone, seed }`, `CivilGenerado` GeneratedCharacter `{ payload, summary }`,
`ResultadoGeneracion` GenerationResult, `normalizarEntrada` normalizeRequest; listas `SPECIES_OPTIONS`, `PROFESSIONS`,
`AGES`, `TONES` con id inglés + label español) · `generar.ts` → `generate.ts` (`generarCivil` generateCharacter) ·
`mock.ts` (`generarCivilMock` generateCharacterMock) · `Civiles.tsx` → `characters.tsx` (`Civiles` Characters). Profesiones: `blacksmith innkeeper
guard farmer merchant priest scribe sailor minstrel healer`; edades `young adult elder`; tonos `everyday quaint grim
mysterious`. Los `name=` de los campos del formulario también en inglés.
