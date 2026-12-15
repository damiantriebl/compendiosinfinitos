# Spec: la web contra la API de personajes (BFF)

:::info Estado
**Reemplazada.** Se planteó el 2026-11-30 y no se construyó así. La web guarda, abre y lista personajes contra la API
desde el 2026-12-01 (`aa8001a`, guardar) y el 2026-12-03 (PR #12, `f4f535f`, biblioteca y links compartidos), pero con
otras decisiones:

- **La web sí importa `@repo/rules`.** La hoja editable (`characters/characters.tsx`) lo usa en el navegador para
  recalcular mientras se edita y para llenar la hoja en vivo al generar.
- **La hoja guardada se calcula en Next, no en FastAPI.** `characters/[id]/page.tsx` es un Server Component que pide
  el payload y corre `Character.fromPayload(…).toSheetValues(…)`. La Server Action `saveCharacter`
  (`characters/actions.ts`) convierte la hoja en payload en el servidor de Next. FastAPI no hace de BFF ni existe
  `POST /personajes/hoja`, porque el motor en Python ([rules-engine-python](rules-engine-python.md)) sigue sin hacerse.
- **La lista está en la Biblioteca** (`GET /biblioteca`, `app/[lang]/library/`), junto con las tarjetas propias.
- **Generar va por un Route Handler con SSE** (`app/api/characters/generate/route.ts`), no por una Server Action:
  una acción devuelve un solo valor al final y el stream necesita ir mandando snapshots.
- **No se usa `server-only`.** La URL de la API y el JWT no llegan al navegador porque solo el servidor de Next
  (Server Components, Server Actions y Route Handlers) llama a `apiFetch` (`lib/api.ts`), y `API_URL` no lleva el
  prefijo `NEXT_PUBLIC_`.

**Cómo funciona hoy:** [Guardar un personaje](../architecture/flow-save-character.md) y
[El generador en la web](../web/characters-generator.md).
:::

**Estado:** reemplazada (ver arriba) · **Fecha:** 2026-11-30 · **Depende de:** [rules-engine-python](rules-engine-python.md)
(y de [spells-and-feats](spells-and-feats.md) para mostrar conjuros y dotes)

## Contexto

- `apps/api` ya tiene un CRUD de personajes (`/personajes`) contra Neon que guarda el **payload compacto**
  (`characters.payload`, JSONB) y columnas derivadas para listar (`docs/database.md`).
- La web no usa esa API. La página de personajes genera con un mock (`characters/generate.ts` → `mock.ts`), calcula
  la hoja **en el navegador** con `@repo/rules` y no guarda nada.
- La base `dev` tiene la tabla `characters` vacía.

Objetivo: la web lista, abre, edita y guarda personajes **contra la base**, y recibe la hoja **ya calculada** por
FastAPI. El navegador no calcula reglas: todo lo calculable lo calcula el backend.

## Decisiones

1. **FastAPI es el BFF.** Devuelve la hoja en el mismo formato que hoy arma `toSheetValues` (65 campos de texto o
   casilla, ya formateados en el idioma pedido). Next.js la pasa tal cual al componente de la hoja.
2. **Se guarda el payload, se muestra la hoja.** La base sigue guardando el payload compacto. La hoja se calcula al
   leer: si cambia una regla, los personajes guardados se actualizan solos.
3. **Next.js llama a la API solo desde el servidor** (Server Components y Server Actions), con `API_URL`. El navegador
   no conoce la URL de la API ni importa `@repo/rules`.
4. **Por ahora los datos salen de la base,** con un seed de ejemplo en `dev` (ver "Seed").

## Contrato

### `CharacterSheet` (respuesta común)

```json
{
  "id": "8f6c…-uuid",
  "summary": "Ivra · elfo, mago 3",
  "locale": "es",
  "sheet": { "name": "Ivra", "class": "Mago", "level": "3", "ac": "12", "hp_max": "17", "int.mod": "+3",
             "int.save_prof": true, "cantrips_and_spells.1.name": "Luz", "spell_save_dc": "13" },
  "warnings": [],
  "updated_at": "2026-11-30T15:04:05Z"
}
```

- `sheet` usa las claves de la hoja (las de `packages/character-sheet`) y sale en el idioma de `?locale=`, que puede
  ser distinto del idioma en que se escribió la narrativa.
- `id` y `updated_at` faltan en `POST /personajes/calcular`, porque no se guarda nada.

### Endpoints nuevos

| Método y ruta | Entrada | Salida | Errores |
| --- | --- | --- | --- |
| `GET /personajes/{id}/hoja?locale=es` | | `CharacterSheet` | 404 |
| `POST /personajes/hoja` | `{ sheet, locale }` | 201 `CharacterSheet` | 422 |
| `PUT /personajes/{id}/hoja` | `{ sheet, locale }` | 200 `CharacterSheet` | 404, 422 |
| `POST /personajes/calcular?locale=es` | `{ payload }` | 200 `CharacterSheet` | 422 |

- **Leer:** carga el payload, pide a la base los conjuros y dotes que referencia (`character.spell_ids` →
  `catalog`) y calcula con `to_sheet_values`.
- **Guardar** (`POST`/`PUT .../hoja`): `Character.from_sheet_values(sheet, locale)` → `to_json()` → validar contra
  `character.schema.json` (`payloads.validation_errors`) → guardar con el CRUD existente → devolver la hoja
  recalculada. El usuario edita la hoja y el backend la convierte de vuelta al payload.
- **Calcular sin guardar:** para el generador (el payload que devuelve el LLM o el mock) y para una vista previa.
- **422:** `{ detail: [{ path: "abilities/STR", sheet_field: "str.score", message: "…" }] }`. `sheet_field` traduce
  la ruta del payload al campo de la hoja, para marcarlo en la UI.

Se mantienen: `GET /personajes` (lista, para el índice), `GET`/`PUT`/`DELETE /personajes/{id}` (payload crudo, para
herramientas) y `POST /personajes`.

## Next.js

| Archivo | Cambio |
| --- | --- |
| `apps/web/lib/api.ts` (nuevo, `server-only`) | Cliente tipado de la API: `listCharacters`, `getSheet`, `saveSheet`, `computeSheet`. Lee `API_URL` |
| `app/[lang]/characters/page.tsx` | Server Component: lista de personajes guardados (nombre, especie, clase, nivel) |
| `app/[lang]/characters/[id]/page.tsx` (nuevo) | Abre la hoja de un personaje (`getSheet`) |
| `app/[lang]/characters/actions.ts` (nuevo) | Server Actions `saveCharacter` (POST o PUT) y `deleteCharacter` |
| `app/[lang]/characters/characters.tsx` | Deja de importar `@repo/rules`: recibe `sheet` ya calculada |
| `app/[lang]/characters/generate.ts` | Genera el payload (mock hoy, `/personajes/generar` mañana) y lo pasa por `computeSheet` |
| Diccionarios `es/en/pt` | Textos de la lista, "Guardar", "Eliminar", estados de carga y error |

Rutas públicas (`@repo/i18n`): `/personajes` (lista), `/personajes/{id}` (hoja) y `/personajes?generar` (generador,
como hoy).

### Flujo

```text
/personajes ──▶ lista (GET /personajes) ──▶ abrir ──▶ /personajes/{id} (GET …/hoja)
     │                                                      │ editar en la hoja
     ├── "Hoja en blanco" ──▶ hoja vacía ──────────────────▶ Guardar (POST/PUT …/hoja) ──▶ hoja recalculada
     └── "Generar con IA" ──▶ payload ──▶ POST /personajes/calcular ──▶ hoja ──▶ Guardar
```

### Estados

- **Base dormida:** Neon tarda en despertar. Mostrar un estado de carga, y si tarda más de unos 10 s, "La base está
  despertando, probá de nuevo".
- **API caída:** mensaje traducido. El generador mock no necesita la API para generar, pero sí para calcular.
- **Avisos** (`warnings`, por ejemplo "clase fuera de tabla"): se muestran como notas no bloqueantes.

## Seed (datos de ejemplo en `dev`)

- `apps/api/seeds/characters.json`: 6 personajes válidos contra el esquema:
  - civil herrera (`civilian` 1);
  - guerrero 3 con escudo;
  - druida 2 con conjuros por id;
  - explorador 5;
  - multiclase guerrero 3 / mago 2;
  - homebrew (especie libre, arma propia, conjuro en línea).
- `pnpm --filter @repo/api db:seed`:
  - upsert por un `seed_key` fijo, así correrlo dos veces no duplica;
  - se niega a correr si la URL no es la de `dev`.
- Los conjuros y dotes del seed están en [spells-and-feats](spells-and-feats.md).

## Tests

- **pytest** (branch `test`):
  - cada endpoint nuevo: 404, 422 con `sheet_field` y la ida y vuelta guardar → leer da la misma hoja;
  - `locale` distinto del de la narrativa;
  - el seed es idempotente.
- **Playwright** contra la API con el seed:
  - la lista muestra los 6 personajes;
  - abrir el guerrero muestra CA 18;
  - editar FUE y guardar recalcula el ataque;
  - generar → guardar → aparece en la lista.
- La web no importa `@repo/rules` en componentes de cliente. Lo controla una regla de lint o un test de imports.

## Criterios de aceptación

- [ ] `characters.tsx` y el resto del cliente no importan `@repo/rules`.
- [ ] Abrir un personaje guardado muestra la misma hoja que calculaba la web antes (paridad con TS).
- [ ] Guardar desde la hoja persiste el payload y la lista lo muestra.
- [ ] El generador (mock) pasa por `POST /personajes/calcular`.
- [ ] Con la base dormida, la UI muestra un estado y no un error crudo.

## Fuera de alcance

- Autenticación y dueño por personaje: spec aparte, obligatoria antes de desplegar.
- `POST /personajes/generar` con LangChain: spec aparte. Esta deja el lugar listo (`computeSheet`).
- Recalcular la hoja campo por campo mientras se escribe.

## Preguntas abiertas

- **Recalcular en vivo:** si el usuario cambia DES, ¿la CA se actualiza al guardar o mientras edita? Propuesta para
  empezar: al guardar, o con un botón "Recalcular" que llame a `POST /personajes/calcular`.
- **Paginación de la lista:** hoy `limit` ≤ 100 con `offset`. ¿Alcanza, o hace falta búsqueda por nombre en la UI?
