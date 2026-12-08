"""Retratos de personajes: una generación por personaje, cupo mensual y recuperación de fallas.

Replicate y el almacenamiento están reemplazados en todos los tests: nada de acá gasta saldo ni sube archivos.
"""

import threading
import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import update
from sqlmodel import Session, col

import agents.routes
import portraits.service as service
from accounts.models import Account
from accounts.quota import ensure_account
from characters.models import Character, Locale, utc_now
from characters.summary import summarize
from portraits.deps import get_provider, get_storage
from portraits.models import CharacterPortrait, PortraitUsage
from portraits.prompt import build_prompt, equipment, resolve_template, subject
from portraits.provider import MOCK_IMAGE, MockProvider, Prediction, ProviderError, is_webp
from portraits.quota import next_portrait_reset, portrait_period, portraits_used, release_portrait, reserve_portrait
from portraits.storage import LocalStorage, StorageError
from portraits.style import COMPOSITION, STYLE
from portraits.translation import translate_look
from settings import settings

IMAGE = MOCK_IMAGE.read_bytes()
NOW = datetime(2026, 12, 8, 22, 30, tzinfo=UTC)


class FakeProvider:
    """Replicate de mentira: anota cada llamada y responde lo que el test le diga."""

    def __init__(self) -> None:
        self.created: list[str] = []
        self.gets: list[str] = []
        self.downloads: list[str] = []
        # Estado que devuelve `create` (Replicate responde `starting`) y el que devuelve cada consulta posterior.
        self.create_status = "starting"
        self.get_status = "succeeded"
        self.error: str | None = None
        self.create_fails = False
        # Cuántas descargas fallan antes de que una ande.
        self.failing_downloads = 0
        self._lock = threading.Lock()

    def _prediction(self, prediction_id: str, status: str) -> Prediction:
        output = f"https://replicate.test/{prediction_id}.webp" if status == "succeeded" else None
        return Prediction(id=prediction_id, status=status, output_url=output, error=self.error)

    def create(self, prompt: str) -> Prediction:
        with self._lock:
            self.created.append(prompt)
            number = len(self.created)
        if self.create_fails:
            raise ProviderError("sin conexión")
        return self._prediction(f"pred-{number}", self.create_status)

    def get(self, prediction_id: str) -> Prediction:
        with self._lock:
            self.gets.append(prediction_id)
        return self._prediction(prediction_id, self.get_status)

    def download(self, url: str) -> bytes:
        with self._lock:
            self.downloads.append(url)
            if self.failing_downloads > 0:
                self.failing_downloads -= 1
                raise ProviderError("se cortó la descarga")
        return IMAGE


class MemoryStorage:
    configured = True

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.puts = 0
        self.deleted: list[str] = []

    def put(self, path: str, body: bytes, content_type: str) -> None:
        self.puts += 1
        self.files[path] = body

    def get(self, path: str) -> bytes | None:
        return self.files.get(path)

    def delete(self, path: str) -> None:
        self.deleted.append(path)
        self.files.pop(path, None)


@pytest.fixture
def provider() -> FakeProvider:
    return FakeProvider()


@pytest.fixture
def storage() -> MemoryStorage:
    return MemoryStorage()


@pytest.fixture(autouse=True)
def no_real_services(monkeypatch, provider, storage):
    """Ni Replicate, ni Vercel Blob, ni el modelo que traduce: los tests leen `apps/api/.env`, que puede tener las
    claves de verdad."""
    from app import app

    app.dependency_overrides[get_provider] = lambda: provider
    app.dependency_overrides[get_storage] = lambda: storage
    monkeypatch.setattr(service, "translate_look", lambda look, locale: f"[en] {look}")
    # Sin esperas: el pedido responde enseguida con lo que haya.
    monkeypatch.setattr(service, "WAIT_SECONDS", 0.0)
    monkeypatch.setattr(service, "POLL_SECONDS", 0.0)
    monkeypatch.setattr(settings, "monthly_portraits", 100)
    monkeypatch.setattr(settings, "monthly_portrait_refunds", 10)
    yield
    app.dependency_overrides.pop(get_provider, None)
    app.dependency_overrides.pop(get_storage, None)


