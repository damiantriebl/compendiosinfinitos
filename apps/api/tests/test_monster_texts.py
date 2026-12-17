"""Traducciones de los monstruos (`scripts/srd/monster_texts.py`): qué se extrae del payload y qué rechaza el chequeo.

Las traducciones de estos tests son chicas y armadas a mano; los lotes de verdad se prueban en `test_committed_lots_pass`.
"""

import copy
import json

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
