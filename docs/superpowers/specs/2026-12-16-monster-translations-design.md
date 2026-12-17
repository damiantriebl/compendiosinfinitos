# Traducción de los monstruos de la SRD al español y al portugués

## Intención

El Bestiario va a tener un listado con filtros (el proyecto siguiente) y una ficha por criatura. Hoy los 330 monstruos
de la SRD 5.2.1 están en la base solo en inglés: en `/es` el listado diría «Adult Red Dragon» y buscar «dragón» no
encontraría nada. El usuario pidió **traducir todo**: los nombres y toda la prosa de los bloques, al español y al
portugués.

También dijo cómo va a ser el mantenimiento: **«no van a estar sincronizados al principio; cada tanto vamos a correr un
script que sincronice en todos los idiomas, incluyendo los homebrew»**. De ahí salen dos requisitos:

- Una traducción que falta o quedó vieja no rompe nada: se cae al texto original.
- Cada traducción guarda de qué texto salió, para que ese script encuentre lo que falta o cambió.

Y pidió, ya con el diseño aprobado, que **la unidad de distancia (metros o pies) se elija con una función** y no quede
fija en la prosa de cada idioma. Por eso las distancias de los textos van como marcadores (ver «Distancias»).

## Objetivos

- Nombres y prosa de los 330 monstruos en `es` y `pt`, en archivos versionados por lote, validados por un chequeo
  automático y cargados por el seed.
- Una columna `texts` en `monsters` con las traducciones por idioma.
- Una función en `@repo/rules` que aplica las traducciones sobre el payload antes de armar el bloque, con caída al
  inglés campo por campo.
- Los términos fijos del bloque de estadísticas en `docs/glossary.md`, antes de traducir, para que los once lotes
  digan lo mismo.

## No objetivos

- El script de sincronización. Este proyecto deja lo que necesita (origen y hash de cada traducción, y el chequeo como
  módulo importable), pero no lo construye.
- Rutas de la API y el listado con filtros: es el proyecto siguiente.
- Traducir criaturas de usuarios: todavía no existen.
- Cambiar lo que el motor ya escribe en tres idiomas (ataques, salvaciones, velocidades, sentidos, VD).

## Anti-objetivos

- Un número traducido distinto del inglés: dados, CD, bonos, usos por día o distancias mal convertidas.
- Términos distintos entre lotes («Multiataque» en uno, «Ataque múltiple» en otro).
- Una traducción vieja emparejada con otro rasgo porque cambiaron las posiciones.
- Palabras en inglés sueltas en la prosa traducida.

## Enfoques

**Dónde se guardan.** El usuario dijo «arrancá la traducción» después de esta propuesta:

- **Elegido: una columna `texts` (JSONB) por idioma, que pisa por posición los textos del payload.** Es lo que ya hace
  la web con las criaturas de muestra (`creatureStatBlock` empareja el diccionario con las reglas). El resto del
  catálogo ya guarda los textos por idioma en JSONB (`names`, `descriptions`).
- Descartado: un payload por idioma. Triplica las decisiones (dados, CD, saving throws) y se desincronizan.
- Descartado: una tabla `monster_texts` aparte. Suma joins y se aparta del resto del catálogo.

**Quién traduce.** Decisión del constructor (Claude):

- **Elegido: subagentes de Claude en la sesión, a archivos versionados.** Quedan revisables en git, el seed es el
  mismo en `dev`, `test` y `main`, y el chequeo corre en CI.
- Descartado por ahora: un script con el modelo de la API (OpenAI) que escribe directo en la base. Es lo que va a ser
  el script de sincronización, pero hoy el environment `production` no tiene `OPENAI_API_KEY`, y las traducciones de
  la SRD no quedarían revisadas en git.

## Diseño

### Datos

Migración nueva, solo expand: `monsters.texts` JSONB `NOT NULL DEFAULT '{}'`. Los nombres traducidos van en la columna
`names` que ya existe (`{ en, es, pt }`).

