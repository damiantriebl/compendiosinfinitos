"""Arma apps/api/seeds/herbs.json: venenos, pociones y aceites de la SRD 5.2.1 (salida de pdftotext).

Uso: python build_herb_seed.py <en.txt> <herb_names.tsv> <herb_texts.json> <seeds/herbs.json>

- `herb_names.tsv` fija el id, la categoría, el precio, el tipo de veneno, la rareza y los nombres de cada entrada. Los
  ids no cambian entre reconstrucciones: los personajes guardados los tienen en el equipo (`{"herb": 3}`).
- El texto en inglés sale del PDF. El español y el portugués salen de `herb_texts.json` (clave: el nombre en inglés).
- Revisa lo que puede revisar solo: que estén las 40, que el precio, el tipo y la rareza coincidan con el PDF, que las
  traducciones tengan los mismos párrafos, dados y CD que el inglés, y que ningún nombre tenga `,`, `;` ni saltos de
  línea (el equipo de la hoja se separa con esos y la entrada perdería su id al guardar).
Si algo no cierra, falla sin escribir.
"""
import csv, json, re, sys

text_path, names_path, texts_path, seed_path = sys.argv[1:5]
raw = open(text_path, encoding="utf8").read().replace("\f", "\n").split("\n")
FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
lines = []
for i, l in enumerate(raw):
    l = l.strip()
    # Los pies de página («196 System Reference Document 5.2.1», o «197» y el texto en otra línea) y las líneas vacías.
    if not l or FOOT.match(l) or (l.isdigit() and any(FOOT.match(n.strip()) for n in raw[i + 1 : i + 4])):
        continue
    lines.append(l)

PRICED = re.compile(r"^(.+) \(([\d,]+) GP\)$")
# El encabezado de cualquier objeto del equipo, aunque no cueste en po: «Pole (5 CP)», «Arcane Focus (Varies)».
GEAR_HEADING = re.compile(r"^[A-Z][^.]* \((?:[\d,]+ (?:GP|SP|CP)|Varies)\)$")
ITEM_KIND = re.compile(r"^(Potion|Wondrous Item|Weapon|Armor|Ring|Rod|Scroll|Staff|Wand)\b.*(Common|Uncommon|Rare|Very Rare|Legendary|Artifact|Rarity Varies)")
POISON_KIND = re.compile(r"^(Contact|Ingested|Inhaled|Injury) Poison$")
RARITIES = {"Common": "common", "Uncommon": "uncommon", "Rare": "rare", "Very Rare": "very_rare", "Legendary": "legendary", "Rarity Varies": "varies"}
# Dónde termina la descripción de una entrada, además del encabezado de la siguiente.
STOP = {"Traps", "Arcane Focuses"}
# Donde el PDF trae una tabla: la descripción corta ahí y la tabla va escrita a mano, una fila por párrafo (el texto
# extraído de las tablas sale desordenado). Los valores son los de la SRD 5.2.1.
TABLES = {
    "Potion of Giant Strength": (
        "Potion",
        [
            "Hill giant: Strength 21, Uncommon.",
            "Frost or stone giant: Strength 23, Rare.",
            "Fire giant: Strength 25, Rare.",
            "Cloud giant: Strength 27, Very Rare.",
            "Storm giant: Strength 29, Legendary.",
        ],
    ),
    "Potion of Healing": (
        "Potion",
        [
            "Potion of Healing: 2d4 + 2 Hit Points, Common.",
            "Greater: 4d4 + 4 Hit Points, Uncommon.",
            "Superior: 8d4 + 8 Hit Points, Rare.",
            "Supreme: 10d4 + 20 Hit Points, Very Rare.",
        ],
    ),
    "Potion of Resistance": (
        "1d10 Damage Type 1 Acid 2 Cold 3 Fire 4 Force 5 Lightning",
        ["1d10: 1 Acid, 2 Cold, 3 Fire, 4 Force, 5 Lightning, 6 Necrotic, 7 Poison, 8 Psychic, 9 Radiant, 10 Thunder."],
    ),
}
# El nombre del PDF cuando no es el del seed.
PDF_NAMES = {"Basic Poison": "Poison, Basic", "Potion of Healing": "Potions of Healing"}


def is_heading(i):
    l = lines[i]
    return l in STOP or bool(GEAR_HEADING.match(l)) or (i + 1 < len(lines) and bool(ITEM_KIND.match(lines[i + 1])))


def find(pdf_name):
    """El índice del encabezado de una entrada: «Name (150 GP)» o «Name» seguido de «Potion, Rare»."""
    hits = [
        i
        for i, l in enumerate(lines)
        if (PRICED.match(l) and PRICED.match(l).group(1).replace("’", "'") == pdf_name)
        or (l.replace("’", "'") == pdf_name and i + 1 < len(lines) and lines[i + 1].startswith("Potion, "))
    ]
    assert len(hits) == 1, f"{pdf_name}: {len(hits)} encabezados"
    return hits[0]


