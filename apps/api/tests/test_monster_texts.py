"""Traducciones de los monstruos (`scripts/srd/monster_texts.py`): qué se extrae del payload y qué rechaza el chequeo.

Las traducciones de estos tests son chicas y armadas a mano; los lotes de verdad se prueban en `test_committed_lots_pass`.
"""

import copy
import json
import os
import subprocess
import sys

import pytest

from catalog.seed import SEEDS_DIR
from scripts.srd import monster_texts as mt

SEED = json.loads((SEEDS_DIR / "monsters.json").read_text(encoding="utf8"))
ABOLETH = SEED[0]

ENGLISH = {
    "langs": ["Deep Speech; telepathy ⟦36|ft⟧."],
    "traits": [
        {"name": "Amphibious", "desc": "The aboleth can breathe air and water."},
        {"name": "Mucus Cloud", "desc": "Constitution Saving Throw: DC 14, each creature in a ⟦1.5|foot⟧ Emanation.\nIt takes 6 (1d12) Acid damage every 10 minutes."},
    ],
    "actions": [
        {"name": "Tentacle", "desc": ", and it has the Prone condition."},
        {"name": "Dominate Mind (2/Day)", "reach": "one creature within ⟦9|feet⟧", "desc": "Failure: The target has the Charmed condition."},
        {"name": "Spellcasting", "desc": "The aboleth casts one of the following spells (spell save DC 17, +9 to hit with spell attacks):\nAt Will: Detect Magic"},
    ],
}

SPANISH = {
    "langs": ["habla de las profundidades; telepatía ⟦36⟧"],
    "traits": [
        {"name": "Anfibio", "desc": "El aboleth puede respirar aire y agua."},
        {"name": "Nube de mucosa", "desc": "Tirada de salvación de Constitución: CD 14, cada criatura en una emanación de ⟦1.5⟧.\nRecibe 6 (1d12) de daño de ácido cada 10 minutos."},
    ],
    "actions": [
        {"name": "Tentáculo", "desc": ", y tiene la condición Derribado."},
        {"name": "Dominar mente (2/día)", "reach": "una criatura a ⟦9⟧ o menos", "desc": "Fallo: El objetivo tiene la condición Hechizado."},
        {"name": "Lanzamiento de conjuros", "desc": "El aboleth lanza uno de estos conjuros (CD de salvación de conjuros 17, +9 para impactar con ataques de conjuro):\nA voluntad: Detectar magia"},
    ],
}


def spanish(**changes) -> dict:
    """Una copia de `SPANISH` con un cambio puntual: `spanish(traits__1__desc="…")`."""
    out = copy.deepcopy(SPANISH)
    for path, value in changes.items():
        *keys, last = path.split("__")
        target = out
        for k in keys:
            target = target[int(k)] if k.isdigit() else target[k]
        target[int(last) if last.isdigit() else last] = value
    return out


def errors_of(translated: dict, english: dict = ENGLISH, locale: str = "es") -> str:
    return "\n".join(mt.check_texts(english, translated, locale))


def test_english_texts_of_the_aboleth():
    english = mt.english_texts(ABOLETH["payload"])
    assert "name" not in english
    assert english["langs"] == ["Deep Speech; telepathy ⟦36|ft⟧."]
    assert [t["name"] for t in english["traits"]][:2] == ["Amphibious", "Eldritch Restoration"]
    reaches = {a["name"]: a.get("reach") for a in english["actions"]}
    assert reaches["Consume Memories"] == "one creature within ⟦9|feet⟧ that is Charmed or Grappled by the aboleth"
    # El alcance numérico (4,5 m) lo escribe el motor: no se traduce.
    assert reaches["Tentacle"] is None
    assert "dice" not in english["actions"][1]


def test_english_texts_mark_ids_with_null():
    payload = {**ABOLETH["payload"], "res": ["fire", "Damage from magic"], "cond_imm": ["charmed"]}
    english = mt.english_texts(payload)
    assert english["res"] == [None, "Damage from magic"]
    # Una lista solo de ids no tiene nada que traducir.
    assert "cond_imm" not in english


