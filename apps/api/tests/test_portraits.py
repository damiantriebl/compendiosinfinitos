"""Retratos de personajes: el grafo de nodos, una generación por personaje, cupo mensual y recuperación de fallas.

El proveedor, el almacenamiento y el traductor están reemplazados en todos los tests: nada de acá gasta saldo ni
sube archivos. Los clientes HTTP de Gemini y MAI se prueban con un transporte simulado de httpx.
"""

import base64
import io
import json
import threading
import time
import uuid
from datetime import UTC, date, datetime, timedelta

import httpx
import pytest
from PIL import Image, ImageDraw
from sqlalchemy import update
from sqlmodel import Session, col

import agents.routes
import portraits.graph as graph
import portraits.service as service
from accounts.models import Account
from accounts.quota import ensure_account
from characters.models import Character, Locale, utc_now
from characters.summary import summarize
from portraits.deps import get_provider, get_storage
from portraits.image import ImageError, bust_box, to_bust, to_portrait
from portraits.models import CharacterPortrait, PortraitUsage
from portraits.prompt import compose, equipment, resolve_template, subject
from portraits.provider import MOCK_IMAGE, GeminiProvider, MaiProvider, MockProvider, ProviderError, is_image
from portraits.quota import next_portrait_reset, portrait_period, portraits_used, release_portrait, reserve_portrait
from portraits.storage import LocalStorage, StorageError
from portraits.style import BUST_SIZE, COMPOSITION, HEIGHT, LEAD_REFERENCE, REFERENCE_GUIDE, STYLE, WIDTH, reference_images
from portraits.translation import translate_look
from catalog.seed import seed_catalog
from settings import settings

NOW = datetime(2026, 12, 8, 22, 30, tzinfo=UTC)
IVORY = (240, 232, 214)
# Un arma de la SRD en la Forja (`seeds/forge.json`).
GREATSWORD = 1019