```json
{
  "es": {
    "source": "en",
    "source_hash": "sha256 de los textos de origen",
    "tag": "Mago",
    "langs": ["habla de las profundidades; telepatía 36 m"],
    "gear": ["ballesta ligera", "espada corta"],
    "speed_text": "…",
    "sense_notes": { "darkvision": "…" },
    "res": [null, "…"],
    "traits": [{ "name": "Anfibio", "desc": "El aboleth puede respirar aire y agua." }],
    "actions": [
      { "name": "Tentáculo", "desc": "Si el objetivo es una criatura Grande o menor…" },
      { "name": "Esclavizar", "reach": "una criatura a 9 m o menos que el aboleth tenga hechizada o agarrada", "desc": "…" }
    ],
    "bonus": [],
    "reactions": [],
    "legendary": []
  },
  "pt": {}
}
```

- Cada idioma trae solo los campos que el inglés tiene como texto. Hoy son:
  - `langs` (200 monstruos), `tag` (91), `gear` (45), `sense_notes` (7) y `speed_text` (5);
  - cuatro entradas de texto libre en `res`, `vuln` y `cond_imm`;
  - los 1.356 rasgos y acciones;
  - el `reach` de 125 acciones de salvación, que es texto («each creature in a 90-foot-long, 5-foot-wide Line»).
- `res`, `imm`, `vuln` y `cond_imm` van con el mismo largo que en el payload: `null` donde el inglés tiene un id (el id
  ya se traduce solo) y el texto traducido donde tiene texto libre.
- `reach` va solo en las acciones donde el inglés lo tiene como texto; donde es un número (metros) no va, porque el
  motor lo escribe.
- En las acciones estructuradas, `desc` es solo lo que sigue al daño. Si el inglés empieza con coma («, and the
  target has the Prone condition.»), la traducción también.
- `source` es el idioma del que se tradujo (`en` en la SRD; en un homebrew, el idioma en que se escribió).
  `source_hash` es el sha256 de los textos de origen tal como los vio el traductor.

### Distancias: marcadores y unidad elegible

Las distancias de la prosa (en `desc`, `reach`, `langs`, `speed_text` y `sense_notes`), en los tres idiomas, van como
un marcador con los metros, la misma unidad que guarda el payload: `⟦18⟧`, `⟦6/18⟧` (un rango). Las escribe una sola
función, con la unidad que se pida.

- **Formas.** El inglés necesita saber cómo se escribía la distancia para reproducir la SRD letra por letra:
  - `⟦9|feet⟧` → «30 feet» o «9 meters»;
  - `⟦36|ft⟧` → «120 ft» o «36 m» (el punto de «ft.» queda en el texto);
  - `⟦18|foot⟧` → «60-foot» o «18-meter»;
  - `⟦1500|mile⟧` → «1 mile» o «1.5 km».

  En español y portugués van sin forma (`⟦18⟧` → «18 m» o «60 pies» / «60 pés»), salvo `mile` («1 milla», «1,5 km»).
- **«O más».** Un `+` después del número: `⟦6+|feet⟧` → «20+ feet» o «6+ meters» (19 casos de «moved 20+ feet
  straight»).
- **Pulgadas.** No llevan marcador (9 frases, casi todas «as narrow as 1 inch»): la traducción las escribe en
  centímetros («2,5 cm»). Con la unidad en pies, esas frases quedan en centímetros.
- **Pies exactos.** Los pies de un marcador salen de los metros sin redondear a múltiplos de 5 (0,6 m → 2 pies), para
  reproducir los «2 feet» y «1-foot» de la SRD. Lo calculado por el motor (alcances, velocidades, sentidos) sigue con
  `metersToFeet`.
- **Unidad.** `toStatBlock(locale, { unit })`, con `unit` = `"m"` o `"ft"`. Por defecto, la del idioma: pies en inglés,
  metros en español y portugués. Usa la unidad en lo que calcula y en los marcadores. Dónde la elige el usuario se
  decide en el proyecto del listado.