def test_source_hash_changes_with_the_text():
    english = mt.english_texts(ABOLETH["payload"])
    assert mt.source_hash("Aboleth", english) == mt.source_hash("Aboleth", copy.deepcopy(english))
    changed = copy.deepcopy(english)
    changed["traits"][0]["desc"] += " Always."
    assert mt.source_hash("Aboleth", changed) != mt.source_hash("Aboleth", english)


def test_a_good_translation_passes():
    assert mt.check_texts(ENGLISH, SPANISH, "es") == []


def test_dice_must_match():
    assert "dados" in errors_of(spanish(traits__1__desc=SPANISH["traits"][1]["desc"].replace("1d12", "1d10")))


def test_dc_must_match():
    assert "números" in errors_of(spanish(traits__1__desc=SPANISH["traits"][1]["desc"].replace("CD 14", "CD 15")))


def test_decimal_comma_is_not_a_thousands_separator():
    english = {"traits": [{"name": "Hoard", "desc": "It carries 1,000 GP in a 4.5-ton chest."}]}
    good = {"traits": [{"name": "Tesoro", "desc": "Lleva 1.000 po en un cofre de 4,5 toneladas."}]}
    assert errors_of(good, english) == ""
    bad = {"traits": [{"name": "Tesoro", "desc": "Lleva 1,000 po en un cofre de 4,5 toneladas."}]}
    assert "números" in errors_of(bad, english)


def test_a_null_field_is_missing():
    assert "langs: falta" in errors_of({**SPANISH, "langs": None})
    assert "traits: falta" in errors_of({**SPANISH, "traits": None})


def test_bonus_and_uses_must_match():
    assert "números" in errors_of(spanish(actions__1__name="Dominar mente (3/día)"))
    desc = SPANISH["actions"][2]["desc"].replace("+9", "+8")
    assert "números" in errors_of(spanish(actions__2__desc=desc))


def test_distances_use_the_same_markers():
    english = {"actions": [{"name": "Breath", "reach": "each creature in a ⟦18|foot⟧ Cone"}]}

    def breath(reach: str) -> str:
        return errors_of({"actions": [{"name": "Aliento", "reach": reach}]}, english)

    assert breath("cada criatura en un cono de ⟦18⟧") == ""
    assert "marcadores" in breath("cada criatura en un cono de ⟦17⟧")
    assert "a mano" in breath("cada criatura en un cono de 18 m")
    assert "forma" in breath("cada criatura en un cono de ⟦18|foot⟧")
    assert "pies" in breath("cada criatura en un cono de ⟦18⟧ (60 pies)")
    assert "mal formado" in breath("cada criatura en un cono de ⟦18 m⟧")


def test_plus_and_miles_are_part_of_the_marker():
    english = {"traits": [{"name": "Charge", "desc": "If it moved ⟦6+|feet⟧ within ⟦1500|mile⟧ of its lair"}]}
    good = {"traits": [{"name": "Carga", "desc": "Si se movió ⟦6+⟧ a ⟦1500|mile⟧ o menos de su guarida"}]}
    assert errors_of(good, english) == ""
    assert "marcadores" in errors_of({"traits": [{"name": "Carga", "desc": "Si se movió ⟦6⟧ a ⟦1500|mile⟧ o menos de su guarida"}]}, english)
    assert "marcadores" in errors_of({"traits": [{"name": "Carga", "desc": "Si se movió ⟦6+⟧ a ⟦1500⟧ o menos de su guarida"}]}, english)


def test_marker_numbers_are_not_counted():
    # «4.5» sería 45 leído como número español: los números de adentro de un marcador no se comparan.
    english = {"traits": [{"name": "Aura", "desc": "Within ⟦4.5|feet⟧ of it, DC 14."}]}
    assert errors_of({"traits": [{"name": "Aura", "desc": "A ⟦4.5⟧ o menos, CD 14."}]}, english) == ""


