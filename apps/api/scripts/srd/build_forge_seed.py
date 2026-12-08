"""Arma apps/api/seeds/forge.json: la Forja de la SRD 5.2.1 (salida de pdftotext). Ver `docs/specs/forge.md`.

Uso, desde apps/api (con `uv run`, porque valida con los modelos de la API):

    uv run python scripts/srd/build_forge_seed.py --dump <lote>    # el inglés de un lote, en JSON, para traducir
    uv run python scripts/srd/build_forge_seed.py --check <lote>   # valida forge_texts/<lote>.json
    uv run python scripts/srd/build_forge_seed.py --en-only        # seed provisorio, solo en inglés
    uv run python scripts/srd/build_forge_seed.py                  # valida todo y escribe el seed en en, es y pt

`--en-text` cambia la ruta de en.txt (por defecto, C:/tmp/srd/en.txt).

- `forge_equipment.tsv` fija el id, el lote, la categoría, la sección y el nombre en inglés de todo lo que no es
  mágico, y los datos de las tablas del PDF tal como se leen ahí (`cost`, `weight` y `data`). Las tablas de pdftotext
  salen desordenadas: el TSV las escribe a mano y este script las compara con los bloques del PDF.
- Los mágicos salen de `forge_magic.py` (`magic_entries(en_text)`), que tiene sus propios ids y lotes. Si no está o
  falla, `--dump`, `--check` y `--en-only` siguen sin mágicos y avisan; el seed completo no se escribe.
- Los textos en español y portugués salen de `forge_texts/<lote>.json`, uno por lote de traducción.

Si algo no cierra, falla sin escribir.
"""

import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = HERE.parents[1]
sys.path.insert(0, str(API))

from catalog.models import FORGE_SECTIONS, ForgeCategory, Rarity, check_gear_name, validate_forge_stats  # noqa: E402

TSV_PATH = HERE / "forge_equipment.tsv"
TEXTS_DIR = HERE / "forge_texts"
SEED_PATH = API / "seeds" / "forge.json"
HERBS_PATH = API / "seeds" / "herbs.json"
DEFAULT_EN_TEXT = "C:/tmp/srd/en.txt"

LOTS = ("weapons-armor-tools", "gear", "trinkets", "magic-1", "magic-2", "magic-3", "magic-4", "magic-5")
LOCALES = ("es", "pt")
# Todas las filas del seed llevan estas claves, en este orden: `_upsert` toma las columnas de la primera.
ROW_KEYS = (
    "id",
    "category",
    "section",
    "names",
    "descriptions",
    "base_item",
    "attunement_by",
    "cost_cp",
    "weight_lb",
    "rarity",
    "attunement",
    "stats",
    "source",
)
SOURCE = "srd-5.2"

# ── El texto del PDF ────────────────────────────────────────

FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
# El encabezado de un objeto del equipo o una herramienta: «Rope (1 GP)», «Gaming Set (Varies)».
HEADING = re.compile(r"^([A-Z][^.]*) \(([\d,]+ (?:GP|SP|CP)|Varies)\)$")
COST = re.compile(r"[\d,]+ (?:GP|SP|CP)|Varies")
WEIGHT = re.compile(r"[\d,]+(?:½|/\d+)? lb\.(?: \(full\))?|—|Varies")
# Errores de pdftotext en los textos del equipo.
FIXES = {"11/2 pints": "1½ pints", "10-footsquare": "10-foot-square", "15foot radius": "15-foot radius"}


def clean_lines(text: str) -> list[str]:
    """Las líneas del PDF sin vacías ni pies de página («91» y «System Reference Document 5.2.1»), con `'` recto."""
    raw = text.replace("\f", "\n").split("\n")
    lines = []
    for i, line in enumerate(raw):
        line = line.strip()
        if not line or FOOT.match(line) or (line.isdigit() and any(FOOT.match(n.strip()) for n in raw[i + 1 : i + 4])):
            continue
        lines.append(line.replace("’", "'"))
    return lines


def find(lines: list[str], value: str, start: int = 0) -> int:
    for i in range(start, len(lines)):
        if lines[i] == value:
            return i
    raise ValueError(f"no está la línea «{value}» en el PDF")


def join_line(previous: str, line: str) -> str:
    """Une una línea partida: «alco-» + «hol» es «alcohol»; si no, con un espacio."""
    if re.search(r"[a-z]-$", previous) and line[:1].islower():
        return previous[:-1] + line
    return previous + " " + line


def paragraphs(body: list[str]) -> list[str]:
    """Un párrafo partido por un salto de página o de columna: la línea no termina en un signo final."""
    paras: list[str] = []
    for line in body:
        if paras and not re.search(r"[.!?:”)]$", paras[-1]):
            paras[-1] = join_line(paras[-1], line)
        else:
            paras.append(line)
    return paras


def fix(text: str) -> str:
    for wrong, right in FIXES.items():
        text = text.replace(wrong, right)
    return text


def sentences(paragraph: str) -> list[str]:
    return re.split(r"(?<=[.!?])\s+(?=[A-Z])", paragraph)


def same(label: str, expected, found, problems: list[str]) -> None:
    if expected != found:
        problems.append(f"{label}: el TSV dice\n    {expected}\n  y el PDF dice\n    {found}")


# ── Unidades ────────────────────────────────────────────────

COIN_CP = {"GP": 100, "SP": 10, "CP": 1}


def cost_cp(value: str) -> int | None:
    """«1,500 GP» → 150000; «Varies» o vacío → None."""
    if value in ("", "—", "Varies"):
        return None
    amount, coin = value.split(" ")
    return int(amount.replace(",", "")) * COIN_CP[coin]