def create(client, payload, locale="es") -> str:
    response = client.post("/personajes", json={"payload": payload, "locale": locale})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def illustrate(client, character_id) -> dict:
    response = client.post(f"/personajes/{character_id}/retrato")
    assert response.status_code == 200, response.text
    return response.json()


def state(client, character_id) -> dict:
    response = client.get(f"/personajes/{character_id}/retrato/estado")
    assert response.status_code == 200, response.text
    return response.json()


# --- Sin base ---------------------------------------------------------------------------------------------------


def test_period_and_reset_are_calendar_months_in_utc():
    assert portrait_period(NOW) == date(2026, 12, 1)
    assert next_portrait_reset(NOW) == datetime(2027, 1, 1, tzinfo=UTC)
    assert next_portrait_reset(datetime(2026, 2, 28, 23, 59, tzinfo=UTC)) == datetime(2026, 3, 1, tzinfo=UTC)


def test_prompt_puts_the_character_first_and_the_style_last(valid_payload):
    payload = {
        **valid_payload,
        "armor": "chain_mail",
        "shield": True,
        "weapons": ["battleaxe", "handaxe", "javelin"],
        "look": "Broad shoulders, braided red beard, a scar across the left eyebrow",
        "story": "Secretly the heir of a fallen clan.",
        "chronicle": "She betrayed her brother at the Battle of Ashford.",
    }
    prompt = build_prompt(payload, look=payload["look"], forge_names={}, free_text=True)
    assert prompt.startswith("A dwarf fighter. Broad shoulders, braided red beard, a scar across the left eyebrow.")
    assert "Wearing chain mail, carrying a battleaxe, a handaxe and a shield." in prompt
    assert prompt.endswith(f"{COMPOSITION} {STYLE}")
    # Lo privado y lo que el modelo escribiría en la lámina quedan afuera.
    for hidden in ("heir", "Ashford", "betrayed", "Brunilda", "javelin"):
        assert hidden not in prompt


def test_prompt_works_for_a_sheet_with_nothing_visual(valid_payload):
    """Una ficha vieja: sin aspecto, sin armadura, sin armas. Alcanza con la especie y la clase."""
    assert build_prompt(valid_payload, look=None, forge_names={}, free_text=False) == f"A dwarf fighter. {COMPOSITION} {STYLE}"


def test_subject_and_equipment_read_every_shape_of_the_sheet(valid_payload):
    assert subject({**valid_payload, "species": "elf", "cls": [{"id": "wizard", "lvl": 2}, {"id": "rogue", "lvl": 1}]}) == "An elf wizard"
    assert subject({**valid_payload, "species": "human", "cls": "civilian"}) == "A human"
    # Homebrew en texto libre: va como está.
    assert subject({**valid_payload, "species": "Trasgo de las ciénagas", "cls": "open_hand"}) == "A Trasgo de las ciénagas open hand"

    forged = {"armor": {"forge": 7}, "weapons": [{"forge": 9}, {"name": "Colmillo", "dice": "1d8", "dmg": "slashing"}]}
    names = {7: "Dragon Scale Mail", 9: "Flame Tongue"}
    assert equipment(forged, names, free_text=False) == "Wearing Dragon Scale Mail, carrying a flame tongue."
    # El nombre de un arma homebrew solo entra si la ficha está en inglés.
    assert equipment(forged, names, free_text=True) == "Wearing Dragon Scale Mail, carrying a flame tongue and a colmillo."
    assert equipment({"armor": "leather"}, {}, free_text=False) == "Wearing leather armor."
    assert equipment({}, {}, free_text=False) is None


def test_long_look_is_cut_at_a_word(valid_payload):
    look = "tall and lean " * 60
    prompt = build_prompt(valid_payload, look=look, forge_names={}, free_text=True)
    described = prompt.removeprefix("A dwarf fighter. ").split(f". {COMPOSITION}")[0]
    assert len(described) <= 450 and described.endswith(("tall", "and", "lean"))


def test_english_sheets_are_not_translated(monkeypatch):
    def explode(**kwargs):
        raise AssertionError("no hacía falta el modelo")

    monkeypatch.setattr("portraits.translation.build_chat_model", explode)
    assert translate_look("  Tall, grey eyes  ", Locale.en) == "Tall, grey eyes"
    assert translate_look("", Locale.es) == ""


