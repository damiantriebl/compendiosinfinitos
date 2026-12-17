"""Las traducciones de los monstruos de la SRD: qué se traduce de cada payload y qué tiene que cumplir una traducción.

El inglés sale de `seeds/monsters.json`; cada traducción tiene la forma de `MonsterTexts`
(`packages/rules/src/monster-texts.ts`), que `applyMonsterTexts` pone encima del payload campo por campo. El diseño
está en `docs/superpowers/specs/2026-12-16-monster-translations-design.md` («Qué revisa el chequeo»).

`check_texts` es importable para que el script de sincronización valide lo que devuelva un modelo con las mismas reglas.

Desde `apps/api`:

    uv run python scripts/srd/monster_texts.py --dump monsters-01   # el inglés de un lote, para el traductor
    uv run python scripts/srd/monster_texts.py --check [monsters-01] # valida un lote, o todos los que existen
    uv run python scripts/srd/monster_texts.py --write               # vuelca names y texts en seeds/monsters.json
"""

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from collections.abc import Iterator
from functools import cache
from pathlib import Path
from typing import Literal

Locale = Literal["es", "pt"]

HERE = Path(__file__).resolve().parent
API = HERE.parent.parent
SEEDS = API / "seeds"
SEED = SEEDS / "monsters.json"
# Un archivo por lote: `monster_texts/monsters-01.json`.
TEXTS_DIR = HERE / "monster_texts"
LOCALES: tuple[Locale, ...] = ("es", "pt")

# Los 11 lotes, por nombre de archivo y rango de ids (inclusive). Fijos: un lote no cambia de monstruos.
LOTS: dict[str, tuple[int, int]] = {
    "monsters-01": (1, 29), "monsters-02": (30, 51), "monsters-03": (52, 72), "monsters-04": (73, 96),
    "monsters-05": (97, 127), "monsters-06": (128, 148), "monsters-07": (149, 175), "monsters-08": (176, 195),
    "monsters-09": (196, 214), "monsters-10": (215, 256), "monsters-11": (257, 330),
}

# Copias de `DAMAGE_TYPES` y `CONDITIONS` de `packages/rules/src/tables.ts`: un id se traduce solo, no va en el lote.
DAMAGE_IDS = frozenset({
    "bludgeoning", "slashing", "piercing", "acid", "cold", "fire", "force", "necrotic", "psychic", "radiant",
    "lightning", "thunder", "poison",
})
CONDITION_NAMES: dict[str, dict[str, str]] = {
    "blinded": {"en": "Blinded", "es": "Cegado", "pt": "Cego"},
    "charmed": {"en": "Charmed", "es": "Hechizado", "pt": "Enfeitiçado"},
    "deafened": {"en": "Deafened", "es": "Ensordecido", "pt": "Surdo"},
    "exhaustion": {"en": "Exhaustion", "es": "Cansancio", "pt": "Exaustão"},
    "frightened": {"en": "Frightened", "es": "Asustado", "pt": "Amedrontado"},
    "grappled": {"en": "Grappled", "es": "Agarrado", "pt": "Agarrado"},
    "incapacitated": {"en": "Incapacitated", "es": "Incapacitado", "pt": "Incapacitado"},
    "invisible": {"en": "Invisible", "es": "Invisible", "pt": "Invisível"},
    "paralyzed": {"en": "Paralyzed", "es": "Paralizado", "pt": "Paralisado"},
    "petrified": {"en": "Petrified", "es": "Petrificado", "pt": "Petrificado"},
    "poisoned": {"en": "Poisoned", "es": "Envenenado", "pt": "Envenenado"},
    "prone": {"en": "Prone", "es": "Derribado", "pt": "Caído"},
    "restrained": {"en": "Restrained", "es": "Apresado", "pt": "Contido"},
    "stunned": {"en": "Stunned", "es": "Aturdido", "pt": "Atordoado"},
    "unconscious": {"en": "Unconscious", "es": "Inconsciente", "pt": "Inconsciente"},
}
CONDITION_IDS = frozenset(CONDITION_NAMES)
# Listas de ids que pueden traer texto libre, y la tabla de cada una.
ID_LISTS = {"res": DAMAGE_IDS, "imm": DAMAGE_IDS, "vuln": DAMAGE_IDS, "cond_imm": CONDITION_IDS}
SECTIONS = ("traits", "actions", "bonus", "reactions", "legendary")

