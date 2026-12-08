"""El proveedor de imágenes y el almacenamiento, como dependencias de FastAPI.

Los tests los reemplazan con `app.dependency_overrides`, igual que la sesión y el usuario (`tests/conftest.py`).
"""

from functools import cache
from typing import Annotated

from fastapi import Depends

from settings import settings

from .provider import MockProvider, PortraitProvider, ReplicateProvider
from .storage import BlobStorage, LocalStorage, PortraitStorage


@cache
def _replicate(token: str) -> ReplicateProvider:
    # Uno por proceso: reutiliza las conexiones entre pedidos.
    return ReplicateProvider(token)


def get_provider() -> PortraitProvider | None:
    """`None` si falta `REPLICATE_API_TOKEN`: las rutas responden 503 antes de reservar cupo."""
    if settings.portraits_backend == "mock":
        return MockProvider()
    token = settings.replicate_api_token
    return _replicate(token.get_secret_value()) if token is not None else None


def get_storage() -> PortraitStorage:
    if settings.portrait_storage_dir is not None:
        return LocalStorage(settings.portrait_storage_dir)
    return BlobStorage()


ProviderDep = Annotated[PortraitProvider | None, Depends(get_provider)]
StorageDep = Annotated[PortraitStorage, Depends(get_storage)]
