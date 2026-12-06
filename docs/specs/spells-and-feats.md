# Spec: conjuros y dotes en la base (ids enteros)

**Estado:** hecha, incluida la integración con el generador (ver [Pendiente](#pendiente)) · **Fecha:** 2026-11-30 ·
**Actualizada:** 2026-12-03 · **Relacionada:** [characters-web-api](characters-web-api.md),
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

## Seed (datos de ejemplo en `dev`)

- `apps/api/seeds/spells.json`: unos 20 conjuros de la SRD 5.2 con ids fijos, que cubran:
  - trucos y niveles 1 a 3;
  - las clases del seed de personajes (druida, mago, explorador, clérigo);
  - un ritual y uno de concentración.
- `apps/api/seeds/feats.json`: 8 dotes: 4 de origen (Alert, Lucky, Magic Initiate, Tough) y 4 generales.
- `pnpm --filter @repo/api db:seed` carga conjuros, dotes y personajes en ese orden. Es un upsert por id
  (idempotente), solo contra `dev`.
- La importación completa de la SRD (cerca de 340 conjuros) es otra tarea, con su propio script.

## Tests

- **pytest:**
  - los filtros de `/conjuros` (clase, nivel, orden por `(level, id)`);
  - el idioma con fallback a `en` si falta una traducción;
  - un 404;
  - el seed es idempotente.
- **Esquema:** un payload con `spells: [3, 42]` valida; con `"3"` (texto) también, mientras convivan ids viejos, si
  así se decide; con `[0]` no.
- **Paridad:** una fixture golden de un mago con conjuros por id y su `catalog`.

## Criterios de aceptación

- [ ] Las tablas `spells`, `spell_classes` y `feats` existen en `dev` por migración, y `compare_database_schema`
      `dev` contra `main` muestra solo eso. *(La migración está; la comparación se hace antes de mergear a `main`.)*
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
  en línea; `"3"` y `0` se rechazan (`test_character_rejects_text_uids_and_zero`).
- **Descripciones de la SRD:** completas en la base. Al modelo nunca se le pasan; solo `id:nombre(nivel)`.

## Pendiente

- **Importar la SRD completa:** el generador ya elige del catálogo ([etapa 2](../ai/stages.md#etapa-2-conjuros-y-dotes-por-id)),
  pero con 23 conjuros los niveles altos salen incompletos.
- **Generador y tarjetas:** `load_candidates` (`apps/api/agents/choices.py`) tiene que filtrar **`owner_id IS NULL`**:
  con las tarjetas en la misma tabla, sin ese filtro el modelo podría elegir tarjetas de usuarios.
- **Fixture golden de paridad:** un mago con conjuros por id y su `catalog`. Depende de
  [rules-engine-python](rules-engine-python.md).
