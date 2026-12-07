"""`PartialJson`: de los tokens del modelo a instantáneas que se pueden mostrar mientras escribe."""

from agents.partial import PartialJson


class Clock:
    """Reloj a mano: cada test decide cuánto tiempo pasa."""

    def __init__(self):
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def tracker(clock: Clock | None = None) -> PartialJson:
    return PartialJson(live_text=("name", "story"), interval=0.15, clock=clock or Clock())


def test_text_that_grows_is_shown_while_it_is_written():
    partial = tracker()
    assert partial.feed('{"name": "Bru') == {"name": "Bru"}


def test_an_id_is_shown_only_once_the_next_key_starts():
    # "dw" podría ser "dwarf" a medio escribir: no se muestra hasta que el modelo pasa a la clave siguiente.
    partial = tracker()
    assert partial.feed('{"name": "Brunilda", "species": "dw') == {"name": "Brunilda"}
    assert partial.feed('arf", "cls": "fig') == {"name": "Brunilda", "species": "dwarf"}


def test_an_object_in_progress_is_left_out():
    partial = tracker()
    assert partial.feed('{"name": "A", "abilities": {"STR": 1') == {"name": "A"}


def test_a_finished_answer_shows_everything():
    partial = tracker()
    assert partial.feed('{"name": "A", "species": "elf"}') == {"name": "A", "species": "elf"}


def test_nothing_new_returns_none():
    clock = Clock()
    partial = tracker(clock)
    assert partial.feed('{"name": "A", "species": "dw') == {"name": "A"}
    clock.now += 1
    assert partial.feed("ar") is None


def test_growing_text_is_throttled_but_a_new_key_is_not():
    clock = Clock()
    partial = tracker(clock)
    assert partial.feed('{"name": "Bru') == {"name": "Bru"}
    clock.now += 0.05
    assert partial.feed("ni") is None
    clock.now += 0.2
    assert partial.feed("lda") == {"name": "Brunilda"}
    clock.now += 0.01
    # Recién se completó una clave: sale aunque no haya pasado el intervalo.
    assert partial.feed('", "species": "elf", "cls": "w') == {"name": "Brunilda", "species": "elf"}


def test_reset_starts_over():
    partial = tracker()
    partial.feed('{"name": "Bru')
    partial.reset()
    assert partial.feed('{"name": "Ilsa') == {"name": "Ilsa"}


def test_unparseable_start_returns_none():
    assert tracker().feed("") is None


def test_an_empty_object_is_not_worth_showing():
    assert tracker().feed('{"name":') is None