def png(width: int, height: int) -> bytes:
    """Un PNG como los de MAI: fondo marfil y una figura oscura en el medio."""
    image = Image.new("RGB", (width, height), IVORY)
    image.paste((60, 40, 30), (width // 3, height // 6, 2 * width // 3, 5 * height // 6))
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


SQUARE = png(1024, 1024)


def webp_size(body: bytes) -> tuple[int, int]:
    with Image.open(io.BytesIO(body)) as image:
        assert image.format == "WEBP"
        return image.size


class FakeProvider:
    """Proveedor de mentira: anota cada llamada y responde lo que el test le diga."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, int]] = []
        self.image = SQUARE
        # El código de `ProviderError` que tira, o `None` para responder bien.
        self.fails_with: str | None = None
        # Para los tests en paralelo: cuánto tarda en "dibujar".
        self.delay = 0.0
        self._lock = threading.Lock()

    @property
    def prompts(self) -> list[str]:
        return [prompt for prompt, _ in self.calls]

    def render(self, prompt: str, references) -> bytes:
        with self._lock:
            self.calls.append((prompt, len(references)))
        if self.delay:
            time.sleep(self.delay)
        if self.fails_with:
            raise ProviderError(self.fails_with, "falla de prueba")
        return self.image


class MemoryStorage:
    configured = True

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.puts = 0
        self.deleted: list[str] = []
        # Cuántos `put` fallan antes de que uno ande.
        self.failing_puts = 0

    def put(self, path: str, body: bytes, content_type: str) -> None:
        self.puts += 1
        if self.failing_puts > 0:
            self.failing_puts -= 1
            raise StorageError("sin conexión")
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
    """Ni el proveedor, ni Vercel Blob, ni el modelo que traduce: los tests leen `apps/api/.env`, que puede tener las
    claves de verdad."""
    from app import app

    app.dependency_overrides[get_provider] = lambda: provider
    app.dependency_overrides[get_storage] = lambda: storage
    monkeypatch.setattr(graph, "translate_look", lambda look, locale: f"[en] {look}")
    monkeypatch.setattr(settings, "monthly_portraits", 100)
    monkeypatch.setattr(settings, "monthly_portrait_refunds", 10)
    monkeypatch.setattr(settings, "portrait_references", True)
    monkeypatch.setattr(settings, "gemini_references", 1)
    monkeypatch.setattr(settings, "portraits_backend", "gemini")
    monkeypatch.setattr(settings, "gemini_image_model", "gemini-3.1-flash-lite-image")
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


def row(session: Session, character_id: str) -> CharacterPortrait:
    portrait = session.get(CharacterPortrait, uuid.UUID(character_id))
    session.refresh(portrait)
    return portrait


# --- Sin base: prompt, imagen y clientes de Gemini y MAI -----------------------------------------------------------


def test_period_and_reset_are_calendar_months_in_utc():
    assert portrait_period(NOW) == date(2026, 12, 1)
    assert next_portrait_reset(NOW) == datetime(2027, 1, 1, tzinfo=UTC)
    assert next_portrait_reset(datetime(2026, 2, 28, 23, 59, tzinfo=UTC)) == datetime(2026, 3, 1, tzinfo=UTC)


def test_compose_puts_the_character_first_and_the_style_last(valid_payload):
    payload = {**valid_payload, "gender": "female", "armor": "chain_mail", "shield": True, "weapons": ["battleaxe", "handaxe", "javelin"]}
    prompt = compose(
        identity=subject(payload),
        description=None,
        look="Broad shoulders, braided red beard",
        gear=equipment(payload, {}, free_text=True),
        references=False,
    )
    assert prompt == (
        "A female dwarf fighter. Broad shoulders, braided red beard. "
        f"Wearing chain mail, carrying a battleaxe, a handaxe and a shield. {COMPOSITION} {STYLE}"
    )
    # Con láminas de referencia se aclara qué tomar de ellas, al final.
    assert compose(identity="A dwarf", description=None, look=None, gear=None, references=True) == (
        f"A dwarf. {COMPOSITION} {STYLE} {REFERENCE_GUIDE}"
    )


def test_compose_prefers_the_saved_description(valid_payload):
    prompt = compose(identity="A dwarf fighter", description="A weathered dwarf", look="ignorado", gear=None, references=False)
    assert prompt == f"A weathered dwarf. {COMPOSITION} {STYLE}"


def test_subject_and_equipment_read_every_shape_of_the_sheet(valid_payload):
    assert subject({**valid_payload, "species": "elf", "cls": [{"id": "wizard", "lvl": 2}, {"id": "rogue", "lvl": 1}]}) == "An elf wizard"
    assert subject({**valid_payload, "species": "human", "cls": "civilian", "gender": "nonbinary"}) == "An androgynous human"
    # Homebrew en texto libre: va como está.
    assert subject({**valid_payload, "species": "Trasgo de las ciénagas", "cls": "open_hand"}) == "A Trasgo de las ciénagas open hand"

    forged = {"armor": {"forge": 7}, "weapons": [{"forge": 9}, {"name": "Colmillo", "dice": "1d8", "dmg": "slashing"}]}
    names = {7: "Dragon Scale Mail", 9: "Flame Tongue"}
    assert equipment(forged, names, free_text=False) == "Wearing Dragon Scale Mail, carrying a flame tongue."
    # El nombre de un arma homebrew solo entra si la ficha está en inglés.
    assert equipment(forged, names, free_text=True) == "Wearing Dragon Scale Mail, carrying a flame tongue and a colmillo."
    assert equipment({"armor": "leather"}, {}, free_text=False) == "Wearing leather armor."
    assert equipment({}, {}, free_text=False) is None


def test_long_look_is_cut_at_a_word():
    prompt = compose(identity="A dwarf", description=None, look="tall and lean " * 120, gear=None, references=False)
    described = prompt.removeprefix("A dwarf. ").split(f". {COMPOSITION}")[0]
    assert len(described) <= 900 and described.endswith(("tall", "and", "lean"))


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


def test_portrait_template_resolves_the_sheet_variables(valid_payload):
    payload = {**valid_payload, "gender": "female"}
    template = "A weathered {gender} {species} {class} with a braided red beard"
    assert resolve_template(template, payload) == "A weathered female dwarf fighter with a braided red beard"


def test_portrait_template_drops_empty_or_unknown_variables(valid_payload):
    payload = {**valid_payload, "species": "elf", "cls": "civilian"}
    assert resolve_template("A {gender} {species} {class}, {mood}, scarred.", payload) == "An elf, scarred."


def test_png_becomes_a_2_3_webp_without_cropping():
    portrait = to_portrait(SQUARE)
    assert webp_size(portrait) == (WIDTH, HEIGHT)
    assert len(portrait) < len(SQUARE)
    # Encajada, no recortada: arriba y abajo queda relleno del color del fondo.
    with Image.open(io.BytesIO(portrait)) as image:
        top = image.convert("RGB").getpixel((WIDTH // 2, 5))
    assert all(abs(a - b) <= 6 for a, b in zip(top, IVORY, strict=True))
    # Ya del tamaño justo, solo cambia de formato.
    assert webp_size(to_portrait(png(WIDTH, HEIGHT))) == (WIDTH, HEIGHT)
    with pytest.raises(ImageError):
        to_portrait(b"no es una imagen")


def figure(head_x: int = 416, head_top: int = 120, *, staff: bool = False) -> Image.Image:
    """Una figura de cuerpo entero sobre marfil: cabeza, torso, piernas y, si se pide, un bastón más alto que ella."""
    image = Image.new("RGB", (WIDTH, HEIGHT), IVORY)
    draw = ImageDraw.Draw(image)
    draw.ellipse((head_x - 60, head_top, head_x + 60, head_top + 150), fill=(150, 90, 60))
    draw.rectangle((head_x - 130, head_top + 160, head_x + 130, head_top + 560), fill=(70, 60, 50))
    draw.rectangle((head_x - 90, head_top + 560, head_x + 90, 1150), fill=(50, 45, 40))
    if staff:
        draw.rectangle((head_x + 200, 30, head_x + 215, 1150), fill=(90, 70, 40))
    return image


@pytest.mark.parametrize(("head_x", "head_top", "staff"), [(416, 120, False), (300, 200, False), (416, 120, True)])
def test_bust_box_frames_the_head(head_x, head_top, staff):
    left, top, right, bottom = bust_box(figure(head_x, head_top, staff=staff))
    assert right - left == bottom - top
    # La cabeza entera queda adentro, y el recorte no baja hasta el torso entero ni sigue al bastón.
    assert left <= head_x - 60 and right >= head_x + 60
    assert top <= head_top and bottom >= head_top + 150
    assert bottom < head_top + 420
    assert abs((left + right) / 2 - head_x) < 40


def test_bust_box_stays_inside_the_image():
    # La figura pegada al borde: el cuadrado se corre, no se sale.
    left, top, right, bottom = bust_box(figure(head_x=70, head_top=0))
    assert left >= 0 and top >= 0 and right <= WIDTH and bottom <= HEIGHT
    # Sin figura: arriba, al centro.
    assert bust_box(Image.new("RGB", (WIDTH, HEIGHT), IVORY)) == (0, 0, WIDTH, WIDTH)


def test_bust_is_a_small_square_webp():
    out = io.BytesIO()
    figure().save(out, "PNG")
    assert webp_size(to_bust(out.getvalue())) == (BUST_SIZE, BUST_SIZE)
    with pytest.raises(ImageError):
        to_bust(b"no es una imagen")


def test_reference_images_are_the_jpeg_plates_with_the_lead_first():
    references = reference_images()
    assert [name for name, _ in references] == [
        LEAD_REFERENCE,
        "goblin-mujer-druida.jpg",
        "humana-picara-asesina.jpg",
        "humano-barbaro.jpg",
        "paladin-goliat.jpg",
    ]
    assert all(body.startswith(b"\xff\xd8\xff") for _, body in references)


def mai(handler) -> MaiProvider:
    return MaiProvider("https://studio.services.ai.azure.com/", "secret-key", "portraits-flash", client=httpx.Client(transport=httpx.MockTransport(handler)))


def answer(image: bytes = SQUARE) -> httpx.Response:
    return httpx.Response(200, json={"data": [{"b64_json": base64.b64encode(image).decode()}]})


def test_mai_generations_without_references():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return answer()

    assert mai(handler).render("A dwarf fighter.", ()) == SQUARE
    (request,) = seen
    assert str(request.url) == "https://studio.services.ai.azure.com/mai/v1/images/generations"
    assert request.headers["api-key"] == "secret-key"
    assert json.loads(request.content) == {"model": "portraits-flash", "prompt": "A dwarf fighter.", "width": WIDTH, "height": HEIGHT}


def test_mai_edits_send_every_reference_as_an_image_part():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return answer()

    references = (("a.jpg", b"\xff\xd8\xffA"), ("b.jpg", b"\xff\xd8\xffB"))
    mai(handler).render("A dwarf fighter.", references)
    (request,) = seen
    assert request.url.path == "/mai/v1/images/edits"
    assert request.headers["content-type"].startswith("multipart/form-data")
    body = request.content
    assert body.count(b'name="image"') == 2
    assert b'name="model"\r\n\r\nportraits-flash' in body and b"A dwarf fighter." in body


@pytest.mark.parametrize(
    ("response", "code"),
    [
        (httpx.Response(429, json={"error": {"code": "RateLimit"}}), "provider_busy"),
        (httpx.Response(400, json={"error": {"code": "content_filter", "message": "blocked"}}), "content_rejected"),
        (httpx.Response(400, json={"error": {"message": "invalid width"}}), "provider_error"),
        (httpx.Response(500, text="boom"), "provider_error"),
        (httpx.Response(200, json={"data": []}), "generation_failed"),
        (httpx.Response(200, json={"data": [{"b64_json": base64.b64encode(b"texto").decode()}]}), "generation_failed"),
    ],
)
def test_mai_errors_map_to_codes(response, code):
    with pytest.raises(ProviderError) as raised:
        mai(lambda request: response).render("A dwarf.", ())
    assert raised.value.code == code


def test_mai_timeout_is_its_own_code():
    def handler(request):
        raise httpx.ReadTimeout("lento", request=request)

    with pytest.raises(ProviderError) as raised:
        mai(handler).render("A dwarf.", ())
    assert raised.value.code == "provider_timeout"


def gemini(handler) -> GeminiProvider:
    return GeminiProvider("secret-key", "gemini-3.1-flash-lite-image", client=httpx.Client(transport=httpx.MockTransport(handler)))


def gemini_answer(image: bytes = SQUARE, *, thought: bool = False) -> httpx.Response:
    parts = [{"text": "pensando…", "thought": True}] if thought else []
    parts.append({"inlineData": {"mimeType": "image/png", "data": base64.b64encode(image).decode()}})
    return httpx.Response(200, json={"candidates": [{"content": {"parts": parts}, "finishReason": "STOP"}]})


def test_gemini_asks_for_one_text_only_image_at_1k():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return gemini_answer(thought=True)

    assert gemini(handler).render("A dwarf fighter.", ()) == SQUARE
    (request,) = seen
    assert str(request.url) == "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent"
    assert request.headers["x-goog-api-key"] == "secret-key"
    assert json.loads(request.content) == {
        "contents": [{"parts": [{"text": "A dwarf fighter."}]}],
        "generationConfig": {
            "responseModalities": ["IMAGE"],
            "imageConfig": {"aspectRatio": "2:3", "imageSize": "1K"},
            "thinkingConfig": {"thinkingLevel": "MINIMAL"},
        },
    }


def test_gemini_sends_each_reference_as_inline_data_before_the_text():
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return gemini_answer()

    references = (("a.jpg", b"\xff\xd8\xffA"), ("b.png", b"\x89PNG\r\n\x1a\nB"))
    assert gemini(handler).render("A dwarf fighter.", references) == SQUARE
    (request,) = seen
    assert json.loads(request.content)["contents"] == [
        {
            "parts": [
                {"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(b"\xff\xd8\xffA").decode()}},
                {"inlineData": {"mimeType": "image/png", "data": base64.b64encode(b"\x89PNG\r\n\x1a\nB").decode()}},
                {"text": "A dwarf fighter."},
            ]
        }
    ]


def test_gemini_refuses_a_broken_reference_without_calling():
    def handler(request):
        raise AssertionError("no debería llamar")

    with pytest.raises(ProviderError) as raised:
        gemini(handler).render("A dwarf.", (("roto.jpg", b"no es una imagen"),))
    assert raised.value.code == "provider_error"


@pytest.mark.parametrize(
    ("response", "code"),
    [
        (httpx.Response(429, json={"error": {"status": "RESOURCE_EXHAUSTED"}}), "provider_busy"),
        (httpx.Response(500, text="boom"), "provider_error"),
        (httpx.Response(200, json={"promptFeedback": {"blockReason": "SAFETY"}}), "content_rejected"),
        (httpx.Response(200, json={"candidates": [{"finishReason": "IMAGE_SAFETY"}]}), "content_rejected"),
        (httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "no"}]}, "finishReason": "STOP"}]}), "generation_failed"),
        (gemini_answer(b"texto"), "generation_failed"),
    ],
)
def test_gemini_errors_map_to_codes(response, code):
    with pytest.raises(ProviderError) as raised:
        gemini(lambda request: response).render("A dwarf.", ())
    assert raised.value.code == code


def test_mock_provider_returns_an_image():
    assert is_image(MockProvider().render("A dwarf fighter.", ()))
    assert webp_size(to_portrait(MOCK_IMAGE.read_bytes())) == (WIDTH, HEIGHT)


def test_local_storage_round_trip(tmp_path):
    local = LocalStorage(tmp_path)
    local.put("portraits/a/b.webp", SQUARE, "image/webp")
    assert local.get("portraits/a/b.webp") == SQUARE
    local.delete("portraits/a/b.webp")
    assert local.get("portraits/a/b.webp") is None
    with pytest.raises(StorageError):
        local.put("../afuera.webp", SQUARE, "image/webp")


# --- Cupo -------------------------------------------------------------------------------------------------------


def test_reserve_until_limit_then_release_with_cap(session):
    user_id = uuid.uuid4()
    ensure_account(session, user_id, NOW)
    period = portrait_period(NOW)

    assert [reserve_portrait(session, user_id, period, 3, NOW) for _ in range(4)] == [1, 2, 3, None]
    assert reserve_portrait(session, user_id, period, 0, NOW) is None
    # Tope de devoluciones: la segunda falla del usuario en el mes se cobra.
    assert [release_portrait(session, user_id, period, 1) for _ in range(2)] == [True, False]
    # Una falla del servicio se devuelve igual y no gasta el tope.
    assert release_portrait(session, user_id, period, None) is True
    usage = session.get(PortraitUsage, (user_id, period))
    session.refresh(usage)
    assert (usage.count, usage.released) == (1, 1)
    # Otro mes empieza de cero.
    assert reserve_portrait(session, user_id, date(2027, 1, 1), 2, NOW) == 1
    # Sin tope (`root`) suma siempre.
    assert [reserve_portrait(session, user_id, date(2027, 2, 1), None, NOW) for _ in range(3)] == [1, 2, 3]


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

    assert provider.calls == []
    assert storage.puts == 0
    assert state(client, character_id)["portrait"] is None
    assert client.get(f"/personajes/{character_id}").json()["portrait"] is None


def test_illustrate_generates_once_and_reuses_the_file(client, session, valid_payload, provider, storage):
    character_id = create(client, valid_payload)

    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "ready", "version": 1, "error_code": None}
    assert (body["quota"]["used"], body["quota"]["remaining"]) == (1, 99)

    portrait = row(session, character_id)
    path = f"portraits/{character_id}/{portrait.prediction_id}.webp"
    assert (portrait.model, portrait.storage_path, list(storage.files)) == ("gemini-3.1-flash-lite-image", path, [path])
    image = client.get(f"/personajes/{character_id}/retrato")
    assert image.status_code == 200 and image.content == storage.files[path]
    assert image.headers["content-type"] == "image/webp" and webp_size(image.content) == (WIDTH, HEIGHT)
    assert "immutable" in image.headers["cache-control"]
    # El busto de la biblioteca sale de la misma lámina, sin guardar otro archivo.
    bust = client.get(f"/personajes/{character_id}/retrato/busto")
    assert bust.status_code == 200 and webp_size(bust.content) == (BUST_SIZE, BUST_SIZE)
    assert "immutable" in bust.headers["cache-control"] and bust.headers["etag"] != image.headers["etag"]
    cached = client.get(f"/personajes/{character_id}/retrato/busto", headers={"If-None-Match": bust.headers["etag"]})
    assert cached.status_code == 304 and list(storage.files) == [path]

    # Doble clic, otra pestaña, recargar, reabrir: la misma generación y el mismo archivo.
    assert illustrate(client, character_id)["portrait"]["status"] == "ready"
    assert state(client, character_id)["portrait"]["status"] == "ready"
    assert client.get(f"/personajes/{character_id}/retrato").content == storage.files[path]
    assert client.get(f"/personajes/{character_id}").json()["portrait"]["status"] == "ready"
    assert client.get("/biblioteca").json()[0]["portrait"] == {"status": "ready", "version": 1, "error_code": None}

    assert len(provider.calls) == 1 and storage.puts == 1
    assert state(client, character_id)["quota"]["used"] == 1


def test_the_graph_builds_the_prompt_from_the_saved_sheet(client, valid_payload, provider, monkeypatch):
    # Con MAI van todas las láminas de referencia; con Gemini, solo la primera (ver más abajo).
    monkeypatch.setattr(settings, "portraits_backend", "mai")
    payload = {
        **valid_payload,
        "gender": "female",
        "look": "Espalda ancha y barba roja trenzada",
        "story": "En secreto, heredera de un clan caído.",
        "chronicle": "Traicionó a su hermano en Ashford.",
        "armor": "chain_mail",
        "weapons": ["battleaxe"],
    }
    illustrate(client, create(client, payload))

    ((prompt, references),) = provider.calls
    # Cada nodo puso lo suyo: quién es, cómo se ve (traducido: la ficha está en español) y qué lleva.
    assert prompt.startswith(
        "A female dwarf fighter. [en] Espalda ancha y barba roja trenzada. Wearing chain mail, carrying a battleaxe."
    )
    assert prompt.endswith(f"{COMPOSITION} {STYLE} {REFERENCE_GUIDE}")
    # Lo privado y lo que el modelo escribiría en la lámina quedan afuera.
    for hidden in ("heredera", "Ashford", "Brunilda"):
        assert hidden not in prompt
    # Las cinco láminas de referencia.
    assert references == 5


def test_without_references_the_style_goes_only_as_text(client, valid_payload, provider, monkeypatch):
    monkeypatch.setattr(settings, "portraits_backend", "mai")
    monkeypatch.setattr(settings, "portrait_references", False)
    illustrate(client, create(client, valid_payload))
    assert provider.calls == [(f"A dwarf fighter. {COMPOSITION} {STYLE}", 0)]


def test_gemini_gets_only_the_lead_reference(client, valid_payload, provider):
    # El fixture deja `portrait_references=True` y el backend en Gemini, con `gemini_references` en su valor por
    # defecto: una lámina, la principal.
    illustrate(client, create(client, valid_payload))
    assert provider.calls == [(f"A dwarf fighter. {COMPOSITION} {STYLE} {REFERENCE_GUIDE}", 1)]


def test_gemini_without_references_goes_text_only(client, valid_payload, provider, monkeypatch):
    monkeypatch.setattr(settings, "gemini_references", 0)
    illustrate(client, create(client, valid_payload))
    assert provider.calls == [(f"A dwarf fighter. {COMPOSITION} {STYLE}", 0)]


def test_old_sheet_without_look_is_illustrated_without_translating(client, valid_payload, provider, monkeypatch):
    def explode(look, locale):
        raise AssertionError("una ficha sin aspecto no se traduce")

    monkeypatch.setattr(graph, "translate_look", explode)
    assert illustrate(client, create(client, valid_payload))["portrait"]["status"] == "ready"
    assert provider.prompts == [f"A dwarf fighter. {COMPOSITION} {STYLE} {REFERENCE_GUIDE}"]


def test_saved_portrait_skips_translation_and_follows_sheet_edits(client, valid_payload, provider, monkeypatch):
    def explode(look, locale):
        raise AssertionError("con portrait no se traduce el aspecto")

    monkeypatch.setattr(graph, "translate_look", explode)
    payload = {
        **valid_payload,
        "gender": "female",
        "look": "Espalda ancha y barba roja trenzada",
        "portrait": "A {gender} {species} {class} with a braided red beard",
    }
    # El usuario cambió la clase y la especie después de crearla: el prompt usa lo guardado ahora.
    payload = {**payload, "species": "elf", "cls": "wizard"}
    illustrate(client, create(client, payload))

    (prompt,) = provider.prompts
    assert prompt.startswith("A female elf wizard with a braided red beard.")
    assert "Espalda" not in prompt


def test_forge_items_are_named_in_english(client, session, valid_payload, provider):
    """`read_sheet` resuelve en la base los objetos de la Forja que la ficha nombra por id."""
    seed_catalog(session)
    illustrate(client, create(client, {**valid_payload, "weapons": [{"forge": GREATSWORD}]}))
    assert "Carrying a greatsword." in provider.prompts[0]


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
    assert len(provider.calls) == 1
    assert state(client, second)["portrait"] is None
    assert state(client, second)["quota"]["remaining"] == 0

    monkeypatch.setattr(settings, "monthly_portraits", 2)
    assert illustrate(client, second)["portrait"]["status"] == "ready"


def test_missing_provider_or_storage_is_503_without_reserving(client, valid_payload, storage):
    from app import app

    character_id = create(client, valid_payload)
    app.dependency_overrides[get_provider] = lambda: None
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 503
    # Consultar el estado sigue andando sin proveedor.
    assert state(client, character_id)["portrait"] is None

    app.dependency_overrides[get_provider] = FakeProvider
    storage.configured = False
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 503
    assert state(client, character_id)["quota"]["used"] == 0


def test_provider_needs_endpoint_key_and_deployment(monkeypatch):
    from pydantic import SecretStr

    monkeypatch.setattr(settings, "portraits_backend", "mai")
    monkeypatch.setattr(settings, "mai_endpoint", "https://studio.services.ai.azure.com")
    monkeypatch.setattr(settings, "mai_api_key", SecretStr("key"))
    monkeypatch.setattr(settings, "mai_deployment", None)
    assert get_provider() is None
    monkeypatch.setattr(settings, "mai_deployment", "portraits-flash")
    assert isinstance(get_provider(), MaiProvider)
    monkeypatch.setattr(settings, "portraits_backend", "mock")
    assert isinstance(get_provider(), MockProvider)


def test_gemini_provider_needs_its_key(monkeypatch):
    from pydantic import SecretStr

    monkeypatch.setattr(settings, "gemini_api_key", None)
    assert get_provider() is None
    monkeypatch.setattr(settings, "gemini_api_key", SecretStr("key"))
    assert isinstance(get_provider(), GeminiProvider)


def test_only_the_owner_can_illustrate_or_see_it(client, valid_payload, provider, login_as, current_user):
    owner = current_user["user"].id
    character_id = create(client, valid_payload)
    login_as()
    for response in (
        client.post(f"/personajes/{character_id}/retrato"),
        client.get(f"/personajes/{character_id}/retrato/estado"),
        client.get(f"/personajes/{character_id}/retrato"),
        client.get(f"/personajes/{character_id}/retrato/busto"),
    ):
        assert response.status_code == 404
    assert provider.calls == []

    login_as(owner)
    illustrate(client, character_id)
    login_as()
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 404
    assert client.get(f"/personajes/{character_id}/retrato/busto").status_code == 404
    assert client.get(f"/personajes/{uuid.uuid4()}/retrato").status_code == 404


# --- Fallas y recuperación ----------------------------------------------------------------------------------------


def test_rejected_content_releases_once_and_allows_retry(client, session, valid_payload, provider, storage):
    provider.fails_with = "content_rejected"
    character_id = create(client, valid_payload)

    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "content_rejected"}
    assert body["quota"]["used"] == 0
    # Volver a preguntar no devuelve cupo otra vez.
    assert state(client, character_id)["quota"]["used"] == 0
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 404

    provider.fails_with = None
    body = illustrate(client, character_id)
    assert body["portrait"] == {"status": "ready", "version": 2, "error_code": None}
    assert body["quota"]["used"] == 1
    assert len(provider.calls) == 2 and list(storage.files) == [row(session, character_id).storage_path]


def test_refunds_stop_at_the_monthly_cap_only_for_user_failures(client, session, valid_payload, provider, monkeypatch):
    """Un aspecto que dispara el filtro lo escribe el usuario: pasado el tope, la falla se cobra. Proveedor caído, no."""
    monkeypatch.setattr(settings, "monthly_portrait_refunds", 1)
    character_id = create(client, valid_payload)

    provider.fails_with = "content_rejected"
    assert illustrate(client, character_id)["quota"]["used"] == 0
    assert illustrate(client, character_id)["quota"]["used"] == 1
    provider.fails_with = "provider_busy"
    assert illustrate(client, character_id)["quota"]["used"] == 1
    assert row(session, character_id).error_code == "provider_busy"


def test_unreadable_output_fails_as_generation_failed(client, valid_payload, provider):
    provider.image = b"\x89PNG\r\n\x1a\n roto"
    body = illustrate(client, create(client, valid_payload))
    assert body["portrait"]["error_code"] == "generation_failed" and body["quota"]["used"] == 0


def test_storage_is_retried_then_given_up(client, valid_payload, provider, storage):
    storage.failing_puts = 2
    assert illustrate(client, create(client, valid_payload))["portrait"]["status"] == "ready"
    assert storage.puts == 3

    storage.failing_puts = 99
    body = illustrate(client, create(client, valid_payload))
    assert body["portrait"]["error_code"] == "storage_failed" and body["quota"]["used"] == 1
    assert len(provider.calls) == 2


def age(session: Session, character_id: str, by: timedelta) -> None:
    """Hace de cuenta que la generación empezó hace `by`."""
    session.execute(
        update(CharacterPortrait)
        .where(col(CharacterPortrait.character_id) == uuid.UUID(character_id))
        .values(started_at=utc_now() - by)
    )
    session.commit()


def start_by_hand(session: Session, character_id: str, *, processing: bool) -> None:
    """Reclama y reserva como `start`, y deja la fila como si el pedido hubiera muerto ahí."""
    character = session.get(Character, uuid.UUID(character_id))
    sheet = service.Sheet(character.id, character.owner_id, character.payload, Locale.es)
    now = utc_now()
    assert service.claim(session, sheet, now) == 1
    assert reserve_portrait(session, sheet.owner_id, portrait_period(now), 100, now) == 1
    session.commit()
    if processing:
        assert service.mark_processing(session, character.id, 1, "gen-1")


def test_reservation_that_never_started_is_released_after_a_while(client, session, valid_payload, provider):
    character_id = create(client, valid_payload)
    start_by_hand(session, character_id, processing=False)

    # Recién reservado: sigue en curso, y pedirlo de nuevo no genera otro.
    assert illustrate(client, character_id)["portrait"]["status"] == "pending"
    assert state(client, character_id)["quota"]["used"] == 1

    age(session, character_id, service.ORPHAN_AFTER + timedelta(seconds=1))
    body = state(client, character_id)
    assert body["portrait"] == {"status": "failed", "version": 1, "error_code": "start_timeout"}
    assert body["quota"]["used"] == 0
    assert provider.calls == []


def test_generation_in_progress_is_left_alone_until_it_is_stuck(client, session, valid_payload, provider):
    """El pedido que dibuja sigue vivo: otro clic o una consulta no lo tocan. Si murió, pasado el tope se libera."""
    character_id = create(client, valid_payload)
    start_by_hand(session, character_id, processing=True)

    assert illustrate(client, character_id)["portrait"]["status"] == "processing"
    age(session, character_id, service.STUCK_AFTER - timedelta(seconds=30))
    assert state(client, character_id)["portrait"]["status"] == "processing"
    assert provider.calls == []

    age(session, character_id, service.STUCK_AFTER + timedelta(seconds=1))
    body = state(client, character_id)
    assert body["portrait"]["error_code"] == "provider_timeout" and body["quota"]["used"] == 0
    # Y se puede pedir de nuevo.
    assert illustrate(client, character_id)["portrait"] == {"status": "ready", "version": 2, "error_code": None}


def test_a_late_finish_after_being_given_up_discards_its_file(session, valid_payload, client, storage):
    character_id = create(client, valid_payload)
    start_by_hand(session, character_id, processing=True)
    assert service.fail(session, uuid.UUID(character_id), 1, "gen-1", "provider_timeout")

    storage.put("portraits/late.webp", b"x", "image/webp")
    service.finish(session, storage, uuid.UUID(character_id), 1, "gen-1", "portraits/late.webp")
    assert storage.deleted == ["portraits/late.webp"]
    assert row(session, character_id).status == "failed"


# --- Compartir y borrar -------------------------------------------------------------------------------------------


def test_shared_link_shows_the_portrait_until_unshared(client, valid_payload, provider, storage):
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
    assert image.status_code == 200 and image.content == next(iter(storage.files.values()))
    assert image.headers["cache-control"] == "private, no-cache"
    cached = client.get(f"/compartidos/{token}/retrato", headers={"If-None-Match": image.headers["etag"]})
    assert cached.status_code == 304 and cached.content == b""
    # Quien abre el link ve el retrato, pero no puede generarlo ni preguntar por él.
    assert client.post(f"/personajes/{character_id}/retrato").status_code == 401
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 401
    assert len(provider.calls) == 1


def test_unsharing_hides_the_portrait_from_the_link(client, valid_payload):
    character_id = create(client, valid_payload)
    token = client.post(f"/personajes/{character_id}/compartir").json()["share_token"]
    illustrate(client, character_id)
    assert client.get(f"/compartidos/{token}/retrato").status_code == 200

    client.delete(f"/personajes/{character_id}/compartir")
    assert client.get(f"/compartidos/{token}/retrato").status_code == 404
    # El dueño lo sigue viendo.
    assert client.get(f"/personajes/{character_id}/retrato").status_code == 200


def test_shared_link_hides_a_portrait_in_progress(client, session, valid_payload):
    character_id = create(client, valid_payload)
    token = client.post(f"/personajes/{character_id}/compartir").json()["share_token"]
    start_by_hand(session, character_id, processing=True)
    assert client.get(f"/compartidos/{token}").json()["portrait"] is None
    assert client.get(f"/compartidos/{token}/retrato").status_code == 404


def test_deleting_the_character_deletes_the_file(client, session, valid_payload, storage):
    character_id = create(client, valid_payload)
    illustrate(client, character_id)
    path = row(session, character_id).storage_path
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
    """Ocho pedidos a la vez para el mismo personaje: una reserva, una llamada al proveedor, un archivo."""
    user_id, character_id = saved_character
    # Que el primero todavía esté dibujando cuando llegan los otros.
    provider.delay = 0.3

    def request():
        with Session(engine) as session:
            service.start(session, session.get(Character, character_id), provider, storage)

    run_together(8, request)

    with Session(engine) as check:
        portrait = check.get(CharacterPortrait, character_id)
        assert (portrait.status, portrait.attempt) == ("ready", 1)
        assert portraits_used(check, user_id, portrait_period(utc_now())) == 1
    assert len(provider.calls) == 1
    assert list(storage.files) == [portrait.storage_path]


def test_simultaneous_failures_release_the_reservation_once(engine, saved_character):
    user_id, character_id = saved_character
    with Session(engine) as session:
        character = session.get(Character, character_id)
        sheet = service.Sheet(character.id, user_id, character.payload, Locale.es)
        now = utc_now()
        service.claim(session, sheet, now)
        reserve_portrait(session, user_id, portrait_period(now), 100, now)
        session.commit()
        service.mark_processing(session, character_id, 1, "gen-1")
        session.execute(
            update(CharacterPortrait)
            .where(col(CharacterPortrait.character_id) == character_id)
            .values(started_at=utc_now() - service.STUCK_AFTER - timedelta(seconds=1))
        )
        session.commit()

    def ask():
        with Session(engine) as session:
            service.reconcile(session, character_id)

    run_together(8, ask)

    with Session(engine) as check:
        portrait = check.get(CharacterPortrait, character_id)
        assert (portrait.status, portrait.refunded, portrait.error_code) == ("failed", True, "provider_timeout")
        usage = check.get(PortraitUsage, (user_id, portrait_period(utc_now())))
        # Falla del servicio: se devolvió sin gastar el tope de devoluciones.
        assert (usage.count, usage.released) == (0, 0)