def weight_lb(value: str) -> float | None:
    """«1/4 lb.» → 0.25; «58½ lb.» → 58.5; «5 lb. (full)» → 5.0; «—», «Varies» o vacío → None."""
    if value in ("", "—", "Varies"):
        return None
    m = re.fullmatch(r"([\d,]+)(½|/(\d+))? lb\.(?: \(full\))?", value)
    if not m:
        raise ValueError(f"peso ilegible: {value!r}")
    pounds = float(m[1].replace(",", ""))
    if m[2] == "½":
        pounds += 0.5
    elif m[3]:
        pounds /= int(m[3])
    return pounds


# ── Armas y armaduras ───────────────────────────────────────

WEAPON_HEADERS = {
    "simple_melee": "Simple Melee Weapons",
    "simple_ranged": "Simple Ranged Weapons",
    "martial_melee": "Martial Melee Weapons",
    "martial_ranged": "Martial Ranged Weapons",
}
ARMOR_HEADERS = {
    "light": "Light Armor (1 Minute to Don or Doff)",
    "medium": "Medium Armor (5 Minutes to Don and 1 Minute to Doff)",
    "heavy": "Heavy Armor (10 Minutes to Don and 5 Minutes to Doff)",
    "shield": "Shield (Utilize Action to Don or Doff)",
}
# Cómo se escribe la CA en cada sección de la tabla de armaduras.
ARMOR_AC = {
    "light": r"\d+ \+ Dex modifier",
    "medium": r"\d+ \+ Dex modifier \(max 2\)",
    "heavy": r"\d+",
    "shield": r"\+\d+",
}
PROPERTY = re.compile(r"(Ammunition|Finesse|Heavy|Light|Loading|Reach|Thrown|Two-Handed|Versatile)(?: \((.+)\))?")


def weapon_data(data: str) -> tuple[str, str, str]:
    """`data` de un arma: «daño | propiedades | dominio», como en las columnas del PDF."""
    damage, properties, mastery = (part.strip() for part in data.split(" | "))
    return damage, properties, mastery


def weapon_stats(data: str, rules_id: str) -> dict:
    damage, properties, mastery = weapon_data(data)
    dice, damage_type = damage.split(" ")
    props = []
    if properties != "—":
        # Las comas que separan propiedades, no las de adentro de un paréntesis.
        for prop in re.split(r",\s*(?![^()]*\))", properties):
            m = PROPERTY.fullmatch(prop)
            if not m:
                raise ValueError(f"propiedad ilegible: {prop!r}")
            pid, arg = m[1].lower().replace("-", "_"), m[2]
            entry: dict = {"id": pid}
            if pid == "ammunition":
                r = re.fullmatch(r"Range (\d+)/(\d+); (Arrow|Bolt|Bullet|Needle)", arg or "")
                entry |= {"range": [int(r[1]), int(r[2])], "ammo": r[3].lower()}
            elif pid == "thrown":
                r = re.fullmatch(r"Range (\d+)/(\d+)", arg or "")
                entry["range"] = [int(r[1]), int(r[2])]
            elif pid == "versatile":
                entry["dice"] = arg
            elif pid == "two_handed" and arg == "unless mounted":
                entry["unless_mounted"] = True
            elif arg:
                raise ValueError(f"dato de propiedad inesperado: {prop!r}")
            props.append(entry)
    stats = {"damage": dice, "damage_type": damage_type.lower(), "mastery": mastery.lower(), "properties": props}
    if rules_id:
        stats["rules_id"] = rules_id
    return stats


def armor_stats(section: str, data: str, rules_id: str) -> dict:
    ac, strength, stealth = (part.strip() for part in data.split(" | "))
    if not re.fullmatch(ARMOR_AC[section], ac):
        raise ValueError(f"la CA «{ac}» no es de una armadura {section}")
    stats = {
        "ac": int(re.match(r"\+?(\d+)", ac)[1]),
        "strength": int(strength.removeprefix("Str ")) if strength != "—" else None,
        "stealth_disadvantage": stealth == "Disadvantage",
    }
    if rules_id:
        stats["rules_id"] = rules_id
    return stats


def check_weapon_table(lines: list[str], rows: list[dict], problems: list[str]) -> None:
    """Compara las armas del TSV con las columnas de la tabla Weapons, que el PDF saca en bloques."""
    i = next(i for i in range(len(lines) - 1) if lines[i] == "Name" and lines[i + 1] == "Damage")
    props = find(lines, "Properties", i)
    mastery = find(lines, "Mastery", props)
    weight = find(lines, "Weight", mastery)
    cost = find(lines, "Cost", weight)
    end = find(lines, "Armor", cost)
    names = []
    for section, header in WEAPON_HEADERS.items():
        names.append(header)
        names += [f"{r['en']} {weapon_data(r['data'])[0]}" for r in rows if r["section"] == section]
    same("Armas: nombre y daño", " ".join(names), " ".join(lines[i + 2 : props]), problems)
    data = [weapon_data(r["data"]) for r in rows]
    same("Armas: propiedades", " ".join(d[1] for d in data), " ".join(lines[props + 1 : mastery]), problems)
    same("Armas: dominio", [d[2] for d in data], " ".join(lines[mastery + 1 : weight]).split(), problems)
    same("Armas: peso", [r["weight"] for r in rows], WEIGHT.findall(" ".join(lines[weight + 1 : cost])), problems)
    same("Armas: precio", [r["cost"] for r in rows], COST.findall(" ".join(lines[cost + 1 : end])), problems)