def test_inches_become_centimeters():
    english = {"traits": [{"name": "Amorphous", "desc": "It can move through a space as narrow as 1 inch."}]}
    assert errors_of({"traits": [{"name": "Amorfo", "desc": "Puede pasar por un espacio de apenas 2,5 cm."}]}, english) == ""


def test_paragraphs_must_match():
    desc = SPANISH["traits"][1]["desc"].replace("\n", " ")
    assert "párrafos" in errors_of(spanish(traits__1__desc=desc))


def test_leading_comma_is_kept():
    assert "coma" in errors_of(spanish(actions__0__desc="y tiene la condición Derribado."))


def test_list_lengths_must_match():
    assert "largo" in errors_of(spanish(traits=SPANISH["traits"][:1]))


def test_missing_and_extra_fields_are_errors():
    without_reach = spanish()
    del without_reach["actions"][1]["reach"]
    assert "reach" in errors_of(without_reach)
    assert "gear" in errors_of({**SPANISH, "gear": ["espada"]})


def test_english_words_are_errors():
    assert "inglés" in errors_of(spanish(traits__0__desc="El aboleth puede respirar the air y agua."))


def test_spell_names_are_translated():
    desc = SPANISH["actions"][2]["desc"].replace("Detectar magia", "Detect Magic")
    assert "Detectar magia" in errors_of(spanish(actions__2__desc=desc))


def test_conditions_are_translated():
    assert "Derribad" in errors_of(spanish(actions__0__desc=", y tiene la condición Prone."))
    # La raíz acepta género y número.
    assert errors_of(spanish(actions__0__desc=", y queda derribada.")) == ""


def test_gear_uses_forge_names():
    english = {"gear": ["Shortsword", "Bagpipes of Doom"]}
    assert errors_of({"gear": ["Espada corta", "Gaita de la perdición"]}, english) == ""
    assert "Espada corta" in errors_of({"gear": ["Espadín", "Gaita de la perdición"]}, english)


def test_lengths_respect_the_engine_caps():
    assert "60" in errors_of(spanish(actions__0__name="x" * 61))


def test_structured_desc_cannot_repeat_the_hit():
    desc = "Impacto: 12 (2d6 + 5) de daño contundente, y tiene la condición Derribado."
    assert "dados" in errors_of(spanish(actions__0__desc=", " + desc))


def test_portuguese_uses_its_own_names():
    english = {"actions": [{"name": "Tentacle", "desc": ", and it has the Prone condition."}]}
    assert errors_of({"actions": [{"name": "Tentáculo", "desc": ", e fica Caído."}]}, english, "pt") == ""
    assert "Caíd" in errors_of({"actions": [{"name": "Tentáculo", "desc": ", e fica Derribado."}]}, english, "pt")


@pytest.mark.parametrize("name", ["", "Aboleth; el viejo", "Dos\nlíneas", "x" * 81])
def test_check_name(name):
    assert mt.check_name(name)


def test_check_name_accepts_a_normal_name():
    assert mt.check_name("Dragón rojo adulto") == []


# ── Lotes ───────────────────────────────────────────────────

BOG = {
    "id": 1,
    "names": {"en": "Bog Lurker"},
    "payload": {"name": "Bog Lurker", "traits": [{"name": "Amphibious", "desc": "It can breathe air and water."}]},
}
MARSH = {
    "id": 30,
    "names": {"en": "Marsh Hag"},
    "payload": {"name": "Marsh Hag", "traits": [{"name": "Mimicry", "desc": "It can mimic voices."}]},
}


def bog_lot(**changes) -> dict:
    """Un lote `monsters-01` válido con solo el Bog Lurker."""
    english = mt.english_texts(BOG["payload"])
    entry = {
        "_en": "Bog Lurker",
        "_source_hash": mt.source_hash("Bog Lurker", english),
        "names": {"es": "Acechador del pantano", "pt": "Espreitador do pântano"},
        "es": {"traits": [{"name": "Anfibio", "desc": "Puede respirar aire y agua."}]},
        "pt": {"traits": [{"name": "Anfíbio", "desc": "Pode respirar ar e água."}]},
    }
    return {"1": {**entry, **changes}}


