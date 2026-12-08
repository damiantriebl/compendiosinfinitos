"""
Modelo de chat de los agentes (OpenAI, Responses API). El id, el esfuerzo y el tope salen de `settings`.

- Nada de `temperature`, `top_p` ni `seed`: gpt-6-luna no los documenta.
- Bug reportado: en algunos pedidos con salida estructurada llega un mensaje extra con `phase: "commentary"`.
  LangChain concatena todos los bloques de texto antes de parsear el JSON, así que se saca acá, antes del parseo.
  Se saca en los dos caminos: sin streaming (`_agenerate`) y con streaming (`_astream`).
"""

from collections.abc import AsyncIterator

from langchain_core.exceptions import ModelAPIError, ModelConnectionError, ModelRateLimitError, ModelTimeoutError
from langchain_core.outputs import ChatGenerationChunk, ChatResult
from langchain_openai import ChatOpenAI

from settings import settings

# Lo único que vale reintentar: errores pasajeros del proveedor.
TRANSIENT_ERRORS = (ModelRateLimitError, ModelAPIError, ModelConnectionError, ModelTimeoutError)


def drop_commentary(result: ChatResult) -> ChatResult:
    """Saca de cada respuesta los bloques marcados como comentario del modelo."""
    for generation in result.generations:
        content = generation.message.content
        if isinstance(content, list):
            generation.message.content = [
                block for block in content if not (isinstance(block, dict) and block.get("phase") == "commentary")
            ]
    return result


class FinalAnswerChatOpenAI(ChatOpenAI):
    def _generate(self, *args, **kwargs) -> ChatResult:
        return drop_commentary(super()._generate(*args, **kwargs))

    async def _agenerate(self, *args, **kwargs) -> ChatResult:
        return drop_commentary(await super()._agenerate(*args, **kwargs))

    async def _astream(self, *args, **kwargs) -> AsyncIterator[ChatGenerationChunk]:
        """Con streaming, LangChain llama a esto en vez de `_agenerate`. La fase llega solo en el primer bloque de
        cada ítem, así que se anotan sus `index` y se sacan también los deltas que vienen después."""
        commentary: set[int] = set()
        async for chunk in super()._astream(*args, **kwargs):
            content = chunk.message.content
            if isinstance(content, list):
                kept = []
                for block in content:
                    if isinstance(block, dict):
                        if block.get("phase") == "commentary":
                            commentary.add(block.get("index"))
                            continue
                        if "index" in block and block["index"] in commentary:
                            continue
                    kept.append(block)
                chunk.message.content = kept
            yield chunk


def build_chat_model(*, max_tokens: int | None = None, timeout: float = 40) -> ChatOpenAI:
    """`max_tokens` y `timeout` se achican para los pedidos cortos (traducir el aspecto de un retrato)."""
    options: dict = {}
    if settings.openai_api_key is not None:
        # `pydantic-settings` no exporta el `.env` a os.environ: se pasa explícita.
        options["api_key"] = settings.openai_api_key
    return FinalAnswerChatOpenAI(
        model=settings.llm_model,
        use_responses_api=True,
        output_version="responses/v1",
        reasoning={"effort": settings.llm_effort},
        max_tokens=max_tokens or settings.llm_max_tokens,
        timeout=timeout,
        # Los reintentos los hace `ModelRetryMiddleware`; dos capas multiplicarían los pedidos.
        max_retries=0,
        **options,
    )
