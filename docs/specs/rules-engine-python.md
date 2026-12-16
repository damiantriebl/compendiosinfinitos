# Spec: motor de reglas en Python (`apps/api/rules/`)

:::info Estado
**Propuesta, sin implementar.** No existe `apps/api/rules/` ni la fixture golden. Mientras tanto, la API tiene
réplicas parciales hechas a mano: `characters/summary.py` (su docstring dice que replica `Character.readClasses`,
para las columnas derivadas), `agents/abilities.py` («espejo» de `dice.ts` y `scoring.ts`, para las tiradas) y
`agents/progression.py`, con las tablas de conjuros y dotes por clase y nivel copiadas de la SRD. Ningún test
compara estas réplicas con TypeScript. Las
tablas de botín no se copian: se generan desde `@repo/rules` (`schemas/loot-tables.json`).

**Qué cambió respecto del plan:** la spec que dependía de esta, [characters-web-api](characters-web-api.md), se
reemplazó por una solución que calcula la hoja en Next con `@repo/rules`, así que hoy nada bloquea por falta de este
motor salvo la fixture golden de [spells-and-feats](spells-and-feats.md) y las reglas que el generador copia a mano.
:::

**Estado:** propuesta · **Fecha:** 2026-11-30 · **Prerrequisito de:** [characters-web-api](characters-web-api.md),
[spells-and-feats](spells-and-feats.md)

## Contexto

Hoy todo lo calculable de una hoja (CA, PG, modificadores, salvaciones, pericias, ataques, CD, velocidad) lo calcula
`@repo/rules` en TypeScript, y la web lo corre **en el navegador**
(`apps/web/app/[lang]/characters/characters.tsx:88-90`: `Character.fromPayload(...).toSheetValues(...)`).

Decisión: **el backend calcula todo**. FastAPI hace de backend-for-frontend (BFF) y Next.js recibe la hoja lista. Para
eso hay que portar el motor a Python. El riesgo de tener dos copias de las reglas es que diverjan, así que esta spec
define cómo se garantiza la paridad.

## Decisiones

1. **Se porta el motor de personajes, no el de monstruos.** `monster.ts` queda para una spec propia.
2. **Las tablas no se copian a mano.** `@repo/rules` exporta `tables.ts` a JSON (`apps/api/rules/data/tables.json`),
   igual que hoy exporta los esquemas. Python las carga de ahí. TS sigue siendo la fuente de las tablas.
3. **La paridad se prueba con fixtures "golden".** TS genera pares entrada → salida y Python tiene que reproducirlos
   byte a byte. Si alguien cambia una regla en un lado y no en el otro, un test falla.
4. **`@repo/rules` sigue existiendo:** es la fuente de las tablas y del JSON Schema, y la referencia de la paridad. La
   web deja de usarlo para calcular.

## Qué se porta

| TS (`packages/rules/src/`) | Python (`apps/api/rules/`) | Contenido |
| --- | --- | --- |
| `tables.ts` | `tables.py` (carga `data/tables.json`) | Clases, especies, armas, armaduras, pericias, alineamientos, tamaños |
| `normalize.ts` | `normalize.py` | `find_id`, `normalize_key`, lectura tolerante (`as_int`, `read_abilities`, `read_alignment`…) |
| `creature.ts` | `creature.py` | `CreaturePayload`, `PayloadError`, lectura compartida |
| `refs.ts` | `refs.py` | Referencias a conjuros y dotes por id, `Catalog`, homebrew en línea |
| `format.ts`, `dice.ts` | `format.py`, `dice.py` | Formato de números con signo, dados |
| `character.ts` | `character.py` | `Character` |

Unas 1.500 líneas de TS. Los nombres siguen la convención de Python (`from_payload`, `to_sheet_values`); los datos y las
claves JSON quedan iguales.

### API de `Character` en Python