def parse(name):
    i = find(PDF_NAMES.get(name, name))
    head = lines[i]
    entry = {"cost_gp": None, "poison_type": None, "rarity": None}
    if m := PRICED.match(head):
        entry["cost_gp"] = int(m.group(2).replace(",", ""))
    i += 1
    if m := POISON_KIND.match(lines[i]):
        entry["poison_type"] = m.group(1).lower()
        i += 1
    elif ITEM_KIND.match(lines[i]):
        entry["rarity"] = next(v for k, v in sorted(RARITIES.items(), key=lambda kv: -len(kv[0])) if lines[i].endswith(k))
        i += 1
    cut, rows = TABLES.get(name, (None, []))
    body = []
    while i < len(lines) and not is_heading(i) and lines[i] != cut:
        body.append(lines[i])
        i += 1
    # Un párrafo partido por un salto de página: la línea no termina en un signo final.
    paras = []
    for l in body:
        if paras and not re.search(r"[.!?:”)]$", paras[-1]):
            paras[-1] += " " + l
        else:
            paras.append(l)
    entry["description"] = "\n\n".join([p.replace("’", "'") for p in paras] + rows)
    return entry


names = list(csv.DictReader(open(names_path, encoding="utf8"), delimiter="\t"))
assert len(names) == 40 and [int(r["id"]) for r in names] == list(range(1, 41)), "se esperaban 40 filas con ids 1 a 40"
texts = json.load(open(texts_path, encoding="utf8")) if texts_path != "-" else {}
SEPARATORS = re.compile(r"[,;\r\n]")
DICE = re.compile(r"\d+d\d+(?: ?[+−-] ?\d+)?")
# «DC 13», «save DC 13», «CD 13», «CD de salvación 13» o «CD de resistência 13».
DC = re.compile(r"(?:DC|CD)(?: de (?:salvación|resistência))? (\d+)")

seed, problems = [], []
for row in names:
    en = row["en"]
    srd = parse(en)
    expected = {
        "cost_gp": int(row["cost_gp"]) if row["cost_gp"] else None,
        "poison_type": row["poison_type"] or None,
        "rarity": row["rarity"] or None,
    }
    # El veneno básico no dice su tipo en el PDF: se aplica a un arma, como uno de herida.
    if en == "Basic Poison":
        srd["poison_type"] = "injury"
    for key, value in expected.items():
        if srd[key] != value:
            problems.append(f"{en}: {key} es {srd[key]!r} en el PDF y {value!r} en el TSV")
    descriptions = {"en": srd["description"]}
    for loc in ("es", "pt"):
        text = (texts.get(en) or {}).get(loc)
        if not text:
            problems.append(f"{en}: falta la descripción en {loc}")
            continue
        descriptions[loc] = text
        en_paras, paras = srd["description"].split("\n\n"), text.split("\n\n")
        if len(paras) != len(en_paras):
            problems.append(f"{en} ({loc}): {len(paras)} párrafos y el inglés tiene {len(en_paras)}")
        norm = lambda s: sorted(d.replace(" ", "").replace("−", "-") for d in DICE.findall(s))
        if norm(text) != norm(srd["description"]):
            problems.append(f"{en} ({loc}): dados {norm(text)} y el inglés tiene {norm(srd['description'])}")
        if sorted(DC.findall(text)) != sorted(DC.findall(srd["description"])):
            problems.append(f"{en} ({loc}): CD {DC.findall(text)} y el inglés tiene {DC.findall(srd['description'])}")
        if re.search(r"\b(the|you|creature|saving throw|Poisoned|feet)\b", text):
            problems.append(f"{en} ({loc}): parece tener inglés sin traducir")
        if loc == "es" and re.search(r"\bpies?\b", text):
            problems.append(f"{en} (es): quedaron pies, van en metros")
    for loc in ("en", "es", "pt"):
        if SEPARATORS.search(row[loc]):
            problems.append(f"{en}: el nombre en {loc} tiene `,`, `;` o un salto de línea")
    seed.append(
        {
            "id": int(row["id"]),
            "category": row["category"],
            "names": {"es": row["es"], "en": en, "pt": row["pt"]},
            "descriptions": descriptions,
            **expected,
            "source": "srd-5.2",
        }
    )

if texts_path == "-":
    # Sin traducciones: solo muestra el inglés, para traducir.
    for row in seed:
        print(f"\n## {row['names']['en']}\n{row['descriptions']['en']}")
    sys.exit(0)
if problems:
    sys.exit("No se escribió el seed:\n- " + "\n- ".join(problems))
json.dump(seed, open(seed_path, "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=2)
open(seed_path, "a", encoding="utf8", newline="\n").write("\n")
print(len(seed), "entradas del herbolario")