- **El inglés del seed también lleva marcadores.** `build_monster_seed.py` los pone al final. Antes, el parser corrige
  los errores de `pdftotext`: «5-footwide» → «5-foot-wide» (19 casos) y «30foot» → «30-foot» (3). El test contra el PDF
  sigue comparando letra por letra, con pies.
- **Lo que no cambia:** la ficha de personaje y las criaturas de muestra de la web, que no tienen marcadores. Un texto
  sin marcadores se muestra tal cual.

### Aplicar las traducciones: `applyMonsterTexts`

Va en `packages/rules` y la usa quien arma el bloque: el test ahora, y la web cuando lea los monstruos de la API (en el
proyecto siguiente).

```ts
applyMonsterTexts(payload: MonsterPayload, texts?: MonsterTexts): MonsterPayload
```

- Sin `texts`, devuelve el payload tal cual (inglés).
- **Campo por campo:** un campo se reemplaza solo si tiene la forma del original. Si una lista tiene otro largo, ese
  campo queda en inglés y lo demás se traduce igual. En las entradas, cambian `name` y `desc`, y en las acciones,
  `reach` cuando el original es texto.
- `MonsterTexts` incluye `name`, que sale de `names[locale]`.
- No mira `source_hash`: una traducción vieja pero con la forma correcta se muestra igual (la arregla el script de
  sincronización).

### Archivos de traducción

`apps/api/scripts/srd/monster_texts/monsters-NN.json`, 11 lotes de unas 3.000 palabras en inglés cada uno. Los rangos
de ids son fijos, en el código; el constructor los elige equilibrando por palabras.

```json
{
  "1": {
    "_en": "Aboleth",
    "_source_hash": "…",
    "names": { "es": "Aboleth", "pt": "Abolete" },
    "es": { "langs": ["…"], "traits": [{ "name": "…", "desc": "…" }] },
    "pt": { "…": "…" }
  }
}
```

- Un lote que falta no frena el seed: sus monstruos quedan en inglés.
- Los nombres traducidos viven en los lotes. A `monster_names.tsv` le quedan `id` y `en`; se sacan las columnas `es` y
  `pt`, que estaban vacías, para no tener dos fuentes.

### Módulo y comandos

`scripts/srd/monster_texts.py` lee el inglés de `seeds/monsters.json`, así que no necesita el PDF y corre en CI:

- `--dump <lote>`: el inglés del lote con la forma del archivo, `_en` y `_source_hash`, para el traductor.
- `--check <lote>`: valida un lote (ver abajo). Sin lote, valida todos los que existen.
- `--write`: valida todos y vuelve a escribir `names` y `texts` en `seeds/monsters.json`, sin tocar los payloads.
- `build_monster_seed.py`, que arma los payloads desde el PDF, también aplica los lotes al final, para que
  regenerar desde el PDF no borre las traducciones.
- El chequeo es una función importable (`check_texts(english, translated, locale)`), para que el script de
  sincronización valide lo que devuelva un modelo antes de guardarlo.

### Qué revisa el chequeo

Si algo de esto falla, no se escribe nada. Por monstruo y por idioma:

1. **Lote:** los ids exactos del lote; `_en` igual al nombre en inglés.
2. **Hash:** `_source_hash` igual al actual. Si no coincide, es un aviso («viejo») y se carga igual. En esta primera
   vuelta tienen que coincidir todos.
3. **Forma:** los mismos campos que el inglés, el mismo largo en cada lista, `name`, `desc` y `reach` no vacíos donde
   el inglés los tiene, y la coma inicial conservada. Los textos no pasan los topes de largo de `fromPayload`.
4. **Números:** los mismos dados (`2d6`), CD, bonos `+N`, usos («3/Day» → «3/día»), recargas («Recharge 5–6») y
   puntos de golpe.
5. **Distancias** (en `desc`, `reach`, `langs`, `sense_notes` y `speed_text`):
   - los mismos marcadores que el inglés, con los mismos metros;
   - en español y portugués, sin forma o con `mile`;
   - ninguna distancia escrita a mano: no quedan «N m», «N km», «feet», «foot», «ft», «pies», «pés», «lb» ni «libras».
