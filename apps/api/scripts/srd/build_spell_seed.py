"""Arma apps/api/seeds/spells.json desde la SRD 5.2.1 parseada (en_spells.json), la tabla de nombres (spell_names.tsv)
y la traducción al español de los textos (spell_texts_es.json).

Uso: python build_spell_seed.py <en_spells.json> <names.tsv> <texts_es.json> <seeds/spells.json>
Conserva el id de los conjuros que ya estaban en el seed (los personajes guardados los referencian); los nuevos
siguen numerando en orden alfabético inglés.
"""
import json, re, sys

en_path, names_path, texts_path, seed_path = sys.argv[1:5]
spells = json.load(open(en_path, encoding="utf8"))
names = {r[0]: r for r in (l.split("|") for l in open(names_path, encoding="utf8").read().strip().split("\n"))}
# Por nombre en inglés: description, higher_levels, material_text y, si el patrón de `short` no alcanza,
# casting_time y duration.
texts_es = json.load(open(texts_path, encoding="utf8"))
old = {s["names"]["en"].replace("’", "'"): s for s in json.load(open(seed_path, encoding="utf8"))}

def feet_to_m(n):  # Convención de la SRD en español: 5 pies = 1,5 m.
    m = int(n) * 3 / 10
    return (f"{m:g}").replace(".", ",")

UNITS = {
    "es": {"minute": ("minuto", "minutos"), "hour": ("hora", "horas"), "day": ("día", "días"), "round": ("asalto", "asaltos"), "mile": ("milla", "millas")},
    "pt": {"minute": ("minuto", "minutos"), "hour": ("hora", "horas"), "day": ("dia", "dias"), "round": ("rodada", "rodadas"), "mile": ("milha", "milhas")},
}
WORDS = {
    "es": {"Action": "1 acción", "Bonus Action": "1 acción adicional", "Reaction": "1 reacción", "Self": "Personal", "Touch": "Toque",
           "Sight": "La vista", "Unlimited": "Ilimitado", "Special": "Especial", "Instantaneous": "Instantáneo",
           "Until dispelled": "Hasta que se disipe", "Until dispelled or triggered": "Hasta que se disipe o se active"},
    "pt": {"Action": "1 ação", "Bonus Action": "1 ação bônus", "Reaction": "1 reação", "Self": "Pessoal", "Touch": "Toque",
           "Sight": "Visão", "Unlimited": "Ilimitado", "Special": "Especial", "Instantaneous": "Instantânea",
           "Until dispelled": "Até ser dissipada", "Until dispelled or triggered": "Até ser dissipada ou ativada"},
}

def short(text, lang):
    """Traduce tiempos, alcances y duraciones comunes. `None` si no reconoce el patrón."""
    w, u = WORDS[lang], UNITS[lang]
    if text in w:
        return w[text]
    m = re.fullmatch(r"(\d+) (minute|hour|day|round|mile)s?", text)
    if m:
        n = int(m.group(1)); return f"{n} {u[m.group(2)][0 if n == 1 else 1]}"
    m = re.fullmatch(r"(\d+) feet", text)
    if m:
        return f"{feet_to_m(m.group(1))} m"
    m = re.fullmatch(r"Self \((\d+)-foot (radius|Cone|line|Line|Cube|Sphere|Emanation|cube|sphere|emanation|cone)\)", text)
    if m:
        shapes = {"es": {"radius": "radio", "cone": "cono", "line": "línea", "cube": "cubo", "sphere": "esfera", "emanation": "emanación"},
                  "pt": {"radius": "raio", "cone": "cone", "line": "linha", "cube": "cubo", "sphere": "esfera", "emanation": "emanação"}}
        sh = shapes[lang][m.group(2).lower()]
        return f"{w['Self']} ({sh} de {feet_to_m(m.group(1))} m)"
    m = re.fullmatch(r"Concentration, up to (.+)", text)
    if m and (inner := short(m.group(1), lang)):
        return ("Concentración, hasta " if lang == "es" else "Concentração, até ") + inner
    m = re.fullmatch(r"Up to (.+)", text)
    if m and (inner := short(m.group(1), lang)):
        return ("Hasta " if lang == "es" else "Até ") + inner
    return None

def tri(text, es=None, pt=None):
    """Texto en los tres idiomas; lo que no se puede traducir queda solo en inglés (la API cae al inglés)."""
    if text is None:
        return None
    out = {"en": text}
    for lang, given in (("es", es), ("pt", pt)):
        val = given or short(text, lang)
        if val:
            out[lang] = val
    return out

next_id = max(s["id"] for s in old.values()) + 1
rows = []
for s in sorted(spells, key=lambda x: x["name"]):
    en_name = s["name"].replace("’", "'")
    _, es_name, pt_name = names[s["name"]]
    prev = old.get(en_name)
    if prev:
        sid = prev["id"]
    else:
        sid, next_id = next_id, next_id + 1
    keep = (lambda f, l: prev[f].get(l)) if prev else (lambda f, l: None)
    es = texts_es.get(en_name, {})
    # El español es la traducción completa; el portugués conserva el resumen de los conjuros originales.
    desc = {"en": s["description"], "es": es.get("description") or keep("descriptions", "es")}
    if keep("descriptions", "pt"):
        desc["pt"] = keep("descriptions", "pt")
    desc = {k: v for k, v in desc.items() if v}
    rows.append({
        "id": sid,
        "level": s["level"],
        "school": s["school"],
        # Los que ya estaban conservan su nombre (la traducción 2024 que eligió el proyecto).
        "names": {"es": keep("names", "es") or es_name, "en": en_name, "pt": keep("names", "pt") or pt_name},
        "descriptions": desc,
        "casting_time": tri(s["casting_time"], keep("casting_time", "es") or es.get("casting_time"), keep("casting_time", "pt")),
        "range": tri(s["range"], keep("range", "es"), keep("range", "pt")),
        "duration": tri(s["duration"], es.get("duration")),
        "material_text": tri(s["material_text"], es.get("material_text")),
        "higher_levels": tri(s["higher_levels"], es.get("higher_levels")),
        "verbal": s["verbal"],
        "somatic": s["somatic"],
        "concentration": s["concentration"],
        "ritual": s["ritual"],
        "material": s["material"],
        "classes": s["classes"],
        "source": "srd-5.2",
    })
missing = set(old) - {r["names"]["en"] for r in rows}
assert not missing, f"conjuros del seed viejo que no están en la SRD: {missing}"
rows.sort(key=lambda r: r["id"])
json.dump(rows, open(seed_path, "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=2)
open(seed_path, "a", encoding="utf8", newline="\n").write("\n")
FIELDS = ("descriptions", "casting_time", "range", "duration", "material_text", "higher_levels")
untranslated = {f: sum(1 for r in rows if r[f] and "es" not in r[f]) for f in FIELDS}
print(len(rows), "conjuros; sin español:", {f: n for f, n in untranslated.items() if n} or "ninguno")