def test_failed_translation_keeps_the_original(monkeypatch):
    from pydantic import SecretStr

    def explode(**kwargs):
        raise RuntimeError("sin red")

    monkeypatch.setattr(settings, "openai_api_key", SecretStr("test"))
    monkeypatch.setattr("portraits.translation.build_chat_model", explode)
    assert translate_look("Alta, de ojos grises", Locale.es) == "Alta, de ojos grises"
    # Sin clave ni se intenta.
    monkeypatch.setattr(settings, "openai_api_key", None)
    assert translate_look("Alta, de ojos grises", Locale.es) == "Alta, de ojos grises"


def test_mock_provider_finishes_without_keeping_state():
    prediction = MockProvider().create("A dwarf fighter.")
    assert prediction.id.startswith("mock-") and prediction.status == "succeeded"
    assert MockProvider().create("A dwarf fighter.").id == prediction.id
    # Otro proceso, mismo id: sigue terminado.
    again = MockProvider().get(prediction.id)
    assert again.finished and is_webp(MockProvider().download(again.output_url))


def test_local_storage_round_trip(tmp_path):
    local = LocalStorage(tmp_path)
    local.put("portraits/a/b.webp", IMAGE, "image/webp")
    assert local.get("portraits/a/b.webp") == IMAGE
    local.delete("portraits/a/b.webp")
    assert local.get("portraits/a/b.webp") is None
    with pytest.raises(StorageError):
        local.put("../afuera.webp", IMAGE, "image/webp")


# --- Cupo -------------------------------------------------------------------------------------------------------


def test_reserve_until_limit_then_release_with_cap(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    period = portrait_period(NOW)

    assert [reserve_portrait(session, user_id, period, 2, NOW) for _ in range(3)] == [1, 2, None]
    assert reserve_portrait(session, user_id, period, 0, NOW) is None
    # Tope de devoluciones: la segunda falla del mes se cobra.
    assert [release_portrait(session, user_id, period, 1) for _ in range(2)] == [True, False]
    assert portraits_used(session, user_id, period) == 1
    # Otro mes empieza de cero.
    assert reserve_portrait(session, user_id, date(2027, 1, 1), 2, NOW) == 1


def test_account_reports_the_monthly_portrait_quota(client, valid_payload, monkeypatch):
    monkeypatch.setattr(settings, "monthly_portraits", 5)
    body = client.get("/cuenta").json()
    assert (body["monthly_portrait_limit"], body["portraits_used"], body["portraits_remaining"]) == (5, 0, 5)
    assert body["portraits_reset_at"].startswith(next_portrait_reset(utc_now()).date().isoformat())

    illustrate(client, create(client, valid_payload))
    body = client.get("/cuenta").json()
    assert (body["portraits_used"], body["portraits_remaining"]) == (1, 4)


# --- Pedir un retrato ---------------------------------------------------------------------------------------------


def test_creating_and_generating_a_sheet_makes_no_image_calls(client, valid_payload, monkeypatch, provider, storage):
    from pydantic import SecretStr

    async def generate(request, *, on_event=None):
        return valid_payload

    async def add(payload, request, session):
        return payload

    monkeypatch.setattr(settings, "openai_api_key", SecretStr("test"))
    monkeypatch.setattr(agents.routes, "generate_character", generate)
    monkeypatch.setattr(agents.routes, "add_choices", add)

    assert client.post("/personajes/generar", json={"locale": "es"}).status_code == 200
    character_id = create(client, valid_payload)
    client.put(f"/personajes/{character_id}", json={"payload": valid_payload, "locale": "es"})
    client.get(f"/personajes/{character_id}")
    client.get("/biblioteca")

    assert (provider.created, provider.gets, provider.downloads) == ([], [], [])
    assert storage.puts == 0
    assert state(client, character_id)["portrait"] is None
    assert client.get(f"/personajes/{character_id}").json()["portrait"] is None


def test_illustrate_generates_once_and_reuses_the_file(client, valid_payload, provider, storage):
    character_id = create(client, valid_payload)

    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "ready", "version": 1, "error_code": None}
    assert (body["quota"]["used"], body["quota"]["remaining"]) == (1, 99)

    image = client.get(f"/personajes/{character_id}/retrato")
    assert image.status_code == 200 and image.content == IMAGE
    assert image.headers["content-type"] == "image/webp"
    assert "immutable" in image.headers["cache-control"]

    # Doble clic, otra pestaña, recargar, reabrir: la misma generación y el mismo archivo.
    assert illustrate(client, character_id)["portrait"]["status"] == "ready"
    assert state(client, character_id)["portrait"]["status"] == "ready"
    assert client.get(f"/personajes/{character_id}/retrato").content == IMAGE
    assert client.get(f"/personajes/{character_id}").json()["portrait"]["status"] == "ready"
    assert client.get("/biblioteca").json()[0]["portrait"] == {"status": "ready", "version": 1, "error_code": None}

    assert len(provider.created) == 1 and len(provider.downloads) == 1
    assert storage.puts == 1 and list(storage.files) == [f"portraits/{character_id}/pred-1.webp"]
    assert state(client, character_id)["quota"]["used"] == 1


