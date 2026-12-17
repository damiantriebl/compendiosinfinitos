"""Arma `seeds/monsters.json` desde la SRD 5.2.1: un MonsterPayload por monstruo, con su id fijo.

Desde `apps/api`, porque valida con el esquema de la API (`payloads.py`):

    uv run python scripts/srd/build_monster_seed.py                 # escribe seeds/monsters.json
    uv run python scripts/srd/build_monster_seed.py --report        # además, qué quedó como texto y por qué

El payload guarda decisiones, no números derivados (`docs/packages/rules-monsters.md`). Este script las deduce de lo
que imprime la SRD y comprueba que el motor (`packages/rules/src/monster.ts`) vuelva a dar lo mismo:

- **Competencias y salvaciones:** una pericia con modificador + BC es competencia; con modificador + 2 × BC, maestría.
  Una salvación con modificador + BC es competencia. Cualquier otro valor corta el script.
- **Overrides:** la iniciativa, los PG y la percepción pasiva que no salen del cálculo van en `over`.
- **Acciones:** un ataque o una salvación que el motor reproduce letra por letra en inglés queda estructurado (dados,
  tipo de daño, daño extra con «plus», alcance; el bonificador y la CD se calculan). El resto (multiataque, lanzamiento
  de conjuros, ataques con ventaja condicional o daño fijo) queda como texto, tal cual.
- **Velocidad y sentidos:** los números en metros (5 ft = 1,5 m). Las 5 velocidades con formas («40 ft. (bear form
  only)») van además como texto en `speed_text`.

Los ids salen de `monster_names.tsv` y no cambian nunca: un monstruo nuevo toma el siguiente libre. Si la SRD trae un
monstruo que el TSV no tiene, o al revés, el script corta.

Al final aplica los lotes de traducción (`monster_texts/`, ver `monster_texts.py`): los nombres en español y portugués
y la prosa traducida (`texts`). Así, volver a armar el seed desde el PDF no borra las traducciones.

La comprobación completa (todo el bloque en inglés, contra lo impreso) es un test de `@repo/rules` que corre solo con
el JSON crudo: `python scripts/srd/parse_monsters_en.py en.txt monsters_en.json` y
`SRD_MONSTERS=…/monsters_en.json pnpm --filter @repo/rules exec vitest run src/srd-monsters.test.ts`.
"""

import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = HERE.parent.parent
sys.path.insert(0, str(API))
sys.path.insert(0, str(HERE))

from monster_texts import merge_texts, utf8_output, write_seed  # noqa: E402
from parse_monsters_en import parse_monsters  # noqa: E402
from payloads import validation_errors  # noqa: E402

DEFAULT_EN_TEXT = "C:/tmp/srd/en.txt"
NAMES_TSV = HERE / "monster_names.tsv"
SEED = API / "seeds" / "monsters.json"
COMPENDIOS_SEED = API / "seeds" / "monsters-compendios.json"
PAYLOAD_VERSION = 1

