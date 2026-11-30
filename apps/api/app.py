"""Servicio de Compendios Infinitos: personajes guardados en Postgres (Neon) y, más adelante, el generador LLM."""

from fastapi import FastAPI

from characters.routes import router as characters_router

app = FastAPI(title="Compendios Infinitos API")
app.include_router(characters_router)


@app.get("/health")
def health():
    return {"status": "ok"}
