"""Los objetos mágicos de la SRD 5.2.1 para la Forja, sacados del texto de `pdftotext` (capítulo «Magic Items A–Z»).

Uso como módulo (lo importa `build_forge_seed.py`):

    from forge_magic import magic_entries
    entries = magic_entries(open("C:/tmp/srd/en.txt", encoding="utf8").read())

Uso como script, para revisar: `python forge_magic.py [en.txt] [--suspects] [--show NOMBRE…]`. Imprime los conteos por
sección, las palabras y los ids de cada lote y los controles de nombres. `--suspects` lista los párrafos que parecen mal
armados y `--show` imprime la descripción de esos objetos.

- Son 258 objetos; se saltean los 24 de tipo Potion (están en el Herbolario) y quedan 234.
- `forge_magic.tsv` fija el id (3001 en adelante, en el orden del capítulo), el lote de traducción, la sección, el nombre
  y la rareza de cada uno. Los ids no cambian nunca: los personajes guardados apuntan a ellos (`{"forge": 3012}`).
- Las tablas salen desordenadas del PDF y van escritas a mano en `forge_magic_tables.py`.
- Si el texto no coincide con el TSV o con las tablas, falla con un `AssertionError` en vez de devolver algo a medias.
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

try:
    from forge_magic_tables import JUNK, TABLES
except ModuleNotFoundError:  # importado como parte de un paquete
    from .forge_magic_tables import JUNK, TABLES

HERE = Path(__file__).resolve().parent
TSV_PATH = HERE / "forge_magic.tsv"
HERBS_PATH = HERE.parents[1] / "seeds" / "herbs.json"

SECTIONS = {
    "Armor": "armor",
    "Weapon": "weapon",
    "Ring": "ring",
    "Rod": "rod",
    "Scroll": "scroll",
    "Staff": "staff",
    "Wand": "wand",
    "Wondrous Item": "wondrous",
}
RARITIES = {
    "Common": "common",
    "Uncommon": "uncommon",
    "Rare": "rare",
    "Very Rare": "very_rare",
    "Legendary": "legendary",
    "Artifact": "artifact",
}
# La línea de tipo de un objeto: «Weapon (Any Ammunition), Uncommon (+1), Rare (+2), or Very Rare (+3)» o
# «Staff, Rare (Requires Attunement by a Bard, Cleric, or Druid)». El paréntesis del tipo es el objeto base.
TYPE_LINE = re.compile(
    r"^(Potion|Wondrous Item|Weapon|Armor|Ring|Rod|Scroll|Staff|Wand)(?: \(([^)]*)\))?, "
    r"(.+?)(?: \(Requires Attunement(?: (.+))?\))?$"
)
RARITY_WORD = re.compile(r"\b(Common|Uncommon|Rare|Very Rare|Legendary|Artifact|Rarity Varies)\b")
# Los pies de página: «220 System Reference Document 5.2.1», o «210» y el texto en otra línea.
FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
# Un párrafo sigue en la línea siguiente si no termina con un signo final (lo corta un salto de página o de columna).
END = re.compile(r"[.!?:”)]$")
SEPARATORS = re.compile(r"[,;\r\n]")

# Rótulos en negrita que `pdftotext` deja pegados al párrafo anterior: un párrafo nuevo empieza en cada uno.
SPLITS: dict[str, list[str]] = {
    "Belt of Dwarvenkind": ["Friend of Dwarvenkind. ", "Toughness. Your"],
    "Decanter of Endless Water": ["Fountain. The decanter", "Geyser. The decanter"],
    "Figurine of Wondrous Power": ["Goat of Traveling. ", "Goat of Travail. "],
    "Hat of Many Spells": ["Spellcasting Focus. "],
    "Mysterious Deck": [
        "Balance. You can",
        "Comet. The next",
        "Donjon. You",
        "Euryale. The",
        "Fates. Reality",
        "Flames. A powerful",
        "Fool. You have",
        "Gem. Twenty-five",
        "Puzzle. Permanently",
        "Rogue. An NPC",
        "Ruin. All forms",
        "Sage. At any",
        "Skull. An Avatar",
        "Star. Increase",
        "Sun. A magic item",
    ],
    "Robe of the Archmagi": ["Armor. If you", "Magic Resistance. You", "War Mage. Your"],
    "Rod of Alertness": ["Alertness. While holding"],
    "Scarab of Protection": ["Preservation. The scarab", "Spell Resistance. You"],
    "Staff of Swarming Insects": ["Insect Cloud. While"],
    "Sun Blade": ["Blade of Radiance. While"],
    "Wand of Binding": ["Spells. While holding the wand"],
    "Wand of Fear": ["Spells. While holding the wand"],
}


def _chapter(en_text: str) -> list[str]:
    """Las líneas del capítulo «Magic Items A–Z», sin pies de página, números de página ni líneas vacías."""
    raw = en_text.replace("\f", "\n").split("\n")
    starts = [i for i, l in enumerate(raw) if l.strip() == "Magic Items A–Z"]
    assert len(starts) == 1, f"«Magic Items A–Z»: {len(starts)} encabezados"
    end = next(
        i
        for i in range(starts[0], len(raw) - 2)
        if raw[i].strip() == "Monsters" and "Stat Block Overview" in (raw[i + 1].strip(), raw[i + 2].strip())
    )
    lines = []
    for i in range(starts[0] + 1, end):
        l = raw[i].strip()
        if not l or FOOT.match(l) or (l.isdigit() and any(FOOT.match(n.strip()) for n in raw[i + 1 : i + 4])):
            continue
        lines.append(l)
    return lines


def _is_type_line(line: str) -> bool:
    return bool(TYPE_LINE.match(line)) and bool(RARITY_WORD.search(line))


def _matches(line: str, spec: str) -> bool:
    """Una línea larga del bloque se compara por el principio; una corta («Spell», «4»), entera."""
    return line == spec or (len(spec) >= 12 and line.startswith(spec))


def _cut_junk(name: str, body: list[str]) -> list[str]:
    """Saca los restos de tablas del texto de un objeto (`JUNK`)."""
    body = list(body)
    for first, last in JUNK.get(name, []):
        i = next((k for k, l in enumerate(body) if _matches(l, first)), None)
        assert i is not None, f"{name}: no está el principio de la tabla «{first}»"
        if isinstance(last, int):
            j = i + last - 1
        else:
            j = next((k for k in range(i + 1, len(body)) if _matches(body[k], last)), None)
            assert j is not None, f"{name}: no está el final de la tabla «{last}»"
        assert j < len(body), f"{name}: la tabla «{first}» se pasa del texto"
        del body[i : j + 1]
    return body


def _paragraphs(name: str, body: list[str]) -> list[str]:
    """Une las líneas en párrafos y separa las viñetas y los rótulos en negrita pegados."""
    paras: list[str] = []
    for l in body:
        # Una línea de viñetas no sigue en la siguiente aunque no termine en punto («• Dagger • Mirror • Sack»).
        if paras and not paras[-1].startswith("•") and not END.search(paras[-1]):
            paras[-1] += " " + l
        else:
            paras.append(l)
    # Las viñetas en una sola línea («• Detect Magic • See Invisibility»): una por párrafo.
    paras = [p if i == 0 else "• " + p for para in paras for i, p in enumerate(para.split(" • "))]
    text = "\n\n".join(paras)
    for mark in SPLITS.get(name, []):
        assert text.count(" " + mark) == 1, f"{name}: el rótulo «{mark}» aparece {text.count(' ' + mark)} veces"
        text = text.replace(" " + mark, "\n\n" + mark)
    # `pdftotext` saca el guion de las palabras cortadas a fin de línea: «30-\nfoot» queda «30foot».
    text = re.sub(r"\b(\d+)foot\b", r"\1-foot", text)
    text = re.sub(r"-foot(long|high|wide|tall|deep)\b", r"-foot-\1", text)
    return text.split("\n\n")


def _insert_tables(name: str, paras: list[str]) -> list[str]:
    """Mete las tablas escritas a mano (`TABLES`) después de su párrafo ancla, o al final."""
    paras = list(paras)
    for anchor, table in TABLES.get(name, []):
        if anchor is None:
            paras.append(table)
            continue
        hits = [k for k, p in enumerate(paras) if p.startswith(anchor)]
        assert len(hits) == 1, f"{name}: el ancla de la tabla «{anchor}» aparece {len(hits)} veces"
        paras.insert(hits[0] + 1, table)
    return paras


def parse_pdf(en_text: str) -> list[dict]:
    """Los 258 objetos del capítulo, en su orden, pociones incluidas, con los datos tal como salen del PDF."""
    lines = _chapter(en_text)
    heads = [k for k in range(1, len(lines)) if _is_type_line(lines[k])]
    items = []
    for n, h in enumerate(heads):
        name = lines[h - 1]
        body = lines[h + 1 : heads[n + 1] - 1] if n + 1 < len(heads) else lines[h + 1 :]
        kind, base_item, rarity_text, attunement_by = TYPE_LINE.match(lines[h]).groups()
        attunement = lines[h].endswith(")") and "(Requires Attunement" in lines[h]
        rarity = RARITIES.get(rarity_text, "varies")
        if kind == "Potion":
            items.append({"pdf_name": name, "kind": kind})
            continue
        paras = _insert_tables(name, _paragraphs(name, _cut_junk(name, body)))
        # Con varias rarezas, la línea de rarezas del PDF es el primer párrafo, para que se traduzca.
        if rarity == "varies":
            paras.insert(0, rarity_text + ".")
        items.append(
            {
                "pdf_name": name,
                "kind": kind,
                "section": SECTIONS[kind],
                "base_item": base_item,
                "rarity": rarity,
                "attunement": attunement,
                "attunement_by": attunement_by,
                "description": "\n\n".join(paras).replace("’", "'"),
            }
        )
    unused = set(JUNK) | set(TABLES) | set(SPLITS)
    unused -= {item["pdf_name"] for item in items}
    assert not unused, f"Objetos de las tablas o los rótulos que no están en el PDF: {sorted(unused)}"
    return items


def read_tsv(path: Path = TSV_PATH) -> list[dict]:
    with open(path, encoding="utf8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def magic_entries(en_text: str) -> list[dict]:
    """Las 234 entradas mágicas de la Forja (sin pociones), ordenadas por id, con la forma que espera el builder."""
    items = [item for item in parse_pdf(en_text) if item["kind"] != "Potion"]
    rows = read_tsv()
    assert len(rows) == len(items) == 234, f"{len(items)} objetos en el PDF y {len(rows)} filas en el TSV; se esperaban 234"
    entries = []
    for row, item in zip(rows, items):
        en = row["en"]
        assert (row["pdf_name"] or en) == item["pdf_name"], f"{row['id']}: el TSV dice {en!r} y el PDF {item['pdf_name']!r}"
        assert not SEPARATORS.search(en), f"{row['id']}: el nombre {en!r} tiene `,`, `;` o un salto de línea"
        for key in ("section", "rarity"):
            assert row[key] == item[key], f"{en}: {key} es {item[key]!r} en el PDF y {row[key]!r} en el TSV"
        assert (row["attunement"] == "yes") == item["attunement"], f"{en}: la sintonización no coincide con el PDF"
        entries.append(
            {
                "id": int(row["id"]),
                "lot": row["lot"],
                "category": "magic",
                "section": item["section"],
                "en": {
                    "name": en,
                    "description": item["description"],
                    "base_item": item["base_item"],
                    "attunement_by": item["attunement_by"],
                },
                "cost_cp": None,
                "weight_lb": None,
                "rarity": item["rarity"],
                "attunement": item["attunement"],
                "stats": {},
            }
        )
    ids = [e["id"] for e in entries]
    assert ids == list(range(3001, 3001 + len(ids))), "los ids del TSV no van de 3001 en adelante, seguidos"
    return sorted(entries, key=lambda e: e["id"])


def words(entry: dict) -> int:
    return len(entry["en"]["description"].split())


def suspects(entries: list[dict]) -> list[str]:
    """Párrafos que parecen mal armados: un rótulo en negrita pegado, minúscula inicial, basura del PDF."""
    found = []
    label = re.compile(r"[.!?] ((?:[A-Z][\w'-]*)(?: (?:[A-Z][\w'-]*|of|the|and|in|to)){0,4})\. [A-Z]")
    for e in entries:
        name = e["en"]["name"]
        for p in e["en"]["description"].split("\n\n"):
            if p.startswith("|"):
                continue
            problems = []
            if p[0].islower():
                problems.append("empieza en minúscula")
            if not p.startswith("•") and not END.search(p.replace("'", "’")):
                problems.append("no termina en signo final")
            if re.search(r"System Reference|\d– \d|\s\d+ –|^\d+$", p):
                problems.append("basura del PDF")
            if m := label.search(p):
                problems.append(f"¿rótulo pegado? «{m.group(1)}.»")
            if problems:
                found.append(f"{name}: {', '.join(problems)}: {p[:160]}")
    return found


def _main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser(description="Revisa los objetos mágicos de la SRD 5.2.1 para la Forja.")
    parser.add_argument("en_txt", nargs="?", default="C:/tmp/srd/en.txt", help="la SRD 5.2.1 en inglés (pdftotext)")
    parser.add_argument("--show", nargs="*", default=[], metavar="NOMBRE", help="imprime la descripción de esos objetos")
    parser.add_argument("--suspects", action="store_true", help="lista los párrafos que parecen mal armados")
    args = parser.parse_args(argv)
    show = args.show
    entries = magic_entries(open(args.en_txt, encoding="utf8").read())

    print(f"{len(entries)} objetos mágicos")
    print("Por sección:", dict(Counter(e["section"] for e in entries).most_common()))
    print("Por rareza:", dict(Counter(e["rarity"] for e in entries).most_common()))
    lots: dict[str, list[dict]] = {}
    for e in entries:
        lots.setdefault(e["lot"], []).append(e)
    for lot, group in lots.items():
        print(
            f"{lot}: {group[0]['id']}–{group[-1]['id']} ({len(group)} objetos, {sum(map(words, group))} palabras),"
            f" de {group[0]['en']['name']!r} a {group[-1]['en']['name']!r}"
        )
    print(f"Ids: {entries[0]['id']}–{entries[-1]['id']}, seguidos")

    names = [e["en"]["name"] for e in entries]
    herbs = {row["names"]["en"] for row in json.load(open(HERBS_PATH, encoding="utf8"))}
    dupes = [n for n, c in Counter(names).items() if c > 1]
    bad = [n for n in names if SEPARATORS.search(n)]
    clash = sorted(set(names) & herbs)
    print("Nombres repetidos:", dupes or "ninguno")
    print("Nombres con separadores:", bad or "ninguno")
    print("Nombres iguales a uno del herbolario:", clash or "ninguno")
    if args.suspects:
        print("\n".join(suspects(entries)) or "Sin párrafos sospechosos")
    for name in show:
        e = next(e for e in entries if e["en"]["name"] == name)
        print(f"\n## {e['id']} {name} ({e['section']}, {e['rarity']}, base {e['en']['base_item']!r},"
              f" sintonización {e['attunement']} {e['en']['attunement_by']!r})\n{e['en']['description']}")
    assert not dupes and not bad and not clash


if __name__ == "__main__":
    _main(sys.argv[1:])
