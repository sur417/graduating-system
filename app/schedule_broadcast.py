"""Notify students when work-kind (tokosavorum / defense) calendar changes."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy.orm import Session

from app.core.email import EmailDeliveryFailed, send_work_kind_calendar_update_email
from app.models import User

logger = logging.getLogger(__name__)


def _pick_schedule_row(schedules: list[dict[str, Any]], work_kind: str) -> dict[str, Any] | None:
    for r in schedules:
        if r.get("work_kind") == work_kind:
            return r
    return None


def notify_students_if_schedule_changed(
    db: Session,
    work_kind: str,
    *,
    old_schedules: list[dict[str, Any]],
    new_row: dict[str, Any],
) -> int:
    """
    If any tokosavorum date or ``defense_deadline_at`` changed for ``work_kind``,
    email every student account (role ``student``).

    Returns number of send attempts (one per student with an email). SMTP failures are logged per recipient.
    """
    old = _pick_schedule_row(old_schedules, work_kind) or {}
    old_first = old.get("first_tokosavorum_at")
    old_second = old.get("second_tokosavorum_at")
    old_third = old.get("third_tokosavorum_at")
    old_def = old.get("defense_deadline_at")
    new_first = new_row.get("first_tokosavorum_at")
    new_second = new_row.get("second_tokosavorum_at")
    new_third = new_row.get("third_tokosavorum_at")
    new_def = new_row.get("defense_deadline_at")
    if (
        old_first == new_first
        and old_second == new_second
        and old_third == new_third
        and old_def == new_def
    ):
        return 0

    students = db.query(User).filter(User.role == "student").order_by(User.id).all()
    sent = 0
    for u in students:
        if not u.email:
            continue
        try:
            send_work_kind_calendar_update_email(
                u.email,
                (u.name or u.email).strip(),
                work_kind=work_kind,
                first_tokosavorum_at=new_first if isinstance(new_first, str) else None,
                second_tokosavorum_at=new_second if isinstance(new_second, str) else None,
                third_tokosavorum_at=new_third if isinstance(new_third, str) else None,
                defense_deadline_at=new_def if isinstance(new_def, str) else None,
            )
            sent += 1
        except EmailDeliveryFailed as e:
            logger.warning("Schedule update email failed for %s: %s", u.email, e.detail)
    if sent:
        logger.info("Work-kind schedule update emails attempted for %s students (work_kind=%s)", sent, work_kind)
    return sent
