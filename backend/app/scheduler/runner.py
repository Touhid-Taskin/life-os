"""APScheduler background runner executing timezone-aware idempotent workflows."""

from datetime import datetime, time, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from apscheduler.schedulers.background import BackgroundScheduler
from supabase import Client

from app.core.config import Settings
from app.db.supabase import get_service_supabase_client
from app.scheduler.workflows import (
    run_evening_reflection_briefing,
    run_morning_briefing,
    run_weekly_review,
)
from app.schemas.common import BriefingType


def _parse_hhmm(value: str | time | None, default: time) -> time:
    if isinstance(value, time):
        return value
    if not value:
        return default
    parts = str(value).split(":")
    return time(hour=int(parts[0]), minute=int(parts[1]))


def _briefing_exists(
    db: Client, user_id: str, briefing_type: BriefingType, local_date_str: str
) -> bool:
    res = (
        db.table("agent_briefings")
        .select("id")
        .eq("user_id", user_id)
        .eq("briefing_type", briefing_type.value)
        .eq("briefing_date", local_date_str)
        .limit(1)
        .execute()
    )
    return bool(res.data)


def check_and_run_due_workflows(
    db: Client,
    settings: Settings,
    *,
    now_utc: datetime | None = None,
) -> list[dict[str, str]]:
    """Evaluate all user profiles in their local timezone and run any due, unsent workflows."""
    now = now_utc or datetime.now(timezone.utc)
    profiles = (db.table("profiles").select("*").execute()).data or []
    triggered: list[dict[str, str]] = []

    for prof in profiles:
        user_id = str(prof["id"])
        tz_name = str(prof.get("timezone") or "UTC")
        try:
            tz = ZoneInfo(tz_name)
        except ZoneInfoNotFoundError:
            tz = timezone.utc

        local_dt = now.astimezone(tz)
        local_date = local_dt.date()
        local_date_str = local_date.isoformat()
        local_clock = local_dt.time()

        morning_t = _parse_hhmm(prof.get("morning_briefing_time"), time(7, 0))
        evening_t = _parse_hhmm(prof.get("evening_reflection_time"), time(21, 30))
        # Postgres weekly_review_day uses 0=Sunday .. 6=Saturday; Python weekday() is 0=Monday .. 6=Sunday
        python_weekday_to_pg = (local_dt.weekday() + 1) % 7
        target_review_day = int(prof.get("weekly_review_day") or 0)

        if local_clock >= morning_t and not _briefing_exists(
            db, user_id, BriefingType.MORNING, local_date_str
        ):
            run_morning_briefing(db, user_id, settings, local_date=local_date)
            triggered.append(
                {"user_id": user_id, "type": "morning", "date": local_date_str}
            )

        if local_clock >= evening_t and not _briefing_exists(
            db, user_id, BriefingType.EVENING, local_date_str
        ):
            run_evening_reflection_briefing(
                db, user_id, settings, local_date=local_date
            )
            triggered.append(
                {"user_id": user_id, "type": "evening", "date": local_date_str}
            )

        if (
            python_weekday_to_pg == target_review_day
            and local_clock >= evening_t
            and not _briefing_exists(db, user_id, BriefingType.WEEKLY, local_date_str)
        ):
            run_weekly_review(db, user_id, settings, local_date=local_date)
            triggered.append(
                {"user_id": user_id, "type": "weekly", "date": local_date_str}
            )

    return triggered


class LifeOSScheduler:
    """Manages the APScheduler background job inside FastAPI lifespan."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._scheduler = BackgroundScheduler(timezone=timezone.utc)
        self._started = False

    def _tick(self) -> None:
        try:
            service_db = get_service_supabase_client(self._settings)
            check_and_run_due_workflows(service_db, self._settings)
        except Exception:
            # Keep background loop resilient across transient network hiccups
            pass

    def start(self) -> None:
        """Start periodic 15-minute workflow polling if service-role credentials exist."""
        if self._started or self._settings.environment == "test":
            return
        if (
            not self._settings.supabase_url.strip()
            or not self._settings.supabase_service_role_key.strip()
        ):
            return

        self._scheduler.add_job(
            self._tick,
            trigger="interval",
            minutes=15,
            id="lifeos_workflow_check",
            replace_existing=True,
        )
        self._scheduler.start()
        self._started = True

    def shutdown(self) -> None:
        """Gracefully stop the background scheduler on app exit."""
        if self._started:
            self._scheduler.shutdown(wait=False)
            self._started = False