SIZES = {"Tiny": ("T", 4), "Small": ("S", 6), "Medium": ("M", 8), "Large": ("L", 10), "Huge": ("H", 12), "Gargantuan": ("G", 20)}
TYPES = {
    "Aberration": "aberration", "Beast": "beast", "Celestial": "celestial", "Construct": "construct", "Dragon": "dragon",
    "Elemental": "elemental", "Fey": "fey", "Fiend": "fiend", "Giant": "giant", "Humanoid": "humanoid",
    "Monstrosity": "monstrosity", "Ooze": "ooze", "Plant": "plant", "Undead": "undead",
}
PLURALS = {"Beasts": "beast", "Undead": "undead"}
ALIGNMENTS = {
    "Lawful Good": "LG", "Neutral Good": "NG", "Chaotic Good": "CG", "Lawful Neutral": "LN", "Neutral": "N",
    "Chaotic Neutral": "CN", "Lawful Evil": "LE", "Neutral Evil": "NE", "Chaotic Evil": "CE", "Unaligned": "U",
}
ABILITY_NAMES = {
    "Strength": "STR", "Dexterity": "DEX", "Constitution": "CON", "Intelligence": "INT", "Wisdom": "WIS", "Charisma": "CHA",
}
# `SKILLS` de `packages/rules/src/tables.ts`: nombre inglés → (id, atributo).
SKILLS = {
    "Athletics": ("ATH", "STR"), "Acrobatics": ("ACR", "DEX"), "Sleight of Hand": ("SLE", "DEX"), "Stealth": ("STE", "DEX"),
    "Arcana": ("ARC", "INT"), "History": ("HIS", "INT"), "Investigation": ("INV", "INT"), "Nature": ("NAT", "INT"),
    "Religion": ("REL", "INT"), "Medicine": ("MED", "WIS"), "Perception": ("PER", "WIS"), "Insight": ("INS", "WIS"),
    "Survival": ("SUR", "WIS"), "Animal Handling": ("ANI", "WIS"), "Deception": ("DEC", "CHA"),
    "Performance": ("PRF", "CHA"), "Intimidation": ("ITM", "CHA"), "Persuasion": ("PRS", "CHA"),
}
DAMAGE = {n: n.lower() for n in (
    "Bludgeoning", "Slashing", "Piercing", "Acid", "Cold", "Fire", "Force", "Necrotic", "Psychic", "Radiant", "Lightning",
    "Thunder", "Poison",
)}
CONDITIONS = {n: n.lower() for n in (
    "Blinded", "Charmed", "Deafened", "Exhaustion", "Frightened", "Grappled", "Incapacitated", "Invisible", "Paralyzed",
    "Petrified", "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious",
)}
SPEED_MODES = {"Burrow": "burrow", "Climb": "climb", "Fly": "fly", "Swim": "swim"}
SENSES = {"Blindsight": "blindsight", "Darkvision": "darkvision", "Tremorsense": "tremorsense", "Truesight": "truesight"}

# «Melee or Ranged Attack Roll: +4, reach 5 ft. or range 20/60 ft. Hit: 9 (3d4 + 2) Bludgeoning damage plus 3 (1d6)
# Acid damage, and the target …»: el alcance, el daño principal, los extra y lo que sigue (con punto o con coma).
ATTACK = re.compile(
    r"^(Melee|Ranged|Melee or Ranged) Attack Roll: ([+−]\d+), (?:reach (\d+) ft\.)?(?: or )?(?:range (\d+)(?:/(\d+))? ft\.)? "
    r"Hit: (\d+) \((\d+)d(\d+)(?: ([+−]) (\d+))?\) (\w+) damage((?: plus \d+ \(\d+d\d+\) \w+ damage)*)(\.(?: .*)?|, .*)$",
    re.S,
)
PLUS = re.compile(r" plus (\d+) \((\d+)d(\d+)\) (\w+) damage")
SAVE = re.compile(r"^(\w+) Saving Throw: DC (\d+)(?:, (.+?))?\. (.*)$", re.S)
# Erratas de la SRD 5.2.1: lo impreso no cierra con los números del mismo bloque. Se usa lo que sí cierra y el test de
# `@repo/rules` que compara con el PDF las saltea.
ERRATA = {
    "Archmage": "CR 12 (XP 8,000): el VD 12 da 8,400 PX",
    "Gray Ooze": "Initiative −2 (13): con −2 el puntaje es 8",
    "Invisible Stalker": "Initiative +7 (22): con +7 el puntaje es 17",
    "Shambling Mound": "Stealth +3: con DEX 8 y BC +3, la competencia da +2",
    "Giant Frog": "Stealth +4: con DEX 13 y BC +2, la competencia da +3",
}
SAVE_DAMAGE = re.compile(r"^Failure: (\d+) \((\d+)d(\d+)\) (\w+) damage\.( Success: Half damage\.)?(?: (.*))?$", re.S)


class Problem(Exception):
    """Un dato impreso que el motor no puede reproducir: corta el script con el nombre del monstruo."""


def mod(score: int) -> int:
    return (score - 10) // 2


