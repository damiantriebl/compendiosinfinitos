"""Parsea los bloques de estadísticas de la SRD 5.2.1 (texto de pdftotext) a JSON crudo.

Uso: python parse_monsters_en.py en.txt monsters_en.json (el JSON crudo, para el test que compara con el motor).
`build_monster_seed.py` usa `parse_monsters` directamente.

Solo separa lo que el PDF imprime (números, listas, rasgos y acciones con su texto); no interpreta reglas. Eso lo hace
`build_monster_seed.py`. Si un bloque no cierra (un atributo sin modificador, un campo que no se encuentra), corta con
el nombre del monstruo en vez de escribir algo a medias.
"""

import json
import re
import sys

SIZE = "Tiny|Small|Medium|Large|Huge|Gargantuan"
ALIGN = (
    "Lawful Good|Neutral Good|Chaotic Good|Lawful Neutral|Chaotic Neutral|Lawful Evil|Neutral Evil|Chaotic Evil"
    "|Neutral|Unaligned"
)
TYPE_LINE = re.compile(rf"^({SIZE})(?: or ({SIZE}))? (.+), ({ALIGN})$")
# Pie de página: «258 System Reference Document 5.2.1», o el número y el texto en dos líneas.
FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
SECTIONS = {
    "Traits": "traits",
    "Actions": "actions",
    "Bonus Actions": "bonus",
    "Reactions": "reactions",
    "Legendary Actions": "legendary",
}
ABILITIES = {"Str": "STR", "Dex": "DEX", "Con": "CON", "Int": "INT", "Wis": "WIS", "Cha": "CHA"}
DETAILS = ("Skills", "Resistances", "Vulnerabilities", "Immunities", "Senses", "Languages", "Gear", "CR")
# Un párrafo que empieza así sigue al anterior: el PDF los corta en un cambio de columna.
CONTINUES = re.compile(r"^(Success|Failure|Failure or Success|Hit|Miss|Hit or Miss|Trigger|Response)(:| )")
# Las listas de conjuros van una por línea: «At Will: …», «1/Day Each: …».
SPELL_LIST = re.compile(r"^(At Will|\d+/Day(?: Each)?):")
SMALL_WORDS = {"a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with"}
# Las palabras del PDF, en minúscula: deciden si el guion de un corte de línea es parte de la palabra.
VOCAB: set[str] = set()


def signed(s: str) -> int:
    return int(s.replace("−", "-").replace("+", ""))


def is_entry_name(s: str) -> bool:
    """«Fire Breath (Recharge 5–6)», «Legendary Action Uses: 3 (4 in Lair)»: palabras con mayúscula."""
    if len(s) > 70 or not s[:1].isupper():
        return False
    words = re.sub(r"\s*\([^)]*\)", "", s).split()
    return bool(words) and all(w[0].isupper() or w[0].isdigit() or w.lower() in SMALL_WORDS for w in words)


def join(prev: str, line: str) -> str:
    """«ver-» + «sion» es «version», pero «Mind-» + «Rending» es «Mind-Rending»: manda si la palabra entera está en el PDF."""
    head = re.search(r"([A-Za-z]+)-$", prev)
    if not head:
        return f"{prev} {line}"
    tail = re.match(r"[A-Za-z]+", line)
    soft = tail and (head.group(1) + tail.group(0)).lower() in VOCAB
    return (prev[:-1] if soft else prev) + line


def starts_entry(line: str) -> bool:
    """«Weakening Breath. Strength Saving Throw: …»: el nombre de un rasgo o una acción y su texto."""
    m = re.match(r"^(.+?)\. ", line)
    return bool(m) and is_entry_name(m.group(1))


def paragraphs(lines: list[str]) -> list[str]:
    """Une las líneas que el PDF cortó: una línea sigue a la anterior si esa no termina en puntuación.

    Las listas de conjuros no terminan en puntuación: después de una, una línea que empieza un rasgo es otro párrafo.
    """
    out: list[str] = []
    for line in lines:
        after_spells = out and SPELL_LIST.match(out[-1]) and starts_entry(line)
        if out and not SPELL_LIST.match(line) and not after_spells and (
            not re.search(r"[.:!?)\"”]$", out[-1]) or CONTINUES.match(line)
        ):
            out[-1] = join(out[-1], line)
        else:
            out.append(line)
    return out