def check_armor_table(lines: list[str], rows: list[dict], problems: list[str]) -> None:
    """Compara las armaduras del TSV con la tabla Armor."""
    ac = find(lines, "Armor Class (AC)")
    training = find(lines, "Armor Training", ac)
    strength = find(lines, "Strength", training)
    stealth = find(lines, "Stealth", strength)
    weight = find(lines, "Weight", stealth)
    end = find(lines, "Tools", weight)
    names = []
    for section, header in ARMOR_HEADERS.items():
        names.append(header)
        names += [f"{r['en']} {r['data'].split(' | ')[0]}" for r in rows if r["section"] == section]
    same("Armaduras: nombre y CA", " ".join(names), " ".join(lines[ac + 1 : training]), problems)
    data = [r["data"].split(" | ") for r in rows]
    strength_block = " ".join(lines[strength + 1 : stealth])
    stealth_block = " ".join(lines[stealth + 1 : weight])
    same("Armaduras: Fuerza", [d[1] for d in data], re.findall(r"Str \d+|—", strength_block), problems)
    same("Armaduras: sigilo", [d[2] for d in data], re.findall(r"Disadvantage|—", stealth_block), problems)
    block = " ".join(lines[weight + 1 : end])
    same("Armaduras: peso", [r["weight"] for r in rows], WEIGHT.findall(block), problems)
    same("Armaduras: precio", [r["cost"] for r in rows], COST.findall(block), problems)


# ── Herramientas ────────────────────────────────────────────

TOOL_FIELD = re.compile(r"^(Ability|Weight|Utilize|Craft|Variants): ")


def parse_tools(lines: list[str]) -> dict[str, tuple[str, list[str]]]:
    """Las herramientas: {nombre: (precio, [«Ability: …», «Weight: …», «Utilize: …», …])}."""
    start = find(lines, "Artisan's Tools")
    end = find(lines, "Adventuring Gear", start)
    tools, i = {}, start
    while i < end:
        m = HEADING.match(lines[i])
        i += 1
        if not m:
            continue
        fields: list[str] = []
        while i < end and not HEADING.match(lines[i]) and lines[i] != "Other Tools":
            if TOOL_FIELD.match(lines[i]) or not fields:
                fields.append(lines[i])
            else:
                fields[-1] = join_line(fields[-1], lines[i])
            i += 1
        tools[m[1]] = (m[2], fields)
    return tools


# ── Equipo de aventurero, munición, focos y packs ───────────

# Lo que corta la descripción de un objeto, además del encabezado del siguiente: los títulos de las tablas.
GEAR_STOP = {"Adventuring Gear", "Ammunition", "Arcane Focuses", "Druidic Focuses", "Holy Symbols"}
# Lo de la tabla Adventuring Gear que no va a «Objetos no mágicos»: la munición va por tipo; la antitoxina, el veneno
# básico y la poción de curación están en el herbolario; los pergaminos, en los mágicos. Precio y peso del PDF.
GEAR_TABLE_ELSEWHERE = {
    "Ammunition": ("Varies", "Varies"),
    "Antitoxin": ("50 GP", "—"),
    "Poison, Basic": ("100 GP", "—"),
    "Potion of Healing": ("50 GP", "1/2 lb."),
    "Spell Scroll (Cantrip)": ("30 GP", "—"),
    "Spell Scroll (Level 1)": ("50 GP", "—"),
}
# Las variantes de los focos (tabla del PDF, escrita a mano): título de la tabla, encabezado de la columna, formas.
FOCUS_VARIANTS = {
    "Arcane Focus": ("Arcane Focuses", "Focus", ["Crystal", "Orb", "Rod", "Staff (also a Quarterstaff)", "Wand"]),
    "Druidic Focus": ("Druidic Focuses", "Focus", ["Sprig of mistletoe", "Wooden staff (also a Quarterstaff)", "Yew wand"]),
    "Holy Symbol": (
        "Holy Symbols",
        "Symbol",
        ["Amulet (worn or held)", "Emblem (borne on fabric or a Shield)", "Reliquary (held)"],
    ),
}
# «Case» en la columna Storage de la munición es el estuche de virotes.
AMMO_STORAGE = {"Case": "Crossbow Bolt Case"}


def parse_gear(lines: list[str]) -> dict[str, tuple[str, list[str]]]:
    """Las entradas de Adventuring Gear: {nombre del PDF: (precio, párrafos)}."""
    start = find(lines, "Acid (25 GP)")
    end = find(lines, "Mounts and Vehicles", start)
    gear, i = {}, start
    while i < end:
        m = HEADING.match(lines[i])
        i += 1
        if not m:
            continue
        body = []
        while i < end and not HEADING.match(lines[i]) and lines[i] not in GEAR_STOP and not lines[i].startswith("Spell Scroll ("):
            body.append(lines[i])
            i += 1
        gear[m[1]] = (m[2], [fix(p) for p in paragraphs(body)])
    return gear


def labeled_columns(lines: list[str], start: int, labels: tuple[str, ...]) -> dict[str, str]:
    """Una tabla que el PDF saca por columnas con rótulo («Weight 1 lb. …», «Cost 25 GP …»), desde `start` hasta la
    primera línea que no es de ninguna columna."""
    columns: dict[str, list[str]] = {}
    current = None
    for line in lines[start:]:
        label = next((lb for lb in labels if line == lb or line.startswith(lb + " ")), None)
        if label:
            current = label
            columns.setdefault(label, []).append(line[len(label) :].strip())
        elif current and not HEADING.match(line) and line not in GEAR_STOP:
            columns[current].append(line)
        else:
            break
    return {k: " ".join(v).strip() for k, v in columns.items()}