def test_prompt_comes_from_the_saved_sheet_without_the_backstory(client, valid_payload, provider):
    payload = {
        **valid_payload,
        "look": "Espalda ancha y barba roja trenzada",
        "story": "En secreto, heredera de un clan caído.",
        "armor": "chain_mail",
        "weapons": ["battleaxe"],
    }
    illustrate(client, create(client, payload))

    (prompt,) = provider.created
    # El aspecto pasó por el traductor (reemplazado) porque la ficha está en español.
    assert prompt.startswith("A dwarf fighter. [en] Espalda ancha y barba roja trenzada. Wearing chain mail, carrying a battleaxe.")
    assert "heredera" not in prompt and "Brunilda" not in prompt
    assert prompt.endswith(STYLE)


def test_old_sheet_without_look_is_illustrated_without_translating(client, valid_payload, provider, monkeypatch):
    def explode(look, locale):
        raise AssertionError("una ficha sin aspecto no se traduce")

    monkeypatch.setattr(service, "translate_look", explode)
    assert illustrate(client, create(client, valid_payload))["portrait"]["status"] == "ready"
    assert provider.created == [f"A dwarf fighter. {COMPOSITION} {STYLE}"]


def test_account_without_quota_cannot_start(client, valid_payload, provider, monkeypatch):
    monkeypatch.setattr(settings, "monthly_portraits", 1)
    first, second = create(client, valid_payload), create(client, valid_payload)
    illustrate(client, first)

    response = client.post(f"/personajes/{second}/retrato")
    assert response.status_code == 429
    detail = response.json()["detail"]
    assert (detail["code"], detail["limit"]) == ("monthly_portrait_limit_reached", 1)
    assert int(response.headers["retry-after"]) > 0
    # Ni una llamada más al proveedor, y el reclamo se deshizo: cuando haya cupo se puede pedir.
    assert len(provider.created) == 1
    assert state(client, second) == {**state(client, second), "portrait": None}
    assert state(client, second)["quota"]["remaining"] == 0

    monkeypatch.setattr(settings, "monthly_portraits", 2)
    assert illustrate(client, second)["portrait"]["status"] == "ready"


def test_missing_provider_or_storage_is_503_without_reserving(client, valid_payload, storage):
    from app import app

    character_id = create(client, valid_payload)
    app.dependency_overrides[get_provider] = lambda: None
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 503
    # Consultar el estado sigue andando sin proveedor.
    assert state(client, character_id) == {**state(client, character_id), "portrait": None}

    app.dependency_overrides[get_provider] = FakeProvider
    storage.configured = False
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 503
    assert state(client, character_id)["quota"]["used"] == 0


def test_only_the_owner_can_illustrate_or_see_it(client, valid_payload, provider, login_as, current_user):
    owner = current_user["user"].id
    character_id = create(client, valid_payload)
    login_as()
    for response in (
        client.post(f"/personajes/{character_id}/retrato"),
        client.get(f"/personajes/{character_id}/retrato/estado"),
        client.get(f"/personajes/{character_id}/retrato"),
    ):
        assert response.status_code == 404
    assert provider.created == []

    login_as(owner)
    illustrate(client, character_id)
    login_as()
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 404
    assert client.get(f"/personajes/{uuid.uuid4()}/retrato").status_code == 404


