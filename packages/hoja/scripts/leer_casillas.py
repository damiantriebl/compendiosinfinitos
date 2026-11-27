"""Lee los campos de formulario del PDF original y los vuelca como JSON por stdout.

Lo usa scripts/gen.mjs (vía `python3 -I`). Salida: {pdf_id: {"ft": "/Tx"|"/Btn", "on": str|None}},
donde `on` es el estado "activado" de una casilla: la clave de /AP /N distinta de /Off, sin la barra.
Sale con código != 0 y un mensaje en stderr si algo no cuadra.
"""

import json
import sys


def fallar(mensaje: str) -> None:
    print(f"leer_casillas: {mensaje}", file=sys.stderr)
    sys.exit(1)


def heredado(anot, clave):
    """Busca una clave en la anotación o subiendo por /Parent."""
    nodo = anot
    while nodo is not None:
        if clave in nodo:
            return nodo[clave]
        padre = nodo.get("/Parent")
        nodo = padre.get_object() if padre is not None else None
    return None


def main() -> None:
    if len(sys.argv) != 2:
        fallar("uso: leer_casillas.py <archivo.pdf>")
    try:
        import pypdf
    except ImportError:
        fallar("falta pypdf en el python3 del sistema")
    try:
        lector = pypdf.PdfReader(sys.argv[1])
    except Exception as e:  # noqa: BLE001
        fallar(f"no se pudo abrir {sys.argv[1]}: {e}")

    campos: dict[str, dict] = {}
    for pagina in lector.pages:
        for ref in pagina.get("/Annots") or []:
            anot = ref.get_object()
            if anot.get("/Subtype") != "/Widget":
                continue
            nombre = heredado(anot, "/T")
            tipo = heredado(anot, "/FT")
            if nombre is None or tipo is None:
                fallar(f"widget sin /T o /FT: {anot}")
            nombre = str(nombre)
            on = None
            if tipo == "/Btn":
                ap = anot.get("/AP")
                normal = ap.get_object().get("/N") if ap is not None else None
                if normal is None:
                    fallar(f"la casilla {nombre} no tiene /AP /N")
                estados = [str(k)[1:] for k in normal.get_object().keys() if k != "/Off"]
                if len(estados) != 1:
                    fallar(f"la casilla {nombre} tiene estados /AP /N inesperados: {estados}")
                on = estados[0]
            if nombre in campos and campos[nombre]["on"] != on:
                fallar(f"campo repetido con estados distintos: {nombre}")
            campos[nombre] = {"ft": str(tipo), "on": on}

    if not campos:
        fallar("el PDF no tiene campos de formulario")
    json.dump(campos, sys.stdout, ensure_ascii=False, sort_keys=True)


if __name__ == "__main__":
    main()
