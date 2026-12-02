"""Lee los campos de formulario del PDF original y los vuelca como JSON por stdout.

Lo usa scripts/gen.mjs (vía `python3 -I`). Salida: {pdf_id: {"ft": "/Tx"|"/Btn", "on": str|None}},
donde `on` es el estado "activado" de una casilla: la clave de /AP /N distinta de /Off, sin la barra.
Sale con código != 0 y un mensaje en stderr si algo no cuadra.
"""

import json
import sys


def fail(message: str) -> None:
    print(f"read_checkboxes: {message}", file=sys.stderr)
    sys.exit(1)


def inherited(annot, key):
    """Busca una clave en la anotación o subiendo por /Parent."""
    node = annot
    while node is not None:
        if key in node:
            return node[key]
        parent = node.get("/Parent")
        node = parent.get_object() if parent is not None else None
    return None


def main() -> None:
    if len(sys.argv) != 2:
        fail("uso: read_checkboxes.py <archivo.pdf>")
    try:
        import pypdf
    except ImportError:
        fail("falta pypdf en el python3 del sistema")
    try:
        reader = pypdf.PdfReader(sys.argv[1])
    except Exception as e:  # noqa: BLE001
        fail(f"no se pudo abrir {sys.argv[1]}: {e}")

    fields: dict[str, dict] = {}
    for page in reader.pages:
        for ref in page.get("/Annots") or []:
            annot = ref.get_object()
            if annot.get("/Subtype") != "/Widget":
                continue
            name = inherited(annot, "/T")
            field_type = inherited(annot, "/FT")
            if name is None or field_type is None:
                fail(f"widget sin /T o /FT: {annot}")
            name = str(name)
            on = None
            if field_type == "/Btn":
                ap = annot.get("/AP")
                normal = ap.get_object().get("/N") if ap is not None else None
                if normal is None:
                    fail(f"la casilla {name} no tiene /AP /N")
                states = [str(k)[1:] for k in normal.get_object().keys() if k != "/Off"]
                if len(states) != 1:
                    fail(f"la casilla {name} tiene estados /AP /N inesperados: {states}")
                on = states[0]
            if name in fields and fields[name]["on"] != on:
                fail(f"campo repetido con estados distintos: {name}")
            fields[name] = {"ft": str(field_type), "on": on}

    if not fields:
        fail("el PDF no tiene campos de formulario")
    json.dump(fields, sys.stdout, ensure_ascii=False, sort_keys=True)


if __name__ == "__main__":
    main()
