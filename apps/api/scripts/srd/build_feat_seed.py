"""Pone el texto de las dotes de la SRD 5.2.1 (salida de pdftotext) en apps/api/seeds/feats.json.

Uso: python build_feat_seed.py <en.txt> <seeds/feats.json>
Solo cambia el inglés: la descripción y el requisito. Los ids, los nombres y los textos es/pt del seed se conservan:
los personajes guardados apuntan a esos ids y las traducciones son del proyecto.
"""
import json, re, sys

text_path, seed_path = sys.argv[1:3]
lines = [l.strip() for l in open(text_path, encoding="utf8").read().replace("\f", "\n").split("\n")]
start = lines.index("Origin Feats", lines.index("Feat Descriptions"))
HEAD = re.compile(r"^(Origin|General|Fighting Style|Epic Boon) Feat(?: \(Prerequisite: (.+)\))?$")
CATEGORY_TITLE = re.compile(r"^(Origin|General|Fighting Style|Epic Boon) Feats$")
CATEGORIES = {"Origin": "origin", "General": "general", "Fighting Style": "fighting_style", "Epic Boon": "epic_boon"}
FOOT = re.compile(r"^(\d+ )?System Reference Document 5\.2\.1$")
# El subtítulo de cada beneficio («Initiative Swap.», «Level 1 Spell.», «Merge with Shadows.»): palabras con mayúscula
# (o números y conectores) al principio de una oración, hasta el punto. Ahí empieza un párrafo.
BENEFIT = re.compile(r"(?<=[.:]) (?=[A-Z0-9][\w’'-]*(?: (?:[A-Z0-9][\w’'-]*|and|with|of|the))*\. )")


def next_text(i):
    return next((l for l in lines[i + 1 :] if l), "")


feats, cur = [], None
for i in range(start, len(lines)):
    l = lines[i]
    # El capítulo termina en el siguiente.
    if l == "Equipment":
        break
    m = HEAD.match(lines[i + 1]) if l else None
    if m:
        cur = {"name": l, "category": CATEGORIES[m.group(1)], "prerequisite": m.group(2), "body": []}
        feats.append(cur)
        continue
    # El pie de página: «87» y «System Reference Document 5.2.1». También los títulos de categoría y la línea de
    # categoría de la dote, que ya se leyó.
    if not l or cur is None or HEAD.match(l) or CATEGORY_TITLE.match(l) or FOOT.match(l):
        continue
    if l.isdigit() and FOOT.match(next_text(i)):
        continue
    cur["body"].append(l)


def join(body):
    """Une las líneas. Una palabra cortada al final de la línea («Initia-» + «tive») se vuelve a pegar."""
    text = ""
    for l in body:
        if text.endswith("-") and l[:1].islower():
            text = text[:-1] + l
        else:
            text = f"{text} {l}" if text else l
    return text


for f in feats:
    paras = BENEFIT.split(join(f.pop("body")))
    f["repeatable"] = any(p.startswith("Repeatable.") for p in paras)
    f["description"] = "\n\n".join(paras)

seed = json.load(open(seed_path, encoding="utf8"))
srd = {f["name"].replace("’", "'"): f for f in feats}
assert len(srd) == len(seed) == 17, f"se esperaban 17 dotes: SRD {len(srd)}, seed {len(seed)}"
for row in seed:
    f = srd.pop(row["names"]["en"])
    assert row["category"] == f["category"], (row["names"]["en"], row["category"], f["category"])
    assert row["repeatable"] == f["repeatable"], (row["names"]["en"], row["repeatable"], f["repeatable"])
    assert (row["prerequisite"] is None) == (f["prerequisite"] is None), (row["names"]["en"], row["prerequisite"])
    row["descriptions"]["en"] = f["description"]
    if f["prerequisite"]:
        row["prerequisite"]["en"] = f["prerequisite"]
assert not srd, f"dotes de la SRD que no están en el seed: {set(srd)}"
json.dump(seed, open(seed_path, "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=2)
open(seed_path, "a", encoding="utf8", newline="\n").write("\n")
print(len(seed), "dotes")
for row in seed:
    print(f"\n## {row['names']['en']} ({row['prerequisite'] and row['prerequisite']['en']})\n{row['descriptions']['en']}")
