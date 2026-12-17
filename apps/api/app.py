"""Servicio de Compendios Infinitos: personajes guardados en Postgres (Neon) y el generador LLM."""

from fastapi import FastAPI

from accounts.routes import router as accounts_router
from agents.routes import router as generation_router
from catalog.bestiary import bestiary_router
from catalog.routes import feats_router, forge_router, herbs_router, shared_spells_router, spells_router
from characters.routes import router as characters_router
from library.routes import router as library_router
from portraits.routes import router as portraits_router
from portraits.routes import shared_router as shared_portraits_router
from settings import settings

app = FastAPI(title="Compendios Infinitos API")
app.include_router(accounts_router)
app.include_router(characters_router)
app.include_router(generation_router)
app.include_router(library_router)
app.include_router(spells_router)
app.include_router(feats_router)
app.include_router(herbs_router)
app.include_router(forge_router)
app.include_router(bestiary_router)
app.include_router(shared_spells_router)
app.include_router(portraits_router)
app.include_router(shared_portraits_router)


@app.get("/health")
def health():
    # `portraits` dice de qué backend salen los retratos (`gemini`, `mai` o el reemplazo `mock`): los tests e2e solo
    # corren con `mock`.
    return {"status": "ok", "portraits": settings.portraits_backend}
