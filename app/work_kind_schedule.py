"""Admin/committee-head calendars: tokosavorum 1/2/3 and defense deadline per work kind."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from sqlalchemy.orm import Session

from app.core.work_completion_score import milestones_for_work_kind
from app.models import WorkKindSchedule

WorkKind = Literal["graduation", "course"]
VALID_WORK_KINDS: tuple[str, ...] = ("graduation", "course")


def _to_naive_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def _coerce_datetime(v: Any) -> datetime | None:
    if v is None:
        return None
    if isinstance(v, datetime):
        return _to_naive_utc(v)
    if isinstance(v, str):
        s = v.replace("Z", "+00:00")
        try:
            parsed = datetime.fromisoformat(s)
        except ValueError:
            return None
        return _to_naive_utc(parsed)
    return None


def _iso_z_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    d = _coerce_datetime(dt)
    if d is None:
        return None
    return d.isoformat() + "Z"


def _row_dict(row: WorkKindSchedule) -> dict[str, Any]:
    return {
        "work_kind": row.work_kind,
        "first_tokosavorum_at": _iso_z_utc(_coerce_datetime(getattr(row, "first_tokosavorum_at", None))),
        "second_tokosavorum_at": _iso_z_utc(_coerce_datetime(getattr(row, "second_tokosavorum_at", None))),
        "third_tokosavorum_at": _iso_z_utc(_coerce_datetime(getattr(row, "third_tokosavorum_at", None))),
        "defense_deadline_at": _iso_z_utc(_coerce_datetime(getattr(row, "defense_deadline_at", None))),
    }


def list_schedules(db: Session) -> list[dict[str, Any]]:
    rows = db.query(WorkKindSchedule).filter(WorkKindSchedule.work_kind.in_(VALID_WORK_KINDS)).all()
    by_kind = {r.work_kind: r for r in rows}
    out: list[dict[str, Any]] = []
    for kind in VALID_WORK_KINDS:
        r = by_kind.get(kind)
        if r:
            out.append(_row_dict(r))
        else:
            out.append(
                {
                    "work_kind": kind,
                    "first_tokosavorum_at": None,
                    "second_tokosavorum_at": None,
                    "third_tokosavorum_at": None,
                    "defense_deadline_at": None,
                }
            )
    return out


def put_schedule(
    db: Session,
    work_kind: str,
    first_tokosavorum_at: datetime | None,
    second_tokosavorum_at: datetime | None,
    third_tokosavorum_at: datetime | None,
    defense_deadline_at: datetime | None,
) -> dict[str, Any]:
    if work_kind not in VALID_WORK_KINDS:
        raise ValueError("Invalid work_kind")
    row = db.query(WorkKindSchedule).filter(WorkKindSchedule.work_kind == work_kind).first()
    if not row:
        row = WorkKindSchedule(work_kind=work_kind)
        db.add(row)
    row.first_tokosavorum_at = _to_naive_utc(first_tokosavorum_at)
    row.second_tokosavorum_at = _to_naive_utc(second_tokosavorum_at)
    # M3 only applies to graduation: clear for any work_kind that doesn't include milestone 3.
    if 3 in milestones_for_work_kind(work_kind):
        row.third_tokosavorum_at = _to_naive_utc(third_tokosavorum_at)
    else:
        row.third_tokosavorum_at = None
    row.defense_deadline_at = _to_naive_utc(defense_deadline_at)
    db.commit()
    db.refresh(row)
    return _row_dict(row)
