---
title: El esquema que recibe el modelo
sidebar_label: Esquema para el LLM
sidebar_position: 3
description: Por qué no se le manda character.schema.json entero a gpt-6-luna, cómo se arma la proyección llm_schema para el modo estricto de OpenAI y por qué el resultado se valida después contra el esquema completo.
---

`apps/api/schemas/character.schema.json` es la **fuente única** del formato del payload: lo genera
`packages/rules/src/schema.ts` (`pnpm --filter @repo/rules schema`) y con él se validan los personajes que guarda la
API (`payloads.validation_errors`). Ya está pensado para salida estructurada: `title` y `description` arriba de todo,
`additionalProperties: false` en todo objeto, `enum` para los ids y `anyOf` con texto libre para lo homebrew.

Aun así, **no se le puede mandar entero al modelo**. Esta página explica por qué y qué se manda en su lugar.

:::caution Clases homebrew
`cls` acepta texto libre para las clases que escribe el usuario en la hoja. La proyección para el modelo deja **solo el
`enum`** de ids de clase (`_only_table_ids`): el generador elige siempre clases de la tabla (o `civilian`).
:::

## Cómo funciona el modo estricto de OpenAI

Los dos pasos del generador piden la respuesta con `ProviderStrategy(schema, strict=True)`. Con `strict`, OpenAI
aplica el JSON Schema mientras el modelo escribe: un `enum` no se puede violar y una clave obligatoria no puede faltar.
A cambio, pone condiciones (documentación de Structured Outputs de OpenAI):

| Condición | Qué hace la proyección |
| --- | --- |
| **Toda** propiedad de un objeto tiene que estar en `required` | `_to_strict` pone todas en `required`; las que eran opcionales pasan a `anyOf [lo de antes, {"type": "null"}]` |
| Todo objeto con `additionalProperties: false` | `_to_strict` lo pone en cada objeto |
| Hasta 1000 valores de `enum` en todo el esquema | Revisarlo en el esquema de conjuros y dotes (ver abajo) |

Además, la proyección **saca** `minimum`, `maximum`, `pattern` y `maxItems` (`UNSUPPORTED_KEYS`): el modelo no los ve,
y esos límites se validan después contra el esquema completo, en código.

## Por qué el esquema completo no sirve tal cual

`character.schema.json` tiene 32 propiedades en la raíz y solo cuatro obligatorias (`name`, `species`, `cls` y
`abilities`). Mandado entero, el modo estricto lo rechazaría, y además el modelo vería campos que no le corresponden:
la versión, los valores fijados a mano, los conjuros y dotes (que elige otro paso), el tesoro (que tira el código) y
las referencias a tarjetas de la Forja y el herbolario (cuyos ids no conoce).

El de monstruos (`monster.schema.json`) va a necesitar su propia proyección cuando se genere con IA.

## La proyección `llm_schema`

En vez de escribir a mano un segundo esquema (que se desincronizaría), se **deriva** del completo
(`agents/schemas.py`):

1. **Saca** los campos que el modelo no debe completar (`omit`).
2. **Hace obligatorios** los que completa siempre (`require`), sin `null`. Una lista vacía es válida, así que
   «obligatorio» no fuerza contenido.
3. **Ordena** las propiedades: las de `order` primero, el resto en su orden. En modo estricto el modelo escribe en el
   orden del esquema, y eso decide qué aparece antes con streaming.
4. **Limpia `cls`:** solo ids de la tabla, sin `hd`, `saves` ni `cast` (los campos de una clase homebrew).
5. **Esconde las referencias a tarjetas** en `gear`, `weapons` y `armor` (`_without_card_refs`): `armor` vuelve a ser
   el `enum` de la tabla y `gear`, texto.
