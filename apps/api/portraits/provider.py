"""El proveedor de imágenes: Replicate, y un reemplazo que no gasta saldo.

Una generación son tres pasos separados, porque cada uno puede cortarse por su lado: `create` devuelve el id
enseguida (se guarda antes de esperar), `get` consulta ese trabajo las veces que haga falta y `download` baja la
salida. Así un timeout se recupera consultando el mismo id, sin pedir otra imagen.
"""

import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

import httpx

from .style import MODEL, MODEL_INPUT

API_URL = "https://api.replicate.com/v1"
# Tope de vida del trabajo en Replicate: si nadie lo consulta, no queda corriendo.
CANCEL_AFTER = "5m"
REQUEST_TIMEOUT = httpx.Timeout(20, connect=5)
# Un retrato pesa 100-300 KB. Más que esto no es una imagen nuestra.
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MOCK_IMAGE = Path(__file__).resolve().parent / "assets" / "mock-portrait.webp"


class ProviderError(Exception):
    """Replicate no respondió o respondió mal. Puede ser pasajero: lo decide quien llama, por el tiempo que pasó."""


@dataclass(frozen=True)
class Prediction:
    id: str
    # `starting`, `processing`, `succeeded`, `failed` o `canceled`.
    status: str
    output_url: str | None = None
    error: str | None = None

    @property
    def finished(self) -> bool:
        return self.status in ("succeeded", "failed", "canceled")


class PortraitProvider(Protocol):
    def create(self, prompt: str) -> Prediction: ...

    def get(self, prediction_id: str) -> Prediction: ...

    def download(self, url: str) -> bytes: ...


def _first_url(output: Any) -> str | None:
    """`flux-schnell` devuelve una lista de URLs (una por `num_outputs`); otros modelos, una sola."""
    if isinstance(output, list):
        output = output[0] if output else None
    return output if isinstance(output, str) and output else None


def _prediction(data: Any) -> Prediction:
    if not isinstance(data, dict) or not isinstance(data.get("id"), str):
        raise ProviderError("Replicate respondió sin id de predicción.")
    error = data.get("error")
    return Prediction(
        id=data["id"],
        status=str(data.get("status") or "starting"),
        output_url=_first_url(data.get("output")),
        error=str(error) if error else None,
    )


def is_webp(body: bytes) -> bool:
    return len(body) > 12 and body[:4] == b"RIFF" and body[8:12] == b"WEBP"


class ReplicateProvider:
    def __init__(self, token: str, *, client: httpx.Client | None = None) -> None:
        # `pydantic-settings` no exporta el `.env` a os.environ: el token se pasa explícito.
        self._headers = {"Authorization": f"Bearer {token}"}
        self._client = client or httpx.Client(timeout=REQUEST_TIMEOUT, follow_redirects=True)

    def _json(self, method: str, url: str, *, headers: dict[str, str] | None = None, **kwargs: Any) -> Any:
        try:
            response = self._client.request(method, url, headers={**self._headers, **(headers or {})}, **kwargs)
            response.raise_for_status()
            return response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise ProviderError(f"Replicate: {error}") from error

    def create(self, prompt: str) -> Prediction:
        # Sin `Prefer: wait`: la respuesta llega enseguida con el id, que es lo que hay que guardar primero.
        return _prediction(
            self._json(
                "POST",
                f"{API_URL}/models/{MODEL}/predictions",
                json={"input": {"prompt": prompt, **MODEL_INPUT}},
                headers={"Cancel-After": CANCEL_AFTER},
            )
        )

    def get(self, prediction_id: str) -> Prediction:
        return _prediction(self._json("GET", f"{API_URL}/predictions/{prediction_id}"))

    def download(self, url: str) -> bytes:
        # La salida es una URL firmada de corta vida: se baja sin el token.
        try:
            response = self._client.get(url)
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise ProviderError(f"No se pudo bajar la imagen: {error}") from error
        body = response.content
        if not is_webp(body) or len(body) > MAX_IMAGE_BYTES:
            raise ProviderError("La salida de Replicate no es una imagen WebP válida.")
        return body


class MockProvider:
    """No llama a nadie: todo trabajo termina bien y devuelve la misma lámina de muestra.

    No guarda nada en memoria: cualquier id que empiece con `mock-` está terminado. Así funciona igual aunque el
    proceso se reinicie entre el pedido y la consulta.
    """

    def create(self, prompt: str) -> Prediction:
        # El id sale del prompt: el mismo personaje da el mismo id, como ayuda para leer los logs.
        return self.get(f"mock-{hashlib.sha256(prompt.encode()).hexdigest()[:16]}")

    def get(self, prediction_id: str) -> Prediction:
        return Prediction(id=prediction_id, status="succeeded", output_url="mock://portrait")

    def download(self, url: str) -> bytes:
        return MOCK_IMAGE.read_bytes()
