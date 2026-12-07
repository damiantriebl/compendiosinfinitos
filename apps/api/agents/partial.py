"""
Instantáneas de un JSON que el modelo todavía está escribiendo, para mostrarlo en vivo.

Con salida estructurada estricta, el modelo escribe las claves en el orden del esquema. Entonces una clave está
**completa** cuando ya empezó la siguiente, y la última presente es la que se está escribiendo. Esa se muestra solo
si es texto que crece (un nombre, una historia): un id a medio escribir (`"dw"` de `"dwarf"`) o un número cortado
(`1` de `12`) no se muestran nunca.
"""

import json
import math
import time
from collections.abc import Callable, Iterable

from langchain_core.utils.json import parse_partial_json


class PartialJson:
    """Acumula los tokens y devuelve una instantánea nueva cuando vale la pena mostrarla.

    Cada instantánea es el objeto entero hasta ahí, no un delta: si el modelo reintenta, la siguiente pisa a la
    anterior. El texto que crece se manda como mucho cada `interval` segundos; una clave recién completada, enseguida.
    """

    def __init__(
        self, *, live_text: Iterable[str] = (), interval: float = 0.15, clock: Callable[[], float] = time.monotonic
    ):
        self.live_text = frozenset(live_text)
        self.interval = interval
        self.clock = clock
        self.reset()

    def reset(self) -> None:
        """Otra respuesta del modelo (un reintento): se empieza de cero."""
        self._buffer = ""
        self._last: dict | None = None
        self._last_complete: frozenset[str] = frozenset()
        self._last_at = -math.inf

    def feed(self, delta: str) -> dict | None:
        self._buffer += delta
        try:
            parsed, finished = json.loads(self._buffer), True
        except ValueError:
            try:
                parsed, finished = parse_partial_json(self._buffer), False
            except ValueError:
                return None
        if not isinstance(parsed, dict):
            return None

        keys = list(parsed)
        writing = None if finished or not keys else keys[-1]
        complete = frozenset(key for key in keys if key != writing)
        snapshot = {key: parsed[key] for key in keys if key in complete or key in self.live_text}
        if not snapshot or snapshot == self._last:
            return None
        now = self.clock()
        if complete == self._last_complete and now - self._last_at < self.interval:
            return None
        self._last, self._last_complete, self._last_at = snapshot, complete, now
        return snapshot