6. **Párrafos:** la misma cantidad de saltos de línea.
7. **Términos:**
   - los conjuros del inglés que están en `seeds/spells.json`, con su nombre en el idioma;
   - las condiciones, con el nombre de `CONDITIONS`;
   - el equipo que está en la Forja, con el nombre de la Forja.
8. **Inglés suelto:** una lista corta de palabras («the», «and», «creature», «damage», «Saving Throw», «Attack Roll»)
   cuenta como error.
9. **Nombres:** no vacíos, sin `;` ni saltos de línea, y sin repetidos dentro del idioma.

### Criterios de traducción

- **Español:**
  - **Nombres:** el oficial de la SRD 5.1 en español (`C:/tmp/srd/es.txt`; un helper lista los nombres de sus
    bloques) cuando el monstruo existe ahí. Si no, una traducción propia.
  - **Prosa:** la de la 2024, traducida. No se copia la 5.1, porque los textos cambiaron.
  - Voseo, `docs/glossary.md` y marcadores para las distancias.
- **Portugués:** traducción propia, con los mismos criterios.
- **Términos fijos:** una sección «Bloque de estadísticas» en `docs/glossary.md`, escrita antes de traducir. Está
  alineada con lo que el motor ya imprime («Impacto», «Fallo», «Éxito: mitad de daño», «CD», «en su guarida»), con
  las etiquetas de la ficha y con la criatura de muestra («Ataque múltiple», «Embestida»). Esta es la tabla:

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

  Los nombres de rasgos y acciones que se repiten en más de un lote y no están acá los agrega el constructor al
  glosario antes de despachar los lotes.

- **Cómo se traduce:** un subagente por lote, con los dos idiomas. Recibe el `--dump`, el glosario, los nombres de
  conjuros, condiciones y equipo que aparecen en su lote, y la lista de nombres de la SRD 5.1. Después de cada lote,
  el constructor corre `--check` y corrige o lo devuelve.

### Pruebas

- **`srd-monsters.test.ts`:**
  - los 330 se arman en `es` y `pt` con `applyMonsterTexts`, sin avisos;
  - ningún texto traducido tiene «ft.» ni «feet»;
  - un monstruo sin traducción se ve en inglés.
- **`applyMonsterTexts`:** caída por campo (una lista con otro largo queda en inglés), coma inicial, nombre e ids
  `null` en `res`.
- **pytest:**
  - `check_texts` sobre todos los lotes versionados contra `seeds/monsters.json`, para que CI ataje un lote roto;
  - el seed carga `names` y `texts`, y es idempotente;
  - la migración, ensayada con `db:rehearse`.

### Puesta en marcha

Migración ensayada, después en `dev`, el seed y los tests. Al mergear, `migrate-production.yml` aplica la columna y el
seed en `main`, porque cambian `migrations/` y `seeds/`. Va un PR con la infraestructura y los lotes que pasen el
chequeo; si alguno se atrasa, entra en otro PR («no van a estar sincronizados al principio»).

## Lo que deja listo para el script de sincronización

- `texts[locale].source` y `source_hash` permiten encontrar lo que falta o quedó viejo, en cualquier dirección. Un
  homebrew escrito en español se traduciría a `en` y `pt`.
- `check_texts` es importable y valida la salida de un modelo con las mismas reglas.
- **Queda abierto para después:** cómo conviven los textos de la SRD que vienen de los archivos con los que escriba
  el script. Hoy el seed pisa `texts` en cada carga.

## Lo que queda para el constructor

- Los rangos exactos de los lotes.
- La lista exacta de palabras en inglés prohibidas.
- Los monstruos que la 2024 renombró respecto de la 5.1 (Goblin Warrior): un nombre armado desde el oficial.
- Las tolerancias de la conversión de distancias: «a 10-foot-radius Sphere» → «una esfera de 3 m de radio», «within 5
  feet» → «a 1,5 m o menos».