# Topes de `Monster.fromPayload` (`packages/rules/src/monster.ts`): lo que los pasa, el motor lo corta.
NAME_CAP = 80
ACTION_NAME_CAP = 60
CAPS = {"tag": 40, "speed_text": 200, "sense_notes": 80, "reach": 200, "desc": 2000}

# `⟦18⟧`, `⟦6/18|ft⟧`, `⟦6+|feet⟧`: el mismo regex que `renderDistances` en `packages/rules/src/format.ts`.
MARKER = re.compile(r"⟦(\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?)(\+)?(?:\|(feet|ft|foot|mile))?⟧")
DICE = re.compile(r"\d+d\d+")
# Una distancia escrita a mano en la traducción, en vez de un marcador.
HAND_DISTANCE = re.compile(r"\d+(?:[.,]\d+)?\s?(?:m|km)\b")
# Las pulgadas no llevan marcador: «1 inch» se traduce «2,5 cm» y esos números no se comparan.
INCHES = re.compile(r"\d+[ -]inch(?:es)?\b")
CENTIMETERS = re.compile(r"\d+(?:,\d+)?\s?cm\b")
# En inglés la coma separa miles; en español y portugués, el punto, y la coma es decimal.
EN_NUMBER = re.compile(r"\d{1,3}(?:,\d{3})+(?!\d)|\d+(?:\.\d+)?")
LOCAL_NUMBER = re.compile(r"\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:,\d+)?")
ENGLISH_WORDS = re.compile(
    r"\b(?:the|and|creatures?|damage|target|its|with|that|feet|foot|ft|Saving Throw|Attack Roll|Hit Points)\b"
)
HAND_UNITS = re.compile(r"\b(?:pies|pés|lb|libras)\b")
# Una entrada con estas palabras lista conjuros: sus nombres tienen que ir en el idioma.
SPELL_CONTEXT = re.compile(r"spell save DC|At Will|/Day")


def lot_of(monster_id: int) -> str:
    """El lote de un monstruo: `lot_of(30)` → "monsters-02"."""
    for lot, (first, last) in LOTS.items():
        if first <= monster_id <= last:
            return lot
    raise ValueError(f"el id {monster_id} no está en ningún lote")


def english_texts(payload: dict) -> dict:
    """Lo que se traduce de un payload, con la forma de `MonsterTexts` y sin `name` (va en `names`).

    `res`, `imm`, `vuln` y `cond_imm` van solo si tienen texto libre, con `None` donde hay un id. `reach` va solo
    cuando es texto: un número (metros) lo escribe el motor.
    """
    out: dict = {}
    for key in ("tag", "speed_text"):
        if isinstance(payload.get(key), str):
            out[key] = payload[key]
    for key in ("langs", "gear"):
        if payload.get(key):
            out[key] = list(payload[key])
    if payload.get("sense_notes"):
        out["sense_notes"] = dict(payload["sense_notes"])
    for key, ids in ID_LISTS.items():
        items = payload.get(key) or []
        if any(x not in ids for x in items):
            out[key] = [None if x in ids else x for x in items]
    for section in SECTIONS:
        entries = payload.get(section) or []
        if entries:
            out[section] = [
                {"name": e["name"], **{k: e[k] for k in ("reach", "desc") if isinstance(e.get(k), str)}} for e in entries
            ]
    return out


