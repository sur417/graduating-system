"""Periodic check: two review grades, no defense, >24h → one reminder email to the student."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Submission, Grade, User
from app.core.config import SMTP_USER, SMTP_PASSWORD, DEFENSE_REMINDER_AFTER_HOURS
from app.core.email import send_student_defense_pending_reminder_email, EmailDeliveryFailed

logger = logging.getLogger(__name__)


def run_defense_reminder_tick() -> None:
    if not SMTP_USER or not SMTP_PASSWORD:
        return

    db: Session = SessionLocal()
    try:
        subs = db.query(Submission).filter(Submission.defense_reminder_sent_at.is_(None)).all()
        now = datetime.utcnow()
        horizon = timedelta(hours=DEFENSE_REMINDER_AFTER_HOURS)

        for sub in subs:
            reviews = (
                db.query(Grade)
                .filter(Grade.submission_id == sub.id, Grade.grade_kind == "review")
                .order_by(Grade.created_at.asc(), Grade.id.asc())
                .all()
            )
            if len(reviews) != 2:
                continue

            n_def = (
                db.query(Grade)
                .filter(Grade.submission_id == sub.id, Grade.grade_kind == "defense")
                .count()
            )
            if n_def > 0:
                continue

            second_at = reviews[1].created_at
            if second_at is None:
                continue
            if now - second_at < horizon:
                continue

            student = db.query(User).filter(User.id == sub.student_id).first()
            if not student or not student.email:
                continue

            try:
                send_student_defense_pending_reminder_email(
                    student.email,
                    student.name,
                    sub.id,
                    DEFENSE_REMINDER_AFTER_HOURS,
                )
            except EmailDeliveryFailed as e:
                logger.warning("Defense reminder email failed (submission %s): %s", sub.id, e.detail)
                continue

            sub.defense_reminder_sent_at = now
            db.add(sub)
            db.commit()
    finally:
        db.close()
