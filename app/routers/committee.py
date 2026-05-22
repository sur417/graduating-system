import logging
import os
import mimetypes
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.deps import get_db, require_role
from app.models import Submission, Grade, User, Subject, Department
from app.schemas import GradeCreate, TokosavorumGradeCreate, TokosavorumFinalizeRequest, WorkKindSchedulePut
from app.grading_summary import (
    defense_score_max_for_work_kind,
    final_score_for_submission,
    open_tokosavorum_milestone,
    partition_grades,
    staff_submission_list_row,
    submission_work_kind,
)
from app.core.email import send_student_final_grade_after_defense_email, EmailDeliveryFailed
from app.core.config import (
    SMTP_USER,
    SMTP_PASSWORD,
    TOKOSAVORUM_MAX_COMMITTEE_GRADES,
    TOKOSAVORUM_MIN_GRADES_TO_FINALIZE,
    TOKOSAVORUM_PASS_MIN_M1,
    TOKOSAVORUM_PASS_MIN_M2,
    TOKOSAVORUM_PASS_MIN_M3,
)
from app.core.work_completion_score import (
    get_score,
    get_score_with_stagnation,
    milestone_applies_to_work_kind,
    milestone_level,
    milestones_for_work_kind,
    scale_committee_tokos_raw_to_hundred,
)
from app.work_kind_schedule import list_schedules, put_schedule
from app.schedule_broadcast import notify_students_if_schedule_changed

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/committee", tags=["Committee"])


def _tokos_pass_min_for_milestone(milestone_number: int) -> float:
    m = int(milestone_number)
    if m == 1:
        return float(TOKOSAVORUM_PASS_MIN_M1)
    if m == 2:
        return float(TOKOSAVORUM_PASS_MIN_M2)
    if m == 3:
        return float(TOKOSAVORUM_PASS_MIN_M3)
    raise ValueError(f"milestone_number must be 1..3, got {milestone_number!r}")


def _assert_committee_can_access_submission(db: Session, submission_id: int, user: User) -> Submission:
    """If the member has department_id set, only submissions whose subject belongs to that department."""
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found")
    dept_id = getattr(user, "department_id", None)
    if dept_id is None:
        return sub
    if not sub.subject_id:
        raise HTTPException(status_code=403, detail="This submission is outside your department scope.")
    sj = db.query(Subject).filter(Subject.id == sub.subject_id).first()
    if not sj or sj.department_id is None or int(sj.department_id) != int(dept_id):
        raise HTTPException(status_code=403, detail="This submission is outside your department scope.")
    return sub


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user=Depends(require_role("committee"))):
    me = db.query(User).filter(User.id == user.id).first()
    if not me:
        raise HTTPException(status_code=401, detail="Not authenticated")
    dept_name = None
    if me.department_id:
        d = db.query(Department).filter(Department.id == me.department_id).first()
        dept_name = d.name if d else None
    chair = db.query(User).filter(User.role == "committee", User.committee_is_chair == True).first()  # noqa: E712
    wk_sched = list_schedules(db)
    return {
        "message": f"Hello committee {me.email}",
        "department_id": me.department_id,
        "department_name": dept_name,
        "submissions_filtered_by_department": me.department_id is not None,
        "committee_is_chair": bool(getattr(me, "committee_is_chair", False)),
        "committee_chair_name": chair.name if chair else None,
        "committee_chair_email": chair.email if chair else None,
        "work_kind_schedules": wk_sched,
    }


@router.get("/work-kind-schedules")
def committee_work_kind_schedules(db: Session = Depends(get_db), user=Depends(require_role("committee"))):
    return list_schedules(db)


