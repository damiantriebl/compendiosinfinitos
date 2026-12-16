"""Pasa el aspecto de la ficha (`look`) a inglés, porque el modelo de imágenes entiende bien solo inglés.

Es una llamada corta y solo para fichas que no están en inglés. Si falla o tarda, se usa el texto original: un
retrato con el aspecto a medias es mejor que no tener retrato.
"""

import logging

from langchain_core.messages import BaseMessage

from agents.models import build_chat_model
from characters.models import Locale
from settings import settings

logger = logging.getLogger(__name__)

MAX_INPUT_CHARS = 1200
# El tope incluye el razonamiento del modelo, no solo la respuesta: por eso sobra para 60 palabras.
MAX_OUTPUT_TOKENS = 2000
TIMEOUT_SECONDS = 8

INSTRUCTIONS = (
    "You rewrite a tabletop RPG character's appearance notes as a concise English description for an image "
    "generator. Keep only what can be seen: build, face, skin, hair, eyes, apparent age, clothing, marks and "
    "carried items. Leave out names, backstory, personality and anything not visible. One paragraph, at most 60 "
    "words. Answer with the description only."
)


def _text(message: BaseMessage) -> str:
    """El texto de la respuesta. Con la Responses API el contenido llega en bloques; los de razonamiento no cuentan."""
    content = message.content
    if isinstance(content, str):
        return content
    return "".join(
        str(block.get("text", "")) for block in content if isinstance(block, dict) and block.get("type") == "text"
    )


def translate_look(look: str, locale: Locale) -> str:
    """El aspecto en inglés. Una ficha en inglés, la falta de clave o un error del modelo devuelven el texto como
    llegó."""
    look = look.strip()
    if not look or locale == Locale.en or settings.openai_api_key is None:
        return look
    try:
        model = build_chat_model(max_tokens=MAX_OUTPUT_TOKENS, timeout=TIMEOUT_SECONDS)
        answer = model.invoke(
            [("system", INSTRUCTIONS), ("human", look[:MAX_INPUT_CHARS])], config={"run_name": "look_translation"}
        )
        translated = " ".join(_text(answer).split())
    except Exception:
        # Sin clave, sin red, un rechazo: nada de eso tiene que impedir el retrato.
        logger.warning("No se pudo traducir el aspecto: se usa el original", exc_info=True)
        return look
    return translated or look
