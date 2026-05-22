"""One email per student per schedule: in the 24h before defense_deadline_at, if no submission for that work_kind."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Submission, Subject, User, WorkKindSchedule
from app.work_kind_schedule import VALID_WORK_KINDS, _coerce_datetime
from app.core.config import SMTP_USER, SMTP_PASSWORD
from app.core.email import send_student_no_submission_before_deadline_email, EmailDeliveryFailed

logger = logging.getLogger(__name__)


def _deadline_naive(db: Session, work_kind: str) -> datetime | None:
    row = db.query(WorkKindSchedule).filter(WorkKindSchedule.work_kind == work_kind).first()
    if not row:
        return None
    return _coerce_datetime(row.defense_deadline_at)


def _student_has_submission_for_work_kind(db: Session, student_id: int, work_kind: str) -> bool:
    row = (
        db.query(Submission.id)
        .join(Subject, Submission.subject_id == Subject.id)
        .filter(Submission.student_id == student_id, Subject.work_kind == work_kind)
        .first()
    )
    return row is not None


def _reminder_field_for(student: User, work_kind: str) -> datetime | None:
    if work_kind == "graduation":
        return _coerce_datetime(getattr(student, "grad_submit_reminder_for_deadline_at", None))
    if work_kind == "course":
        return _coerce_datetime(getattr(student, "course_submit_reminder_for_deadline_at", None))
    return None


def _set_reminder_field(db: Session, student: User, work_kind: str, deadline: datetime) -> None:
    if work_kind == "graduation":
        student.grad_submit_reminder_for_deadline_at = deadline
    elif work_kind == "course":
        student.course_submit_reminder_for_deadline_at = deadline
    db.add(student)


def run_pre_deadline_submit_reminder_tick() -> None:
    if not SMTP_USER or not SMTP_PASSWORD:
        return

    db: Session = SessionLocal()
    try:
        now = datetime.utcnow()
        students = db.query(User).filter(User.role == "student").all()

        for work_kind in VALID_WORK_KINDS:
            deadline = _deadline_naive(db, work_kind)
            if deadline is None:
                continue
            if deadline <= now:
                continue
            window_start = deadline - timedelta(days=1)
            if not (window_start <= now < deadline):
                continue

            for student in students:
                if _student_has_submission_for_work_kind(db, student.id, work_kind):
                    continue
                prev = _reminder_field_for(student, work_kind)
                if prev is not None and prev == deadline:
                    continue

                if not student.email:
                    continue

                deadline_iso = deadline.isoformat() + "Z"
                try:
                    send_student_no_submission_before_deadline_email(
                        student.email,
                        student.name,
                        work_kind=work_kind,
                        defense_deadline_iso=deadline_iso,
                    )
                except EmailDeliveryFailed as e:
                    logger.warning(
                        "Pre-deadline submit reminder failed (student %s work_kind=%s): %s",
                        student.id,
                        work_kind,
                        e.detail,
                    )
                    continue

                _set_reminder_field(db, student, work_kind, deadline)
                db.commit()
    finally:
        db.close()
