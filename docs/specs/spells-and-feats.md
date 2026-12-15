# Spec: conjuros y dotes en la base (ids enteros)

:::info Estado
**Implementada.** El catálogo con ids enteros (migración `1bb82d9b330c`, rutas `/conjuros` y `/dotes`) entró el
2026-12-01 (`99de77f`). La elección por id en el paso 2 del generador, el 2026-12-06 con el PR #15 (`e16bf3c`). La SRD
completa (338 conjuros con duración, componentes y «a niveles superiores», y 17 dotes, incluidas las 7 `epic_boon`),
el 2026-12-07 con el PR #21 (`b0c4ac8`).

**Cómo funciona hoy:** [Catálogo de la API](../api/catalog.md) y
[Generar un personaje](../architecture/flow-generate-character.md).

**Qué cambió respecto del plan:** del «Pendiente» de abajo, la importación de la SRD ya está hecha, salvo un punto:
`apps/api/agents/progression.py` todavía usa ids fijos del seed (`BACKGROUND_FEATS`, `FEAT_ABILITY_PREREQUISITES`,
`EXCLUDED_FEATS`). Los textos en portugués siguen siendo solo los de los 23 conjuros originales. La fixture golden
sigue esperando al motor en Python. La decisión 2 («embeddings solo si se busca por descripción») cambió: hay
vectores de conjuros (`spell_embeddings`, migración `92598f385d14`, 2026-12-13) para elegir conjuros afines a la
historia. Desde `f8b845e` (2026-12-13) el paso 2 los usa: embebe el texto del personaje y en cada casillero pone
primero los 20 conjuros más cercanos (5 en los trucos), con la primera oración de su descripción; el `enum` no cambia
y, si OpenAI tarda más de 5 s o falla, el mensaje sale como antes (ver
[el diseño](../superpowers/specs/2026-12-13-spell-choices-rag-design.md)).
:::

