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
- **Distancias:** se guardan en metros; en inglés se muestran en pies (1,5 m = 5 ft).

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

| id | es | en | pt |
|---|---|---|---|
| `finesse` | sutil | Finesse | acuidade |
| `light` | ligera | Light | leve |
| `thrown` | arrojadiza | Thrown | arremesso |
| `versatile` | versátil | Versatile | versátil |
| `two_handed` | a dos manos | Two-Handed | duas mãos |
| `ranged` | distancia | Ranged | distância |
| `reach` | alcance | Reach | alcance |
| `heavy` | pesada | Heavy | pesada |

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

| id | es | en | pt |
|---|---|---|---|
| `quarterstaff` | Bastón | Quarterstaff | Bordão |
| `dagger` | Daga | Dagger | Adaga |
| `club` | Garrote | Club | Clava |
| `greatclub` | Gran clava | Greatclub | Clava Grande |
| `handaxe` | Hacha de mano | Handaxe | Machadinha |
| `sickle` | Hoz | Sickle | Foice Curta |
| `javelin` | Jabalina | Javelin | Azagaia |
| `spear` | Lanza | Spear | Lança |
| `light_hammer` | Martillo ligero | Light Hammer | Martelo Leve |
| `mace` | Maza | Mace | Maça |
| `shortbow` | Arco corto | Shortbow | Arco Curto |
| `light_crossbow` | Ballesta ligera | Light Crossbow | Besta Leve |
| `dart` | Dardo | Dart | Dardo |
| `sling` | Honda | Sling | Funda |
| `halberd` | Alabarda | Halberd | Alabarda |
| `longbow` | Arco largo | Longbow | Arco Longo |
| `scimitar` | Cimitarra | Scimitar | Cimitarra |
| `shortsword` | Espada corta | Shortsword | Espada Curta |
| `longsword` | Espada larga | Longsword | Espada Longa |
| `rapier` | Estoque | Rapier | Rapieira |
| `greataxe` | Gran hacha | Greataxe | Machado Grande |
| `battleaxe` | Hacha de batalla | Battleaxe | Machado de Batalha |
| `whip` | Látigo | Whip | Chicote |
| `greatsword` | Mandoble | Greatsword | Espada Grande |
| `flail` | Mangual | Flail | Mangual |
| `warhammer` | Martillo de guerra | Warhammer | Martelo de Guerra |

#### Armaduras

| id | es | en | pt |
|---|---|---|---|
| `padded` | Acolchada | Padded Armor | Acolchoada |
| `leather` | Cuero | Leather Armor | Couro |
| `studded_leather` | Cuero tachonado | Studded Leather Armor | Couro Batido |
| `hide` | Pieles | Hide Armor | Gibão de Peles |
| `chain_shirt` | Camisote de mallas | Chain Shirt | Camisão de Malha |
| `scale_mail` | Cota de escamas | Scale Mail | Brunea |
| `breastplate` | Coraza | Breastplate | Peitoral |
| `half_plate` | Media armadura | Half Plate Armor | Meia-Armadura |
| `ring_mail` | Cota de anillas | Ring Mail | Cota de Anéis |
| `chain_mail` | Cota de mallas | Chain Mail | Cota de Malha |
| `splint` | Bandas | Splint Armor | Cota de Talas |
| `plate` | Placas | Plate Armor | Armadura de Placas |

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
`pnpm --filter @repo/rules schema` escribe `apps/api/schemas/{character,monster}.schema.json`.

**Común:** `v` (versión, hoy 1) · `abilities` (puntuaciones `{STR…CHA}`) · `prof` (skills con competencia) ·
`expertise` (skills con maestría) · `saves` (salvaciones con competencia: en monstruos todas, en personajes solo las
que se suman a las de la clase) · `over` `{ ac, hp, init, pp, speed }` (valores fijados a mano).

**Referencias a la base:** conjuros y dotes viajan como `uid` (string). Si es homebrew y no está en la base, viaja
el dato mínimo en línea: conjuro `{ name, lvl, time?, range?, conc?, ritual?, mat?, notes? }`, dote `{ name, desc? }`.
La app trae de la base los `spellUids` / `featUids` y se los pasa a `toSheetValues(catalog)`.

**Character:** `name` · `species` · `bg` (id de `BACKGROUNDS` o texto) · `cls` (id de clase o nombre de una
homebrew, con `sub` y `lvl` en la raíz; o lista `[{ id, lvl, sub?, hd?, saves?, cast? }, …]`, la primera es la clase
inicial; `hd`/`saves`/`cast` solo en una homebrew, que con ellos viaja siempre en forma de lista) · `sub` (id de
`SUBCLASSES` o texto) · `lvl` · `weapons` (id de tabla o arma propia
`{ name, dice, dmg, props? }`) · `armor` · `shield` · `tools` · `langs` · `gear` · `traits` `[{ name, desc? }]` ·
`feats` · `spells` · `look` · `story` · `align` · `coins` `{ cp, sp, ep, gp, pp }`.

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
Utilidades propias: `rotulo` → `eyebrow` · `ficha-texto` → `mono-caps` · `display` igual.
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
