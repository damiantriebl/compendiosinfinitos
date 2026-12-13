"""El embedder compartido: convierte textos en vectores. Lo usan los personajes (`characters/embeddings.py`) y los
conjuros del SRD.

No importa ningún módulo de modelos: `characters.models` importa `EMBEDDING_DIMENSIONS` de acá y, si no, habría un ciclo.
"""

import hashlib
from functools import lru_cache
from typing import Annotated, Any, Protocol

import tiktoken
from fastapi import Depends
from langchain_openai import OpenAIEmbeddings
from langsmith import get_current_run_tree, traceable

from settings import settings

# Dimensiones de cada vector. Fijas: cambiarlas pide una migración (las columnas son `vector(1536)`).
# `text-embedding-3-small` da 1536; un modelo más grande se pide con `dimensions=1536`.
EMBEDDING_DIMENSIONS = 1536


def content_hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


class Embedder(Protocol):
    """Lo que convierte textos en vectores. En producción, `OpenAIEmbedder`; en los tests, uno falso."""

    model: str

    def embed(self, texts: list[str]) -> list[list[float]]: ...


class OpenAIEmbedder:
    def __init__(self, model: str, api_key: Any) -> None:
        self.model = model
        # `pydantic-settings` no exporta el `.env` a os.environ: la clave se pasa explícita (como en `agents/models.py`).
        self._client = OpenAIEmbeddings(
            model=model, dimensions=EMBEDDING_DIMENSIONS, api_key=api_key, request_timeout=20, max_retries=2
        )

    # En la traza, los textos (es lo que se paga) y la cantidad de vectores, no los vectores.
    @traceable(
        run_type="embedding",
        name="embeddings",
        process_inputs=lambda inputs: {"texts": inputs.get("texts")},
        process_outputs=lambda vectors: {"count": len(vectors), "dimensions": EMBEDDING_DIMENSIONS},
    )
    def embed(self, texts: list[str]) -> list[list[float]]:
        run = get_current_run_tree()
        if run is not None:
            # `embed_documents` no devuelve el uso: se cuentan los tokens con el mismo tokenizador con el que OpenAI
            # cobra, para que LangSmith calcule el costo.
            tokens = sum(len(encoding_for(self.model).encode(text)) for text in texts)
            run.set(
                metadata={"ls_provider": "openai", "ls_model_name": self.model},
                usage_metadata={"input_tokens": tokens, "output_tokens": 0, "total_tokens": tokens},
            )
        return self._client.embed_documents(texts)


@lru_cache
def encoding_for(model: str) -> tiktoken.Encoding:
    """El tokenizador del modelo; `cl100k_base` (el de los `text-embedding-3`) si `tiktoken` no lo conoce."""
    try:
        return tiktoken.encoding_for_model(model)
    except KeyError:
        return tiktoken.get_encoding("cl100k_base")


@lru_cache
def get_embedder() -> Embedder | None:
    """None sin `OPENAI_API_KEY`: guardar anda igual, sin vector."""
    if settings.openai_api_key is None:
        return None
    return OpenAIEmbedder(settings.embedding_model, settings.openai_api_key)


EmbedderDep = Annotated[Embedder | None, Depends(get_embedder)]