# --- Recuperación -------------------------------------------------------------------------------------------------


def test_slow_generation_is_resumed_from_its_prediction_id(client, valid_payload, provider, storage):
    """Replicate aceptó el trabajo y el pedido respondió antes de que terminara: lo que sigue consulta ese mismo id."""
    provider.get_status = "processing"
    character_id = create(client, valid_payload)

    assert illustrate(client, character_id)["portrait"]["status"] == "processing"
    # Recargar, otra pestaña, otro clic: sigue siendo el mismo trabajo.
    assert illustrate(client, character_id)["portrait"]["status"] == "processing"
    assert state(client, character_id)["portrait"]["status"] == "processing"
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 404

    provider.get_status = "succeeded"
    assert state(client, character_id)["portrait"]["status"] == "ready"
    assert len(provider.created) == 1 and set(provider.gets) == {"pred-1"}
    assert list(storage.files) == [f"portraits/{character_id}/pred-1.webp"]
    assert state(client, character_id)["quota"]["used"] == 1


def test_failed_download_retries_the_same_output(client, valid_payload, provider, storage):
    provider.failing_downloads = 1
    character_id = create(client, valid_payload)

    assert illustrate(client, character_id)["portrait"]["status"] == "processing"
    assert storage.puts == 0
    assert state(client, character_id)["portrait"]["status"] == "ready"
    # Una sola predicción, bajada dos veces.
    assert len(provider.created) == 1
    assert provider.downloads == ["https://replicate.test/pred-1.webp"] * 2
    assert state(client, character_id)["quota"]["used"] == 1


def test_download_that_never_works_fails_after_the_output_expires(client, session, valid_payload, provider):
    provider.failing_downloads = 99
    character_id = create(client, valid_payload)
    assert illustrate(client, character_id)["portrait"]["status"] == "processing"

    age(session, character_id, service.DOWNLOAD_DEADLINE + timedelta(minutes=1))
    body = state(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "download_failed"}
    assert body["quota"]["used"] == 0


def test_definitive_failure_releases_once_and_allows_retry(client, valid_payload, provider, storage):
    provider.get_status, provider.error = "failed", "NSFW content detected"
    character_id = create(client, valid_payload)

    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "content_rejected"}
    assert body["quota"]["used"] == 0
    # Volver a preguntar no devuelve cupo otra vez.
    assert state(client, character_id)["quota"]["used"] == 0
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 404

    provider.get_status, provider.error = "succeeded", None
    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "ready", "version": 2, "error_code": None}
    assert body["quota"]["used"] == 1
    assert len(provider.created) == 2 and list(storage.files) == [f"portraits/{character_id}/pred-2.webp"]


def test_provider_that_rejects_the_request_releases_the_reservation(client, valid_payload, provider):
    provider.create_fails = True
    character_id = create(client, valid_payload)
    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "provider_error"}
    assert body["quota"]["used"] == 0


def test_refunds_stop_at_the_monthly_cap(client, valid_payload, provider, monkeypatch):
    """Un aspecto que dispara el filtro de contenido lo escribe el usuario: pasado el tope, la falla se cobra."""
    monkeypatch.setattr(settings, "monthly_portrait_refunds", 1)
    provider.get_status = "failed"
    character_id = create(client, valid_payload)

    assert illustrate(client, character_id)["quota"]["used"] == 0
    assert illustrate(client, character_id)["quota"]["used"] == 1
    assert illustrate(client, character_id)["quota"]["used"] == 2


def age(session: Session, character_id: str, by: timedelta) -> None:
    """Hace de cuenta que la generación empezó hace `by`."""
    session.execute(
        update(CharacterPortrait)
        .where(col(CharacterPortrait.character_id) == uuid.UUID(character_id))
        .values(started_at=utc_now() - by)
    )
    session.commit()