def source_hash(name: str, english: dict) -> str:
    """sha256 de los textos de origen tal como los ve el traductor: si cambian, la traducción quedó vieja."""
    text = json.dumps({"name": name, **english}, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf8")).hexdigest()


def check_name(name: str) -> list[str]:
    """Un nombre traducido: no vacío, de una línea, sin `;` y dentro del tope del motor."""
    errors = []
    if not isinstance(name, str) or not name.strip():
        return ["nombre vacío"]
    if ";" in name or "\n" in name:
        errors.append(f"nombre «{name}»: sin «;» ni saltos de línea")
    if len(name) > NAME_CAP:
        errors.append(f"nombre «{name[:20]}…»: pasa el tope de {NAME_CAP} caracteres ({len(name)})")
    return errors


# ── El chequeo ──────────────────────────────────────────────


@cache
def spell_names() -> dict[str, dict[str, str]]:
    """Nombre inglés → nombres por idioma, de `seeds/spells.json`; los más largos primero."""
    spells = json.loads((SEEDS / "spells.json").read_text(encoding="utf8"))
    names = {s["names"]["en"]: s["names"] for s in spells}
    return dict(sorted(names.items(), key=lambda kv: -len(kv[0])))


@cache
def forge_names() -> dict[str, dict[str, str]]:
    """Nombre inglés en minúscula → nombres por idioma, de `seeds/forge.json`."""
    items = json.loads((SEEDS / "forge.json").read_text(encoding="utf8"))
    return {i["names"]["en"].casefold(): i["names"] for i in items}


def check_texts(english: dict, translated: dict, locale: Locale) -> list[str]:
    """Los errores de una traducción contra su inglés (`english_texts`); una lista vacía es que pasa.

    Cada mensaje empieza con el campo: «actions[2].desc: dados distintos…».
    """
    errors: list[str] = []
    for path, en, tr in _pairs(english, translated, errors):
        errors += [f"{path}: {e}" for e in _check_text(path, en, tr, locale)]
    for i, (en, tr) in enumerate(zip(english.get("gear", []), translated.get("gear", []) or [], strict=False)):
        forge = forge_names().get(en.casefold())
        if forge and isinstance(tr, str) and tr.casefold() != forge[locale].casefold():
            errors.append(f"gear[{i}]: «{en}» va con el nombre de la Forja, «{forge[locale]}»")
    return errors


def _pairs(english: dict, translated: dict, errors: list[str]) -> Iterator[tuple[str, str, str]]:
    """Revisa la forma y devuelve los pares (campo, inglés, traducción) que se comparan texto contra texto."""
    if not isinstance(translated, dict):
        errors.append("la traducción no es un objeto")
        return
    # Un campo en null es un campo que falta: es lo que devuelve un modelo que se saltea algo.
    keys = {k for k, v in translated.items() if v is not None} - {"source", "source_hash"}
    errors += [f"{k}: falta" for k in english if k not in keys]
    errors += [f"{k}: sobra (el inglés no lo tiene como texto)" for k in sorted(keys - set(english))]
    for key, en in english.items():
        tr = translated.get(key)
        if tr is None:
            continue
        if isinstance(en, str):
            if _text(key, tr, CAPS[key], errors):
                yield key, en, tr
        elif key == "sense_notes":
            if not isinstance(tr, dict) or set(tr) != set(en):
                errors.append(f"sense_notes: tienen que ser los mismos sentidos ({', '.join(en)})")
                continue
            for sense, note in en.items():
                if _text(f"sense_notes.{sense}", tr[sense], CAPS["sense_notes"], errors):
                    yield f"sense_notes.{sense}", note, tr[sense]
        elif not isinstance(tr, list) or len(tr) != len(en):
            errors.append(f"{key}: el largo tiene que ser {len(en)}")
        elif key in SECTIONS:
            yield from _entries(key, en, tr, errors)
        else:
            for i, (item_en, item_tr) in enumerate(zip(en, tr, strict=True)):
                path = f"{key}[{i}]"
                if item_en is None:
                    if item_tr is not None:
                        errors.append(f"{path}: tiene que ser null (en el inglés es un id)")
                elif _text(path, item_tr, None, errors):
                    yield path, item_en, item_tr


def _entries(section: str, english: list, translated: list, errors: list[str]) -> Iterator[tuple[str, str, str]]:
    name_cap = ACTION_NAME_CAP if section == "actions" else NAME_CAP
    for i, (en, tr) in enumerate(zip(english, translated, strict=True)):
        path = f"{section}[{i}]"
        if not isinstance(tr, dict):
            errors.append(f"{path}: tiene que ser un objeto con name y desc")
            continue
        errors += [f"{path}.{k}: sobra (el inglés no lo tiene)" for k in sorted(set(tr) - set(en))]
        errors += [f"{path}.{k}: falta" for k in en if k not in tr]
        for key in ("name", "reach", "desc"):
            if key in en and key in tr and _text(f"{path}.{key}", tr[key], name_cap if key == "name" else CAPS[key], errors):
                yield f"{path}.{key}", en[key], tr[key]
        if isinstance(en.get("desc"), str) and isinstance(tr.get("desc"), str):
            if en["desc"].startswith(",") != tr["desc"].startswith(","):
                errors.append(f"{path}.desc: la coma inicial tiene que quedar como en el inglés (sigue la oración del daño)")


def _text(path: str, value: object, cap: int | None, errors: list[str]) -> bool:
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{path}: tiene que ser un texto no vacío")
        return False
    if cap is not None and len(value) > cap:
        errors.append(f"{path}: pasa el tope de {cap} caracteres ({len(value)})")
    return True


def _numbers(text: str, pattern: re.Pattern, thousands: str, decimal: str) -> Counter:
    return Counter(float(n.replace(thousands, "").replace(decimal, ".")) for n in pattern.findall(text))


def _check_text(path: str, en: str, tr: str, locale: Locale) -> list[str]:
    """Las reglas de texto contra texto: marcadores, números, párrafos, términos e inglés suelto."""
    errors = []
    markers = list(MARKER.finditer(tr))
    if tr.count("⟦") != len(markers) or tr.count("⟧") != len(markers):
        errors.append("hay un marcador de distancia mal formado")

    def distances(text: str) -> Counter:
        return Counter(f"{m[1]}{m[2] or ''}{'|mile' if m[3] == 'mile' else ''}" for m in MARKER.finditer(text))

    if distances(en) != distances(tr):
        errors.append(f"marcadores distintos del inglés: {sorted(distances(en).elements())} / {sorted(distances(tr).elements())}")
    forms = sorted({m[3] for m in markers if m[3] not in (None, "mile")})
    if forms:
        errors.append(f"la forma {forms} va solo en inglés: en {locale}, «⟦18⟧» o «⟦1500|mile⟧»")
    en_plain, tr_plain = MARKER.sub(" ", en), MARKER.sub(" ", tr)
    hand = HAND_DISTANCE.findall(tr_plain)
    if hand:
        errors.append(f"distancia escrita a mano {hand}: va con marcador")
    if Counter(DICE.findall(en)) != Counter(DICE.findall(tr)):
        errors.append(f"dados distintos del inglés: {DICE.findall(en)} / {DICE.findall(tr)}")
    en_numbers = _numbers(INCHES.sub(" ", DICE.sub(" ", en_plain)), EN_NUMBER, ",", ".")
    tr_numbers = _numbers(CENTIMETERS.sub(" ", DICE.sub(" ", tr_plain)), LOCAL_NUMBER, ".", ",")
    if en_numbers != tr_numbers:
        errors.append(f"números distintos del inglés: {sorted(en_numbers.elements())} / {sorted(tr_numbers.elements())}")
    if en.count("\n") != tr.count("\n"):
        errors.append(f"párrafos: el inglés tiene {en.count(chr(10)) + 1} y la traducción {tr.count(chr(10)) + 1}")
    words = sorted(set(ENGLISH_WORDS.findall(tr_plain)))
    if words:
        errors.append(f"palabras en inglés: {', '.join(f'«{w}»' for w in words)}")
    units = sorted(set(HAND_UNITS.findall(tr_plain)))
    if units:
        errors.append(f"unidades escritas a mano: {', '.join(f'«{u}»' for u in units)} (las distancias van con marcador)")
    folded = tr.casefold()
    for names in CONDITION_NAMES.values():
        stem = names[locale][:-1]
        if re.search(rf"\b{names['en']}\b", en) and stem.casefold() not in folded:
            errors.append(f"condición «{names['en']}»: va como «{stem}…» ({names[locale]})")
    if path.endswith(".desc") and SPELL_CONTEXT.search(en):
        rest = en
        for spell, names in spell_names().items():
            pattern = rf"\b{re.escape(spell)}\b"
            if re.search(pattern, rest):
                rest = re.sub(pattern, " ", rest)
                if names.get(locale) and names[locale].casefold() not in folded:
                    errors.append(f"conjuro «{spell}»: va como «{names[locale]}»")
    return errors


# ── Lotes ───────────────────────────────────────────────────

# Las claves de cada monstruo en un lote.
LOT_KEYS = {"_en", "_source_hash", "names", *LOCALES}


def _in_lot(rows: list[dict], lot: str) -> list[dict]:
    first, last = LOTS[lot]
    return [row for row in rows if first <= row["id"] <= last]


class BrokenLot(ValueError):
    """Un archivo de lote que no es JSON (por ejemplo, a medio escribir)."""


def load_lot(lot: str) -> dict[str, dict] | None:
    """El archivo de un lote, o `None` si todavía no existe. Lanza `BrokenLot` si no es JSON."""
    path = TEXTS_DIR / f"{lot}.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf8"))
    except json.JSONDecodeError as e:
        raise BrokenLot(f"{lot}: JSON inválido ({e})") from e


