---
title: El esquema que recibe el modelo
sidebar_label: Esquema para el LLM
sidebar_position: 3
description: Por qué no se le manda character.schema.json entero a Claude, cómo se arma la proyección llm_schema y por qué el resultado se valida después contra el esquema completo.
---

`apps/api/schemas/character.schema.json` es la **fuente única** del formato del payload: lo genera
`packages/rules/src/schema.ts` (`pnpm --filter @repo/rules schema`) y con él se validan los personajes que guarda la
API (`payloads.validation_errors`). Ya está pensado para salida estructurada: `title` y `description` arriba de todo,
`additionalProperties: false` en todo objeto, `enum` para los ids y `anyOf` con texto libre para lo homebrew.

Aun así, **no se le puede mandar entero al modelo**. Esta página explica por qué y qué se manda en su lugar.

:::note Diseño, todavía no implementado
`agents/schemas.py` no existe todavía. Los números de esta página están medidos sobre el `character.schema.json`
con `spells` y `feats` ya como enteros, antes de que `cls` aceptara clases homebrew (eso suma dos `anyOf`).
:::

:::caution Clases homebrew
`cls` acepta texto libre para las clases que escribe el usuario en la hoja. La proyección para el modelo tiene que
dejar **solo el `enum`** de ids de clase: el generador elige siempre clases de la tabla (o `civilian`).
:::

## Cómo funciona la salida estructurada de Claude

Con `ProviderStrategy`, LangChain manda el esquema en `output_config.format` (`type: "json_schema"`). La API de
Anthropic **compila el esquema a una gramática** y el modelo solo puede escribir JSON que la cumpla. Eso da dos
garantías muy útiles (un `enum` no se puede violar, un campo obligatorio no puede faltar) y tres limitaciones:

| Limitación | Qué pasa | Consecuencia |
| --- | --- | --- |
| Tamaño: **24 propiedades opcionales** y **16 uniones** por pedido | Un esquema más grande da **400** | Hay que mandar una versión reducida |
| `minimum`, `maximum`, `multipleOf`, `minLength`, `maxLength`, `pattern` y restricciones complejas de arrays no se soportan | `ProviderStrategy` los **saca** antes de mandar | El modelo no los ve: hay que validar el resultado en código |
| Con un esquema dict, LangChain **no valida** el resultado | Llega un dict tal cual | Validar siempre con `jsonschema` |

Una "propiedad opcional" es cada clave de `properties` que no está en `required`, **contando los objetos anidados**.
Una "unión" es cada `anyOf` (o `type` con lista). El límite suma el `response_format` y las tools `strict` del mismo
pedido.

## El esquema completo no entra

| Medida | `character.schema.json` | Límite |
| --- | --- | --- |
| Propiedades opcionales | **41** | 24 |
| Uniones (`anyOf`) | 5 | 16 |
| `minimum` / `maximum` / `pattern` | 21 / 19 / 1 | No llegan al modelo |

De dónde salen las 41 opcionales: 21 en la raíz (de 25 propiedades, solo `name`, `species`, `cls` y `abilities` son
obligatorias), 5 en `over`, 5 en `coins`, 6 en el conjuro homebrew (`time`, `range`, `conc`, `ritual`, `mat`,
`notes`) y una en cada uno de: `sub` de la multiclase, `props` del arma propia, `desc` del rasgo y `desc` de la dote
homebrew.

El de monstruos (`monster.schema.json`) tiene **48** opcionales: también necesita su propia proyección.

## La proyección `llm_schema`

En vez de escribir a mano un segundo esquema (que se desincronizaría), se **deriva** del completo:

1. **Saca** los campos que el modelo no debe completar.
2. **Hace obligatorios** los que completa siempre. Una lista vacía es válida, así que "obligatorio" no fuerza
   contenido: solo baja la cuenta de opcionales.
3. **Falla al armarse** si el resultado pasa los límites, y un test lo comprueba en CI.

