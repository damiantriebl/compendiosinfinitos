# Glosario: identificadores en inglés

Fuente única para nombrar cosas en el código. La regla general está en `AGENTS.md`: identificadores, archivos,
CSS y claves de datos en inglés; comentarios, JSDoc, commits y texto de interfaz en español.

Para términos de reglas se usan los de la SRD 2024 en inglés. Cuando un dato se **muestra** al usuario, la tabla
guarda un `id` en inglés y un `name` (o `label`) en español: el código y el JSON usan el `id`, la interfaz muestra
el `name`. La normalización acepta las dos formas.

## Paquetes y carpetas

| Antes | Ahora |
|---|---|
| `packages/hoja` · `@repo/hoja` | `packages/character-sheet` · `@repo/character-sheet` |
| `packages/reglas` · `@repo/reglas` | `packages/rules` · `@repo/rules` |
| `apps/api/hoja/campos.py` | `apps/api/character_sheet/fields.py` |
| `@repo/hoja/estilos.css` | `@repo/character-sheet/styles.css` |
| `apps/web/app/_compendio/` | `apps/web/app/_compendium/` |
| `apps/web/app/[tomo]/` | `apps/web/app/[tome]/` |

Las **rutas públicas** no cambian (son contenido): `/civiles`, `/ingresar`, `/hoja`, `/hoja/primitivas`,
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
| civil | civilian | |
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

- **Alineamientos:** `LG` Legal bueno · `NG` Neutral bueno · `CG` Caótico bueno · `LN` Legal neutral · `N` Neutral ·
  `CN` Caótico neutral · `LE` Legal malvado · `NE` Neutral malvado · `CE` Caótico malvado · `U` Sin alineamiento.
- **Tamaños:** `T` Diminuto · `S` Pequeño · `M` Mediano · `L` Grande · `H` Enorme · `G` Gargantuesco.
  En la hoja se escribe la abreviatura en español (`abbr`: D, P, M, G, E, Ga).
- **Tipos de daño:** `bludgeoning` contundente · `slashing` cortante · `piercing` perforante · `acid` ácido ·
  `cold` frío · `fire` fuego · `force` fuerza · `necrotic` necrótico · `psychic` psíquico · `radiant` radiante ·
  `lightning` relámpago · `thunder` trueno · `poison` veneno.
- **Propiedades de arma:** `finesse` sutil · `light` ligera · `thrown` arrojadiza · `versatile` versátil ·
  `two_handed` a dos manos · `ranged` distancia · `reach` alcance · `heavy` pesada.
- **Categorías:** `simple` sencilla · `martial` marcial. **Armaduras:** `light` ligera · `medium` media · `heavy` pesada.
- **Clases (id):** `barbarian bard warlock cleric druid ranger fighter sorcerer wizard monk paladin rogue civilian`
  (nombres: Bárbaro, Bardo, Brujo, Clérigo, Druida, Explorador, Guerrero, Hechicero, Mago, Monje, Paladín, Pícaro, Civil).
- **Especies (id):** `aasimar dragonborn elf dwarf gnome goliath human halfling orc tiefling`
  (Aasimar, Dracónido, Elfo, Enano, Gnomo, Goliat, Humano, Mediano, Orco, Tiefling).
- **Armas (id):** `quarterstaff dagger club greatclub handaxe sickle javelin spear light_hammer mace shortbow
  light_crossbow dart sling halberd longbow scimitar shortsword longsword rapier greataxe battleaxe whip greatsword
  flail warhammer` (Bastón, Daga, Garrote, Gran clava, Hacha de mano, Hoz, Jabalina, Lanza, Martillo ligero, Maza,
  Arco corto, Ballesta ligera, Dardo, Honda, Alabarda, Arco largo, Cimitarra, Espada corta, Espada larga, Estoque,
  Gran hacha, Hacha de batalla, Látigo, Mandoble, Mangual, Martillo de guerra).
- **Armaduras (id):** `padded leather studded_leather hide chain_shirt scale_mail breastplate half_plate ring_mail
  chain_mail splint plate` (Acolchada, Cuero, Cuero tachonado, Pieles, Camisote de mallas, Cota de escamas, Coraza,
  Media armadura, Cota de anillas, Cota de mallas, Bandas, Placas).
- **Monedas:** `cp` pc · `sp` pp · `ep` pe · `gp` po · `pp` ppt (cobre, plata, electro, oro, platino).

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
| `FichaCivil` · `FichaCivilApi` | `Civilian` · `CivilianPayload` |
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
civilian · `ficha-bestia.ts` monster · `reglas.test.ts` rules.test.

### JSON compacto (payload), versión 1

Regla: viaja solo lo que no se puede calcular. Si un valor calculable viene igual (en `over`, `hit` o `dc`),
gana sobre el cálculo. El esquema para Python y para el modelo se genera desde las tablas:
`pnpm --filter @repo/rules schema` escribe `apps/api/schemas/{civilian,monster}.schema.json`.

**Común:** `v` (versión, hoy 1) · `abilities` (puntuaciones `{STR…CHA}`) · `prof` (skills con competencia) ·
`expertise` (skills con maestría) · `saves` (salvaciones con competencia: en monstruos todas, en civiles solo las
que se suman a las de la clase) · `over` `{ ac, hp, init, pp, speed }` (valores fijados a mano).

**Referencias a la base:** conjuros y dotes viajan como `uid` (string). Si es homebrew y no está en la base, viaja
el dato mínimo en línea: conjuro `{ name, lvl, time?, range?, conc?, ritual?, mat?, notes? }`, dote `{ name, desc? }`.
La app trae de la base los `spellUids` / `featUids` y se los pasa a `toSheetValues(catalog)`.

**Civilian:** `name` · `species` · `bg` · `cls` (id de clase, con `sub` y `lvl` en la raíz; o multiclase
`[{ id, lvl, sub? }, …]`, la primera es la clase inicial) · `sub` · `lvl` · `weapons` (id de tabla o arma propia
`{ name, dice, dmg, props? }`) · `armor` · `shield` · `tools` · `langs` · `gear` · `traits` `[{ name, desc? }]` ·
`feats` · `spells` · `look` · `story` · `align` · `coins` `{ cp, sp, ep, gp, pp }`.

**Monster:** `name` · `size` · `type` · `align` · `cr` · `ac` · `ac_note` · `hd` · `speed` `{ walk, fly, swim, climb,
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
Civiles: `contrato.ts` → `contract.ts` (`EntradaCivil` CivilianRequest `{ description, species, profession, age, tone,
seed }`, `CivilGenerado` GeneratedCivilian `{ payload, summary }`, `ResultadoGeneracion` GenerationResult,
`normalizarEntrada` normalizeRequest; listas `SPECIES_OPTIONS`, `PROFESSIONS`, `AGES`, `TONES` con id inglés + label
español) · `generar.ts` → `generate.ts` (`generarCivil` generateCivilian) · `mock.ts` (`generarCivilMock`
generateCivilianMock) · `Civiles.tsx` → `civilians.tsx` (`Civiles` Civilians). Profesiones: `blacksmith innkeeper
guard farmer merchant priest scribe sailor minstrel healer`; edades `young adult elder`; tonos `everyday quaint grim
mysterious`. Los `name=` de los campos del formulario también en inglés.