def check_gear_table(lines: list[str], rows: list[dict], problems: list[str]) -> None:
    """Compara equipo, focos y packs con la tabla Adventuring Gear (dos mitades, en orden alfabético del PDF)."""
    table = [(r["srd"] or r["en"], r["cost"], r["weight"]) for r in rows]
    table += [(name, cost, weight) for name, (cost, weight) in GEAR_TABLE_ELSEWHERE.items()]
    table.sort()
    # Las dos mitades de la tabla: cada columna junta las dos.
    start = find(lines, "Adventuring Gear", find(lines, "Ammunition (Varies)"))
    end = find(lines, "Ammunition", start)
    cols = labeled_columns(lines[:end], start + 1, ("Item", "Weight", "Cost"))
    same("Equipo: objetos", " ".join(n for n, _, _ in table), cols["Item"], problems)
    same("Equipo: peso", [w for _, _, w in table], WEIGHT.findall(cols["Weight"]), problems)
    same("Equipo: precio", [c for _, c, _ in table], COST.findall(cols["Cost"]), problems)


def markdown_table(header: list[str], rows: list[list[str]]) -> str:
    lines = ["| " + " | ".join(header) + " |", "| " + " | ".join("---" for _ in header) + " |"]
    lines += ["| " + " | ".join(row) + " |" for row in rows]
    return "\n".join(lines)


def focus_table(lines: list[str], name: str, problems: list[str]) -> str:
    title, column, variants = FOCUS_VARIANTS[name]
    i = find(lines, title)
    cols = labeled_columns(lines, i + 1, (column, "Weight", "Cost"))
    same(f"{name}: variantes", " ".join(variants), cols[column], problems)
    weights, costs = WEIGHT.findall(cols["Weight"]), COST.findall(cols["Cost"])
    if len(weights) != len(variants) or len(costs) != len(variants):
        problems.append(f"{name}: {len(variants)} variantes, {len(weights)} pesos y {len(costs)} precios en el PDF")
    return markdown_table([column, "Weight", "Cost"], [list(row) for row in zip(variants, weights, costs)])


def ammo_texts(lines: list[str], rows: list[dict], problems: list[str]) -> dict[str, str]:
    """La tabla Ammunition: valida precio y peso del lote, y arma la descripción de cada tipo (cantidad y estuche)."""
    i = find(lines, "Ammunition", find(lines, "Adventuring Gear", find(lines, "Ammunition (Varies)")))
    cols = labeled_columns(lines, i + 1, ("Type", "Amount", "Storage", "Weight", "Cost"))
    names = [r["srd"] or r["en"] for r in rows]
    same("Munición: tipos", " ".join(names), cols["Type"], problems)
    same("Munición: peso", [r["weight"] for r in rows], WEIGHT.findall(cols["Weight"]), problems)
    same("Munición: precio", [r["cost"] for r in rows], COST.findall(cols["Cost"]), problems)
    texts = {}
    for row, amount, storage in zip(rows, cols["Amount"].split(), cols["Storage"].split()):
        storage = AMMO_STORAGE.get(storage, storage)
        texts[row["en"]] = f"Amount: {amount}\n\nStorage: {storage} (bought separately)"
    return texts


# ── Monturas, arreos, vehículos y barcos ────────────────────

# Los vehículos de tiro: llevan la regla de carga de «Mounts and Cargo».
DRAWN_VEHICLES = {"Carriage", "Cart", "Chariot", "Sled", "Wagon"}
SHIP_COLUMNS = ["Speed", "Crew", "Passengers", "Cargo (Tons)", "AC", "HP", "Damage Threshold"]


def intro_paragraph(lines: list[str], title: str, start: int, stop: str) -> str:
    i, end = find(lines, title, start), find(lines, stop, start)
    paras = paragraphs(lines[i + 1 : end])
    return " ".join(paras)


def mount_texts(lines: list[str], rows: list[dict], problems: list[str]) -> dict[str, str]:
    """Las monturas: valida la tabla Mounts and Other Animals y arma una tabla con CA, PG, velocidad (de su bloque de
    estadísticas en Monsters) y capacidad de carga."""
    i = find(lines, "Mounts and Other Animals")
    cost = next(j for j in range(i, len(lines)) if lines[j].startswith("Cost "))
    end = find(lines, "Tack, Harness, and Drawn Vehicles", cost)
    expected = "Item Carrying Capacity " + " ".join(f"{r['srd'] or r['en']} {r['data']}" for r in rows)
    same("Monturas: capacidad de carga", expected, " ".join(lines[i + 1 : cost]), problems)
    same("Monturas: precio", [r["cost"] for r in rows], COST.findall(" ".join(lines[cost:end])), problems)
    texts = {}
    for row in rows:
        block = next(
            (j for j in range(len(lines) - 2) if lines[j] == row["en"] and re.match(r"^\w+ Beast, ", lines[j + 1])), None
        )
        stats = block is not None and next(
            (m for line in lines[block + 2 : block + 5] if (m := re.fullmatch(r"AC (\d+) HP (\d+ \([^)]+\)) Speed (.+)", line))),
            None,
        )
        if not stats:
            problems.append(f"{row['en']}: no encontré su bloque de estadísticas")
            continue
        size = lines[block + 1].split(" ")[0]
        texts[row["en"]] = markdown_table(
            ["Size", "AC", "HP", "Speed", "Carrying Capacity"], [[size, stats[1], stats[2], stats[3], row["data"]]]
        )
    return texts