def dump_lot(rows: list[dict], lot: str) -> dict:
    """El inglés de un lote con la forma del archivo: lo que recibe el traductor."""
    out = {}
    for row in _in_lot(rows, lot):
        name, english = row["payload"]["name"], english_texts(row["payload"])
        out[str(row["id"])] = {"_en": name, "_source_hash": source_hash(name, english), "en": english}
    return out


def _is_stale(entry: dict, name: str, english: dict) -> bool:
    return "_source_hash" in entry and entry["_source_hash"] != source_hash(name, english)


def _fits(english: dict, entry: dict, loc: str) -> bool:
    return not check_texts(english, entry[loc], loc)


def check_lot(rows: list[dict], lot: str, data: dict) -> tuple[list[str], list[str]]:
    """Errores y avisos de un lote. Un error frena `--write`; un aviso no.

    Una traducción vieja (el inglés cambió) es un aviso y se carga igual. Si además ya no encaja con el inglés nuevo
    (una acción que se separó, un párrafo de más), también es un aviso: ese idioma se carga en inglés hasta que se
    actualice. Con el hash al día, no encajar es un error.
    """
    errors: list[str] = []
    warnings: list[str] = []
    by_id = {str(row["id"]): row for row in _in_lot(rows, lot)}
    errors += [f"{lot}: falta el {i} ({by_id[i]['payload']['name']})" for i in by_id if i not in data]
    errors += [f"{lot}: sobra el {i}" for i in data if i not in by_id]
    taken = _names_in_other_lots(lot)
    seen: dict[tuple[str, str], str] = {}
    for i, entry in data.items():
        row = by_id.get(i)
        if row is None:
            continue
        name = row["payload"]["name"]
        label = f"{i} {name}"
        if not isinstance(entry, dict):
            errors.append(f"{label}: tiene que ser un objeto")
            continue
        errors += [f"{label}: falta «{k}»" for k in sorted(LOT_KEYS - set(entry))]
        errors += [f"{label}: sobra «{k}»" for k in sorted(set(entry) - LOT_KEYS)]
        if entry.get("_en") != name:
            errors.append(f"{label}: _en es «{entry.get('_en')}» y el monstruo se llama «{name}»")
        english = english_texts(row["payload"])
        stale = _is_stale(entry, name, english)
        if stale:
            warnings.append(f"{label}: traducción vieja (el inglés cambió desde que se tradujo)")
        names = entry.get("names") if isinstance(entry.get("names"), dict) else {}
        for loc in LOCALES:
            translated = names.get(loc)
            errors += [f"{label} [{loc}] {e}" for e in check_name(translated)]
            if isinstance(translated, str):
                key = (loc, translated.casefold())
                other = seen.get(key) or taken.get(key)
                if other:
                    errors.append(f"{label} [{loc}] nombre «{translated}» repetido con el {other}")
                seen[key] = i
            if loc in entry:
                problems = check_texts(english, entry[loc], loc)
                if stale and problems:
                    warnings.append(f"{label} [{loc}] ya no encaja con el inglés nuevo y se carga en inglés: {problems[0]}")
                else:
                    errors += [f"{label} [{loc}] {e}" for e in problems]
    return errors, warnings


