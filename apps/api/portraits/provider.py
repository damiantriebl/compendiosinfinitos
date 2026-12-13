"""Los proveedores de imágenes: Nano Banana en la Gemini API (el de uso), MAI-Image-2.7-Flash en Microsoft Foundry
(queda como alternativa) y un reemplazo que no gasta saldo.

Gemini: `POST {GEMINI_BASE}/{modelo}:generateContent` con las láminas de referencia como partes `inlineData` y el
prompt como última parte. La imagen vuelve en base64 dentro de `candidates[0].content.parts[].inlineData` (JPEG o PNG
según el modelo).

MAI responde la imagen en el mismo pedido (en base64): no hay un trabajo que consultar después. Si el pedido se corta,
esa imagen se pierde; lo que se recupera es la reserva del cupo (ver `service.py`).

- Sin referencias: `POST {endpoint}/mai/v1/images/generations`, JSON con `model`, `prompt`, `width` y `height`.
- Con referencias: `POST {endpoint}/mai/v1/images/edits`, multipart con `model`, `prompt` y un `image` por lámina.
  La documentación no lista `width` ni `height` para este endpoint: se mandan igual, y si la salida llega con otra
  proporción, `image.to_portrait` la encaja en 2:3 sin recortar.
"""

import base64
import binascii
from collections.abc import Sequence
from pathlib import Path
from typing import Any, Protocol

import httpx
from langsmith import get_current_run_tree, traceable

from observability import describe_bytes

from .style import ASPECT_RATIO, HEIGHT, IMAGE_SIZE, WIDTH

# Flash tarda unos segundos; el tope cubre una cola lenta sin pasar el tiempo de la función.
REQUEST_TIMEOUT = httpx.Timeout(120, connect=10)
# Un PNG de un megapíxel pesa 1-2 MB. Más que esto no es un retrato.
MAX_IMAGE_BYTES = 16 * 1024 * 1024
MOCK_IMAGE = Path(__file__).resolve().parent / "assets" / "mock-portrait.webp"
# Palabras con las que Azure explica que el filtro de contenido rechazó el pedido.
CONTENT_FILTER_WORDS = ("content_filter", "content filter", "content_policy", "content policy", "moderation", "safety")