6. **Pone un título corto:** `schema["title"] = name.capitalize()`, o sea `"Character"` y no el `"CharacterPayload"`
   del esquema completo. Es a propósito: según el comentario del código, los nombres largos en snake_case disparan
   más el bug del mensaje `commentary` ([reglas del modelo](model-rules.md#2-el-mensaje-commentary-y-finalanswerchatopenai)).
7. **Lo pasa a modo estricto** (`_to_strict`).
8. **Falla al armarse** (`KeyError`) si un campo de `require` u `order` ya no existe: si `schema.ts` renombra un
   campo, que falle en los tests y no en producción.

El paso 1 la llama así (`agents/character.py`):

```python
LLM_OMIT = ("v", "scoring", "over", "feats", "spells", "items", "potions", "scrolls")
LLM_REQUIRE = (
    "bg", "prof", "weapons", "tools", "langs", "gear", "traits", "gender", "look", "portrait", "story", "align", "coins",
)
LLM_ORDER = ("name", "species", "cls", "sub", "lvl", "bg", "abilities")

llm_schema("character", omit=LLM_OMIT, require=LLM_REQUIRE, order=LLM_ORDER)
```

| Campo | En la proyección | Por qué |
| --- | --- | --- |
| `v` | Se saca | Lo pone el código (`PAYLOAD_VERSION = 1`) |
| `scoring` | Se saca | Es el método de tirada que pidió el usuario; lo pone `apply_scores` |
| `over` | Se saca | Es para valores fijados a mano (un objeto mágico); el modelo no calcula ni pisa cálculos |
| `spells`, `feats` | Se sacan | Los elige el segundo paso, de una lista de ids ([etapa 2](stages.md#etapa-2-conjuros-y-dotes-por-id)). Si quedaran, el modelo podría escribir cualquier entero o inventar homebrew |
| `items`, `potions`, `scrolls` | Se sacan | El tesoro lo tira el código en las tablas A–E ([tablas de tesoro](loot-tables.md)) |
| `name`, `species`, `cls`, `abilities` | Obligatorios | Ya lo son en el esquema completo |
| `bg`, `prof`, `weapons`, `tools`, `langs`, `gear`, `traits`, `gender`, `look`, `portrait`, `story`, `align`, `coins` | Obligatorios (`LLM_REQUIRE`) | El modelo los completa siempre. `gender` y `portrait` alimentan el retrato |
| `sub`, `lvl`, `expertise`, `saves`, `armor`, `shield`, `chronicle` | Nullable | Dependen del personaje (un `civilian` sin armadura, una multiclase sin `lvl` en la raíz, `chronicle` solo con historia larga) |

```python
@cache
def llm_schema(
    name: str, *, omit: tuple[str, ...] = (), require: tuple[str, ...] = (), order: tuple[str, ...] = ()
) -> dict:
    schema = copy.deepcopy(load_schema(name))
    for key in ("$schema", "$id"):
        schema.pop(key, None)
    properties: dict = schema["properties"]
    for field in omit:
        properties.pop(field, None)
    if missing := [field for field in (*require, *order) if field not in properties]:
        # Si `schema.ts` renombra un campo, que falle acá y no en producción.
        raise KeyError(f"El esquema '{name}' ya no tiene {missing}: revisar la proyección.")
    # ... orden, `required`, limpieza de `cls` y de las referencias a tarjetas ...
    # Nombre simple a propósito: los nombres largos en snake_case disparan más el bug del mensaje extra.
    schema["title"] = name.capitalize()
    return _to_strict(schema)


def drop_nulls(value: object) -> object:
    """Los `null` son la forma estricta de "no lo mando": se sacan antes de validar."""
```

`title` y `description` quedan arriba de todo: un esquema dict los necesita para que `ProviderStrategy` lo acepte.
`description` es la del esquema completo; `title`, el corto del paso 6.

## La validación posterior

```mermaid
flowchart LR
    S["character.schema.json<br/>(completo)"] --> P["llm_schema<br/>(proyección)"]
    P --> PS["ProviderStrategy"]
    PS -->|"strict, sin minimum, maximum ni pattern"| C["gpt-6-luna"]
    C --> J["JSON que cumple el esquema estricto"]
    J --> R["drop_nulls y v = 1"]
    R --> V{"validation_errors<br/>contra el completo"}
    S --> V
    V -->|"sin errores"| T["Tiradas y tesoro en código"]
    T --> OK["200 con payload"]
    V -->|"con errores"| E["Un intento más; si vuelve a fallar, 502 y devolución del cupo"]
```

El modo estricto garantiza la **forma** (tipos, `enum`, obligatorios, sin claves de más). No garantiza los **rangos** ni
los **patrones**, porque el modelo nunca los vio. Ejemplos de lo que solo detecta `jsonschema`:

| Salida del modelo | Regla que rompe |
| --- | --- |
| `abilities.STR: 35` | `maximum: 30` |
| `lvl: 25` | `maximum: 20` |
| `weapons: [{ "dice": "2 d6", … }]` | `pattern: ^\d{1,2}d\d{1,3}$` |
| `coins.gp: -3` | `minimum: 0` |

`payloads.validation_errors("character", payload)` ya existe y es la misma función que usa `POST /personajes` al
guardar: un personaje generado que pasa la validación también se puede guardar. La web vuelve a validar al expandir
con `Character.fromPayload`.

:::tip Validar antes de tirar
El orden importa: `build_payload` saca los `null`, agrega `v` y valida **lo que mandó el modelo**; recién después
reemplaza las puntuaciones por las tiradas y agrega el tesoro. Si validara después, las tiradas taparían puntuaciones
fuera de rango o ausentes (comentario de `build_payload`).
:::

## Ids de catálogo: candidatos y `enum`

Para conjuros y dotes, el modelo nunca escribe un id libre. Si un campo admite "cualquier entero", el modelo va a
inventar uno. La solución es que el código arme la lista elegible y el esquema la restrinja:

`choices_schema` (`agents/choices.py`) arma un objeto estricto con un array por casillero:

```json
{
  "cantrips_wizard": { "type": "array", "items": { "type": "integer", "enum": [1, 2, 6] } },
  "general": { "type": "array", "items": { "type": "integer", "enum": [6, 9] } }
}
```

- **Sin `minItems`/`maxItems`:** la cantidad va en la descripción y `pick` recorta lo que sobre.
- **Límite de OpenAI en modo estricto:** 1000 valores de `enum` en todo el esquema. Con la SRD completa (338
  conjuros), un mago de nivel alto ve hasta unos 200 ids entre sus casilleros; una multiclase suma los de cada clase.
- **Orden estable `(level, id)`:** el mismo esquema se repite entre pedidos parecidos.
- **Igual se valida en código:** `pick` se queda solo con ids del casillero, sin repetir y hasta la cantidad. Con un
  modelo falso no hay modo estricto, así que `test_pick_keeps_only_valid_ids` prueba esa validación.
- **Los conjuros afines no tocan el esquema:** el RAG solo cambia el mensaje ([vectores y RAG](embeddings-and-rag.md)).
- `spells` y `feats` ya aceptan enteros en `character.schema.json` (`anyOf [integer, homebrew]`), así que los ids
  elegidos se pueden agregar **antes** de `validation_errors` y validarse junto con el resto.

El paso completo está en [etapas: conjuros y dotes por id](stages.md#etapa-2-conjuros-y-dotes-por-id).

## Cuando cambia `schema.ts`

1. Regenerar: `pnpm --filter @repo/rules schema`.
2. Correr los tests de `apps/api`: `test_llm_schema_is_strict` comprueba que todo objeto tenga sus propiedades en
   `required` y `additionalProperties: false`, que no queden rangos ni patrones y que falten los campos de `LLM_OMIT`;
   `test_llm_schema_puts_who_they_are_first` y `test_llm_schema_hides_card_refs` cubren el orden y las tarjetas.
   `llm_schema` tira `KeyError` si un campo de `LLM_REQUIRE` o `LLM_ORDER` ya no existe.
3. Decidir el campo nuevo: si el modelo no lo completa, a `LLM_OMIT`; si lo completa siempre, a `LLM_REQUIRE`; si no,
   queda nullable.
4. Probar una generación real (en local o en LangGraph Studio) y mirar la traza ([tests y evals](testing-and-evals.md)).