def sign(n: int) -> str:
    return f"+{n}" if n >= 0 else f"−{-n}"


def meters(feet: int) -> float:
    """5 ft = 1,5 m. Siempre de a medio metro."""
    m = feet * 3 / 10
    if m * 2 != int(m * 2):
        raise Problem(f"{feet} ft no da medio metro justo")
    return int(m) if m == int(m) else m


def feet(m: float) -> int:
    """`metersToFeet` de `format.ts`: redondea a múltiplos de 5."""
    return round(m * 10 / 3 / 5) * 5


# «30 feet», «60-foot», «120 ft», «20/60 ft», «20+ feet», «1 mile»: el número, y la forma con que lo escribe la SRD.
DISTANCE = re.compile(r"(\d+)(?:/(\d+))?(\+)?(?:-(foot)\b| (feet)\b| (ft)\b| (miles?)\b)")


def mark_distances(text: str) -> str:
    """Las distancias de la prosa, como marcadores en metros con la forma inglesa: «30 feet» → «⟦9|feet⟧».

    Pies × 0,3 (2 ft = 0,6 m) y millas × 1500 m. `renderDistances` (`packages/rules/src/format.ts`) los escribe
    en pies o en metros; en inglés y en pies vuelven a dar el texto de la SRD. El punto de «ft.» queda afuera.
    """

    def value(n: str, per: float) -> str:
        m = round(int(n) * per, 2)
        return str(int(m)) if m == int(m) else str(m)

    def mark(m: re.Match) -> str:
        near, far, more, foot, feet_, ft, mile = m.groups()
        form = "foot" if foot else "feet" if feet_ else "ft" if ft else "mile"
        per = 1500 if mile else 0.3
        return f"⟦{'/'.join(value(n, per) for n in (near, far) if n)}{more or ''}|{form}⟧"

    return DISTANCE.sub(mark, text)


def mark_prose(p: dict) -> dict:
    """`mark_distances` en cada texto libre del payload; los ids («fire») no tienen números y quedan igual."""
    for key in ("langs", "gear", "res", "imm", "vuln", "cond_imm"):
        if key in p:
            p[key] = [mark_distances(x) for x in p[key]]
    if "speed_text" in p:
        p["speed_text"] = mark_distances(p["speed_text"])
    if "sense_notes" in p:
        p["sense_notes"] = {k: mark_distances(v) for k, v in p["sense_notes"].items()}
    for section in ("traits", "actions", "bonus", "reactions", "legendary"):
        for entry in p.get(section, []):
            for k in ("name", "desc", "reach"):
                if isinstance(entry.get(k), str):
                    entry[k] = mark_distances(entry[k])
    return p


def average(count: int, sides: int, extra: int = 0) -> int:
    return count * (sides + 1) // 2 + extra