def parse_abilities(text: str, name: str) -> dict[str, list[int]]:
    """La tabla de atributos sale desordenada: «Str 21 +5 +5 Dex 9 −1 +3 Con 15 … MOD SAVE +2 +6 +4 +4».

    Un atributo trae su modificador y su salvación pegados, o los deja para el próximo «MOD SAVE», que los da en el
    orden en que quedaron pendientes.
    """
    # «Con22»: a veces falta el espacio.
    tokens = re.findall(r"MOD SAVE|(?:Str|Dex|Con|Int|Wis|Cha) ?\d+|[+−]\d+", text)
    found: dict[str, list[int]] = {}
    pending: list[str] = []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        nums = lambda k: [signed(t) for t in tokens[k : k + 2] if re.match(r"[+−]\d+$", t)]  # noqa: E731
        if tok == "MOD SAVE":
            i += 1
            while pending and len(nums(i)) == 2:
                found[pending.pop(0)] += nums(i)
                i += 2
            continue
        abbr, score = tok[:3], tok[3:].strip()
        if abbr in ABILITIES:
            key = ABILITIES[abbr]
            found[key] = [int(score)]
            pair = nums(i + 1)
            if len(pair) == 2:
                found[key] += pair
                i += 3
                continue
            pending.append(key)
        i += 1
    for key in ABILITIES.values():
        got = found.get(key)
        if not got or len(got) != 3 or got[1] != (got[0] - 10) // 2:
            raise SystemExit(f"{name}: atributo {key} = {got} no cierra en «{text}»")
    return {k: found[k] for k in ABILITIES.values()}


# Erratas del PDF en los encabezados, por monstruo: (texto del PDF, texto corregido).
TYPOS = {
    "Young White Dragon": ("Int 6 −2 2 ", "Int 6 −2 −2 "),
}


def parse_header(lines: list[str], name: str) -> dict:
    text = re.sub(r"\s+", " ", " ".join(lines)).strip()
    if name in TYPOS:
        wrong, right = TYPOS[name]
        if wrong not in text:
            raise SystemExit(f"{name}: la errata «{wrong}» ya no está; revisar TYPOS")
        text = text.replace(wrong, right)

    def take(pattern: str) -> re.Match:
        nonlocal text
        m = re.search(pattern, text)
        if not m:
            raise SystemExit(f"{name}: no encuentro {pattern!r} en «{text}»")
        text = (text[: m.start()] + " " + text[m.end() :]).strip()
        return m

    ac = take(r"\bAC (\d+)\b")
    hp = take(r"\bHP (\d+) \((\d+)d(\d+)(?: ([+−]) (\d+))?\)")
    # «10 ft., Swim 40 ft.», «Fly 90 ft. (hover)», «30 ft., 40 ft. (bear form only), Climb 30 ft. (bear form only)»,
    # «20 ft., Climb or Fly 20 ft. (GM’s choice)».
    mode = r"(?:Burrow|Climb|Fly|Swim)"
    item = rf"(?:{mode}(?: or {mode})? )?\d+ ft\.(?: \([^)]*\))?"
    speed = take(rf"\bSpeed ({item}(?:,? {item})*)")
    init = take(r"\bInitiative ([+−]\d+) \((\d+)\)")
    # El Gold Dragon Wyrmling dice «(700 XP; PB +2)», con el orden al revés.
    cr = take(r"\bCR (\d+(?:/\d+)?) \((?:XP )?([\d,]+)(?: XP)?(?:, or ([\d,]+) in lair)?; PB \+(\d+)\)")
    # Los demás campos van de su palabra clave a la siguiente. La tabla de atributos queda antes de la primera.
    marks = list(re.finditer(rf"\b({'|'.join(DETAILS[:-1])}) ", text))
    first = marks[0].start() if marks else len(text)
    abilities = parse_abilities(text[:first], name)
    leftover = re.sub(r"MOD SAVE|(?:Str|Dex|Con|Int|Wis|Cha) ?\d+|[+−]\d+", "", text[:first]).strip()
    if leftover:
        raise SystemExit(f"{name}: sobra «{leftover}» en el encabezado")
    details: dict[str, str] = {}
    for k, m in enumerate(marks):
        end = marks[k + 1].start() if k + 1 < len(marks) else len(text)
        value = text[m.end() : end].strip()
        if m.group(1) in details or re.search(r"MOD SAVE|\b(Str|Dex|Con|Int|Wis|Cha) \d+", value):
            raise SystemExit(f"{name}: campo {m.group(1)} raro: «{value}»")
        details[m.group(1)] = value
    count, die = int(hp.group(2)), int(hp.group(3))
    bonus = (1 if hp.group(4) == "+" else -1) * int(hp.group(5)) if hp.group(4) else 0
    return {
        "ac": int(ac.group(1)),
        "hp": int(hp.group(1)),
        "hd": [count, die, bonus],
        "speed": speed.group(1),
        "init": [signed(init.group(1)), int(init.group(2))],
        "abilities": abilities,
        "skills": details.get("Skills"),
        "resistances": details.get("Resistances"),
        "vulnerabilities": details.get("Vulnerabilities"),
        "immunities": details.get("Immunities"),
        "senses": details["Senses"],
        "languages": details["Languages"],
        "gear": details.get("Gear"),
        "cr": cr.group(1),
        "xp": int(cr.group(2).replace(",", "")),
        "xp_lair": int(cr.group(3).replace(",", "")) if cr.group(3) else None,
        "pb": int(cr.group(4)),
    }


