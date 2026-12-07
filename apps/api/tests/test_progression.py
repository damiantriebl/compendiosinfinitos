"""Tablas de progresión de la SRD 5.2: cuántos conjuros y dotes tocan por clase y nivel."""

import pytest

from agents.progression import (
    cantrip_count,
    fighting_style_count,
    general_feat_count,
    max_spell_level,
    prepared_count,
)

CASTERS = ("bard", "cleric", "druid", "sorcerer", "wizard", "paladin", "ranger", "warlock")


@pytest.mark.parametrize("class_id", CASTERS)
def test_tables_never_decrease(class_id):
    for count in (cantrip_count, prepared_count, max_spell_level):
        values = [count(class_id, level) for level in range(1, 21)]
        assert values == sorted(values)


@pytest.mark.parametrize(
    ("class_id", "level", "cantrips", "prepared", "spell_level"),
    [
        ("wizard", 5, 4, 9, 3),
        ("wizard", 16, 5, 21, 8),
        ("sorcerer", 1, 4, 2, 1),
        ("bard", 20, 4, 22, 9),
        ("cleric", 1, 3, 4, 1),
        ("druid", 10, 4, 15, 5),
        ("paladin", 1, 0, 2, 1),
        ("ranger", 17, 0, 14, 5),
        ("warlock", 11, 4, 11, 5),
        ("fighter", 5, 0, 0, 0),
    ],
)
def test_srd_rows(class_id, level, cantrips, prepared, spell_level):
    assert cantrip_count(class_id, level) == cantrips
    assert prepared_count(class_id, level) == prepared
    assert max_spell_level(class_id, level) == spell_level


def test_levels_out_of_range_are_clamped():
    assert prepared_count("wizard", 0) == prepared_count("wizard", 1)
    assert prepared_count("wizard", 30) == prepared_count("wizard", 20)


def test_general_feats():
    assert general_feat_count("wizard", 3) == 0
    assert general_feat_count("wizard", 4) == 1
    assert general_feat_count("fighter", 6) == 2
    assert general_feat_count("rogue", 10) == 3
    assert general_feat_count("wizard", 20) == 4


def test_fighting_styles():
    assert fighting_style_count("fighter", 1, None) == 1
    assert fighting_style_count("fighter", 7, "champion") == 2
    assert fighting_style_count("fighter", 6, "champion") == 1
    assert fighting_style_count("paladin", 1, None) == 0
    assert fighting_style_count("ranger", 2, None) == 1
    assert fighting_style_count("wizard", 20, None) == 0
