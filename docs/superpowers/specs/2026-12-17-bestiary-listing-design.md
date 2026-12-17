# Listado filtrado del Bestiario

## Intención

Hoy el Bestiario muestra dos criaturas escritas a mano en el código, la Farolera y el Cenizo, una por doble página. Los
330 monstruos de la SRD 5.2.1 ya están en la tabla `monsters`, traducidos al español y al portugués (PR #33 y #34),
pero ninguna ruta de la API los lee y la web no los muestra.

El usuario quiere **un listado con filtros como el de D&D Beyond (`dndbeyond.com/monsters`), «pero más completo»**,
porque el tomo va a tener todos los de la SRD y después más: primero hechos a mano por el equipo, más adelante por los
usuarios. Más adelante también va a haber «criaturas parecidas» con vectores.

Decisiones del usuario en esta conversación y en las anteriores:

- `/es/bestiario` es el listado. Los filtros van en la URL, como en Arcana, y se muestran **20 por página**, como en
  D&D Beyond. La API resuelve los filtros en SQL (camino A de la sesión del 2026-12-16).
- El listado es una **tabla de apéndice, como la del libro** (y no tarjetas), agrupada por VD.
- **Cada fila se expande** y muestra la criatura con el diseño de hoy: el mismo papel, el mismo marco y el mismo bloque
  de estadísticas que la Farolera. Se pueden tener varias filas abiertas a la vez.
- **La ficha se pide al abrir la fila**, no viene con el listado. El usuario lo eligió para que la llamada del listado
  sea liviana, sabiendo que cada apertura espera una ida y vuelta.
- Cada criatura tiene su página en `/es/bestiario/<id>-<nombre>`. La de una criatura de la SRD es **una hoja sola con
  el aspecto del libro**; la doble página queda para las que tienen relato (Farolera, Cenizo).
- La Farolera y el Cenizo pasan a la base como criaturas **«Compendios»**, así aparecen en el listado y en los
  filtros. Dejan de ser la portada del tomo.
- Los filtros, propuestos y aceptados:
  - a la vista: nombre, VD desde/hasta, tipo y tamaño;
  - en «Más filtros», el resto de lo que filtra D&D Beyond y trae la SRD.
  - Quedan afuera el hábitat (la SRD 5.2.1 no lo trae: es del Manual de Monstruos), lo mítico (no hay ninguno en la
    SRD) y las etiquetas de rol (son propias de D&D Beyond).

## Objetivos

- `GET /bestiario`: el listado paginado, con todos los filtros, en el idioma pedido.
- `GET /bestiario/{id}`: una criatura, con lo que la web necesita para armar su ficha.
- `GET /bestiario/subtipos`: las opciones del filtro de subtipo.
- La página `/[lang]/bestiario`: formulario de filtros, tabla agrupada por VD, filas que se expanden y paginación.
- Un route handler de Next que devuelve la ficha ya calculada de una criatura, para la fila que se abre.
- La página `/[lang]/bestiario/<id>-<nombre>`: hoja sola para las de la SRD, doble página para las que tienen relato.
- La Farolera y el Cenizo en el seed, con `source = "compendios"`.

## No objetivos

- Criaturas parecidas y búsqueda por descripción con vectores (`monster_embeddings`): proyecto aparte.
- Criaturas de usuarios, favoritos, comunidad y el filtro de origen «Míos / Favoritos». La API ya filtra por
  visibilidad (`visible_to`), así que queda preparada.
- Elegir metros o pies en la interfaz. La ficha usa la unidad del idioma, como hoy (metros en `es` y `pt`, pies en
  `en`).
- Contadores por opción de filtro («Dragón (45)»).
- Pasar el relato, las tablas y la lámina de la Farolera y el Cenizo a la base: siguen en los diccionarios de la web.
- El script de sincronización de traducciones.

## Anti-objetivos

- Que el listado traiga las fichas: la llamada del listado tiene que ser liviana (un resumen por fila).
- Que el motor de reglas (`@repo/rules`) viaje al navegador para armar fichas. La ficha se calcula en el servidor de
  Next; al navegador llega el bloque ya armado (`MonsterStatBlock`, todo texto).
- Que el navegador llame a la API: pasa por un route handler de Next, como todo en el proyecto.
- Un número de la ficha distinto del que da `Monster.toStatBlock`: el listado muestra CA y PG desde las columnas
  `ac` y `hp`, que el seed calcula con la misma regla y un test ya compara contra la SRD.
- Romper los links que existen hoy: `/es/bestiario/cenizo`, `/en/bestiary/ashwalker` y el link de la portada del sitio
  a la Farolera tienen que seguir llevando a esas criaturas.

## Restricciones

- Rutas de la API en español; claves JSON e ids en inglés. Los parámetros de búsqueda van en español, como `clase`,
  `nivel_max` y `origen` en `/conjuros`.
- La web llama a la API solo desde el servidor (`apiFetch`, `apps/web/lib/api.ts`).
- `catalog/routes.py` ya tiene los patrones para listar tarjetas: `_name_matches` (nombre sin mayúsculas ni acentos, con
  caída al inglés), `visible_to`, `localized`, `LocaleQuery`, `SearchQuery`. Se reusan.
- La traducción se aplica en TypeScript con `applyMonsterTexts(payload, {...texts[locale], name: names[locale]})`, y
  la ficha sale de `Monster.fromPayload(...).toStatBlock(locale)`. Python no arma fichas.
- i18n de la web sin librerías: textos en `app/[lang]/dictionaries/{es,en,pt}.json`. No hay segmentos dinámicos en el
  primer nivel de `[lang]` (`bestiary/[creature]` está en el segundo, y no rompe la precarga).
- Next 16: leer `node_modules/next/dist/docs/` antes de escribir código de Next (lo pide `apps/web/CLAUDE.md`).
- Merge a `main` solo con PR y checks verdes. Un cambio en `apps/api/seeds/**` dispara `migrate-production.yml`, que
  corre el seed en producción: el merge necesita la confirmación del usuario.

## Enfoques considerados

Las tres formas comparten la base (`GET /bestiario` con los filtros en SQL y `GET /bestiario/{id}`). Lo que cambia es
cómo llega la ficha a la fila que se abre.

- **A. Todo armado en el servidor.** La API devuelve las 20 filas con su payload y su traducción, y Next deja las 20
  fichas armadas dentro de filas cerradas. Abrir es instantáneo y anda sin JavaScript, pero cada página pesa entre
  33 KB (típica) y 120 KB (una página de dragones antiguos) de datos, aunque se abra una sola fila.
- **B. A pedido, al abrir la fila (elegido).** El listado trae solo el resumen de cada fila (~150 bytes). Al abrir
  una, el navegador pide la ficha a un route handler de Next. La página es liviana; cada apertura espera una ida y
  vuelta (Next → API → Neon) y necesita JavaScript. El costo de B que más pesaba, meter `@repo/rules` en el bundle del
  navegador, se evita armando la ficha en el route handler.
- **C. Las filas abiertas en la URL** (`?abiertas=12,204`). Sin JavaScript, pero cada apertura recarga la página y
  pierde el scroll. Descartado.

El usuario eligió **B**: prefiere la llamada liviana y espera que la ida y vuelta sea corta.

## Diseño

### API (`apps/api/catalog/`)

Un router nuevo, `bestiary_router = APIRouter(prefix="/bestiario", tags=["catalog"])`, registrado en `app.py`. Las
rutas leen sin sesión obligatoria (`OptionalUser`) y filtran por visibilidad como `/conjuros`: sin usuarios creadores
todavía, eso es la SRD y las de «Compendios».

**`GET /bestiario`** devuelve `MonsterPage { items: list[MonsterSummary], total: int }`.

`MonsterSummary`:

| Campo | Qué es |
| --- | --- |
| `id` | int |
| `name` | nombre en el idioma pedido (`localized(names, locale)`, cae al inglés) |
| `cr` | como en el bloque: `"1/4"` |
| `type` | id de `CREATURE_TYPES` (la web lo traduce) |
| `tag` | subtipo traducido (`texts[locale].tag`, si no `payload.tag`), o `null` |
| `size` | id de `SIZES` |
| `alignment` | id de `ALIGNMENTS` |
| `ac`, `hp` | las columnas |
| `source` | `"srd-5.2"` o `"compendios"` |

Parámetros (todos opcionales; los repetibles van como `?tipo=dragon&tipo=undead`):

| Parámetro | Filtra | Cómo |
| --- | --- | --- |
| `q` | nombre | `_name_matches` |
| `vd_min`, `vd_max` | VD | `"1/4"` → `cr_value` con `catalog.monsters.cr_value`; contra la columna `cr_value` |
| `tipo` (repetible) | tipo | columna `type` |
| `subtipo` (repetible) | subtipo | `payload->>'tag'` (valor en inglés, el de `GET /bestiario/subtipos`) |
| `tamano` (repetible) | tamaño | columna `size` **o** `payload->>'size_alt'` («Medium or Small» entra en los dos) |
| `alineamiento` (repetible) | alineamiento | columna `alignment` (`U` = sin alineamiento) |
| `ca_min`, `ca_max`, `pg_min`, `pg_max` | CA y PG | columnas `ac` y `hp` |
| `movimiento` (repetible) | `fly`, `swim`, `climb`, `burrow`, `hover` | clave en `payload->'speed'`; `hover` es `payload->>'hover' = 'true'` |
| `sentido` (repetible) | `darkvision`, `blindsight`, `tremorsense`, `truesight` | clave en `payload->'senses'` |
| `idioma` (repetible) | idioma por su nombre en inglés (`Draconic`, `telepathy`) | ver abajo |
| `resistencia`, `inmunidad`, `vulnerabilidad` (repetibles) | ids de `DAMAGE_TYPES` | `payload->'res'`, `'imm'`, `'vuln'` contienen el id |
| `inmune_condicion` (repetible) | ids de `CONDITIONS` | `payload->'cond_imm'` contiene el id |
| `salvacion` (repetible) | ability (`DEX`) | `payload->'saves'` contiene el id |
| `habilidad` (repetible) | skill (`PER`) | `payload->'prof'` o `payload->'expertise'` contiene el id |
| `legendario` | `true` | `payload ? 'legendary'` |
| `guarida` | `true` | `payload->>'lair' = 'true'` |
| `fuente` (repetible) | `srd-5.2`, `compendios` | columna `source` |
| `orden` | `vd` (por defecto), `nombre`, `ca`, `pg`; con `-` adelante, descendente | ver abajo |
| `pagina` | 1, 2, … | 20 por página, fijo |
| `locale` | `es`, `en`, `pt` | `LocaleQuery` |

- **Dentro de un filtro, cualquiera de los valores; entre filtros, todos.** `tipo=dragon&tipo=undead&movimiento=fly`
  es «(dragón o no muerto) y vuela».
- Los valores con id (tipo, tamaño, alineamiento, daño, condición, ability, skill, movimiento, sentido) se validan
  contra los ids de las tablas de `@repo/rules`. Un valor desconocido es un 422, no una lista vacía. Python no tiene
  esas tablas, y `monster.schema.json` no las trae porque esos campos del payload admiten texto libre: van copias de
  los ids a mano en `catalog/monsters.py`, como `HIT_DIE`, con un test que las compara con `@repo/rules` (por ejemplo,
  leyendo un JSON que genere `pnpm --filter @repo/rules schema`, o contra los ids que usa el seed).
- `visible_to`, `_name_matches` y los tipos `Card`/`CardModel` (`catalog/lookup.py`, `routes.py`) hoy cubren
  Spell/Feat/Herb/ForgeItem: se amplían a `Monster`.
- **Idiomas.** En el payload, `langs` es texto libre en inglés, con varios idiomas por entrada («Common, Draconic»,
  «Infernal; telepathy ⟦36|ft⟧.», «Understands Common but can't speak»). El filtro busca el nombre como palabra
  entera, sin mayúsculas, en las entradas en inglés (`~*` con `\m…\M` y el valor escapado). «Understands Common»
  cuenta como Common: es lo que encuentra quien busca «Común».
- **Orden.** `vd`: `cr_value`, después el nombre en el idioma pedido. `nombre`: el nombre en el idioma pedido, sin
  acentos. `ca` y `pg`: esa columna, después el nombre. Siempre se desempata por `id` para que la paginación sea
  estable.
- `total` cuenta con los mismos filtros: la web arma «Página 3 de 17 · 330 criaturas».
- Una `pagina` más allá de la última devuelve `items: []` con el `total` real; la web lleva a la última.
- **Sin índices nuevos ni migración.** Con unas 330 filas, un recorrido secuencial con filtros JSONB tarda menos de
  un milisegundo. El índice GIN sobre `payload` (`jsonb_path_ops`) entra cuando lleguen las criaturas de usuarios. Es
  una decisión mía: en la conversación había dicho que el listado usaría un GIN.

**`GET /bestiario/{id}`** devuelve `MonsterRead`: los campos de `MonsterSummary` más `payload` (el del seed, en
inglés), `texts` (solo `texts[locale]`, o `{}`) y `names` (los tres). Responde 404 si no existe o no es visible.

**`GET /bestiario/subtipos?locale=`** devuelve `[{ value, label }]`: los `payload->>'tag'` distintos de las criaturas
visibles (`value`, en inglés), con la etiqueta traducida de cualquiera de las que lo tienen (`label`), ordenados por
`label`.

### Web: el listado (`apps/web/app/[lang]/bestiary/`)

`page.tsx` pasa a ser el listado: un Server Component que lee los `searchParams`, llama a `GET /bestiario` y a
`GET /bestiario/subtipos` (en paralelo y sin sesión, por lo mismo que el route handler de abajo), y arma la página. Arriba sigue el `TomeHero` del tomo. Se va el índice de tarjetas
(`TomeTabs`), porque el listado lo reemplaza.

```text
Bestiario
[ Nombre ____________ ] [VD desde ▾] [hasta ▾] [Tipo ▾] [Tamaño ▾]  [Aplicar] [Limpiar]
▸ Más filtros
   Subtipo · Alineamiento · CA · PG · Movimiento · Sentidos · Idiomas · Resistencias · Inmunidades ·
   Vulnerabilidades · Inmune a condiciones · Salvaciones · Habilidades · Legendario · Guarida · Fuente

330 criaturas · Orden: VD ▾
VD   Nombre                Tipo         Tamaño   CA   PG
──── VD 10 ─────────────────────────────────────────────────
▸ 10  Aboleth               Aberración   Grande   17   150
▾ 10  Dragón azul joven     Dragón       Grande   18   152
  ┌─ papel y marco del libro ──────────────────────────────┐
  │ (StatBlock, el componente de hoy)                      │
  │                               Ver página completa →    │
  └─────────────────────────────────────────────────────────┘
▸ 10  …
‹ Anterior        Página 3 de 17        Siguiente ›
```

- **Filtros.** Un formulario GET, como el `FilterForm` de Arcana (`arcana/browser-page.tsx`), que anda sin
  JavaScript y deja la URL para compartir. Los cuatro de arriba, a la vista. «Más filtros» es un `<details>` que
  arranca abierto si hay alguno de sus filtros puesto. Los repetibles son casillas; los rangos, pares de campos
  numéricos (VD, como selects con los 34 VD posibles). Los textos de las opciones salen de las tablas de `@repo/rules`
  (`CREATURE_TYPES`, `SIZES`, `ALIGNMENTS`, `DAMAGE_TYPES`, `CONDITIONS`, `SKILLS`, `ABILITY_INFO`) en el idioma de la
  página. Los idiomas salen de una tabla nueva, ver «Idiomas» abajo.
- **Las filas.** Una lista de filas `<details>`, no un `<table>`: un `<details>` no puede ser una fila de tabla. Los
  encabezados de columna son una fila visual alineada con la misma grilla CSS que las filas. El `<summary>` de cada
  fila es la fila (VD, nombre, tipo con su subtipo, tamaño, CA, PG). Para el lector de pantalla, cada `<summary>` se
  lee como una frase («Dragón azul joven, VD 10, dragón grande, CA 18, PG 152»), no como celdas sueltas.
- **Agrupada por VD** cuando el orden es por VD: un encabezado («VD 10») cada vez que cambia. Con otro orden, sin
  grupos.
- **El celular.** Solo VD, nombre y tipo. Tamaño, CA y PG se ven al abrir la fila, en la ficha.
- **Al abrir una fila.** Un componente cliente (`creature-row.tsx`) escucha el evento `toggle` del `<details>`. La
  primera vez que se abre, pide `GET /api/bestiary/{id}?lang=<locale>` y muestra la ficha con el componente
  `StatBlock` de hoy, dentro del papel y el marco de la hoja. Lo pedido queda en memoria: cerrar y volver a abrir no
  vuelve a pedir. Mientras carga, la hoja muestra un estado de espera (`aria-busy`). Si falla, muestra «No se pudo
  cargar la ficha» con «Reintentar».
- **Sin JavaScript.** El contenido de cada `<details>` ya trae, desde el servidor, el link «Ver página completa»: sin
  JavaScript, abrir la fila muestra el link. Así también lo siguen los buscadores.
- **Paginación.** «Anterior» y «Siguiente» con «Página N de M», como links que conservan los filtros. Una página fuera
  de rango redirige a la última.
- **Sin resultados.** «Ninguna criatura cumple estos filtros» y el link para limpiarlos.
- **La API caída.** El aviso de Arcana (`ApiDownNotice`).
- **Orden.** Un select «Orden» dentro del formulario (VD, nombre, CA, PG; ascendente y descendente).

### Web: la ficha al abrir la fila (route handler)

`apps/web/app/api/bestiary/[id]/route.ts`, `GET ?lang=es|en|pt`:

1. Llama a `GET /bestiario/{id}?locale=…` con `apiFetch(..., { anonymous: true })`.
2. Aplica la traducción con `applyMonsterTexts` y arma la ficha con `Monster.fromPayload(...).toStatBlock(locale)`.
3. Devuelve `{ block: MonsterStatBlock, path: string }` (`path`: la URL de la página de la criatura, en su idioma).

- 404 si la API da 404. 502 si la API no responde (`ApiUnreachable`).
- **Rápido desde el principio** (decisiones mías, para que abrir una fila tarde lo menos posible):
  - **Sin sesión.** `apiFetch` con sesión le pide un token a Neon Auth en cada llamada: un salto más por fila. Hoy
    todas las criaturas son públicas (SRD y «Compendios»), así que la respuesta es la misma. Cuando lleguen las
    criaturas de usuarios, las privadas van a necesitar la sesión: queda anotado en un comentario del route handler.
  - **Caché en la CDN.** `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` para las de
    `source` `srd-5.2` y `compendios`, que solo cambian con un seed nuevo. Así, abrir una criatura que alguien ya
    abrió no pasa por la API ni por Neon. Para las de usuarios (más adelante), `private, no-store`.
  - **Sin precarga al pasar el mouse.** Sumaría llamadas por filas que no se abren, y el usuario quiere el listado
    liviano. Si la medición (ver «Verificación») da más de 200 ms, es lo primero que se le propone, no se construye
    ahora.
- El componente `StatBlock` importa hoy `ABILITY_INFO` de `@repo/rules`. Usado desde el cliente, no tiene que arrastrar
  el motor al bundle: o se importa solo esa tabla, o las siglas de las abilities vienen en `labels`. Que quede
  comprobado en el build (ver «Verificación»).

### Web: la página de una criatura (`apps/web/app/[lang]/bestiary/[creature]/page.tsx`)

- El segmento es `<id>-<slug>`. El `slug` es el nombre en el idioma de la página, en minúsculas, sin acentos, con
  guiones (`204-tarasca` en `es`, `204-tarrasque` en `en`). Solo el `id` decide la criatura. Si el slug no
  es el correcto para ese idioma, se redirige (308) a la URL correcta. Un id que no existe da 404.
- Deja de ser estática (`dynamicParams = false`, `generateStaticParams`): se arma al pedirla.
- **Hoja sola** para las criaturas sin relato: el nombre, la línea («Dragón grande, legal malvado») y el `StatBlock`,
  dentro del mismo papel y marco que la doble página (`Card surface="torn"`, `ci-spread__page`), centrada.
- **Doble página** para las que tienen relato: la de hoy, con la lámina, el relato, las tablas, la cita y el
  encuentro del diccionario. El bloque de estadísticas sale de la base, como el de cualquier otra criatura.
- **Volver**: un link «← Bestiario» arriba de la hoja. Se va el paso de página anterior/siguiente: con cientos de
  criaturas, el orden del libro no ayuda (decisión mía).
- Metadata: `«Nombre» — Bestiario`. La descripción es el relato si lo tiene, y si no, la línea y el VD.

### La Farolera y el Cenizo en la base

- Un archivo de seed escrito a mano, `apps/api/seeds/monsters-compendios.json`, con la misma forma que
  `monsters.json` (`id`, `names`, `texts`, `payload`) más `source: "compendios"`. `catalog/seed.py` lo carga con su
  propia llamada a `_upsert`, porque `_upsert` arma las columnas a actualizar desde la primera fila y las de la SRD
  no traen `source`. `build_monster_seed.py` no lo toca.
- Ids: 331 (Farolera) y 332 (Cenizo), los siguientes libres por debajo de `FIRST_CARD_ID`.
- **Que una actualización de la SRD no pise a la Farolera.** Hoy `build_monster_seed.py` le da a un monstruo nuevo de
  la SRD el siguiente id libre según `monster_names.tsv`, que no conoce el seed de «Compendios»: un rebuild con un
  monstruo nuevo le daría el 331 y la URL de la Farolera mostraría otra criatura. El siguiente id libre tiene que
  contar también los ids de `monsters-compendios.json`, y un test comprueba que los dos seeds no comparten ids.
- El `payload` en inglés sale de `creatures.tsx` (los números) y de `en.json` (nombres, rasgos, acciones, idiomas).
  Las distancias de la prosa van con marcadores `⟦…⟧`, como en la SRD. `texts.es` y `texts.pt` salen de `es.json` y
  `pt.json`. Tienen que pasar la validación del seed (`validation_errors("monster", …)`) y dar la misma ficha que hoy
  (PG 27 (6d8), CD 13, etc.).
- En la web, `creatures.tsx` se queda solo con lo que no está en la base: la lámina, por id (`{ 331: "lamplighter",
  332: "ashwalker" }`), y el diccionario se queda con el relato, las tablas, la cita, el encuentro y el epíteto. Se
  borra `dict.bestiary.creatures.*.stat` y `creatureStatBlock`.
- **Links viejos.** `/es/bestiario/cenizo`, `/en/bestiary/ashwalker` y `/pt/bestiario/cinzento` redirigen (308) a
  `/…/332-cenizo` (`332-ashwalker`, `332-cinzento`). El segmento `ashwalker` sale de `SEGMENTS` en `@repo/i18n` y la
  redirección la hace la página de la criatura con un mapa de nombres viejos a ids. La Farolera no tenía URL propia:
  era la portada `/bestiario`, que ahora es el listado.
- La portada del sitio (`app/[lang]/page.tsx`, «Del bestiario») hoy lleva a `/bestiary` desde la Farolera y desde el
  Cenizo: cada link pasa a la página de su criatura.
- **Links a los otros idiomas.** Cada idioma tiene su propio slug, así que los `alternates`/`hreflang` de la página de
  una criatura se arman con `names` (`/en/bestiary/204-tarrasque`), no con `pageMetadata` sobre la ruta canónica,
  que apuntaría a URLs que redirigen. Lo mismo para el selector de idioma, si arma el link desde la ruta.

### Idiomas del filtro

Una tabla `LANGUAGES` nueva en `@repo/rules` (`tables.ts`) con los idiomas que hablan las criaturas del seed (contado
el 2026-12-17 sobre `monsters.json`): Common (127), Draconic (46), Primordial (23), Abyssal (18), Infernal (17),
Giant (13), Elvish (12), Sylvan (12), Celestial (10), Goblin (8), Aquan (7), Ignan (7), Auran (6), Terran (5), Deep
Speech (3), Thieves’ Cant (3), Druidic (2) y Undercommon (2), más `telepathy` (25). Cada uno con su nombre en `en`
(el valor del filtro) y en `es` y `pt`, los de `docs/glossary.md` («Forma de la prosa»).

- Dwarvish, Gnomish, Halfling, Orc y Common Sign Language no los habla ninguna criatura: no van en la tabla hasta que
  alguna los hable. Un test comprueba que cada idioma de la tabla aparece en al menos una criatura de los dos seeds.
- El texto usa el apóstrofo tipográfico («Thieves’ Cant»): la búsqueda trata `'` y `’` como iguales.
- **«All»** (Couatl, Deva, Lich, Planetar, Solar) entiende todos los idiomas: entra en cualquier filtro de idioma, salvo
  telepatía, que se busca aparte (decisión mía).

### Textos de la interfaz

Lo nuevo va en `dictionaries/{es,en,pt}.json`, bajo `bestiary`: etiquetas de los filtros, encabezados de columna,
«Más filtros», orden, paginación, sin resultados, carga y error de la ficha, «Ver página completa» y «Bestiario» para
volver. Se borran del diccionario las claves que ya no se usan (índice, paginador anterior/siguiente).

## Documentación

- `docs/api/endpoints.md` y `docs/api/catalog.md`: las tres rutas.
- `docs/web/pages.md` (o el doc de la web que hable del Bestiario): el listado, el expansible y la página de criatura.
- `docs/database.md`: el seed de «Compendios».
- `CLAUDE.md`: la línea «330 monstruos sin rutas todavía».

## Verificación

- pytest: cada filtro de la tabla de parámetros con un caso que entra y uno que queda afuera; orden y desempate;
  paginación y `total`; un valor desconocido da 422; `GET /bestiario/{id}` (200, 404); subtipos; el seed carga la
  Farolera y el Cenizo con `source = "compendios"`.
- vitest de `@repo/rules`: la tabla `LANGUAGES`. La ficha de la Farolera y el Cenizo desde el seed da los mismos
  números que hoy.
- Playwright (`e2e/bestiary.spec.ts`, se reescribe): filtrar por tipo y VD; abrir una fila muestra la ficha; dos filas
  abiertas a la vez; «Ver página completa» lleva a la hoja sola; la Farolera tiene su doble página; los links viejos
  redirigen; un slug equivocado redirige; un id inexistente es 404.
- Que `@repo/rules` no esté en el bundle del navegador del listado, salvo las tablas chicas que use `StatBlock`
  (mirar el build).
- Medir cuánto tarda abrir una fila (primera vez y con la CDN caliente) y dejarlo en el PR. El usuario espera menos de
  200 ms; es un número para informar, no una condición para mergear. Si da más, se le propone la precarga al pasar
  el mouse. Dónde se mide: en local (web → API local → Neon `dev`), y en producción después del merge, porque las
  previews de la web llaman a la API de producción y esa API todavía no tiene las rutas nuevas. Si el trabajo se
  parte en dos PRs, el de la API va primero. Un arranque en frío de la API en Vercel puede tardar más de un segundo:
  se informa aparte.
- `pnpm lint`, `pnpm check-types`, build de docs.

## Lo que queda para quien construye

- Cómo se reparte el trabajo en PRs (uno solo o dos: API y listado primero, página de criatura y «Compendios»
  después).
- Los nombres de los componentes y de los archivos nuevos, y si los filtros viven en un archivo propio.
- El diseño visual fino de la tabla, de los filtros y del estado de carga, dentro del estilo del tomo (`globals.css`,
  clases `ci-*`).
- La forma exacta del slug (cómo se tratan apóstrofos y paréntesis), mientras sea estable y sin acentos.