def vehicle_texts(lines: list[str], rows: list[dict], problems: list[str]) -> dict[str, str | None]:
    """Arreos y vehículos de tiro: valida la tabla Tack, Harness, and Drawn Vehicles y arma los textos con los párrafos
    de Mounts and Cargo, Barding y Saddles."""
    start = find(lines, "Mounts and Vehicles")
    cargo = intro_paragraph(lines, "Mounts and Cargo", start, "Barding")
    barding = intro_paragraph(lines, "Barding", start, "Saddles")
    saddle = sentences(intro_paragraph(lines, "Saddles", start, "Mounts and Other Animals"))
    i = find(lines, "Tack, Harness, and Drawn Vehicles", start)
    cost = next(j for j in range(i, len(lines)) if lines[j].startswith("Cost "))
    end = find(lines, "Large Vehicles", cost)
    table = [r for r in rows if r["en"] != "Barding"]
    expected = ["Item Weight"]
    for r in table:
        if r["en"].endswith(" Saddle") and expected[-1].split(" ")[-1] == "lb." and "Saddle" not in expected:
            expected.append("Saddle")
        expected.append(f"{r['srd'] or r['en']} {r['weight']}")
    same("Arreos y vehículos: peso", " ".join(expected), " ".join(lines[i + 1 : cost]), problems)
    same("Arreos y vehículos: precio", [r["cost"] for r in table], COST.findall(" ".join(lines[cost:end])), problems)
    saddles = {"Riding Saddle": [saddle[0]], "Military Saddle": [saddle[0], saddle[1]], "Exotic Saddle": [saddle[0], saddle[2]]}
    texts: dict[str, str | None] = {}
    for r in rows:
        if r["en"] in DRAWN_VEHICLES:
            texts[r["en"]] = cargo
        elif r["en"] in saddles:
            texts[r["en"]] = " ".join(saddles[r["en"]])
        elif r["en"] == "Barding":
            texts[r["en"]] = barding
        else:
            # La comida y el establo por día: la SRD no dice nada más.
            texts[r["en"]] = None
    return texts


def ship_texts(lines: list[str], rows: list[dict], problems: list[str]) -> dict[str, str]:
    """Barcos y aeronave: valida la tabla Airborne and Waterborne Vehicles y arma una tabla Markdown con sus datos, más
    las notas de Speed y Crew que les tocan."""
    large = find(lines, "Large Vehicles")
    speed = sentences(intro_paragraph(lines, "Speed", large, "Airborne and Waterborne Vehicles"))
    i = find(lines, "Airborne and Waterborne Vehicles", large)
    end = find(lines, "Crew", i)
    crew = sentences(intro_paragraph(lines, "Crew", i, "Passengers"))[0]
    crew = crew.replace(" (see “Hirelings” later in “Equipment”)", "")
    data = {r["en"]: [part.strip() for part in r["data"].split(" | ")] for r in rows}
    expected = ["Ship Speed Crew Passengers Cargo (Tons) AC"]
    expected += [" ".join([r["en"], *data[r["en"]][:5]]) for r in rows]
    expected.append("HP Damage Threshold Cost")
    expected += [" ".join([*data[r["en"]][5:], r["cost"]]) for r in rows]
    same("Barcos", " ".join(expected), " ".join(lines[i + 1 : end]), problems)
    rowboat = next(r for r in rows if r["en"] == "Rowboat")
    if f"weighs {int(weight_lb(rowboat['weight']))} pounds" not in speed[5]:
        problems.append(f"Rowboat: el PDF dice «{speed[5]}» y el TSV pesa {rowboat['weight']}")
    river = " ".join(speed[2:5])
    notes = {
        "Airship": [crew],
        "Keelboat": [river],
        "Rowboat": [river + " " + speed[5]],
    }
    texts = {}
    for r in rows:
        extra = notes.get(r["en"], [" ".join(speed[0:2]) + " " + crew])
        texts[r["en"]] = "\n\n".join([markdown_table(SHIP_COLUMNS, [data[r["en"]]]), *extra])
    return texts


# ── Baratijas ───────────────────────────────────────────────


def check_trinkets(lines: list[str], rows: list[dict], problems: list[str]) -> None:
    """La tabla d100: del 01 al 34 sale con los números; del 35 al 00, las frases pegadas en dos bloques."""
    phrases = [r["srd"] for r in rows]
    first = next(i for i, line in enumerate(lines) if line.startswith("1d100 Trinket 01 "))
    same("Baratijas 01-34", " ".join(f"{n:02d} {p}" for n, p in enumerate(phrases[:34], 1)), lines[first][len("1d100 Trinket ") :], problems)
    blocks = [line[len("Trinket ") :] for line in lines[first + 1 : first + 40] if line.startswith("Trinket ")]
    same("Baratijas 35-72", " ".join(phrases[34:72]), blocks[0] if blocks else "", problems)
    same("Baratijas 73-00", " ".join(phrases[72:]), blocks[1] if len(blocks) > 1 else "", problems)


# ── Las entradas ────────────────────────────────────────────