def _names_in_other_lots(lot: str) -> dict[tuple[str, str], str]:
    """(idioma, nombre en minúscula) → id, de los demás lotes que existen."""
    taken = {}
    for other in LOTS:
        try:
            data = load_lot(other) if other != lot else None
        except BrokenLot:
            # Su propio chequeo lo informa; acá no frena al resto.
            continue
        for i, entry in (data or {}).items():
            for loc, name in (entry.get("names") or {}).items() if isinstance(entry, dict) else ():
                if isinstance(name, str):
                    taken[(loc, name.casefold())] = i
    return taken


def merge_texts(rows: list[dict]) -> list[dict]:
    """Las filas del seed con los nombres y textos de los lotes que existen; sin lote, solo inglés.

    Corta con todos los errores si un lote no pasa el chequeo. Los avisos se imprimen y se carga igual; un idioma
    viejo que ya no encaja con el inglés se deja afuera (ese monstruo se ve en inglés en ese idioma).
    """
    errors: list[str] = []
    lots = {}
    for lot in LOTS:
        try:
            data = load_lot(lot)
        except BrokenLot as e:
            errors.append(str(e))
            continue
        if data is None:
            continue
        lot_errors, warnings = check_lot(rows, lot, data)
        errors += lot_errors
        for w in warnings:
            print(f"aviso: {w}", file=sys.stderr)
        lots |= data
    if errors:
        raise SystemExit("Los lotes de traducción tienen errores; no se escribe nada:\n" + "\n".join(errors))
    out = []
    for row in rows:
        entry = lots.get(str(row["id"]))
        names = {"en": row["names"]["en"]}
        texts = {}
        if entry:
            names |= {loc: entry["names"][loc] for loc in LOCALES}
            english = english_texts(row["payload"])
            stale = _is_stale(entry, row["payload"]["name"], english)
            texts = {
                loc: {"source": "en", "source_hash": entry["_source_hash"], **entry[loc]}
                for loc in LOCALES
                if not stale or _fits(english, entry, loc)
            }
        out.append({"id": row["id"], "names": names, "texts": texts, "payload": row["payload"]})
    return out