| Campo | En la proyección | Por qué |
| --- | --- | --- |
| `v` | Se saca | Lo pone el código (`PAYLOAD_VERSION = 1`) |
| `over` | Se saca | Es para valores fijados a mano (un objeto mágico); el modelo no calcula ni pisa cálculos |
| `spells`, `feats` | Se sacan | Los elige el segundo paso, de una lista de ids ([etapa 2](stages.md#etapa-2-conjuros-y-dotes-por-id)). Si quedaran, el modelo podría escribir cualquier entero o inventar homebrew |
| `bg`, `prof`, `weapons`, `tools`, `langs`, `gear`, `traits`, `look`, `story`, `align`, `coins` | Obligatorios | El modelo los completa siempre |
| `expertise`, `saves`, `sub`, `lvl`, `armor`, `shield` | Opcionales | Dependen del personaje (un `civilian` sin armadura, una multiclase sin `lvl` en la raíz) |

| Medida | Proyección de la etapa 1 | Con `spells` y `feats` (sin hacerlos obligatorios) |
| --- | --- | --- |
| Opcionales | **14** | 23 |
| Uniones | 3 | 5 |

Las 14 opcionales que quedan son las 6 de la tabla, las 5 monedas, `sub` de la multiclase, `props` del arma propia y
`desc` del rasgo. Hay margen: diez opcionales libres antes del límite.

```python
"""
Proyección del esquema para el modelo. El esquema completo lo lee `payloads.load_schema` (no se duplica acá).

La salida estructurada de Claude compila el esquema a una gramática con límites por pedido: 24 propiedades
opcionales y 16 uniones. La proyección saca campos que el modelo no completa y hace obligatorios los que completa
siempre. Todo lo que cumple la proyección cumple el esquema completo (salvo rangos y patrones, que se validan después).
"""

import copy
from functools import cache

from payloads import load_schema

MAX_OPTIONAL_PARAMETERS = 24
MAX_UNION_PARAMETERS = 16


def schema_complexity(schema: object) -> tuple[int, int]:
    """Cuenta (propiedades opcionales, uniones) en todo el esquema, que es lo que limita la API."""
    optional = unions = 0
    if isinstance(schema, dict):
        properties = schema.get("properties")
        if isinstance(properties, dict):
            optional += len(set(properties) - set(schema.get("required", [])))
        if "anyOf" in schema or isinstance(schema.get("type"), list):
            unions += 1
        children = schema.values()
    elif isinstance(schema, list):
        children = schema
    else:
        return 0, 0
    for child in children:
        child_optional, child_unions = schema_complexity(child)
        optional += child_optional
        unions += child_unions
    return optional, unions


@cache
def llm_schema(name: str, *, omit: tuple[str, ...] = (), require: tuple[str, ...] = ()) -> dict:
    """El esquema `name` sin `omit`, con `require` obligatorios y dentro de los límites de la API."""
    schema = copy.deepcopy(load_schema(name))
    for key in ("$schema", "$id"):
        schema.pop(key, None)
    properties: dict = schema["properties"]
    for field in omit:
        properties.pop(field, None)
    if missing := [field for field in require if field not in properties]:
        # Si `schema.ts` renombra un campo, que falle acá y no en producción.
        raise KeyError(f"El esquema '{name}' ya no tiene {missing}: revisar la proyección.")
    schema["required"] = [f for f in properties if f in set(schema.get("required", [])) | set(require)]

    optional, unions = schema_complexity(schema)
    if optional > MAX_OPTIONAL_PARAMETERS or unions > MAX_UNION_PARAMETERS:
        raise ValueError(
            f"La proyección de '{name}' tiene {optional} opcionales y {unions} uniones "
            f"(máximo {MAX_OPTIONAL_PARAMETERS} y {MAX_UNION_PARAMETERS}): sacar o hacer obligatorios más campos."
        )
    return schema
```

`title` y `description` quedan arriba de todo: un esquema dict los necesita para que `ProviderStrategy` lo acepte.

## La validación posterior

```mermaid
flowchart LR
    S["character.schema.json<br/>(completo)"] --> P["llm_schema<br/>(proyección)"]
    P --> PS["ProviderStrategy"]
    PS -->|"sin minimum, maximum ni pattern"| C["Claude"]
    C --> J["JSON que cumple la gramática"]
    J --> R["v = 1 y tiradas en código"]
    R --> V{"validation_errors<br/>contra el completo"}
    S --> V
    V -->|"sin errores"| OK["200 con payload"]
    V -->|"con errores"| E["502 y devolución del cupo"]
```

La gramática garantiza la **forma** (tipos, `enum`, obligatorios, sin claves de más). No garantiza los **rangos** ni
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

:::tip Validar después de fijar
El orden importa: primero se agregan `v` y las tiradas, **después** se valida. Así lo que se valida es exactamente lo
que se devuelve.
:::

## Ids de catálogo: candidatos y `enum`

Para conjuros y dotes, el modelo nunca escribe un id libre. Si un campo admite "cualquier entero", el modelo va a
inventar uno. La solución es que el código arme la lista elegible y el esquema la restrinja:

```python
def spell_choice_schema(ids: tuple[int, ...]) -> dict:
    return {
        "title": "SpellChoice",
        "description": "Ids de los conjuros elegidos, tomados de la lista de disponibles.",
        "type": "object",
        "additionalProperties": False,
        "required": ["spells"],
        "properties": {"spells": {"type": "array", "items": {"type": "integer", "enum": list(ids)}}},
    }
```

- **Comprobado:** un `{"type": "integer", "enum": [3, 18, 42]}` viaja como `{"enum": [3, 18, 42]}` (LangChain saca el
  `type`, que con el `enum` sobra) y el resultado llega como lista de `int`.
- **Caché de la gramática:** la API compila cada esquema la primera vez que lo ve y lo cachea 24 horas. Si los
  candidatos dependen solo de la clase y el nivel y salen **siempre en el mismo orden**, el esquema se repite y la
  caché sirve. Por eso el orden `(level, id)` de `GET /conjuros` es parte del contrato (`catalog/routes.py`).
- **Agente por esquema:** `create_agent` compila un grafo; conviene cachear el agente por la tupla de ids
  (`lru_cache`) en vez de crearlo en cada pedido.
- **Igual se valida en código:** ids de la lista, sin repetidos y dentro del tope. Con un modelo falso no hay
  gramática, así que los tests de "id fuera de la lista" prueban esa validación.
- `spells` y `feats` ya aceptan enteros en `character.schema.json` (`anyOf [integer, homebrew]`), así que los ids
  elegidos se pueden agregar **antes** de `validation_errors` y validarse junto con el resto.

El paso completo está en [etapas: conjuros y dotes por id](stages.md#etapa-2-conjuros-y-dotes-por-id).

## Cuando cambia `schema.ts`

1. Regenerar: `pnpm --filter @repo/rules schema`.
2. Correr los tests de `apps/api`: el de límites (`test_llm_schema_fits_the_api_limits`) falla si la proyección pasa
   24 opcionales o 16 uniones, y `llm_schema` tira `KeyError` si un campo de `LLM_REQUIRE` ya no existe.
3. Si falla: sacar el campo nuevo de la proyección (si el modelo no lo completa) o sumarlo a `LLM_REQUIRE` (si lo
   completa siempre).
4. Revisar el pedido real con la guarda ([tests y evals](testing-and-evals.md#2-guarda-del-pedido-real)).
