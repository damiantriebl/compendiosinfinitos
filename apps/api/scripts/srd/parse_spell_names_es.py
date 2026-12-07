"""Nombres de conjuros de la SRD 5.1 en español, con nivel y escuela (para emparejar con la 5.2.1)."""
import json, re, sys
lines = [l.strip() for l in open(sys.argv[1], encoding="utf8").read().replace("\f", "\n").split("\n")]
SCHOOLS = {"abjuración": "abjuration", "conjuración": "conjuration", "adivinación": "divination", "encantamiento": "enchantment",
           "evocación": "evocation", "ilusión": "illusion", "ilusionismo": "illusion", "nigromancia": "necromancy", "transmutación": "transmutation"}
out = []
for i, l in enumerate(lines):
    if not l.startswith("Tiempo de lanzamiento"): continue
    j = i - 1 if lines[i - 1] else i - 2
    head, name = lines[j], lines[j - 1]
    low = head.lower()
    school = next((v for k, v in SCHOOLS.items() if k in low), None)
    m = re.search(r"nivel (\d)", low)
    level = 0 if "truco" in low else int(m.group(1)) if m else None
    if school is None or level is None:
        print("??", repr(name), repr(head)); continue
    out.append({"name": name, "level": level, "school": school, "ritual": "ritual" in low})
json.dump(out, open(sys.argv[2], "w", encoding="utf8"), ensure_ascii=False, indent=0)
print(len(out))
