"""Dónde quedan las imágenes: Vercel Blob (store privado) o una carpeta local para desarrollo y tests.

El store es privado y los bytes salen solo por la API: así dejar de compartir un personaje corta el acceso a su
retrato, cosa que una URL pública no permite.
"""

import os
from pathlib import Path
from typing import Protocol

from vercel.blob import BlobError, BlobNotFoundError
from vercel.blob.sync import delete_blob, get_blob, put_blob

from settings import API_DIR, settings


class StorageError(Exception):
    """No se pudo guardar o leer la imagen."""


class PortraitStorage(Protocol):
    # Si está configurado. Se revisa antes de reservar cupo: sin dónde guardar, no se genera.
    configured: bool

    def put(self, path: str, body: bytes, content_type: str) -> None: ...

    def get(self, path: str) -> bytes | None: ...

    def delete(self, path: str) -> None: ...


class LocalStorage:
    """Archivos bajo una carpeta. En Vercel no sirve: el disco de una función no persiste."""

    configured = True

    def __init__(self, root: Path) -> None:
        self._root = root if root.is_absolute() else API_DIR / root

    def _file(self, path: str) -> Path:
        file = (self._root / path).resolve()
        if not file.is_relative_to(self._root.resolve()):
            raise StorageError(f"Ruta fuera del almacenamiento: {path}")
        return file

    def put(self, path: str, body: bytes, content_type: str) -> None:
        file = self._file(path)
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(body)

    def get(self, path: str) -> bytes | None:
        file = self._file(path)
        return file.read_bytes() if file.is_file() else None

    def delete(self, path: str) -> None:
        self._file(path).unlink(missing_ok=True)


class BlobStorage:
    """Vercel Blob con `access="private"`. El SDK toma las credenciales del entorno: en Vercel, OIDC con
    `BLOB_STORE_ID`; afuera, `BLOB_READ_WRITE_TOKEN`."""

    def __init__(self) -> None:
        token = settings.blob_read_write_token
        if token is not None:
            # `pydantic-settings` no exporta el `.env` a os.environ, y el SDK solo lee de ahí.
            os.environ.setdefault("BLOB_READ_WRITE_TOKEN", token.get_secret_value())

    @property
    def configured(self) -> bool:
        return bool(os.environ.get("BLOB_READ_WRITE_TOKEN") or os.environ.get("BLOB_STORE_ID"))

    def put(self, path: str, body: bytes, content_type: str) -> None:
        try:
            # `allow_overwrite`: dos pedidos que terminan a la vez escriben los mismos bytes en la misma ruta.
            put_blob(path, body, access="private", content_type=content_type, allow_overwrite=True)
        except BlobError as error:
            raise StorageError(f"Vercel Blob: {error}") from error

    def get(self, path: str) -> bytes | None:
        try:
            return get_blob(path, access="private").body
        except BlobNotFoundError:
            return None
        except BlobError as error:
            raise StorageError(f"Vercel Blob: {error}") from error

    def delete(self, path: str) -> None:
        try:
            delete_blob(path)
        except BlobNotFoundError:
            return
        except BlobError as error:
            raise StorageError(f"Vercel Blob: {error}") from error