class ProviderError(Exception):
    """La imagen no se pudo generar. `code` es lo que se guarda en `error_code` y ve la web."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


class PortraitProvider(Protocol):
    def render(self, prompt: str, references: Sequence[tuple[str, bytes]]) -> bytes:
        """La imagen generada, en el formato que devuelva el modelo (PNG en MAI, JPEG o PNG en Gemini). Tira `ProviderError`."""
        ...


def mime_type(body: bytes) -> str | None:
    """`image/png`, `image/jpeg` o `image/webp`, por su firma. `None` si no es ninguna."""
    if body.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if body.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if body[:4] == b"RIFF" and body[8:12] == b"WEBP":
        return "image/webp"
    return None


def is_image(body: bytes) -> bool:
    """PNG, JPEG o WebP, por su firma."""
    return mime_type(body) is not None


def traced_render_inputs(inputs: dict) -> dict:
    """En la traza: el prompt y los nombres de las láminas, sin sus bytes ni el proveedor (`self`)."""
    return {"prompt": inputs.get("prompt"), "references": [name for name, _ in inputs.get("references") or ()]}


def traced_image(body: bytes) -> dict:
    """En la traza, la imagen como su tipo y su tamaño."""
    return {"mime_type": mime_type(body), "image": describe_bytes(body)}


def annotate_run(provider: str, model: str, usage: dict[str, Any] | None = None) -> None:
    """Le dice a LangSmith qué modelo es (para el costo) y cuántos tokens gastó. Sin traza en curso, no hace nada."""
    run = get_current_run_tree()
    if run is None:
        return
    run.set(metadata={"ls_provider": provider, "ls_model_name": model})
    if usage:
        run.set(usage_metadata=usage)


def failure_code(response: httpx.Response) -> str:
    """Qué salió mal, según lo que respondió Foundry."""
    if response.status_code == 429:
        return "provider_busy"
    text = response.text.lower()
    if response.status_code == 400 and any(word in text for word in CONTENT_FILTER_WORDS):
        return "content_rejected"
    return "provider_error"


def first_image(data: Any) -> bytes:
    """`{"data": [{"b64_json": "..."}]}` → los bytes de la primera imagen."""
    items = data.get("data") if isinstance(data, dict) else None
    encoded = next((item.get("b64_json") for item in items or [] if isinstance(item, dict) and item.get("b64_json")), None)
    if not isinstance(encoded, str):
        raise ProviderError("generation_failed", "MAI respondió sin imagen.")
    try:
        body = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ProviderError("generation_failed", "La imagen de MAI no es base64 válido.") from error
    if not is_image(body) or len(body) > MAX_IMAGE_BYTES:
        raise ProviderError("generation_failed", "La salida de MAI no es una imagen válida.")
    return body


class MaiProvider:
    def __init__(self, endpoint: str, api_key: str, deployment: str, *, client: httpx.Client | None = None) -> None:
        # `pydantic-settings` no exporta el `.env` a os.environ: todo llega explícito.
        self._base = endpoint.rstrip("/") + "/mai/v1/images"
        self._headers = {"api-key": api_key}
        self._deployment = deployment
        self._client = client or httpx.Client(timeout=REQUEST_TIMEOUT)

    @traceable(run_type="llm", name="mai_image", process_inputs=traced_render_inputs, process_outputs=traced_image)
    def render(self, prompt: str, references: Sequence[tuple[str, bytes]]) -> bytes:
        # MAI cobra por imagen, no por token: no hay `usage_metadata` que anotar.
        annotate_run("azure", self._deployment)
        size = {"width": WIDTH, "height": HEIGHT}
        try:
            if references:
                files = [("image", (name, body, "image/jpeg")) for name, body in references]
                data = {"model": self._deployment, "prompt": prompt, **{key: str(value) for key, value in size.items()}}
                response = self._client.post(f"{self._base}/edits", headers=self._headers, data=data, files=files)
            else:
                body = {"model": self._deployment, "prompt": prompt, **size}
                response = self._client.post(f"{self._base}/generations", headers=self._headers, json=body)
        except httpx.TimeoutException as error:
            raise ProviderError("provider_timeout", f"MAI no respondió a tiempo: {error}") from error
        except httpx.HTTPError as error:
            raise ProviderError("provider_error", f"MAI: {error}") from error
        if response.is_error:
            # El cuerpo del error es de Azure, no del usuario: se puede guardar en el log.
            raise ProviderError(failure_code(response), f"MAI {response.status_code}: {response.text[:500]}")
        try:
            return first_image(response.json())
        except ValueError as error:
            raise ProviderError("generation_failed", "MAI respondió algo que no es JSON.") from error


GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
# Motivos con los que Gemini corta una respuesta o rechaza el prompt por contenido.
GEMINI_BLOCKED = {"SAFETY", "IMAGE_SAFETY", "PROHIBITED_CONTENT", "IMAGE_PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "OTHER"}


def image_tokens(details: Any) -> int:
    """Los tokens de imagen de una lista `[{"modality": "IMAGE", "tokenCount": n}, ...]` de Gemini."""
    if not isinstance(details, list):
        return 0
    return sum(
        int(item.get("tokenCount") or 0) for item in details if isinstance(item, dict) and item.get("modality") == "IMAGE"
    )


def gemini_usage(data: Any) -> dict[str, Any] | None:
    """Los tokens de `usageMetadata`, con la forma de LangSmith. El razonamiento se cobra como salida: se suma ahí y
    se detalla aparte. Los tokens de imagen también van aparte: la salida de imagen cuesta 20 veces la de texto, y
    LangSmith solo la cobra a su tarifa si vienen en `output_token_details.image`. None si la respuesta no los trae."""
    usage = data.get("usageMetadata") if isinstance(data, dict) else None
    if not isinstance(usage, dict):
        return None
    prompt_tokens = int(usage.get("promptTokenCount") or 0)
    reasoning = int(usage.get("thoughtsTokenCount") or 0)
    output = int(usage.get("candidatesTokenCount") or 0) + reasoning
    result: dict[str, Any] = {
        "input_tokens": prompt_tokens,
        "output_tokens": output,
        "total_tokens": int(usage.get("totalTokenCount") or prompt_tokens + output),
    }
    output_details = {"reasoning": reasoning, "image": image_tokens(usage.get("candidatesTokensDetails"))}
    if output_details := {key: value for key, value in output_details.items() if value}:
        result["output_token_details"] = output_details
    if input_images := image_tokens(usage.get("promptTokensDetails")):
        result["input_token_details"] = {"image": input_images}
    return result


def gemini_image(data: Any) -> bytes:
    """La primera imagen de `candidates[0].content.parts[].inlineData`, salteando las partes de razonamiento."""
    if not isinstance(data, dict):
        raise ProviderError("generation_failed", "Gemini respondió algo que no es un objeto.")
    feedback = data.get("promptFeedback") or {}
    if isinstance(feedback, dict) and feedback.get("blockReason"):
        raise ProviderError("content_rejected", f"Gemini rechazó el prompt: {feedback['blockReason']}")
    candidates = data.get("candidates") or []
    candidate = candidates[0] if candidates and isinstance(candidates[0], dict) else {}
    parts = (candidate.get("content") or {}).get("parts") or []
    encoded = next(
        (
            part["inlineData"].get("data")
            for part in parts
            if isinstance(part, dict) and not part.get("thought") and isinstance(part.get("inlineData"), dict)
        ),
        None,
    )
    if not isinstance(encoded, str):
        reason = candidate.get("finishReason")
        if reason in GEMINI_BLOCKED:
            raise ProviderError("content_rejected", f"Gemini cortó la imagen: {reason}")
        raise ProviderError("generation_failed", f"Gemini respondió sin imagen ({reason or 'sin motivo'}).")
    try:
        body = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ProviderError("generation_failed", "La imagen de Gemini no es base64 válido.") from error
    if not is_image(body) or len(body) > MAX_IMAGE_BYTES:
        raise ProviderError("generation_failed", "La salida de Gemini no es una imagen válida.")
    return body


class GeminiProvider:
    """Nano Banana (Gemini API) en su versión barata: 1K y con el razonamiento al mínimo.

    Las referencias (cuántas, lo decide `deps.reference_count`; por defecto una) van antes del texto, como partes
    `inlineData`. Cada una se paga como tokens de entrada. Sin referencias, el pedido es solo texto.
    """

    def __init__(self, api_key: str, model: str, *, client: httpx.Client | None = None) -> None:
        self._model = model
        self._url = f"{GEMINI_BASE}/{model}:generateContent"
        self._headers = {"x-goog-api-key": api_key}
        self._client = client or httpx.Client(timeout=REQUEST_TIMEOUT)

    @traceable(run_type="llm", name="gemini_image", process_inputs=traced_render_inputs, process_outputs=traced_image)
    def render(self, prompt: str, references: Sequence[tuple[str, bytes]]) -> bytes:
        annotate_run("google_genai", self._model)
        parts: list[dict[str, Any]] = []
        for name, image in references:
            kind = mime_type(image)
            if kind is None:
                # Una lámina rota es un error de despliegue, no del usuario: que se vea en el log.
                raise ProviderError("provider_error", f"La lámina de referencia {name} no es PNG, JPEG ni WebP.")
            parts.append({"inlineData": {"mimeType": kind, "data": base64.b64encode(image).decode()}})
        parts.append({"text": prompt})
        body = {
            "contents": [{"parts": parts}],
            "generationConfig": {
                "responseModalities": ["IMAGE"],
                # 2:3 como la lámina; 1K es el tamaño más chico (y barato) que ofrece la familia.
                "imageConfig": {"aspectRatio": ASPECT_RATIO, "imageSize": IMAGE_SIZE},
                # El razonamiento no se puede apagar y se cobra: el mínimo.
                "thinkingConfig": {"thinkingLevel": "MINIMAL"},
            },
        }
        try:
            response = self._client.post(self._url, headers=self._headers, json=body)
        except httpx.TimeoutException as error:
            raise ProviderError("provider_timeout", f"Gemini no respondió a tiempo: {error}") from error
        except httpx.HTTPError as error:
            raise ProviderError("provider_error", f"Gemini: {error}") from error
        if response.is_error:
            raise ProviderError(failure_code(response), f"Gemini {response.status_code}: {response.text[:500]}")
        try:
            data = response.json()
        except ValueError as error:
            raise ProviderError("generation_failed", "Gemini respondió algo que no es JSON.") from error
        # Antes de buscar la imagen: un rechazo por contenido también gasta tokens.
        annotate_run("google_genai", self._model, gemini_usage(data))
        return gemini_image(data)


class MockProvider:
    """No llama a nadie: siempre devuelve la misma lámina de muestra."""

    def render(self, prompt: str, references: Sequence[tuple[str, bytes]]) -> bytes:
        return MOCK_IMAGE.read_bytes()
