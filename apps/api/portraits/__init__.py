"""Retratos de personajes: una imagen por personaje guardado, generada a pedido de su dueño con Nano Banana en la Gemini
API (por defecto) o MAI-Image-2.7-Flash en Microsoft Foundry (`PORTRAITS_BACKEND`).

- `style.py`: el modelo, el tamaño, la dirección de arte y las láminas de referencia.
- `graph.py`: el grafo de nodos (LangGraph) que va de la ficha guardada a la imagen guardada.
- `prompt.py`: las piezas del prompt en inglés, una por aspecto de la planilla.
- `provider.py`, `image.py` y `storage.py`: Gemini y MAI, el paso a WebP y Vercel Blob, con reemplazos para desarrollo
  y tests.
- `service.py`: el estado de cada generación (`character_portraits`) y el cupo mensual (`quota.py`).
"""