```python
character = Character.from_payload(payload)                  # tolerante: normaliza y junta avisos
character.warnings                                           # list[str], igual que en TS
character.to_sheet_values(catalog=catalog, locale="es")      # dict[str, str | bool], 65 campos hoy
Character.from_sheet_values(values, locale="es")             # la vuelta: lo que el usuario editó → payload
character.to_json()                                          # payload compacto normalizado
character.summary("es")                                      # "Ivra · elfo, mago 3"
character.spell_ids, character.feat_ids                      # lo que hay que pedirle a la base para el catalog
```

Ejemplo de salida (`to_sheet_values`, recortado). Ya viene formateado en el idioma pedido:

```json
{ "name": "Ivra", "class": "Mago", "level": "3", "ac": "12", "hp_max": "17", "proficiency_bonus": "+2",
  "initiative": "+2", "speed": "9 m", "int.score": "16", "int.mod": "+3", "int.save": "+5", "int.save_prof": true,
  "cantrips_and_spells.1.name": "Luz", "cantrips_and_spells.1.level": "T", "spell_save_dc": "13",
  "spell_attack_bonus": "+5" }
```

## Paridad TS ↔ Python

- **Generador de fixtures** (TS, en `packages/rules`): para cada payload de `fixtures/characters/*.json` escribe
  `apps/api/rules/golden/<nombre>.json` con:
  - `to_sheet_values` en `es`, `en` y `pt` (con y sin catalog);
  - `summary` en los tres idiomas;
  - `warnings`;
  - la vuelta `from_sheet_values(to_sheet_values(p)).to_json()`.
- **Fixtures mínimas:**
  - los personajes de `rules.test.ts` e `i18n.test.ts` (`DAGNA`, multiclase guerrero/mago, clérigo, explorador,
    brujo);
  - un monje con defensa sin armadura y un bárbaro;
  - un payload "sucio": nombres en español, clase fuera de tabla, valores fuera de rango;
  - un homebrew (especie libre, arma propia, conjuro en línea).
- **Script:** `pnpm --filter @repo/rules golden`, igual que hoy `schema`.
- **Test en Python:** `tests/test_rules_parity.py` recorre `golden/` y compara campo por campo, con un mensaje que
  diga qué campo y qué idioma difieren.
- **CI:** regenera las golden y falla si quedan diferencias sin commitear. Es el mismo patrón que `schema.test.ts`
  con `toMatchFileSnapshot`.

## Cambios por archivo

| Archivo | Cambio |
| --- | --- |
| `packages/rules/scripts/export-tables.ts` (nuevo) | Escribe `apps/api/rules/data/tables.json` |
| `packages/rules/src/golden.test.ts` (nuevo) | Genera y compara las golden (`-u` para regenerar) |
| `apps/api/rules/*.py` (nuevo) | El motor portado |
| `apps/api/characters/summary.py` | Usa `Character` (`class_ids`, `level`) en vez de su réplica. `test_summary.py` sigue igual |
| `apps/api/tests/test_rules_parity.py` (nuevo) | Paridad contra `golden/` |
| `docs/glossary.md` | Nombres Python de las funciones |

## Criterios de aceptación

- [ ] `Character.from_payload(p).to_sheet_values(locale=l)` en Python es **idéntico** al de TS para todas las fixtures
      y los tres idiomas.
- [ ] Los `warnings` coinciden (mismo texto y mismo orden).
- [ ] La vuelta por la hoja da el mismo payload en los dos lenguajes.
- [ ] `summary.py` no tiene lógica propia de clases y niveles.
- [ ] Si se cambia una regla solo en TS, el test de paridad falla en CI.

## Fuera de alcance

- `Monster` (bloque de estadísticas).
- Sacar `@repo/rules` del repo.
- Recalcular la hoja en vivo mientras se edita, campo por campo (ver preguntas abiertas en
  [characters-web-api](characters-web-api.md)).

## Preguntas abiertas

- ¿El motor en TS se congela (solo cambios con paridad) o se permite que Python lo adelante? Propuesta: toda regla
  nueva entra primero en TS con su fixture, y después en Python.