class Builder:
    def __init__(self, raw: dict):
        self.raw = raw
        self.pb: int = raw["pb"]
        self.scores = {k: v[0] for k, v in raw["abilities"].items()}
        self.mods = {k: mod(v) for k, v in self.scores.items()}
        # Qué quedó como texto y por qué, para `--report`.
        self.notes: list[str] = []

    def build(self) -> dict:
        r = self.raw
        p: dict = {"v": PAYLOAD_VERSION, "name": r["name"]}
        p |= self.line()
        p["cr"] = r["cr"]
        if r["cr"] == "0" and r["xp"] == 0:
            # Un VD 0 sin ataques da 0 PX; el motor, por defecto, 10.
            p["xp"] = 0
        p["ac"] = r["ac"]
        p["hd"] = r["hd"][0]
        p["abilities"] = dict(self.scores)
        p |= self.proficiencies()
        over = self.overrides(p)
        if over:
            p["over"] = over
        p |= self.speed()
        p |= self.senses()
        if r["languages"] != "None":
            # Texto libre («Common plus one other language», «Abyssal; telepathy 120 ft.»): una sola entrada.
            p["langs"] = [r["languages"]]
        p |= self.defenses()
        if r["gear"]:
            p["gear"] = r["gear"].split(", ")
        if r["xp_lair"]:
            p["lair"] = True
        if r["traits"]:
            p["traits"] = r["traits"]
        p["actions"] = [self.action(a) for a in r["actions"]]
        for key in ("bonus", "reactions", "legendary"):
            if r[key]:
                p[key] = r[key]
        # Al final: las acciones ya se compararon con el texto de la SRD sin marcadores.
        return mark_prose(p)

    # ── Encabezado ──────────────────────────────────────────

    def line(self) -> dict:
        r = self.raw
        size, die = SIZES[r["size"]]
        if r["hd"][1] != die:
            raise Problem(f"dado de golpe d{r['hd'][1]} y tamaño {r['size']} (d{die})")
        out: dict = {"size": size}
        if r["size_alt"]:
            out["size_alt"] = SIZES[r["size_alt"]][0]
        kind = r["type"]
        swarm = re.fullmatch(r"Swarm of (\w+) (\w+)", kind)
        if swarm:
            out["swarm"] = SIZES[swarm.group(1)][0]
            out["type"] = PLURALS[swarm.group(2)]
        else:
            m = re.fullmatch(r"(\w+)(?: \((.+)\))?", kind)
            if not m or m.group(1) not in TYPES:
                raise Problem(f"tipo «{kind}»")
            out["type"] = TYPES[m.group(1)]
            if m.group(2):
                out["tag"] = m.group(2)
        if ALIGNMENTS[r["align"]] != "U":
            out["align"] = ALIGNMENTS[r["align"]]
        return out

    def proficiencies(self) -> dict:
        r, pb = self.raw, self.pb
        saves = []
        for ab, (score, m, save) in r["abilities"].items():
            if save == m + pb:
                saves.append(ab)
            elif save != m:
                raise Problem(f"salvación de {ab} {sign(save)} (modificador {sign(m)}, BC {pb})")
        prof, expertise = [], []
        for item in (r["skills"] or "").split(", ") if r["skills"] else []:
            name, value = item.rsplit(" ", 1)
            skill, ab = SKILLS[name]
            n = int(value.replace("−", "-"))
            if n == self.mods[ab] + pb:
                prof.append(skill)
            elif n == self.mods[ab] + 2 * pb:
                prof.append(skill)
                expertise.append(skill)
            elif name in ERRATA.get(r["name"], ""):
                prof.append(skill)
                self.notes.append(f"errata: {ERRATA[r['name']]}")
            else:
                raise Problem(f"pericia {item} (modificador {sign(self.mods[ab])}, BC {pb})")
        self.skill_bonus = {s: self.mods[SKILLS_BY_ID[s]] + pb * (2 if s in expertise else 1) for s in prof}
        out: dict = {}
        if prof:
            out["prof"] = [s for s in SKILL_ORDER if s in prof]
        if expertise:
            out["expertise"] = [s for s in SKILL_ORDER if s in expertise]
        if saves:
            out["saves"] = saves
        return out

    def overrides(self, p: dict) -> dict:
        r = self.raw
        over: dict = {}
        init, init_score = r["init"]
        if init_score != 10 + init:
            if "Initiative" not in ERRATA.get(r["name"], ""):
                raise Problem(f"iniciativa {sign(init)} ({init_score})")
            self.notes.append(f"errata: {ERRATA[r['name']]}")
        if init != self.mods["DEX"]:
            over["init"] = init
        count, die, bonus = r["hd"]
        if bonus != count * self.mods["CON"]:
            raise Problem(f"PG {count}d{die} {sign(bonus)}: el motor suma {count} × CON {sign(self.mods['CON'])}")
        if max(1, average(count, die, bonus)) != r["hp"]:
            over["hp"] = r["hp"]
        passive = int(re.search(r"Passive Perception (\d+)$", r["senses"]).group(1))
        if passive != 10 + self.skill_bonus.get("PER", self.mods["WIS"]):
            over["pp"] = passive
        return over

    def speed(self) -> dict:
        text = self.raw["speed"]
        items = text.split(", ")
        speed: dict = {}
        hover = False
        plain = True
        for item in items:
            m = re.fullmatch(r"(?:(\w+(?: or \w+)?) )?(\d+) ft\.(?: \((.+)\))?", item)
            if not m:
                raise Problem(f"velocidad «{item}»")
            modes, n, note = m.groups()
            if modes and modes not in SPEED_MODES:
                # «Climb or Fly 20 ft.»: los dos números, y la línea como texto.
                plain = False
                for mode in modes.split(" or "):
                    speed.setdefault(SPEED_MODES[mode], meters(int(n)))
                continue
            mode = SPEED_MODES[modes] if modes else "walk"
            if note == "hover" and mode == "fly":
                hover = True
            elif note:
                plain = False
            if mode in speed:
                # «30 ft., 40 ft. (bear form only)»: la segunda velocidad de caminar solo va en el texto.
                plain = False
                continue
            speed[mode] = meters(int(n))
        out: dict = {"speed": speed}
        if hover:
            out["hover"] = True
        if not plain:
            out["speed_text"] = text
            self.notes.append(f"velocidad como texto: {text}")
        return out

    def senses(self) -> dict:
        special = re.sub(r";? ?Passive Perception \d+$", "", self.raw["senses"])
        senses: dict = {}
        notes: dict = {}
        for item in special.split(", ") if special else []:
            m = re.fullmatch(r"(\w+) (\d+) ft\.(?: \((.+)\))?", item)
            if not m or m.group(1) not in SENSES:
                raise Problem(f"sentido «{item}»")
            senses[SENSES[m.group(1)]] = meters(int(m.group(2)))
            if m.group(3):
                notes[SENSES[m.group(1)]] = m.group(3)
        out: dict = {}
        if senses:
            out["senses"] = senses
        if notes:
            out["sense_notes"] = notes
        return out

    def defenses(self) -> dict:
        r = self.raw
        out: dict = {}

        def ids(text: str | None, table: dict) -> list[str]:
            """«Fire, Poison» → ["fire", "poison"]; lo que no está en la tabla queda como texto."""
            return [table.get(x, x) for x in text.split(", ")] if text else []

        if r["resistances"]:
            out["res"] = ids(r["resistances"], DAMAGE)
        if r["vulnerabilities"]:
            out["vuln"] = ids(r["vulnerabilities"], DAMAGE)
        imm = r["immunities"]
        if imm:
            damage, _, conditions = imm.partition("; ") if "; " in imm else ("", "", "")
            if not damage:
                # Sin «;» es una sola lista: de daños o de condiciones («Charmed (except from its vampire master)»).
                first = imm.split(", ")[0].split(" (")[0]
                damage, conditions = (imm, "") if first in DAMAGE else ("", imm)
            if damage:
                out["imm"] = ids(damage, DAMAGE)
            if conditions:
                out["cond_imm"] = ids(conditions, CONDITIONS)
        return out

    # ── Acciones ────────────────────────────────────────────

    def action(self, a: dict) -> dict:
        name, desc = a["name"], a["desc"]
        for parse in (self.attack, self.save):
            built = parse(name, desc)
            if built:
                return built
        return {"name": name, "desc": desc}

    def attack(self, name: str, desc: str) -> dict | None:
        m = ATTACK.match(desc)
        if not m:
            return None
        kind_text, hit_text, reach, near, far, avg, count, sides, op, extra, dmg, plus_text, end = m.groups()
        kind = {"Melee": "melee", "Ranged": "ranged", "Melee or Ranged": "both"}[kind_text]
        bonus = (1 if op == "+" else -1) * int(extra) if op else 0
        if dmg not in DAMAGE:
            return self.text(name, f"tipo de daño «{dmg}»")
        plus = []
        for p_avg, p_count, p_sides, p_dmg in PLUS.findall(plus_text):
            if p_dmg not in DAMAGE or average(int(p_count), int(p_sides)) != int(p_avg):
                return self.text(name, f"daño extra «{p_avg} ({p_count}d{p_sides}) {p_dmg}»")
            plus.append({"dice": f"{p_count}d{p_sides}", "dmg": DAMAGE[p_dmg]})
        default = "DEX" if kind == "ranged" else "STR"
        candidates = [default] + [x for x in ("DEX", "STR", "CON", "INT", "WIS", "CHA") if x != default]
        ability = next((x for x in candidates if self.mods[x] == bonus), None)
        if ability is None:
            return self.text(name, f"el daño suma {sign(bonus)} y ningún modificador da eso")
        if average(int(count), int(sides), bonus) != int(avg):
            return self.text(name, f"promedio {avg} distinto del cálculo")
        out: dict = {"name": name}
        if kind != "melee":
            out["kind"] = kind
        if ability != default:
            out["ability"] = ability
        hit = int(hit_text.replace("−", "-"))
        if hit != self.mods[ability] + self.pb:
            out["hit"] = hit
        out["dice"] = f"{count}d{sides}"
        out["dmg"] = DAMAGE[dmg]
        if plus:
            out["plus"] = plus
        if reach and int(reach) != 5:
            out["reach"] = meters(int(reach))
        if near and not far:
            out["range"] = meters(int(near))
        elif near and (int(near), int(far)) != (80, 320):
            out["range"] = [meters(int(near)), meters(int(far))]
        # «. If the target…» → «If the target…»; «, and the target…» queda con la coma: sigue la oración.
        tail = end[2:] if end.startswith(". ") else None if end == "." else end
        if tail:
            out["desc"] = tail
        return out if self.render(out) == desc else self.text(name, f"no se reproduce: {self.render(out)!r}")

    def save(self, name: str, desc: str) -> dict | None:
        m = SAVE.match(desc)
        if not m or m.group(1) not in ABILITY_NAMES:
            return None
        ability, dc_text, area, rest = m.groups()
        dc = int(dc_text)
        save: dict = {"ability": ABILITY_NAMES[ability]}
        best = 8 + self.pb + max(self.mods.values())
        if dc != best:
            source = next((x for x in self.mods if 8 + self.pb + self.mods[x] == dc), None)
            if source:
                save["from"] = source
            else:
                save["dc"] = dc
        out: dict = {"name": name, "save": save}
        if area:
            out["reach"] = area
        d = SAVE_DAMAGE.match(rest)
        if d and d.group(4) in DAMAGE and average(int(d.group(2)), int(d.group(3))) == int(d.group(1)):
            out["dice"] = f"{d.group(2)}d{d.group(3)}"
            out["dmg"] = DAMAGE[d.group(4)]
            if d.group(5):
                save["half"] = True
            if d.group(6):
                out["desc"] = d.group(6)
        else:
            out["desc"] = rest
        return out if self.render(out) == desc else self.text(name, f"no se reproduce: {self.render(out)!r}")

    def text(self, name: str, why: str) -> None:
        self.notes.append(f"{name}: {why}")
        return None

    def render(self, a: dict) -> str:
        """`Monster.resolveAction` en inglés, para comprobar que el payload vuelve a dar el texto de la SRD."""
        tail = f" {a['desc']}" if a.get("desc") else ""
        dmg = next(k for k, v in DAMAGE.items() if v == a["dmg"]) if a.get("dmg") else ""
        count, sides = map(int, a["dice"].split("d")) if a.get("dice") else (0, 0)
        if "save" in a:
            s = a["save"]
            dc = s.get("dc") or 8 + self.pb + (self.mods[s["from"]] if "from" in s else max(self.mods.values()))
            ability = next(k for k, v in ABILITY_NAMES.items() if v == s["ability"])
            area = f", {a['reach']}" if isinstance(a.get("reach"), str) else ""
            head = f"{ability} Saving Throw: DC {dc}{area}."
            if not a.get("dice"):
                return f"{head}{tail}"
            half = " Success: Half damage." if s.get("half") else ""
            return f"{head} Failure: {average(count, sides)} ({a['dice']}) {dmg} damage.{half}{tail}"
        kind = a.get("kind", "melee")
        ability = a.get("ability") or ("DEX" if kind == "ranged" else "STR")
        m = self.mods[ability]
        hit = a.get("hit", m + self.pb)
        r = a.get("range", [24, 96])
        ranged = f"range {feet(r)} ft." if isinstance(r, (int, float)) else f"range {feet(r[0])}/{feet(r[1])} ft."
        melee = f"reach {feet(a.get('reach', 1.5))} ft."
        reach = {"melee": melee, "ranged": ranged, "both": f"{melee} or {ranged}"}[kind]
        extra = f" {'+' if m > 0 else '−'} {abs(m)}" if m else ""
        plus = "".join(
            f" plus {average(*map(int, p['dice'].split('d')))} ({p['dice']}) {DAMAGE_NAMES[p['dmg']]} damage" for p in a.get("plus", [])
        )
        end = a["desc"] if a.get("desc", "").startswith(",") else f".{tail}"
        label = {"melee": "Melee", "ranged": "Ranged", "both": "Melee or Ranged"}[kind]
        return f"{label} Attack Roll: {sign(hit)}, {reach} Hit: {average(count, sides, m)} ({a['dice']}{extra}) {dmg} damage{plus}{end}"