def test_reservation_without_prediction_id_is_released_after_a_while(client, session, valid_payload, provider):
    """El pedido murió entre reservar y guardar el id de Replicate: no hay trabajo que consultar."""
    character_id = create(client, valid_payload)
    character = session.get(Character, uuid.UUID(character_id))
    sheet = service.Sheet(character.id, character.owner_id, character.payload, Locale.es)
    now = utc_now()
    assert service.claim(session, sheet, now) == 1
    assert reserve_portrait(session, sheet.owner_id, portrait_period(now), 100, now) == 1
    session.commit()

    # Recién reservado: sigue en curso, y pedirlo de nuevo no genera otro.
    assert illustrate(client, character_id)["portrait"]["status"] == "pending"
    assert state(client, character_id)["quota"]["used"] == 1

    age(session, character_id, service.ORPHAN_AFTER + timedelta(seconds=1))
    body = state(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "start_timeout"}
    assert body["quota"]["used"] == 0
    assert provider.created == []


def test_job_that_never_finishes_is_given_up(client, session, valid_payload, provider):
    provider.get_status = "processing"
    character_id = create(client, valid_payload)
    illustrate(client, character_id)

    age(session, character_id, service.STUCK_AFTER + timedelta(seconds=1))
    body = state(client, character_id)
    assert body["portrait"]["error_code"] == "provider_timeout" and body["quota"]["used"] == 0


# --- Compartir y borrar -------------------------------------------------------------------------------------------


def test_shared_link_shows_the_portrait_until_unshared(client, valid_payload, provider):
    from app import app
    from auth import get_current_user, get_token_verifier

    character_id = create(client, valid_payload)
    token = client.post(f"/personajes/{character_id}/compartir").json()["share_token"]
    # Compartido sin retrato: no hay imagen ni se anuncia.
    assert client.get(f"/compartidos/{token}/retrato").status_code == 404
    assert client.get(f"/compartidos/{token}").json()["portrait"] is None
    illustrate(client, character_id)

    # Sin sesión: la dependencia real de auth, sin token.
    app.dependency_overrides.pop(get_current_user)
    app.dependency_overrides[get_token_verifier] = lambda: None
    assert client.get(f"/compartidos/{token}").json()["portrait"] == {"status": "ready", "version": 1, "error_code": None}
    image = client.get(f"/compartidos/{token}/retrato")
    assert image.status_code == 200 and image.content == IMAGE
    assert image.headers["cache-control"] == "private, no-cache"
    cached = client.get(f"/compartidos/{token}/retrato", headers={"If-None-Match": image.headers["etag"]})
    assert cached.status_code == 304 and cached.content == b""
    # Quien abre el link ve el retrato, pero no puede generarlo ni preguntar por él.
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 401
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 401

    app.dependency_overrides[get_current_user] = lambda: None
    del app.dependency_overrides[get_current_user]
    assert len(provider.created) == 1


def test_unsharing_hides_the_portrait_from_the_link(client, valid_payload):
    character_id = create(client, valid_payload)
    token = client.post(f"/personajes/{character_id}/compartir").json()["share_token"]
    illustrate(client, character_id)
    assert client.get(f"/compartidos/{token}/retrato").status_code == 200

    client.delete(f"/personajes/{character_id}/compartir")
    assert client.get(f"/compartidos/{token}/retrato").status_code == 404
    # El dueño lo sigue viendo.
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 200


def test_shared_link_hides_a_portrait_in_progress(client, valid_payload, provider):
    provider.get_status = "processing"
    character_id = create(client, valid_payload)
    token = client.post(f"/personajes/{character_id}/compartir").json()["share_token"]
    illustrate(client, character_id)
    assert client.get(f"/compartidos/{token}").json()["portrait"] is None
    assert client.get(f"/compartidos/{token}/retrato").status_code == 404


def test_deleting_the_character_deletes_the_file(client, valid_payload, storage):
    character_id = create(client, valid_payload)
    illustrate(client, character_id)
    path = f"portraits/{character_id}/pred-1.webp"
    assert path in storage.files

    assert client.delete(f"/personajes/{character_id}").status_code == 204
    assert storage.deleted == [path] and storage.files == {}
    # Sin retrato no hay nada que borrar.
    assert client.delete(f"/personajes/{create(client, valid_payload)}").status_code == 204
    assert storage.deleted == [path]