def read_tsv() -> list[dict]:
    with open(TSV_PATH, encoding="utf8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE, restval=""))


def entry(row: dict, description: str | None, stats: dict | None = None) -> dict:
    """Una entrada con la forma de `forge_magic.magic_entries`."""
    return {
        "id": int(row["id"]),
        "lot": row["lot"],
        "category": row["category"],
        "section": row["section"],
        "en": {"name": row["en"], "description": description, "base_item": None, "attunement_by": None},
        "cost_cp": cost_cp(row["cost"]),
        "weight_lb": weight_lb(row["weight"]),
        "rarity": None,
        "attunement": False,
        "stats": stats or {},
    }


def equipment_entries(lines: list[str], problems: list[str]) -> list[dict]:
    """Todo lo que no es mágico, del TSV y los textos del PDF, validado contra las tablas del PDF."""
    rows = read_tsv()
    by = lambda category, *sections: [r for r in rows if r["category"] == category and (not sections or r["section"] in sections)]
    check_weapon_table(lines, by("weapon"), problems)
    check_armor_table(lines, by("armor"), problems)
    check_trinkets(lines, by("trinket"), problems)
    check_gear_table(lines, by("gear", "adventuring_gear", "focus", "pack"), problems)
    tools, gear = parse_tools(lines), parse_gear(lines)
    texts: dict[str, str | None] = {}
    texts |= ammo_texts(lines, by("gear", "ammunition"), problems)
    texts |= mount_texts(lines, by("gear", "mount"), problems)
    texts |= vehicle_texts(lines, by("gear", "vehicle"), problems)
    texts |= ship_texts(lines, by("gear", "ship"), problems)

    entries = []
    for row in rows:
        en, srd, section = row["en"], row["srd"] or row["en"], row["section"]
        try:
            if row["category"] == "weapon":
                entries.append(entry(row, None, weapon_stats(row["data"], row["rules_id"])))
            elif row["category"] == "armor":
                entries.append(entry(row, None, armor_stats(section, row["data"], row["rules_id"])))
            elif row["category"] == "trinket":
                entries.append(entry(row, row["srd"]))
            elif section == "tool":
                cost, fields = tools.pop(srd)
                same(f"{en}: precio", row["cost"], cost, problems)
                weight = next((f for f in fields if f.startswith("Weight: ")), "")
                same(f"{en}: peso", row["weight"], weight.removeprefix("Weight: "), problems)
                entries.append(entry(row, "\n\n".join(f for f in fields if not f.startswith("Weight: "))))
            elif section in ("adventuring_gear", "focus", "pack"):
                cost, paras = gear.pop(srd)
                same(f"{en}: precio", row["cost"], cost, problems)
                if en in FOCUS_VARIANTS:
                    paras = [*paras, focus_table(lines, en, problems)]
                entries.append(entry(row, "\n\n".join(paras)))
            else:
                entries.append(entry(row, texts[en]))
        except (KeyError, ValueError, TypeError) as error:
            problems.append(f"{row['id']} {en}: {error!r}")
    if tools:
        problems.append(f"Herramientas del PDF que no están en el TSV: {sorted(tools)}")
    leftover = set(gear) - set(GEAR_TABLE_ELSEWHERE) - {"Ammunition"}
    if leftover:
        problems.append(f"Equipo del PDF que no está en el TSV: {sorted(leftover)}")
    return entries


def magic_entries(en_text: str) -> list[dict] | None:
    """Los mágicos de `forge_magic.py`; None (con un aviso) si todavía no está o falla."""
    try:
        import forge_magic  # noqa: PLC0415 — lo escribe otro agente y puede no estar.

        return forge_magic.magic_entries(en_text)
    except Exception as error:  # noqa: BLE001 — cualquier falla deja seguir sin mágicos.
        print(f"Aviso: sigo sin objetos mágicos (forge_magic: {error!r})", file=sys.stderr)
        return None


def all_entries(en_path: str, problems: list[str]) -> tuple[list[dict], bool]:
    """(entradas ordenadas por id, si están los mágicos)."""
    text = open(en_path, encoding="utf8").read()
    entries = equipment_entries(clean_lines(text), problems)
    magic = magic_entries(text)
    if magic:
        entries += magic
    ids = Counter(e["id"] for e in entries)
    problems += [f"id repetido: {i}" for i, n in ids.items() if n > 1]
    problems += [f"{e['id']} {e['en']['name']}: lote desconocido «{e['lot']}»" for e in entries if e["lot"] not in LOTS]
    return sorted(entries, key=lambda e: e["id"]), magic is not None


# ── Validaciones de las traducciones ────────────────────────

DICE = re.compile(r"\d+d\d+")
# «2d10 + 6» no es un bono: se saca antes de buscar los `+N`.
DICE_MODIFIER = re.compile(r"\d+d\d+\s*[+−-]\s*\d+")
BONUS = re.compile(r"\+\d+")
# «DC 13», «CD 13», «CD de salvación 13» o «CD de resistência 13».
DC = re.compile(r"\b(?:DC|CD)(?: de (?:salvación|resistência))? (\d+)")
ENGLISH = re.compile(r"\b(the|you|your|with|and|creature|saving throw|attack roll|Hit Points|Poisoned|feet)\b")
UNITS = re.compile(r"\b(feet|foot|ft|lbs?|pounds?|pies|libras?)\b", re.IGNORECASE)
# Formas que solo existen con tú. «tu turno» no cuenta: con voseo el posesivo también es «tu».
TUTEO = re.compile(r"\b(puedes|tienes|eres|haces|quieres|debes|sabes)\b", re.IGNORECASE)


def bonuses(text: str) -> list[str]:
    return sorted(BONUS.findall(DICE_MODIFIER.sub("", text)))


def table_rows(text: str) -> int:
    return sum(1 for line in text.split("\n") if line.startswith("|"))


def compare_text(label: str, en: str, text: str, loc: str, problems: list[str], warnings: list[str]) -> None:
    """Una traducción contra el inglés: párrafos, dados, CD, bonos, filas de tabla, unidades y restos de inglés."""
    if len(text.split("\n\n")) != len(en.split("\n\n")):
        problems.append(f"{label}: {len(text.split(chr(10) * 2))} párrafos y el inglés tiene {len(en.split(chr(10) * 2))}")
    if sorted(DICE.findall(text)) != sorted(DICE.findall(en)):
        problems.append(f"{label}: dados {sorted(DICE.findall(text))} y el inglés tiene {sorted(DICE.findall(en))}")
    if sorted(DC.findall(text)) != sorted(DC.findall(en)):
        problems.append(f"{label}: CD {sorted(DC.findall(text))} y el inglés tiene {sorted(DC.findall(en))}")
    if bonuses(text) != bonuses(en):
        problems.append(f"{label}: bonos {bonuses(text)} y el inglés tiene {bonuses(en)}")
    if table_rows(text) != table_rows(en):
        problems.append(f"{label}: {table_rows(text)} filas de tabla y el inglés tiene {table_rows(en)}")
    if m := UNITS.search(text):
        problems.append(f"{label}: quedó «{m[0]}»; van metros y kg")
    if m := ENGLISH.search(text):
        problems.append(f"{label}: parece tener inglés sin traducir («{m[0]}»)")
    if loc == "es" and (m := TUTEO.search(text)):
        warnings.append(f"{label}: tuteo («{m[0]}»); el sitio usa voseo")
    if loc == "pt" and re.search(r"\bpés\b", text):
        warnings.append(f"{label}: dice «pés»; si son una medida, van en metros")


def herb_names() -> dict[str, set[str]]:
    """Los nombres del herbolario por idioma (en minúsculas): ninguno de la Forja puede ser igual."""
    names: dict[str, set[str]] = {"en": set(), "es": set(), "pt": set()}
    for herb in json.load(open(HERBS_PATH, encoding="utf8")):
        for loc, name in herb["names"].items():
            names.setdefault(loc, set()).add(name.casefold())
    return names


def load_lot(lot: str) -> dict | None:
    path = TEXTS_DIR / f"{lot}.json"
    return json.load(open(path, encoding="utf8")) if path.exists() else None


TEXT_KEYS = {"_en", "names", "descriptions", "base_item", "attunement_by"}


def check_lot(lot: str, entries: list[dict], texts: dict, problems: list[str], warnings: list[str]) -> None:
    """Un lote traducido contra sus entradas: ids, `_en`, nombres y textos."""
    mine = {str(e["id"]): e for e in entries if e["lot"] == lot}
    missing, extra = sorted(set(mine) - set(texts), key=int), sorted(set(texts) - set(mine), key=lambda k: (len(k), k))
    if missing:
        problems.append(f"{lot}: faltan los ids {', '.join(missing)}")
    if extra:
        problems.append(f"{lot}: sobran los ids {', '.join(extra)} (no son de este lote)")
    for key, e in mine.items():
        t = texts.get(key)
        if t is None:
            continue
        name = e["en"]["name"]
        label = f"{key} {name}"
        if not isinstance(t, dict):
            problems.append(f"{label}: la entrada no es un objeto")
            continue
        if unknown := set(t) - TEXT_KEYS:
            problems.append(f"{label}: claves desconocidas {sorted(unknown)}")
        if t.get("_en") != name:
            problems.append(f"{label}: `_en` es {t.get('_en')!r} (¿id corrido?)")
        names = t.get("names")
        if not isinstance(names, dict) or set(names) != set(LOCALES):
            problems.append(f"{label}: `names` tiene que tener es y pt")
        else:
            for loc in LOCALES:
                value = names[loc]
                if not isinstance(value, str) or not value.strip() or value != value.strip():
                    problems.append(f"{label}: nombre en {loc} vacío o con espacios de más")
                    continue
                try:
                    check_gear_name(value)
                except ValueError:
                    problems.append(f"{label}: el nombre en {loc} tiene `,`, `;` o un salto de línea: {value!r}")
        for field in ("descriptions", "base_item", "attunement_by"):
            source = e["en"]["description" if field == "descriptions" else field]
            value = t.get(field)
            if source is None:
                if value is not None:
                    problems.append(f"{label}: `{field}` tiene que ser null, como en inglés")
                continue
            if not isinstance(value, dict) or set(value) != set(LOCALES):
                problems.append(f"{label}: `{field}` tiene que tener es y pt")
                continue
            for loc in LOCALES:
                text = value[loc]
                if not isinstance(text, str) or not text.strip():
                    problems.append(f"{label}: `{field}` en {loc} está vacío")
                    continue
                compare_text(f"{label} ({field}, {loc})", source, text, loc, problems, warnings)


def check_unique_names(rows: list[tuple[int, str, str]], herbs: dict[str, set[str]], problems: list[str]) -> None:
    """`rows` = (id, idioma, nombre). Sin repetidos dentro de la Forja ni iguales a uno del herbolario."""
    seen: dict[tuple[str, str], int] = {}
    for id_, loc, name in rows:
        key = (loc, name.casefold())
        if key in seen and seen[key] != id_:
            problems.append(f"{id_}: el nombre en {loc} «{name}» ya lo usa {seen[key]}")
        seen.setdefault(key, id_)
        if name.casefold() in herbs.get(loc, set()):
            problems.append(f"{id_}: el nombre en {loc} «{name}» ya está en el herbolario")


def lot_names(lot_texts: dict[str, dict], entries: list[dict]) -> list[tuple[int, str, str]]:
    """(id, idioma, nombre) de las entradas y de las traducciones cargadas."""
    rows = [(e["id"], "en", e["en"]["name"]) for e in entries]
    for texts in lot_texts.values():
        for key, t in texts.items():
            if isinstance(t, dict) and isinstance(t.get("names"), dict):
                rows += [(int(key), loc, n) for loc, n in t["names"].items() if loc in LOCALES and isinstance(n, str)]
    return rows


# ── El seed ─────────────────────────────────────────────────


def localized(en: str | None, texts: dict | None, field: str) -> dict | None:
    if en is None:
        return None
    out = {"en": en}
    if texts is not None:
        out |= {loc: texts[field][loc] for loc in LOCALES}
    return out


def seed_rows(entries: list[dict], lot_texts: dict[str, dict] | None, problems: list[str]) -> list[dict]:
    """Las filas del seed. Sin `lot_texts`, solo en inglés."""
    rows = []
    for e in entries:
        t = lot_texts[e["lot"]][str(e["id"])] if lot_texts is not None else None
        label = f"{e['id']} {e['en']['name']}"
        try:
            category = ForgeCategory(e["category"])
            if e["section"] not in FORGE_SECTIONS[category]:
                problems.append(f"{label}: la sección «{e['section']}» no es de «{category}»")
            stats = validate_forge_stats(category, e["stats"])
            if e["rarity"] is not None:
                Rarity(e["rarity"])
            check_gear_name(e["en"]["name"])
        except ValueError as error:
            problems.append(f"{label}: {error}")
            continue
        if category != ForgeCategory.magic and (e["rarity"] or e["attunement"] or e["en"]["base_item"]):
            problems.append(f"{label}: rareza, sintonización y objeto base solo van en un mágico")
        if e["en"]["attunement_by"] and not e["attunement"]:
            problems.append(f"{label}: `attunement_by` sin sintonización")
        rows.append(
            {
                "id": e["id"],
                "category": e["category"],
                "section": e["section"],
                "names": {"en": e["en"]["name"], **(t["names"] if t else {})},
                "descriptions": localized(e["en"]["description"], t, "descriptions"),
                "base_item": localized(e["en"]["base_item"], t, "base_item"),
                "attunement_by": localized(e["en"]["attunement_by"], t, "attunement_by"),
                "cost_cp": e["cost_cp"],
                "weight_lb": e["weight_lb"],
                "rarity": e["rarity"],
                "attunement": e["attunement"],
                "stats": stats,
                "source": SOURCE,
            }
        )
    for row in rows:
        if tuple(row) != ROW_KEYS:
            problems.append(f"{row['id']}: la fila tiene las claves {list(row)}")
    return rows


def write_seed(rows: list[dict]) -> None:
    with open(SEED_PATH, "w", encoding="utf8", newline="\n") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
        f.write("\n")


def summary(entries: list[dict]) -> str:
    counts = Counter((e["category"], e["section"]) for e in entries)
    return ", ".join(f"{c}/{s} {n}" for (c, s), n in sorted(counts.items()))


def fail(problems: list[str], what: str) -> None:
    sys.exit(f"{what}:\n- " + "\n- ".join(problems))


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Arma seeds/forge.json (la Forja de la SRD 5.2.1).")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dump", metavar="LOTE", choices=LOTS, help="imprime el inglés de un lote, para traducir")
    mode.add_argument("--check", metavar="LOTE", choices=LOTS, help="valida forge_texts/<lote>.json")
    mode.add_argument("--en-only", action="store_true", help="escribe un seed provisorio solo en inglés")
    parser.add_argument("--en-text", default=DEFAULT_EN_TEXT, help="la salida de pdftotext de la SRD 5.2.1 en inglés")
    args = parser.parse_args()

    problems: list[str] = []
    entries, has_magic = all_entries(args.en_text, problems)
    herbs = herb_names()

    if args.dump:
        if problems:
            fail(problems, "El TSV no coincide con el PDF")
        lot = [e for e in entries if e["lot"] == args.dump]
        if not lot:
            fail([f"no hay entradas en el lote {args.dump}"], "Nada que mostrar")
        out = {str(e["id"]): {"_en": e["en"]["name"], "en": e["en"]} for e in lot}
        json.dump(out, sys.stdout, ensure_ascii=False, indent=2)
        sys.stdout.write("\n")
        return

    if args.check:
        texts = load_lot(args.check)
        if texts is None:
            fail([f"no existe {TEXTS_DIR / (args.check + '.json')}"], "No se puede validar")
        if args.check.startswith("magic-") and not has_magic:
            problems.append("sin forge_magic no se pueden validar los lotes mágicos")
        warnings: list[str] = []
        check_lot(args.check, entries, texts, problems, warnings)
        # Los nombres contra los otros lotes que ya estén traducidos y contra el herbolario.
        others = {lot: t for lot in LOTS if lot != args.check and (t := load_lot(lot)) is not None}
        check_unique_names(lot_names({args.check: texts, **others}, entries), herbs, problems)
        for warning in warnings:
            print("Aviso:", warning, file=sys.stderr)
        if problems:
            fail(problems, f"El lote {args.check} tiene problemas")
        print(f"{args.check}: {len(texts)} entradas en orden ({len(warnings)} avisos)")
        return

    if args.en_only:
        check_unique_names([(e["id"], "en", e["en"]["name"]) for e in entries], herbs, problems)
        rows = seed_rows(entries, None, problems)
        if problems:
            fail(problems, "No se escribió el seed")
        write_seed(rows)
        print(f"{len(rows)} entradas, solo en inglés ({summary(entries)})")
        if not has_magic:
            print("Sin objetos mágicos.", file=sys.stderr)
        return

    # Sin argumentos: todo validado, en los tres idiomas.
    if not has_magic:
        problems.append("faltan los objetos mágicos (forge_magic)")
    lot_texts = {}
    warnings = []
    for lot in LOTS:
        texts = load_lot(lot)
        if texts is None:
            problems.append(f"falta {TEXTS_DIR / (lot + '.json')}")
            continue
        lot_texts[lot] = texts
        check_lot(lot, entries, texts, problems, warnings)
    check_unique_names(lot_names(lot_texts, entries), herbs, problems)
    for warning in warnings:
        print("Aviso:", warning, file=sys.stderr)
    if problems:
        fail(problems, "No se escribió el seed")
    rows = seed_rows(entries, lot_texts, problems)
    if problems:
        fail(problems, "No se escribió el seed")
    write_seed(rows)
    print(f"{len(rows)} entradas de la Forja ({summary(entries)})")


if __name__ == "__main__":
    main()