def test_lots_are_named_like_their_files():
    assert list(mt.LOTS)[0] == "monsters-01"
    assert [mt.lot_of(n) for n in (1, 29, 30, 330)] == ["monsters-01", "monsters-01", "monsters-02", "monsters-11"]


def test_dump_has_the_lot_ids():
    dump = mt.dump_lot(SEED, "monsters-01")
    assert list(dump) == [str(n) for n in range(1, 30)]
    aboleth = dump["1"]
    assert aboleth["_en"] == "Aboleth"
    assert aboleth["_source_hash"] == mt.source_hash("Aboleth", mt.english_texts(ABOLETH["payload"]))
    assert aboleth["en"] == mt.english_texts(ABOLETH["payload"])


def test_a_good_lot_passes():
    assert mt.check_lot([BOG, MARSH], "monsters-01", bog_lot()) == ([], [])


def test_check_lot_reports_missing_and_extra_ids():
    second = {**BOG, "id": 2}
    errors, _ = mt.check_lot([BOG, second], "monsters-01", {**bog_lot(), "3": bog_lot()["1"]})
    text = "\n".join(errors)
    assert "falta el 2" in text
    assert "sobra el 3" in text


def test_check_lot_checks_names_and_texts():
    errors, _ = mt.check_lot([BOG], "monsters-01", bog_lot(_en="Bog", names={"es": "Uno; dos", "pt": "Espreitador"}))
    text = "\n".join(errors)
    assert "_en" in text
    assert "«;»" in text
    errors, _ = mt.check_lot([BOG], "monsters-01", bog_lot(pt={"traits": [{"name": "Anfíbio", "desc": "Pode respirar the ar."}]}))
    assert any(e.startswith("1 Bog Lurker [pt] traits[0].desc") for e in errors)


def test_names_cannot_repeat_within_a_locale(tmp_path, monkeypatch):
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    marsh_english = mt.english_texts(MARSH["payload"])
    other = {"30": {
        "_en": "Marsh Hag", "_source_hash": mt.source_hash("Marsh Hag", marsh_english),
        "names": {"es": "Acechador del pantano", "pt": "Bruxa do brejo"},
        "es": {"traits": [{"name": "Mímica", "desc": "Puede imitar voces."}]},
        "pt": {"traits": [{"name": "Mímica", "desc": "Pode imitar vozes."}]},
    }}
    (tmp_path / "monsters-02.json").write_text(json.dumps(other), encoding="utf8")
    errors, _ = mt.check_lot([BOG, MARSH], "monsters-01", bog_lot())
    assert any("Acechador del pantano" in e and "30" in e for e in errors)


def test_a_half_written_lot_does_not_break_the_others(tmp_path, monkeypatch):
    # Los traductores escriben en paralelo: el lote de otro puede estar a medio escribir.
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    (tmp_path / "monsters-02.json").write_text('{"30": {', encoding="utf8")
    assert mt.check_lot([BOG, MARSH], "monsters-01", bog_lot()) == ([], [])
    with pytest.raises(SystemExit, match="monsters-02: JSON inválido"):
        mt.merge_texts([BOG, MARSH])


def test_stale_hash_is_a_warning():
    errors, warnings = mt.check_lot([BOG], "monsters-01", bog_lot(_source_hash="0" * 64))
    assert errors == []
    assert any("1 Bog Lurker" in w and "vieja" in w for w in warnings)


def test_a_stale_lot_that_no_longer_fits_loads_in_english(tmp_path, monkeypatch):
    # Re-parsear el inglés puede cambiar la forma (una acción que se separa): esa traducción ya no encaja.
    lot = bog_lot(_source_hash="0" * 64, es={"traits": []})
    errors, warnings = mt.check_lot([BOG], "monsters-01", lot)
    assert errors == []
    assert any(w.startswith("1 Bog Lurker [es]") and "en inglés" in w for w in warnings)
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    (tmp_path / "monsters-01.json").write_text(json.dumps(lot), encoding="utf8")
    bog, _ = mt.merge_texts([BOG, MARSH])
    assert list(bog["texts"]) == ["pt"]
    assert bog["names"]["es"] == "Acechador del pantano"


