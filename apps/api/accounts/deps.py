"""Dependencia que cobra una generación del cupo diario antes de llamar al modelo.

`POST /personajes/generar` **no** usa `GenerationQuotaDep`: llama a `require_generation_quota` como función en el
handler (`agents/routes.py`), porque FastAPI resuelve las dependencias antes de validar el body y un 422 costaría una
planilla. Como dependencia solo sirve en rutas que gasten tokens sin body que validar; hoy no la usa ninguna ruta,
solo los tests de `tests/test_quota.py`. Un ejemplo (ruta hipotética):

    @router.post("/algo")
    def generate(quota: GenerationQuotaDep, session: SessionDep):
        try:
            payload = generate_something()
        except GenerationFailed:
            quota.refund(session)   # el usuario no pierde cupo por un error nuestro
            raise HTTPException(502, ...)
        return {"payload": payload}
"""

import math
import uuid
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, status
from sqlmodel import Session

from auth import CurrentUser
from characters.models import utc_now
from db import SessionDep
from settings import settings

from .models import Plan
from .quota import (
    consume_generation,
    daily_limit,
    effective_plan,
    ensure_account,
    next_reset,
    refund_generation,
    remaining,
    usage_day,
)


@dataclass(frozen=True)
class GenerationQuota:
    """La generación ya está descontada. `refund` la devuelve si el modelo falla."""

    user_id: uuid.UUID
    plan: Plan
    day: date
    used: int
    limit: int | None  # `None` = plan sin tope

    @property
    def remaining(self) -> int | None:
        return remaining(self.limit, self.used)

    def refund(self, session: Session) -> bool:
        """Devuelve la generación si ese día no se pasó el tope de devoluciones. Devuelve si la devolvió."""
        return refund_generation(session, self.user_id, self.day, settings.daily_generation_refunds)


def limit_reached(limit: int, plan: Plan, now: datetime) -> HTTPException:
    resets_at = next_reset(now)
    retry_after = max(math.ceil((resets_at - now).total_seconds()), 1)
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail={
            # `code` es lo que mira la web para elegir su mensaje traducido; `message` es para quien lea la API.
            "code": "daily_limit_reached",
            "message": f"Llegaste al límite de {limit} planillas por día.",
            "plan": plan.value,
            "limit": limit,
            "resets_at": resets_at.isoformat(),
        },
        headers={"Retry-After": str(retry_after), "RateLimit-Limit": str(limit), "RateLimit-Remaining": "0"},
    )


def require_generation_quota(user: CurrentUser, session: SessionDep) -> GenerationQuota:
    """401 sin sesión, 429 sin cupo; si hay cupo, lo descuenta y devuelve el estado."""
    now = utc_now()
    account = ensure_account(session, user.id, now)
    plan = effective_plan(account, now)
    limit = daily_limit(plan)
    day = usage_day(now)
    used = consume_generation(session, user.id, day, limit, now)
    if used is None:
        assert limit is not None  # Sin tope, `consume_generation` siempre suma.
        raise limit_reached(limit, plan, now)
    return GenerationQuota(user_id=user.id, plan=plan, day=day, used=used, limit=limit)


GenerationQuotaDep = Annotated[GenerationQuota, Depends(require_generation_quota)]
