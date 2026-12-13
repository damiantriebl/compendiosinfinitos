"""Retratos de personajes: una imagen por personaje guardado, generada con MAI-Image-2.7-Flash (Microsoft Foundry) a
pedido de su dueño.

- `style.py`: el modelo, el tamaño, la dirección de arte y las láminas de referencia.
- `graph.py`: el grafo de nodos (LangGraph) que va de la ficha guardada a la imagen guardada.
- `prompt.py`: las piezas del prompt en inglés, una por aspecto de la planilla.
- `provider.py`, `image.py` y `storage.py`: MAI, el paso a WebP y Vercel Blob, con reemplazos para desarrollo y tests.
- `service.py`: el estado de cada generación (`character_portraits`) y el cupo mensual (`quota.py`).
"""