**Estado:** hecha, incluidas la integración con el generador y la SRD completa (ver [Pendiente](#pendiente)) · **Fecha:** 2026-11-30 ·
**Actualizada:** 2026-12-06 · **Relacionada:** [characters-web-api](characters-web-api.md),
[rules-engine-python](rules-engine-python.md), [auth-and-limits](auth-and-limits.md)

## Contexto

- El payload referencia conjuros y dotes por id para no gastar tokens ni repetir texto (`packages/rules/src/refs.ts`),
  pero **no existe la base de conjuros ni de dotes**. En `dev` solo está la tabla `characters`.
- Sin catálogo, los lanzadores (druidas, clérigos, magos, exploradores) salen sin conjuros: el generador no tiene de
  dónde elegirlos.
- El generador va a elegir conjuros **por id entero** (`spells: [3, 18, 42]`): el código arma la lista de candidatos
  desde la base y el modelo elige de un `enum` (skill `langchain-agents`, `spells.py`).
- `asUid` (`refs.ts:38-41`) ya acepta números, pero el JSON Schema todavía dice `string`.

## Decisiones

1. **Ids enteros fijos**, escritos en el archivo de datos, nunca autoincrementales ni reusados. Un payload guardado
   apunta siempre al mismo conjuro en `dev`, `test` y `main`. Vale **solo para la SRD**: las tarjetas de los usuarios
   toman sus ids de una secuencia desde 1.000.000 ([user-cards](user-cards.md)).
2. **Tabla relacional.** "Conjuros de esta clase hasta este nivel" es un join con índice; no hace falta un grafo.
   Embeddings solo si más adelante se busca por descripción.
3. **Textos por idioma en JSONB** (`{ es, en, pt }`), como el resto del proyecto.
4. **El homebrew sigue en línea** en el payload (`{ name, lvl, … }`), no en la tabla. Desde
   [user-cards](user-cards.md) también hay **tarjetas** del usuario en la tabla; el homebrew en línea queda para lo que
   se escribe a mano en la hoja y para la copia que deja una tarjeta borrada.
5. **Fuente:** SRD 5.2, licencia CC-BY-4.0, con la atribución en la UI y en `docs/`.

## Modelo de datos

### `spells`

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `integer` PK | Fijo, del archivo de datos |
| `level` | `smallint` | 0 = truco |
| `school` | `varchar(20)` | Id en inglés: `evocation` |
| `names` | `jsonb` | `{ "es": "Bola de fuego", "en": "Fireball", "pt": "Bola de Fogo" }` |
| `descriptions` | `jsonb` | Texto completo por idioma |
| `casting_time`, `range` | `jsonb` | Por idioma: `{ "es": "1 acción", … }` |
| `concentration`, `ritual`, `material` | `boolean` | |
| `source` | `varchar(20)` | `srd-5.2` |

### `spell_classes`

`(spell_id integer → spells.id, class_id varchar(20))`, con PK compuesta e índice `(class_id, spell_id)`.

### `feats`

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `integer` PK | Fijo |
| `category` | `varchar(20)` | `origin`, `general`, `fighting_style`, `epic_boon` |
| `names`, `descriptions` | `jsonb` | Por idioma |
| `prerequisite` | `jsonb` null | Por idioma, texto |
| `source` | `varchar(20)` | `srd-5.2` |

Modelos SQLModel en `apps/api/catalog/models.py`, con una migración de Alembic (`pnpm db:revision "spells and
feats"`) revisada a mano.

## Cambio en el esquema del payload

En `packages/rules/src/schema.ts`, `spells` y `feats` pasan de `str("uid de la base.")` a:

```ts
spells: list({ anyOf: [{ type: "integer", minimum: 1, description: "Id de la base." }, /* homebrew igual que hoy */] }),
feats: list({ anyOf: [{ type: "integer", minimum: 1, description: "Id de la base." }, /* homebrew */] }),
```

- `pnpm --filter @repo/rules schema` regenera `apps/api/schemas/character.schema.json`.
- `refs.ts`: el `Catalog` pasa a indexar por el id como texto (`String(id)`, que es lo que ya hace `asUid`). Los
  tests de `rules.test.ts` que usan uids string (`sp_fire_bolt`) pasan a números.
- Payloads guardados con uids string: hoy no hay ninguno (la tabla está vacía), así que no hace falta migrar datos.
- Revisar la proyección del esquema para el modelo: sigue dentro de 24 opcionales y 16 uniones.

## Endpoints

| Método y ruta | Para qué | Salida |
| --- | --- | --- |
| `GET /conjuros?clase=wizard&nivel_max=3&locale=es` | Candidatos para el generador y buscador de la UI | `[{ id, level, name, school }]` ordenado por `(level, id)` |
| `GET /conjuros/{id}?locale=es` | Detalle | Conjuro completo en el idioma pedido |
| `GET /dotes?categoria=origin&locale=es` | Lista | `[{ id, category, name }]` |
| `GET /dotes/{id}?locale=es` | Detalle | Dote completa |

- Rutas públicas en español y claves JSON en inglés, como `/personajes`.
- El BFF ([characters-web-api](characters-web-api.md)) no llama a estos endpoints: arma el `catalog` con una consulta
  directa, `select … where id = any(:ids)`, a partir de `character.spell_ids`.
- El orden por `(level, id)` es parte del contrato: el generador depende de que los candidatos sean deterministas, así
  la gramática del `enum` se cachea.

## Integración con el generador

- `SpellCatalog` (plantilla de la skill, `agents/catalog.py`) se implementa contra la base:
  `spells_for(class_id, max_level)` hace un join con `spell_classes`.
- El nivel máximo de conjuro por clase sale del motor en Python ([rules-engine-python](rules-engine-python.md)), no
  de la aproximación de `spells.max_spell_level`.
- El generador valida que cada id elegido esté entre los candidatos, y el BFF valida que exista al calcular la hoja.

### Cómo quedó

Detalle en [etapa 2](../ai/stages.md#etapa-2-conjuros-y-dotes-por-id).

- No hay `SpellCatalog`. `load_candidates` (`apps/api/agents/choices.py`):
  - hace el join con `spell_classes` y ordena por `(level, id)`;
  - filtra `owner_id IS NULL`: solo la SRD, nunca tarjetas de usuarios ([user-cards](user-cards.md));
  - el nivel se filtra en Python (`build_slots`).
- El nivel máximo, los trucos y los preparados salen de tablas de la SRD copiadas en `apps/api/agents/progression.py`,
  hasta que exista el motor en Python. Faltan:
  - los espacios de conjuro;
  - Eldritch Knight y Arcane Trickster;
  - Mystic Arcanum.
- `pick` descarta los ids que no están entre los candidatos. Del lado de la hoja no hay otra validación: `catalog_for`
  deja afuera un id que no existe, y la hoja lo muestra tal cual.
- Las dotes fijas por trasfondo, el requisito de Grappler y la exclusión de Ability Score Improvement usan ids del
  seed (`BACKGROUND_FEATS`, `FEAT_ABILITY_PREREQUISITES`, `EXCLUDED_FEATS`).

## Seed (datos de ejemplo en `dev`)

- `apps/api/seeds/spells.json`: los 338 conjuros de la SRD 5.2.1, sacados del PDF oficial (CC-BY-4.0) con
  `apps/api/scripts/srd/` (ver su README).
  - Cada conjuro trae stats completos, texto, «a niveles superiores» y clases.
  - Los ids 1–23 son los del seed original y no cambian. Los demás siguen en orden alfabético inglés.
  - En español, todo traducido: el texto, «a niveles superiores» y los materiales salen de
    `scripts/srd/spell_texts_es.json`. En portugués están los nombres, el tiempo de lanzamiento, el alcance y la
    duración. El texto sigue en inglés, salvo los resúmenes de los 23 originales.
- `apps/api/seeds/feats.json`: las 17 dotes de la SRD 5.2.1:
  - 4 de origen: Alert, Magic Initiate, Savage Attacker, Skilled;
  - 2 generales: Ability Score Improvement, Grappler;
  - 4 de estilo de combate: Archery, Defense, Great Weapon Fighting, Two-Weapon Fighting;
  - 7 dones épicos (Boon of …).
  - El texto en inglés (descripción, un párrafo por beneficio, y requisito) sale del PDF con
    `scripts/srd/build_feat_seed.py`. En es/pt son resúmenes del proyecto.
- `pnpm --filter @repo/api db:seed` carga conjuros y dotes. Es un upsert por id (idempotente), solo contra `dev`, y no
  toca las tarjetas de los usuarios. El seed de personajes de [characters-web-api](characters-web-api.md) todavía no
  existe.

## Tests

- **pytest:**
  - los filtros de `/conjuros` (clase, nivel, orden por `(level, id)`);
  - el idioma con fallback a `en` si falta una traducción;
  - un 404;
  - el seed es idempotente.
- **Esquema:** un payload con `spells: [3, 42]` valida; con `"3"` (texto) o `[0]`, no (ver
  [Preguntas cerradas](#preguntas-cerradas)).
- **Paridad:** una fixture golden de un mago con conjuros por id y su `catalog`.

## Criterios de aceptación

- [x] Las tablas `spells`, `spell_classes` y `feats` existen en `dev` por migración. *(Al 2026-12-06, `dev`, `main` y
      `test` están en la misma revisión, y `compare_database_schema` entre `dev` y `main` sale vacío.)*
- [x] `GET /conjuros?clase=druid&nivel_max=1` devuelve los del seed, ordenados y en el idioma pedido.
- [x] `POST /personajes` acepta `spells: [3, 18]` y la hoja calculada muestra sus nombres.
- [x] Correr el seed dos veces deja la misma cantidad de filas.

## Cómo llegan los nombres a la hoja

- `GET /personajes/{id}` y `GET /compartidos/{token}` devuelven, junto al payload, un `catalog` con los conjuros y
  dotes que el payload referencia por id, ya en un idioma (`?locale=`; por defecto, el del personaje). Lo arma
  `catalog_for` en `apps/api/catalog/lookup.py` con una consulta por tabla. Resuelve solo la SRD y las tarjetas del
  dueño del personaje ([user-cards](user-cards.md)): un id de una tarjeta ajena queda afuera.
- La web lo pasa a `Character.toSheetValues({ catalog })`. Un id que no está en la base queda afuera del `catalog` y
  la hoja lo muestra tal cual.
- Al guardar, `Character.fromSheetValues(values, locale, catalog)` usa `idByName` (`packages/rules/src/refs.ts`) para
  volver del nombre al id: un conjuro de la base sigue siendo un id y no se convierte en homebrew. El nombre se compara
  sin mayúsculas ni espacios de más. Antes de `idByName` mira las claves ocultas `extra.spell_refs` y
  `extra.feat_refs`, que recuerdan a qué id apunta cada fila ([user-cards](user-cards.md#hoja)).

## Fuera de alcance

- La importación completa de la SRD.
- Homebrew en la tabla (creado por usuarios): lo resolvió [user-cards](user-cards.md).
- Búsqueda por descripción y embeddings.
- Equipo y objetos mágicos en la base.

## Preguntas cerradas

- **Ids viejos en texto (`"sp_fire_bolt"`):** se cortaron. El esquema acepta solo enteros (`minimum: 1`) u homebrew
  en línea; `"3"` y `0` se rechazan (`test_character_rejects_text_uids_and_zero`). El lector de `@repo/rules` es más
  tolerante: lee `"3"` como 3.
- **Descripciones de la SRD:** el texto completo de la SRD 5.2.1, en inglés y en español (traducción del proyecto,
  con voseo y los términos de `docs/glossary.md`). En portugués solo los 23 conjuros originales tienen un resumen de
  unos 200 caracteres. Al modelo nunca se le pasan; solo `id:nombre(nivel)`.

## Pendiente

- **Importar la SRD completa:** el generador ya elige del catálogo ([etapa 2](../ai/stages.md#etapa-2-conjuros-y-dotes-por-id)),
  pero con 23 conjuros los niveles altos salen incompletos. La importación tiene que:
  - llenar `duration`, `verbal`, `somatic`, `material_text` y `higher_levels`. Las columnas existen desde
    [user-cards](user-cards.md) y en el seed están vacías;
  - traer las dotes que faltan, incluidas las de `epic_boon`;
  - cambiar los ids del seed que usa `apps/api/agents/progression.py` por búsquedas por nombre o categoría.
- **Fixture golden de paridad:** un mago con conjuros por id y su `catalog`. Depende de
  [rules-engine-python](rules-engine-python.md).