def test_a_fresh_lot_that_does_not_fit_is_still_an_error():
    errors, _ = mt.check_lot([BOG], "monsters-01", bog_lot(es={"traits": []}))
    assert any("largo" in e for e in errors)


def test_a_stale_lot_that_fits_loads_with_its_old_hash(tmp_path, monkeypatch):
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    (tmp_path / "monsters-01.json").write_text(json.dumps(bog_lot(_source_hash="0" * 64)), encoding="utf8")
    bog, _ = mt.merge_texts([BOG, MARSH])
    assert bog["texts"]["es"]["source_hash"] == "0" * 64
    assert bog["texts"]["pt"]["traits"] == [{"name": "Anfíbio", "desc": "Pode respirar ar e água."}]


def test_merge_without_lots_keeps_english(tmp_path, monkeypatch):
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    rows = mt.merge_texts([BOG, MARSH])
    assert [row["texts"] for row in rows] == [{}, {}]
    assert [row["names"] for row in rows] == [{"en": "Bog Lurker"}, {"en": "Marsh Hag"}]
    assert list(rows[0]) == ["id", "names", "texts", "payload"]


def test_merge_with_a_lot(tmp_path, monkeypatch):
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    (tmp_path / "monsters-01.json").write_text(json.dumps(bog_lot()), encoding="utf8")
    bog, marsh = mt.merge_texts([BOG, MARSH])
    assert bog["names"] == {"en": "Bog Lurker", "es": "Acechador del pantano", "pt": "Espreitador do pântano"}
    assert bog["texts"]["es"] == {
        "source": "en", "source_hash": bog_lot()["1"]["_source_hash"],
        "traits": [{"name": "Anfibio", "desc": "Puede respirar aire y agua."}],
    }
    assert marsh["texts"] == {}


def test_merge_refuses_a_broken_lot(tmp_path, monkeypatch):
    monkeypatch.setattr(mt, "TEXTS_DIR", tmp_path)
    (tmp_path / "monsters-01.json").write_text(json.dumps(bog_lot(es={"traits": []})), encoding="utf8")
    with pytest.raises(SystemExit, match="largo"):
        mt.merge_texts([BOG, MARSH])


def test_every_seed_row_has_texts():
    assert {tuple(row) for row in SEED} == {("id", "names", "texts", "payload")}


def test_the_seed_matches_the_lots():
    # Un lote editado sin `--write` no llega a la base: CI lo ataja acá.
    merged = mt.merge_texts(copy.deepcopy(SEED))
    assert [row["id"] for row, committed in zip(merged, SEED, strict=True) if row != committed] == []


def test_dump_survives_a_redirected_stdout():
    # En Windows, la salida redirigida usa la página de códigos local y «⟦» no entra.
    env = {k: v for k, v in os.environ.items() if k not in ("PYTHONIOENCODING", "PYTHONUTF8")}
    done = subprocess.run(
        [sys.executable, str(mt.HERE / "monster_texts.py"), "--dump", "monsters-01"],
        capture_output=True, cwd=mt.API, env=env,
    )
    assert done.returncode == 0, done.stderr.decode("utf8", "replace")
    assert "⟦" in done.stdout.decode("utf8")


# Los lotes versionados: CI ataja uno roto.
COMMITTED_LOTS = sorted(p.stem for p in mt.TEXTS_DIR.glob("monsters-*.json"))


@pytest.mark.parametrize("lot", COMMITTED_LOTS or [pytest.param(None, marks=pytest.mark.skip(reason="todavía no hay lotes"))])
def test_committed_lots_pass(lot):
    errors, _ = mt.check_lot(SEED, lot, mt.load_lot(lot))
    assert errors == []
