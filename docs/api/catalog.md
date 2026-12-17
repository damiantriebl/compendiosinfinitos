---
title: Catálogo (catalog/)
sidebar_label: Catálogo
sidebar_position: 8
description: Conjuros, dotes, Herbolario, Forja y Bestiario de la SRD con ids enteros estables, las tarjetas de cada usuario, la comunidad, los favoritos, qué pasa con los personajes al borrar una tarjeta y los vectores de los conjuros.
---

`apps/api/catalog/` sirve todo lo que un personaje referencia **por id**: conjuros, dotes, entradas del Herbolario
(venenos, pociones, ungüentos…) y objetos de la Forja (armas, armaduras, objetos mágicos, baratijas y equipo). En cada
tabla conviven la **SRD 5.2.1** (cargada desde `seeds/*.json`, sin dueño) y las **tarjetas** que escribe cada usuario
(con dueño, privadas o publicadas para la comunidad). Además resuelve el `catalog` que acompaña a cada personaje para
que la hoja muestre nombres en vez de ids.

## Cómo se usa

Las cuatro familias de rutas tienen la misma forma (detalle de cada una en la [referencia de endpoints](./endpoints.md)):

| Prefijo | Tabla | Filtros propios de la lista | Orden de la lista |
| --- | --- | --- | --- |
| `/conjuros` | `spells` + `spell_classes` | `clase`, `nivel_max` | `(level, id)` |
| `/dotes` | `feats` | `categoria` | `id` |
| `/herbolario` | `herbs` | `categoria` | `id` |
| `/forja` | `forge_items` | `categoria`, `seccion`, `rareza`, `sintonizacion` (`si`/`no`) | `(category, section, id)` |

Todas suman `q` (parte del nombre), `origen`, `limite` (1–200) y `locale` (por defecto `es`). Cada familia tiene
`GET` de lista y de detalle con sesión opcional, `POST`/`PUT`/`DELETE` de tarjetas con sesión, y
`PUT`/`DELETE …/{id}/favorito` para la estrella.

```http
GET /conjuros?clase=druid&nivel_max=1&locale=es           # SRD (y mis tarjetas, si hay sesión)
GET /forja?categoria=weapon&seccion=martial_melee&q=espada
GET /herbolario?origen=comunidad                          # publicadas por cualquiera
PUT /dotes/6/favorito                                     # estrella (pide sesión)
```

El catálogo de la SRD se carga con:

```sh
pnpm --filter @repo/api db:seed             # solo contra el branch dev de Neon
pnpm --filter @repo/api db:seed --force     # otro branch, a propósito
pnpm --filter @repo/api db:embed            # después: vectores de los conjuros nuevos o cambiados
```

`scripts/seed.py` llama a `seed_catalog` (`catalog/seed.py`) y hace el `commit`. Hoy carga 338 conjuros, 17 dotes, 40
entradas del Herbolario, 517 objetos de la Forja y 332 criaturas (330 de la SRD y 2 de «Compendios»).

## El flujo paso a paso

### Quién ve qué

```mermaid
flowchart TD
  req["GET /conjuros, /dotes, /herbolario o /forja"] --> user{"¿Authorization?"}
  user -- no --> anon["OptionalUser = None, sin pedir el verificador"]
  user -- sí --> verify["Se verifica igual que CurrentUser: 401, 403 o 503"]
  anon --> origin
  verify --> origin{"¿origen?"}
  origin -- "(ninguno)" --> def["SRD + mis tarjetas (visible_to)"]
  origin -- todos --> all["SRD + mías + publicadas"]
  origin -- srd --> srd["owner_id IS NULL"]
  origin -- comunidad --> pub["published_at IS NOT NULL"]
  origin -- mios --> mine["owner_id = yo (sin sesión: nada)"]
  origin -- favoritos --> fav["con mi estrella y legibles (sin sesión: nada)"]
```

