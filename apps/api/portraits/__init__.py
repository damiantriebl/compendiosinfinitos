"""Retratos de personajes: una imagen por personaje guardado, generada con Replicate a pedido de su dueño.

- `style.py`: el modelo, sus parámetros y la dirección de arte. Es lo único que cambia si se entrena un LoRA.
- `prompt.py`: arma el prompt en inglés a partir de la ficha guardada.
- `provider.py` y `storage.py`: Replicate y Vercel Blob, con sus reemplazos para desarrollo y tests.
- `service.py`: el estado de cada generación (`character_portraits`) y el cupo mensual (`quota.py`).
"""
