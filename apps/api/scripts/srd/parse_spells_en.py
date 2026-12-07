"""Parsea el capítulo de conjuros de la SRD 5.2.1 (texto de pdftotext) a JSON."""
import json, re, sys
lines = open(sys.argv[1], encoding="utf8").read().split("\n")
start = max(i for i, l in enumerate(lines) if l == "Acid Splash")
HEAD = re.compile(r"^(?:Level (\d) (\w+)|(\w+) Cantrip) \((.+)\)$")
FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
spells, cur, buf = [], None, []
i = start
def flush():
    if cur is None: return
    raw = [l.strip() for l in buf if l.strip()]
    # El pie de página: «175» y «System Reference Document 5.2.1», en una línea o en dos.
    clean = [l for j, l in enumerate(raw) if not FOOT.match(l) and not (l.isdigit() and j + 1 < len(raw) and FOOT.match(raw[j + 1]))]
    k = next(j for j, l in enumerate(clean) if "Duration:" in l)
    paras = [" ".join(clean[: k + 1])]
    for l in clean[k + 1 :]:
        if len(paras) > 1 and not re.search(r'[.:!?)"”]$', paras[-1]):
            paras[-1] += ("" if paras[-1].endswith("-") else " ") + l
        else:
            paras.append(l)
    cur["paras"] = paras
    spells.append(cur)
while i < len(lines):
    l = lines[i].strip()
    if i + 1 < len(lines) and HEAD.match(lines[i + 1].strip()) and l:
        flush()
        m = HEAD.match(lines[i + 1].strip())
        level = int(m.group(1)) if m.group(1) else 0
        school = (m.group(2) or m.group(3)).lower()
        cur = {"name": l, "level": level, "school": school, "classes": [c.strip().lower() for c in m.group(4).split(",")]}
        buf = []
        i += 2
        continue
    # El capítulo termina en el siguiente título de capítulo.
    if cur and cur["name"] == "Zone of Truth" and l in ("Magic Items", "Gameplay Toolbox", "Rules Glossary"):
        break
    buf.append(lines[i])
    i += 1
flush()
for s in spells:
    p = s.pop("paras")
    # La línea de stats puede ocupar dos párrafos (componentes largos).
    stats = p.pop(0)
    m = re.match(r"Casting Time: (.+?) Range: (.+?) Components?: (.+?) Duration: (.+)$", stats)
    if not m: print("BAD", s["name"], repr(stats)); continue
    ct, rng, comp, dur = m.groups()
    s["ritual"] = " or Ritual" in ct
    s["casting_time"] = ct.replace(" or Ritual", "")
    s["range"] = rng
    s["verbal"] = bool(re.match(r"V\b", comp))
    s["somatic"] = bool(re.search(r"(^|, )S\b", comp))
    mm = re.search(r"M \((.+)\)$", comp)
    s["material"] = bool(re.search(r"(^|, )M\b", comp))
    s["material_text"] = mm.group(1) if mm else None
    s["concentration"] = dur.startswith("Concentration")
    s["duration"] = dur
    higher = [x for x in p if x.startswith(("Using a Higher-Level Spell Slot.", "Cantrip Upgrade."))]
    s["higher_levels"] = " ".join(re.sub(r"^(Using a Higher-Level Spell Slot|Cantrip Upgrade)\. ", "", x) for x in higher) or None
    s["description"] = "\n\n".join(x for x in p if x not in higher)
json.dump(spells, open(sys.argv[2], "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(len(spells))
from collections import Counter
print(Counter(s["level"] for s in spells)); print(Counter(s["school"] for s in spells))
print(sorted({c for s in spells for c in s["classes"]}))
print([s["name"] for s in spells if len(s["description"]) < 80 or len(s["description"]) > 6000])