@router.put("/work-kind-schedules/{work_kind}")
def committee_put_work_kind_schedule(
    work_kind: str,
    payload: WorkKindSchedulePut,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    db_user = db.query(User).filter(User.id == user.id).first()
    if not db_user or not bool(getattr(db_user, "committee_is_chair", False)):
        raise HTTPException(
            status_code=403,
            detail="Only the committee head can update the tokosavorum/defense schedule.",
        )
    try:
        before = list_schedules(db)
        result = put_schedule(
            db,
            work_kind,
            payload.first_tokosavorum_at,
            payload.second_tokosavorum_at,
            payload.third_tokosavorum_at,
            payload.defense_deadline_at,
        )
        notify_students_if_schedule_changed(db, work_kind, old_schedules=before, new_row=result)
        return result
    except ValueError:
        raise HTTPException(status_code=400, detail="work_kind must be graduation or course")


@router.get("/submissions")
def list_submissions(db: Session = Depends(get_db), user=Depends(require_role("committee"))):
    try:
        q = (
            db.query(Submission)
            .options(
                joinedload(Submission.grades).joinedload(Grade.lecturer),
                joinedload(Submission.student),
                joinedload(Submission.subject),
            )
        )
        if user.department_id is not None:
            q = q.join(Subject, Submission.subject_id == Subject.id).filter(Subject.department_id == user.department_id)
        items = q.order_by(Submission.id.desc()).all()
        return [staff_submission_list_row(s, user.id) for s in items]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load submissions: {e!s}")


@router.post("/grade/{submission_id}")
def committee_grade_submission(
    submission_id: int,
    payload: GradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    wk = submission_work_kind(sub)
    cap = defense_score_max_for_work_kind(wk)
    if int(payload.score) < 0 or int(payload.score) > cap:
        raise HTTPException(
            status_code=400,
            detail=f"Defense score for {wk} work must be in range 0..{cap}.",
        )

    mine = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "defense",
            Grade.milestone_number == 0,
        )
        .first()
    )
    if mine:
        raise HTTPException(status_code=400, detail="You already submitted a grade for this submission.")

    g = Grade(
        submission_id=submission_id,
        lecturer_id=user.id,
        score=payload.score,
        comment=payload.comment or "",
        grade_kind="defense",
        milestone_number=0,
    )
    db.add(g)
    db.commit()
    db.refresh(g)

    if SMTP_USER and SMTP_PASSWORD:
        all_g = db.query(Grade).filter(Grade.submission_id == submission_id).all()
        reviews, defenses = partition_grades(all_g)
        final_sc = final_score_for_submission(reviews, defenses, work_kind=wk, grades=all_g)
        student = db.query(User).filter(User.id == sub.student_id).first()
        if student and student.email:
            try:
                send_student_final_grade_after_defense_email(
                    student.email,
                    student.name,
                    submission_id,
                    int(g.score),
                    final_sc,
                )
            except EmailDeliveryFailed as e:
                logger.warning("Defense/final student email failed (submission %s): %s", submission_id, e.detail)

    return {"message": "Defense grade saved", "grade_id": g.id, "score": g.score}


@router.patch("/grade/{submission_id}")
def committee_edit_defense(
    submission_id: int,
    payload: GradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    """One-time edit of the caller's defense grade for this submission."""
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    wk = submission_work_kind(sub)
    cap = defense_score_max_for_work_kind(wk)
    if int(payload.score) < 0 or int(payload.score) > cap:
        raise HTTPException(
            status_code=400,
            detail=f"Defense score for {wk} work must be in range 0..{cap}.",
        )

    mine = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "defense",
            Grade.milestone_number == 0,
        )
        .first()
    )
    if not mine:
        raise HTTPException(status_code=404, detail="You have no defense grade for this submission.")
    if mine.edited_at is not None:
        raise HTTPException(status_code=400, detail="You have already edited this grade once.")

    mine.score = int(payload.score)
    mine.comment = payload.comment or ""
    mine.edited_at = datetime.utcnow()
    db.commit()
    db.refresh(mine)
    return {
        "message": "Defense grade edited",
        "grade_id": mine.id,
        "score": mine.score,
        "edited_at": mine.edited_at.isoformat(),
    }


@router.post("/tokosavorum/grade/{submission_id}")
def committee_tokosavorum_grade(
    submission_id: int,
    payload: TokosavorumGradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    wk = submission_work_kind(sub)
    if not milestone_applies_to_work_kind(wk, payload.milestone_number):
        allowed = ", ".join(str(m) for m in milestones_for_work_kind(wk))
        raise HTTPException(
            status_code=400,
            detail=f"Milestone {payload.milestone_number} is not applicable for {wk} (allowed: {allowed}).",
        )

    open_m = open_tokosavorum_milestone(sub)
    if open_m is None:
        raise HTTPException(status_code=400, detail="No open tokosavorum milestone for this submission.")
    if int(payload.milestone_number) != int(open_m):
        raise HTTPException(
            status_code=400,
            detail=f"Current open milestone is {open_m}; cannot grade milestone {payload.milestone_number}.",
        )

    existing_self = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "committee_tokosavorum",
            Grade.milestone_number == payload.milestone_number,
        )
        .first()
    )
    if existing_self:
        raise HTTPException(status_code=400, detail="You already submitted a grade for this milestone.")

    n = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.grade_kind == "committee_tokosavorum",
            Grade.milestone_number == payload.milestone_number,
        )
        .count()
    )
    if n >= TOKOSAVORUM_MAX_COMMITTEE_GRADES:
        raise HTTPException(status_code=400, detail="Maximum committee grades for this milestone reached.")

    if payload.score is not None:
        sc = int(payload.score)
    else:
        pct = float(payload.completion_percent)  # validated by schema
        lvl = milestone_level(payload.milestone_number)
        if payload.previous_score is not None:
            raw = get_score_with_stagnation(pct, lvl, int(payload.previous_score))
        else:
            raw = get_score(pct, lvl)
        sc = scale_committee_tokos_raw_to_hundred(payload.milestone_number, raw)

    g = Grade(
        submission_id=submission_id,
        lecturer_id=user.id,
        score=sc,
        comment=payload.comment or "",
        grade_kind="committee_tokosavorum",
        milestone_number=payload.milestone_number,
    )
    db.add(g)
    db.commit()
    db.refresh(g)
    return {"message": "Tokosavorum grade saved", "grade_id": g.id, "score": g.score, "milestone_number": g.milestone_number}