1. `catalog/routes.py` → `list_spells` (y sus pares `list_feats`, `list_herbs`, `list_forge`) arma el `WHERE` con
   `_origin_filter`. Sin `origen` usa `visible_to` (`catalog/lookup.py`): la SRD y, con sesión, las tarjetas propias.
   Es lo que manda el buscador de la hoja.
2. Si hay `q`, `_name_matches` busca sin mayúsculas ni acentos (`unaccent` + `ILIKE`) en
   `coalesce(names->>locale_pedido, names->>locale_de_la_fila, names->>'en')`.
3. `_favorite_stats` cuenta las estrellas de toda la página en dos consultas, y `_social` agrega a cada resumen
   `published`, `favorites` y `favorite`. `mine` es `true` solo en las tarjetas de quien pregunta.
4. El detalle (`read_spell`, `read_feat`, `read_herb`, `read_forge_item`) pasa por `_visible_or_404`: se lee la SRD,
   una tarjeta propia o una publicada. Una tarjeta privada ajena da el mismo 404 que un id inexistente.
5. Los textos salen en un idioma con `localized` (`catalog/models.py`): el pedido, si falta el inglés, si falta el
   primero que haya.

### Crear, editar y borrar una tarjeta

```mermaid
sequenceDiagram
  autonumber
  participant Web as Server Action (apps/web)
  participant R as catalog/routes.py
  participant DB as Postgres

  Web->>R: DELETE /forja/{id} con Bearer JWT
  R->>DB: session.get(ForgeItem, id)
  alt no existe, es de la SRD o es ajena
    R-->>Web: 404 Objeto de la Forja no encontrado.
  end
  R->>DB: personajes del dueño con {"forge": id} en gear
  R->>R: la referencia pasa a ser el nombre (texto)
  R->>DB: personajes del dueño con {"forge": id} en weapons
  R->>R: arma propia {name, dice, dmg, props} o, si no se puede, el nombre al equipo
  R->>DB: personajes del dueño con {"forge": id} en armor
  R->>R: sale de armor y el nombre va al equipo
  R->>DB: DELETE forge_items y COMMIT (una sola transacción)
  R-->>Web: 204
```

1. **Crear** (`create_spell`, `create_feat`, `create_herb`, `create_forge_item`): `ensure_account` (la FK de
   `owner_id` apunta a `accounts`), `_check_card_limit` (409 con 500 tarjetas de ese tipo), insert con
   `source = "homebrew"`, `published_at` si `published` vino en `true`, y el id lo pone la secuencia desde 1.000.000.
   Los textos se guardan con una sola clave de idioma (`_texts`).
2. **Editar** (`replace_*`): `_own_card_or_404` (la SRD y las ajenas dan 404), reemplazo completo y `updated_at`.
   `_published_at` conserva la fecha original si la tarjeta ya estaba publicada. En los conjuros, `_set_spell_classes`
   reescribe las clases. Los personajes que la usan ven el cambio, porque guardan el id.
3. **Editar en la Forja** tiene un paso más: si la tarjeta deja de ser arma, `_move_to_gear_in_characters` la saca de
   `weapons` de los personajes del dueño y la pone en `gear` **como referencia** (`{"forge": id}`, sigue siendo la
   misma tarjeta). Lo mismo con `armor` si deja de ser armadura que se viste (`light`, `medium` o `heavy`; un escudo
   no va en `armor`).
4. **Borrar** (`delete_*`): antes del `DELETE`, en los personajes del dueño la referencia se reemplaza por algo que no
   dependa de la tarjeta, en el idioma de la tarjeta:

| Tarjeta | Campo del payload | Queda |
| --- | --- | --- |
| Conjuro | `spells` | Copia en línea `{name, lvl, time, range, conc, ritual, mat, notes}` (`_spell_inline`) |
| Dote | `feats` | `{name, desc}` (`_feat_inline`) |
| Herbolario | `gear` (`{"herb": id}`) | El nombre como texto |
| Forja | `gear` (`{"forge": id}`) | El nombre como texto |
| Forja | `weapons` | Un arma propia `{name, dice, dmg, props}` (`_forge_weapon_inline`) si es un arma con dados y tipo de daño; si no, el nombre va al equipo |
| Forja | `armor` | Se saca y el nombre va al equipo |