def fix_distances(text: str) -> str:
    """pdftotext pierde guiones de las medidas: «15foot radius» → «15-foot radius», «5-footwide» → «5-foot-wide»."""
    return re.sub(r"(\d-foot)wide\b", r"\1-wide", re.sub(r"(\d)foot\b", r"\1-foot", text))


def parse_entries(paras: list[str], name: str, section: str) -> list[dict]:
    entries: list[dict] = []
    for p in paras:
        m = re.match(r"^(.+?)\. (.+)$", p)
        if m and is_entry_name(m.group(1)):
            entries.append({"name": m.group(1), "desc": m.group(2)})
        elif entries:
            entries[-1]["desc"] += "\n" + p
        else:
            raise SystemExit(f"{name}: párrafo sin rasgo en {section}: «{p}»")
    # A veces pdftotext pega dos listas de conjuros en una línea: «… Shatter 1/Day Each: Scrying, Sending».
    for e in entries:
        e["desc"] = fix_distances(re.sub(r"(?<=[A-Za-z)]) (?=(?:At Will|\d+/Day(?: Each)?): )", "\n", e["desc"]))
    return entries


def parse_block(name: str, type_match: re.Match, body: list[str], chapter: str) -> dict:
    size, size_alt, kind, align = type_match.groups()
    k = next((j for j, l in enumerate(body) if l in SECTIONS), None)
    if k is None:
        raise SystemExit(f"{name}: sin secciones")
    monster = {"name": name, "chapter": chapter, "size": size, "size_alt": size_alt, "type": kind, "align": align}
    monster |= parse_header(body[:k], name)
    for key in SECTIONS.values():
        monster[key] = []
    section, buf = None, []
    for line in body[k:] + ["Traits"]:  # el centinela vacía el último buffer
        if line in SECTIONS:
            if section:
                if monster[section]:
                    raise SystemExit(f"{name}: sección {section} repetida")
                monster[section] = parse_entries(paragraphs(buf), name, section)
            section, buf = SECTIONS[line], []
        else:
            buf.append(line)
    return monster


def strip_headings(body: list[str]) -> list[str]:
    """Saca del final los títulos de grupo («Animated Objects», «Animals»): cortos, sin comas y sin puntuación final.

    Con coma es el final de una lista de conjuros cortada en dos líneas («Image, Plane Shift»).
    """
    while body and len(body[-1]) < 40 and "," not in body[-1] and not re.search(r"[.:!?)\"”]$", body[-1]):
        body = body[:-1]
    return body


def parse_monsters(text: str) -> list[dict]:
    """Los 330 bloques del capítulo Monsters A–Z y del apéndice Animals, en el orden del PDF."""
    raw = [l.strip() for l in text.split("\n")]
    VOCAB.update(w.lower() for w in re.findall(r"[A-Za-z]+", " ".join(raw)))
    lines = raw[raw.index("Monsters A–Z") :]
    # Fuera los pies de página («258» y «System Reference Document 5.2.1») y las líneas vacías.
    lines = [l for j, l in enumerate(lines) if l and not FOOT.match(l)
             and not (l.isdigit() and j + 1 < len(lines) and FOOT.match(next((x for x in lines[j + 1 :] if x), "")))]
    animals = lines.index("Animals")
    starts = [i for i in range(1, len(lines)) if TYPE_LINE.match(lines[i])]
    monsters = []
    for n, i in enumerate(starts):
        end = starts[n + 1] - 1 if n + 1 < len(starts) else len(lines)
        body = strip_headings(lines[i + 1 : end])
        chapter = "animals" if i > animals else "monsters"
        monsters.append(parse_block(lines[i - 1], TYPE_LINE.match(lines[i]), body, chapter))
    names = [m["name"] for m in monsters]
    dupes = {x for x in names if names.count(x) > 1}
    if dupes:
        raise SystemExit(f"nombres repetidos: {sorted(dupes)}")
    return monsters


def main(src: str, dst: str) -> None:
    monsters = parse_monsters(open(src, encoding="utf8").read())
    with open(dst, "w", encoding="utf8", newline="\n") as f:
        json.dump(monsters, f, ensure_ascii=False, indent=1)
    print(f"{len(monsters)} monstruos ({sum(m['chapter'] == 'animals' for m in monsters)} animales) → {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
