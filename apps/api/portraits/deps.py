"""El proveedor de imágenes y el almacenamiento, como dependencias de FastAPI.

Los tests los reemplazan con `app.dependency_overrides`, igual que la sesión y el usuario (`tests/conftest.py`).
"""

from functools import cache
from typing import Annotated

from fastapi import Depends

from settings import settings

from .provider import GeminiProvider, MaiProvider, MockProvider, PortraitProvider
from .storage import BlobStorage, LocalStorage, PortraitStorage
from .style import MAI_MODEL, MAX_REFERENCES


@cache
def _gemini(api_key: str, model: str) -> GeminiProvider:
    # Uno por proceso: reutiliza las conexiones entre pedidos.
    return GeminiProvider(api_key, model)


@cache
def _mai(endpoint: str, api_key: str, deployment: str) -> MaiProvider:
    return MaiProvider(endpoint, api_key, deployment)


def get_provider() -> PortraitProvider | None:
    """`None` si faltan las claves del backend elegido: las rutas responden 503 antes de reservar cupo."""
    if settings.portraits_backend == "mock":
        return MockProvider()
    if settings.portraits_backend == "gemini":
        if settings.gemini_api_key is None:
            return None
        return _gemini(settings.gemini_api_key.get_secret_value(), settings.gemini_image_model)
    if not (settings.mai_endpoint and settings.mai_api_key and settings.mai_deployment):
        return None
    return _mai(settings.mai_endpoint, settings.mai_api_key.get_secret_value(), settings.mai_deployment)


def model_name() -> str:
    """El modelo que queda anotado en cada retrato."""
    if settings.portraits_backend == "gemini":
        return settings.gemini_image_model
    if settings.portraits_backend == "mai":
        return MAI_MODEL
    return "mock"


def reference_count() -> int:
    """Cuántas láminas de referencia acompañan al prompt: hasta cinco con MAI, `gemini_references` con Gemini y
    ninguna con `mock` o con `PORTRAIT_REFERENCES` apagado."""
    if not settings.portrait_references:
        return 0
    if settings.portraits_backend == "gemini":
        return settings.gemini_references
    if settings.portraits_backend == "mai":
        return MAX_REFERENCES
    return 0


def get_storage() -> PortraitStorage:
    if settings.portrait_storage_dir is not None:
        return LocalStorage(settings.portrait_storage_dir)
    return BlobStorage()


ProviderDep = Annotated[PortraitProvider | None, Depends(get_provider)]
StorageDep = Annotated[PortraitStorage, Depends(get_storage)]