@router.patch("/tokosavorum/grade/{submission_id}/{milestone_number}")
def committee_edit_tokosavorum(
    submission_id: int,
    milestone_number: int,
    payload: TokosavorumGradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    """One-time edit of the caller's tokosavorum grade for the given milestone.

    Refused if the milestone has already been finalized (i.e. it's no longer the open milestone) or
    the grader already edited their grade once.
    """
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    wk = submission_work_kind(sub)
    if not milestone_applies_to_work_kind(wk, milestone_number):
        allowed = ", ".join(str(m) for m in milestones_for_work_kind(wk))
        raise HTTPException(
            status_code=400,
            detail=f"Milestone {milestone_number} is not applicable for {wk} (allowed: {allowed}).",
        )

    if int(milestone_number) != int(payload.milestone_number):
        raise HTTPException(status_code=400, detail="milestone_number in path and body must match.")

    open_m = open_tokosavorum_milestone(sub)
    if open_m is None or int(open_m) != int(milestone_number):
        raise HTTPException(
            status_code=400,
            detail="This milestone is no longer open — editing is closed.",
        )

    mine = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "committee_tokosavorum",
            Grade.milestone_number == int(milestone_number),
        )
        .first()
    )
    if not mine:
        raise HTTPException(status_code=404, detail="You have no grade for this milestone.")
    if mine.edited_at is not None:
        raise HTTPException(status_code=400, detail="You have already edited this grade once.")

    if payload.score is not None:
        sc = int(payload.score)
    else:
        pct = float(payload.completion_percent)
        lvl = milestone_level(payload.milestone_number)
        if payload.previous_score is not None:
            raw = get_score_with_stagnation(pct, lvl, int(payload.previous_score))
        else:
            raw = get_score(pct, lvl)
        sc = scale_committee_tokos_raw_to_hundred(payload.milestone_number, raw)

    mine.score = sc
    mine.comment = payload.comment or ""
    mine.edited_at = datetime.utcnow()
    db.commit()
    db.refresh(mine)
    return {
        "message": "Tokosavorum grade edited",
        "grade_id": mine.id,
        "score": mine.score,
        "milestone_number": mine.milestone_number,
        "edited_at": mine.edited_at.isoformat(),
    }


@router.post("/tokosavorum/finalize/{submission_id}")
def committee_finalize_tokosavorum(
    submission_id: int,
    payload: TokosavorumFinalizeRequest,
    db: Session = Depends(get_db),
    user=Depends(require_role("committee")),
):
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    wk = submission_work_kind(sub)
    if not milestone_applies_to_work_kind(wk, payload.milestone_number):
        allowed = ", ".join(str(m) for m in milestones_for_work_kind(wk))
        raise HTTPException(
            status_code=400,
            detail=f"Milestone {payload.milestone_number} is not applicable for {wk} (allowed: {allowed}).",
        )

    m = int(payload.milestone_number)
    hp = int(getattr(sub, "tokosavorum_highest_passed", 0) or 0)
    if m <= hp:
        raise HTTPException(status_code=400, detail="This milestone is already recorded as passed.")
    if m > hp + 1:
        raise HTTPException(status_code=400, detail="Finalize milestones in order.")

    open_m = open_tokosavorum_milestone(sub)
    if open_m is None or int(open_m) != m:
        raise HTTPException(
            status_code=400,
            detail="This milestone is not open for finalization (check failure state or progression).",
        )

    grades = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.grade_kind == "committee_tokosavorum",
            Grade.milestone_number == m,
        )
        .all()
    )
    if not grades:
        raise HTTPException(status_code=400, detail="No committee tokosavorum grades for this milestone.")
    if len(grades) < TOKOSAVORUM_MIN_GRADES_TO_FINALIZE:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Need at least {TOKOSAVORUM_MIN_GRADES_TO_FINALIZE} committee grades "
                f"to finalize this milestone."
            ),
        )

    avg = sum(int(g.score) for g in grades) / len(grades)
    pass_min = _tokos_pass_min_for_milestone(m)
    passed = avg >= pass_min
    if passed:
        sub.tokosavorum_highest_passed = m
        sub.tokosavorum_last_failed_milestone = None
    else:
        sub.tokosavorum_last_failed_milestone = m

    db.add(sub)
    db.commit()
    return {
        "milestone_number": m,
        "average": round(avg, 2),
        "pass_min": pass_min,
        "passed": passed,
        "grade_count": len(grades),
        "tokosavorum_highest_passed": int(sub.tokosavorum_highest_passed or 0),
        "tokosavorum_last_failed_milestone": sub.tokosavorum_last_failed_milestone,
    }


@router.get("/submission/{submission_id}/download")
def download(submission_id: int, db: Session = Depends(get_db), user=Depends(require_role("committee"))):
    sub = _assert_committee_can_access_submission(db, submission_id, user)
    if not os.path.exists(sub.file_path):
        raise HTTPException(status_code=404, detail="File not found")
    filename = os.path.basename(sub.file_path)
    media_type, _ = mimetypes.guess_type(filename)
    return FileResponse(
        sub.file_path,
        media_type=media_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )
