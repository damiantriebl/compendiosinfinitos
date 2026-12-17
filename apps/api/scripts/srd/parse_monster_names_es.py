"""Los nombres de los monstruos de la SRD 5.1 en español, para elegir los nombres oficiales al traducir la 5.2.1.

    python scripts/srd/parse_monster_names_es.py C:/tmp/srd/es.txt C:/tmp/srd/es_monster_names.txt

En el texto de `pdftotext` de la SRD 5.1 en español cada bloque empieza con el nombre y, en la línea siguiente,
«Tipo Tamaño, alineamiento» («Aboleth» / «Aberración Grande, legal malvada»). Escribe un nombre por línea con esa línea
al lado, separados por un tabulador. No forma parte del seed: es una ayuda para los traductores (`docs/glossary.md`).
"""

import re
import sys

SIZES = r"(?:Diminut|Pequeñ|Median|Gargantuesc)[oa]s?|Grandes?|Enormes?"
ALIGNMENTS = r"legal|neutral|caótic[oa]|sin alineamiento|cualquier|bueno|buena|malvad[oa]"
# «Aberración Grande, legal malvada», «No muerto (cambiaformas) Mediano, neutral malvado», «Enjambre Mediano de bestias
# Diminutas, sin alineamiento».
HEADER = re.compile(rf"^[A-ZÁÉÍÓÚÑ][^,.:]*\b(?:{SIZES})\b[^,.:]*, (?:{ALIGNMENTS})\b[^.:]*$")


def monster_names(text: str) -> list[tuple[str, str]]:
    """(nombre, línea de tipo) de cada bloque, en el orden del texto y sin repetidos."""
    lines = [line.strip() for line in text.split("\n")]
    out, seen = [], set()
    for prev, line in zip(lines, lines[1:], strict=False):
        if HEADER.match(line) and prev and len(prev) <= 50 and not prev.endswith(".") and prev not in seen:
            seen.add(prev)
            out.append((prev, line))
    return out


def main(src: str, dst: str) -> None:
    with open(src, encoding="utf8") as f:
        names = monster_names(f.read())
    with open(dst, "w", encoding="utf8", newline="\n") as f:
        f.writelines(f"{name}\t{kind}\n" for name, kind in names)
    print(f"{len(names)} nombres → {dst}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