SKILL_ORDER = [v[0] for v in SKILLS.values()]
DAMAGE_NAMES = {v: k for k, v in DAMAGE.items()}
SKILLS_BY_ID = {v[0]: v[1] for v in SKILLS.values()}


def read_names() -> list[dict]:
    with NAMES_TSV.open(encoding="utf8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def check_reserved_ids(names: list[dict], reserved: set[int]) -> None:
    """Corta si `monster_names.tsv` usa un id de las criaturas propias (`seeds/monsters-compendios.json`)."""
    clash = sorted(f"{row['id']} ({row['en']})" for row in names if int(row["id"]) in reserved)
    if clash:
        raise SystemExit(f"monster_names.tsv usa ids reservados por seeds/monsters-compendios.json: {', '.join(clash)}.")


def main() -> None:
    utf8_output()
    parser = argparse.ArgumentParser(description="Arma seeds/monsters.json (los monstruos de la SRD 5.2.1).")
    parser.add_argument("--en-text", default=DEFAULT_EN_TEXT, help="la salida de pdftotext de la SRD 5.2.1 en inglés")
    parser.add_argument("--report", action="store_true", help="lista lo que quedó como texto y por qué")
    args = parser.parse_args()

    monsters = parse_monsters(Path(args.en_text).read_text(encoding="utf8"))
    names = read_names()
    compendios = json.loads(COMPENDIOS_SEED.read_text(encoding="utf8"))
    check_reserved_ids(names, {row["id"] for row in compendios})
    by_name = {row["en"]: row for row in names}
    missing = [m["name"] for m in monsters if m["name"] not in by_name]
    extra = sorted(set(by_name) - {m["name"] for m in monsters})
    if missing or extra:
        raise SystemExit(f"monster_names.tsv no coincide con la SRD. Faltan: {missing}. Sobran: {extra}.")

    seed, problems, stats = [], [], Counter()
    for raw in monsters:
        builder = Builder(raw)
        try:
            payload = builder.build()
        except Problem as e:
            problems.append(f"{raw['name']}: {e}")
            continue
        errors = validation_errors("monster", payload)
        if errors:
            problems.append(f"{raw['name']}: el esquema rechaza el payload: {errors}")
            continue
        row = by_name[raw["name"]]
        seed.append({"id": int(row["id"]), "names": {"en": row["en"]}, "payload": payload})
        for a in payload["actions"]:
            stats["estructuradas" if "dice" in a or "save" in a else "texto"] += 1
        if args.report:
            for note in builder.notes:
                print(f"{raw['name']} · {note}")
    if problems:
        raise SystemExit("No se escribe nada:\n" + "\n".join(problems))
    seed.sort(key=lambda s: s["id"])
    seed = merge_texts(seed)
    write_seed(seed)
    print(f"{len(seed)} monstruos → {SEED.relative_to(API)} · acciones: {dict(stats)}")


if __name__ == "__main__":
    main()
