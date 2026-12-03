"""`GET /cuenta`: plan y cupo del día del usuario que hace el pedido."""

from fastapi import APIRouter

from auth import CurrentUser
from characters.models import utc_now
from db import SessionDep

from .models import AccountRead
from .quota import daily_limit, effective_plan, ensure_account, next_reset, usage_day, used_on

router = APIRouter(prefix="/cuenta", tags=["accounts"])


@router.get("", response_model=AccountRead)
def read_account(user: CurrentUser, session: SessionDep) -> AccountRead:
    now = utc_now()
    account = ensure_account(session, user.id, now)
    plan = effective_plan(account, now)
    limit = daily_limit(plan)
    used = used_on(session, user.id, usage_day(now))
    return AccountRead(
        user_id=user.id,
        email=user.email,
        plan=plan,
        plan_expires_at=account.plan_expires_at,
        daily_limit=limit,
        used_today=used,
        remaining_today=max(limit - used, 0),
        resets_at=next_reset(now),
    )