def write_seed(rows: list[dict]) -> None:
    """`seeds/monsters.json` como lo escribe `build_monster_seed.py`: `indent=1` y LF."""
    SEED.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n", encoding="utf8", newline="\n")


def utf8_output() -> None:
    """En Windows, la consola y la salida redirigida usan la página de códigos local, y «⟦» no entra."""
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")


def main() -> None:
    utf8_output()
    parser = argparse.ArgumentParser(description="Traducciones de los monstruos de la SRD (lotes de monster_texts/).")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--dump", metavar="LOTE", choices=LOTS, help="imprime el inglés de un lote para el traductor")
    group.add_argument("--check", metavar="LOTE", nargs="?", const="", help="valida un lote; sin lote, todos los que existen")
    group.add_argument("--write", action="store_true", help="valida todos y vuelca names y texts en seeds/monsters.json")
    args = parser.parse_args()
    rows = json.loads(SEED.read_text(encoding="utf8"))
    if args.dump:
        print(json.dumps(dump_lot(rows, args.dump), ensure_ascii=False, indent=1))
    elif args.write:
        rows = merge_texts(rows)
        write_seed(rows)
        print(f"{sum(bool(r['texts']) for r in rows)} de {len(rows)} monstruos con traducción → {SEED.relative_to(API)}")
    else:
        if args.check and args.check not in LOTS:
            parser.error(f"lote desconocido «{args.check}»")
        lots = [args.check] if args.check else [lot for lot in LOTS if (TEXTS_DIR / f"{lot}.json").exists()]
        failed = False
        for lot in lots:
            try:
                data = load_lot(lot)
            except BrokenLot as e:
                print(e)
                failed = True
                continue
            if data is None:
                print(f"{lot}: no existe todavía")
                failed = True
                continue
            errors, warnings = check_lot(rows, lot, data)
            for line in warnings:
                print(f"aviso: {line}")
            for line in errors:
                print(line)
            print(f"{lot}: {len(data)} monstruos, {len(errors)} errores, {len(warnings)} avisos")
            failed |= bool(errors)
        sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
