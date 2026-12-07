"""
Proyección de `character.schema.json` para el modelo, en el modo estricto de OpenAI.

El modo estricto exige que toda propiedad esté en `required`: las opcionales admiten además `null`, y el código borra
esos `null` antes de validar contra el esquema completo (`payloads.validation_errors`).
"""

import copy
from functools import cache

from payloads import load_schema

# Rangos y patrones no se mandan: se validan después contra el esquema completo.
UNSUPPORTED_KEYS = ("minimum", "maximum", "pattern", "maxItems")
# Campos de una clase que solo valen para una homebrew.
HOMEBREW_CLASS_FIELDS = ("hd", "saves", "cast")
# Listas que aceptan texto o referencias a tarjetas (`gear`: `{"herb": 3}`). El modelo escribe solo texto: no conoce
# los ids del herbolario (`docs/specs/herbarium.md`).
TEXT_ONLY_LISTS = ("gear",)


def _to_strict(node: object) -> object:
    if isinstance(node, list):
        return [_to_strict(item) for item in node]
    if not isinstance(node, dict):
        return node
    result = {key: _to_strict(value) for key, value in node.items() if key not in UNSUPPORTED_KEYS}
    properties = node.get("properties")
    if isinstance(properties, dict):
        required = set(node.get("required", []))
        result["properties"] = {
            name: _to_strict(child) if name in required else {"anyOf": [_to_strict(child), {"type": "null"}]}
            for name, child in properties.items()
        }
        result["required"] = list(properties)
        result["additionalProperties"] = False
    return result


def _only_table_ids(node: object) -> object:
    """De un `anyOf [enum | texto libre]` (con o sin multiclase) deja solo el `enum`: el generador no inventa clases."""
    if isinstance(node, list):
        return [_only_table_ids(item) for item in node]
    if not isinstance(node, dict):
        return node
    options = node.get("anyOf")
    if isinstance(options, list):
        enum = next((option for option in options if "enum" in option), None)
        if enum is not None:
            return enum
    return {key: _only_table_ids(value) for key, value in node.items()}


@cache
def llm_schema(
    name: str, *, omit: tuple[str, ...] = (), require: tuple[str, ...] = (), order: tuple[str, ...] = ()
) -> dict:
    """El esquema `name` sin `omit`, con `require` obligatorios (sin `null`) y apto para el modo estricto.

    `order` pone esas propiedades primero (el resto sigue en su orden): en modo estricto el modelo escribe en el orden
    del esquema, y eso decide qué aparece antes cuando se hace streaming.
    """
    schema = copy.deepcopy(load_schema(name))
    for key in ("$schema", "$id"):
        schema.pop(key, None)
    properties: dict = schema["properties"]
    for field in omit:
        properties.pop(field, None)
    if missing := [field for field in (*require, *order) if field not in properties]:
        # Si `schema.ts` renombra un campo, que falle acá y no en producción.
        raise KeyError(f"El esquema '{name}' ya no tiene {missing}: revisar la proyección.")
    if order:
        properties = schema["properties"] = {
            **{field: properties[field] for field in order},
            **{field: child for field, child in properties.items() if field not in order},
        }
    schema["required"] = [f for f in properties if f in set(schema.get("required", [])) | set(require)]
    if "cls" in properties:
        cls = properties["cls"]
        # `cls` es `anyOf [un id | lista de multiclase]`: se limpia cada rama por separado.
        cls["anyOf"] = [_only_table_ids(option) for option in cls["anyOf"]]
        for option in cls["anyOf"]:
            for field in HOMEBREW_CLASS_FIELDS:
                option.get("items", {}).get("properties", {}).pop(field, None)
    for field in TEXT_ONLY_LISTS:
        if field in properties:
            items = properties[field]["items"]
            properties[field]["items"] = next(option for option in items["anyOf"] if option.get("type") == "string")
    # Nombre simple a propósito: los nombres largos en snake_case disparan más el bug del mensaje extra.
    schema["title"] = name.capitalize()
    return _to_strict(schema)


def drop_nulls(value: object) -> object:
    """Los `null` son la forma estricta de "no lo mando": se sacan antes de validar."""
    if isinstance(value, dict):
        return {key: drop_nulls(item) for key, item in value.items() if item is not None}
    if isinstance(value, list):
        return [drop_nulls(item) for item in value if item is not None]
    return value