# --- En paralelo: conexiones reales, no la transacción del test -----------------------------------------------------


@pytest.fixture
def saved_character(engine, valid_payload):
    """Un personaje guardado de verdad (con commit), para probar con varias conexiones a la vez."""
    user_id, character_id = uuid.uuid4(), uuid.uuid4()
    with Session(engine) as setup:
        ensure_account(setup, user_id, utc_now())
        setup.add(Character(id=character_id, **summarize(valid_payload), owner_id=user_id, locale=Locale.es, payload=valid_payload))
        setup.commit()
    try:
        yield user_id, character_id
    finally:
        # ON DELETE CASCADE se lleva el personaje, su retrato y el uso del mes.
        with Session(engine) as cleanup:
            cleanup.delete(cleanup.get(Account, user_id))
            cleanup.commit()


def run_together(count: int, work) -> None:
    barrier = threading.Barrier(count)
    errors: list[BaseException] = []

    def worker():
        try:
            barrier.wait()
            work()
        except BaseException as error:  # noqa: BLE001  Se vuelve a tirar abajo, en el hilo del test.
            errors.append(error)

    threads = [threading.Thread(target=worker) for _ in range(count)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=60)
    assert errors == []


def test_simultaneous_requests_make_one_generation(engine, saved_character, provider, storage):
    """Ocho pedidos a la vez para el mismo personaje: una reserva, una llamada a Replicate, un archivo."""
    user_id, character_id = saved_character

    def request():
        with Session(engine) as session:
            service.start(session, session.get(Character, character_id), provider, storage)

    run_together(8, request)

    with Session(engine) as check:
        portrait = check.get(CharacterPortrait, character_id)
        assert (portrait.status, portrait.attempt, portrait.prediction_id) == ("ready", 1, "pred-1")
        assert portraits_used(check, user_id, portrait_period(utc_now())) == 1
    assert len(provider.created) == 1
    assert list(storage.files) == [f"portraits/{character_id}/pred-1.webp"]


def test_simultaneous_failures_release_the_reservation_once(engine, saved_character, provider, storage):
    user_id, character_id = saved_character
    provider.get_status = "processing"
    with Session(engine) as session:
        service.start(session, session.get(Character, character_id), provider, storage)
    provider.get_status = "failed"

    def ask():
        with Session(engine) as session:
            service.reconcile(session, character_id, provider, storage)

    run_together(8, ask)

    with Session(engine) as check:
        portrait = check.get(CharacterPortrait, character_id)
        assert (portrait.status, portrait.refunded, portrait.error_code) == ("failed", True, "generation_failed")
        usage = check.get(PortraitUsage, (user_id, portrait_period(utc_now())))
        assert (usage.count, usage.released) == (0, 1)


def test_portrait_template_resolves_the_sheet_variables(valid_payload):
    payload = {**valid_payload, "gender": "female"}
    template = "A weathered {gender} {species} {class} with a braided red beard"
    assert resolve_template(template, payload) == "A weathered female dwarf fighter with a braided red beard"


def test_portrait_template_drops_empty_or_unknown_variables(valid_payload):
    payload = {**valid_payload, "species": "elf", "cls": "civilian"}
    assert resolve_template("A {gender} {species} {class}, {mood}, scarred.", payload) == "An elf, scarred."


def test_saved_portrait_skips_translation_and_follows_sheet_edits(client, valid_payload, provider, monkeypatch):
    def explode(look, locale):
        raise AssertionError("con portrait no se traduce el aspecto")

    monkeypatch.setattr(service, "translate_look", explode)
    payload = {
        **valid_payload,
        "gender": "female",
        "look": "Espalda ancha y barba roja trenzada",
        "portrait": "A {gender} {species} {class} with a braided red beard",
    }
    # El usuario cambió la clase y la especie después de crearla: el prompt usa lo guardado ahora.
    payload = {**payload, "species": "elf", "cls": "wizard"}
    illustrate(client, create(client, payload))

    (prompt,) = provider.created
    assert prompt.startswith("A female elf wizard with a braided red beard.")
    assert "Espalda" not in prompt
    assert prompt.endswith(STYLE)