`_inline_copy_in_characters` y `_move_to_gear_in_characters` no tocan `updated_at` del personaje y asignan un dict
nuevo a `character.payload`, porque SQLAlchemy no detecta cambios dentro de un JSONB.

### El `catalog` de un personaje

`catalog_for(session, payload, locale, owner_id)` (`catalog/lookup.py`) junta los ids del payload (`spells`, `feats`,
`{"herb": n}` en `gear`, `{"forge": n}` en `gear`, `weapons` y `armor`), hace una consulta por tabla y devuelve
`CatalogOut` con la misma forma que el `Catalog` de `packages/rules/src/refs.ts`. Resuelve **la SRD y solo las
tarjetas de `owner_id`** (el dueño del personaje, no quien mira). Lo usan `GET /personajes/{id}`,
`GET /compartidos/{token}` y `POST /personajes/generar`.

Un conjuro de un personaje compartido se abre entero con `GET /compartidos/{token}/conjuros/{id}`
(`read_shared_spell`): solo si el personaje lo usa por id y es de la SRD o del dueño del personaje.

### El Bestiario

`/bestiario` (`catalog/bestiary.py`) es de solo lectura y tiene otra forma que las cuatro familias: no devuelve una
lista sino una página (`MonsterPage`, `{items, total}`, de a 20) y filtra por muchas cosas a la vez. Parámetros y
ejemplos en la [referencia de endpoints](./endpoints.md#bestiario).

1. `bestiary_filters` (una dependencia de FastAPI) convierte los parámetros en condiciones de SQL. Cada valor con id se
   valida contra `BESTIARY_FILTERS`, leído de `schemas/bestiary-filters.json`; uno desconocido corta con 422.
2. Los filtros por columna (`type`, `size`, `alignment`, `ac`, `hp`, `cr_value`, `source`) van contra las copias que
   `monster_columns` guarda en la fila; los demás, contra el `payload` JSONB.
3. `list_monsters` suma `visible_to(Monster, …)`, cuenta el `total` con las mismas condiciones y pide la página
   ordenada. El orden siempre termina en `id` para que la paginación no repita ni saltee filas.
4. Cada fila sale como `MonsterSummary`, con el nombre y el subtipo (`tag`) en `locale`.

`GET /bestiario/{id}` devuelve el `payload` en inglés y solo los textos de `locale`: la web arma la ficha con
`Monster.fromPayload(applyMonsterTexts(…))` de `@repo/rules`, así que la API nunca calcula una ficha.

## Por qué así

### Ids enteros fijos para la SRD

- **Por qué:** el payload guarda `spells: [3, 18]`, no el texto. Con ids escritos en `seeds/*.json` (nunca
  autoincrementales ni reusados), un payload apunta al mismo conjuro en `dev`, `test` y `main`, y sobrevive a
  reconstruir el seed. Además el generador elige conjuros y dotes de un `enum` de enteros armado desde la base: un
  entero corto es barato en tokens y no se puede inventar (spec [spells-and-feats](../specs/spells-and-feats.md)).
- **Qué se descartó:** los uids de texto (`sp_fire_bolt`) del payload v1, que el commit `99de77f` dejó de aceptar; y
  un id autoincremental, que cambiaría entre branches.
- **Consecuencia o costo:** los scripts de `scripts/srd/` tienen que conservar los ids al regenerar un seed
  (`herb_names.tsv` los fija; en conjuros, los 1–23 del seed original no cambian). Los tests
  `test_seed_keeps_the_fixed_ids` (Forja) y `test_seed_has_the_40_srd_entries_with_fixed_ids` (Herbolario) lo vigilan.

### Las tarjetas viven en las mismas tablas que la SRD

- **Por qué:** el payload no cambia (un conjuro sigue siendo un entero), la búsqueda de la hoja es una sola consulta
  y la biblioteca suma un tipo con una `Source` más (spec [user-cards](../specs/user-cards.md)).
- **Qué se descartó:** una tabla aparte por tarjetas, que obligaría a distinguir en el payload de dónde viene cada id.
- **Consecuencia o costo:** los rangos no se pueden mezclar. El id es `GENERATED BY DEFAULT AS IDENTITY (START WITH
  1000000)` y cada tabla tiene `CHECK ((owner_id IS NULL) = (id < 1000000))`. Lo prueba
  `test_srd_range_and_card_range_cannot_mix`. Todo lo que lee para el generador tiene que filtrar
  `owner_id IS NULL` (`load_candidates` en `agents/choices.py` lo hace).

### Un idioma por tarjeta y búsqueda con `coalesce`

- **Por qué:** quien escribe una tarjeta la escribe en un idioma; traducirla no es tarea del usuario. La tarjeta tiene
  una sola clave (`{"es": "Bola helada"}`) y `localized` cae al primer texto que haya, así se ve igual desde `/es`,
  `/en` y `/pt`.
- **Qué se descartó:** buscar solo en `names->>locale`: mi tarjeta en español no aparecería buscando desde `/en`.
- **Consecuencia o costo:** `_name_matches` agrega el `coalesce` con la columna `locale` de la fila. Lo prueba
  `test_search_finds_my_card_from_another_locale`. La búsqueda necesita la extensión `unaccent` (migración
  `231f32cdfade`).

### Borrar una tarjeta deja una copia, no un id suelto

- **Por qué:** la referencia es viva (editar la tarjeta cambia todos mis personajes), pero un id que apunta a nada
  dejaría la hoja con un número pelado.
- **Qué se descartó:** prohibir borrar una tarjeta en uso, o dejar el id y que la hoja lo muestre tal cual.
- **Consecuencia o costo:** solo se tocan los personajes **del dueño** (`test_deleting_a_card_does_not_touch_characters_of_others`).
  Un personaje de otro usuario que tuviera ese id a mano lo pierde, pero nunca pudo ver la tarjeta: `catalog_for` no
  resuelve tarjetas ajenas.

### Lo que deja de ser arma o armadura pasa al equipo

- **Por qué:** si una tarjeta de la Forja que un personaje usa como arma pasa a ser, por ejemplo, un objeto mágico,
  quedaría en `weapons` sin datos de ataque, y el ataque o la CA se perderían sin aviso (commit `74d60fc`).
- **Qué se descartó:** dejarla donde estaba.
- **Consecuencia o costo:** se mueve la referencia, no el nombre, porque la tarjeta sigue existiendo. Al borrar un
  arma, el arma propia conserva `ammunition` y `loading` (commit `3241ce7`). Lo protegen
  `test_a_card_that_changes_category_moves_to_the_gear_as_a_ref`, `test_an_armor_card_turned_into_a_shield_moves_to_the_gear`
  y `test_deleting_a_weapon_card_leaves_a_custom_weapon`.

### Un booleano no cuenta como id

- **Por qué:** en Python `True == 1` y `bool` es subclase de `int`. Al reemplazar referencias
  (`_inline_copy_in_characters`), al abrir un conjuro compartido (`read_shared_spell`) y al juntar ids (`_ids` y
  `_typed_ids` de `lookup.py`) se excluye `bool` a mano; si no, un `true` en una lista se trataría como el id 1.
- **Qué se descartó:** confiar solo en el JSON Schema, que ya rechaza un booleano donde va un id (`jsonschema` no
  cuenta `true` como `integer`).
- **Consecuencia o costo:** cualquier función nueva que recorra listas de referencias tiene que repetir el
  `not isinstance(r, bool)`.

### Tope de 500 tarjetas por tipo

- **Por qué:** acota lo que un usuario puede escribir en tablas que comparten con la SRD (decisión de la spec
  [user-cards](../specs/user-cards.md)).
- **Qué se descartó:** sin tope.
- **Consecuencia o costo:** `MAX_CARDS_PER_KIND` en `catalog/routes.py`; el tope es por tipo y por usuario
  (`test_card_limit_is_per_kind`).

### Los filtros del Bestiario leen un JSON que genera `@repo/rules`

- **Por qué:** los ids de tipos, tamaños, daños, condiciones, skills, idiomas y VD viven en las tablas de
  `packages/rules/src/tables.ts`. Una copia a mano en Python se desincronizaría sin que nadie se entere.
- **Qué se descartó:** copias en `catalog/monsters.py` con un test que las compare (lo que pedía el diseño).
- **Consecuencia o costo:** `pnpm --filter @repo/rules schema` escribe `schemas/bestiary-filters.json` y un snapshot de
  Vitest falla si queda viejo, como con `loot-tables.json`. Si se agrega un id a una tabla, hay que regenerar y
  commitear el JSON.

### El orden de `/conjuros` es contrato

- **Por qué:** el generador arma con esa lista el `enum` de candidatos; si el orden cambiara entre pedidos, el esquema
  no sería el mismo y no se aprovecharía la caché (docstring de `catalog/routes.py`).
- **Consecuencia o costo:** `(level, id)` en `list_spells` y en `load_candidates`. Las tarjetas, con ids desde
  1.000.000, quedan después de la SRD dentro de cada nivel.

### Vectores de conjuros en inglés y solo de la SRD (`catalog/embeddings.py`)

- **Por qué:** `spell_embedding_text` embebe nombre, escuela, nivel y descripción (hasta 2.000 caracteres) en inglés:
  es el texto más completo de la SRD y el modelo de embeddings es multilingüe, así que una historia en español
  encuentra igual los conjuros. Las tarjetas de usuario quedan afuera porque no son parte del catálogo común.
- **Qué se descartó:** embeber en cada idioma o incluir tarjetas.
- **Consecuencia o costo:** `refresh_spell_embeddings` solo pide los que cambiaron (compara `content_hash` y `model`)
  y guarda en `spell_embeddings` (migración `92598f385d14`, sin índice HNSW: se compara contra pocos candidatos ya
  filtrados por clase y nivel). `rank_spells` ordena ids por distancia coseno y omite los que no tienen vector. Lo usa
  el paso 2 del generador: `agents/choices.py` → `related_spells` embebe la historia del personaje y, por cada
  casillero de conjuros, pone primero en el mensaje los más afines (el `enum` no cambia). Si no hay embedder o la
  búsqueda falla, el mensaje sale sin ese orden. Diseño y detalle en [embeddings y RAG](../ai/embeddings-and-rag.md).

## Qué se hizo

| Commit | Qué |
| --- | --- |
| `99de77f` | Catálogo de conjuros y dotes con ids enteros: tablas, `GET /conjuros` y `/dotes`, seed idempotente |
| `f4f535f` (#12) | `catalog_for`: nombres de conjuros y dotes en la hoja, la biblioteca y los links compartidos |
| `3650798` (#14) | Tarjetas de usuario en las mismas tablas, buscador de la hoja y Arcana |
| `b0c4ac8` (#21) | Comunidad y favoritos (migración `1c95ad0226cb`) y la SRD 5.2.1 completa desde el PDF (`scripts/srd/`) |
| `ca3dd6a` | Herbolario: tabla, seed y rutas `/herbolario` |
| `9819186`, `3241ce7`, `74d60fc` | La Forja: tablas, seed en es y pt, rutas `/forja`, y qué pasa con armas y armaduras al editar o borrar |
| `c2c9794`, `4563cc5` | Vectores de los conjuros de la SRD y `db:embed` para llenarlos |
| `f8b845e` | El paso 2 del generador ordena los conjuros afines a la historia con `rank_spells` |

El pipeline PDF → seed está en `apps/api/scripts/srd/` y su `README.md` explica cada script, los criterios de
traducción y qué queda en inglés.

## Trampas

- **`db:seed` es un upsert por id.** Correrlo dos veces deja las mismas filas, y solo pisa las columnas que trae el
  archivo: no toca dueños, fechas ni tarjetas (`test_seed_does_not_touch_user_cards`). Las clases de cada conjuro se
  reemplazan enteras.
- **Después de sembrar conjuros nuevos, `db:embed`.** El seed no calcula vectores.
- **Un nombre del Herbolario o de la Forja no puede tener `,`, `;` ni saltos de línea** (`check_gear_name`): el equipo
  de la hoja se separa por esos caracteres y la referencia se perdería al guardar. Lo prueban los tests
  `test_seed_names_have_no_gear_separators`.
- **`{"herb": 7}` y `{"forge": 7}` son referencias distintas.** Borrar una entrada del Herbolario no toca una
  referencia de la Forja con el mismo número (`test_deleting_a_herb_card_does_not_touch_forge_refs`).
- **`categoria`, `seccion` y `rareza` no se validan contra sus listas** en el `GET`: un valor desconocido da `[]`, no
  422. `/bestiario` hace lo contrario: un id desconocido es un 422 con `detail` de texto, salvo `subtipo`. En el cuerpo de una tarjeta sí se validan (`FeatCategory`, `HerbCategory`, `FORGE_SECTIONS`, `Rarity`).
- **`stats` de la Forja se normaliza al guardar** con el modelo de su categoría (`STATS_BY_CATEGORY`): armas y
  armaduras tienen campos fijos; mágicos, baratijas y equipo no aceptan ninguno.
- **Despublicar esconde la tarjeta también de quien la marcó con estrella**
  (`test_unpublishing_hides_the_card_even_from_who_starred_it`).
- **`localized` trata `""` como faltante** (usa `or`): un texto vacío cae al inglés.

## Archivos

| Archivo | Rol |
| --- | --- |
| `catalog/models.py` | Tablas `spells`, `spell_classes`, `spell_embeddings`, `feats`, `herbs`, `forge_items`, `monsters` y las cuatro `*_favorites`; enums; modelos de lectura (`*Summary`, `*Read`) y de entrada (`*CardIn`); `localized`, `FIRST_CARD_ID`, `validate_forge_stats` |
| `catalog/routes.py` | Los routers `/conjuros`, `/dotes`, `/herbolario`, `/forja` y `/compartidos/{token}/conjuros/{id}`; visibilidad, favoritos, tope y reemplazo de referencias |
| `catalog/lookup.py` | `catalog_for` y `CatalogOut`, `visible_to`, `spell_info`/`feat_info`/`herb_info`/`forge_info` |
| `catalog/bestiary.py` | El router `/bestiario`: `bestiary_filters`, orden, páginas (`PAGE_SIZE`), subtipos y la lectura de una criatura |
| `catalog/seed.py` | `seed_catalog`: upsert de los cinco seeds |
| `catalog/monsters.py` | `monster_columns`: las columnas de `monsters` que salen del payload (`cr_value`, `hp`…) |
| `catalog/embeddings.py` | `spell_embedding_text`, `refresh_spell_embeddings`, `rank_spells` |
| `scripts/seed.py` | `db:seed`, con el control del branch `dev` |
| `scripts/embed.py` | `db:embed`: vectores de personajes y de conjuros de la SRD, por lotes |
| `scripts/srd/` | Pipeline PDF de la SRD → `seeds/*.json` (ver su `README.md`) |
| `seeds/spells.json`, `feats.json`, `herbs.json`, `forge.json`, `monsters.json` | Los datos de la SRD con sus ids fijos |
| `tests/test_catalog_api.py`, `test_user_cards_api.py`, `test_community_cards_api.py`, `test_herbarium_api.py`, `test_forge_api.py`, `test_spell_embeddings.py`, `test_monsters.py`, `test_bestiary_api.py` | Tests del módulo |
