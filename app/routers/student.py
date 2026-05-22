import os
import shutil
import mimetypes
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload

from app.deps import get_db, require_role
from app.core.config import UPLOAD_DIR, ALLOWED_UPLOAD_EXTENSIONS
from app.models import Submission, Subject, Grade, User, Department, Faculty
from app.work_kind_schedule import list_schedules
from app.grading_summary import (
    average_defense_score,
    average_review_score,
    committee_tokosavorum_by_milestone,
    defense_part_score,
    defense_score_max_for_work_kind,
    final_score_for_submission,
    final_score_max_for_work_kind,
    grading_timeline_events,
    open_tokosavorum_milestone,
    partition_grades,
    scaled_tokosavorum_part,
    serialize_grade_row,
    submission_work_kind,
)
from app.core.work_completion_score import milestones_for_work_kind

router = APIRouter(prefix="/student", tags=["Student"])


def _committee_members_for_subject(all_committee: list[User], subject: Subject | None) -> list[dict[str, str]]:
    """Committee members visible for this subject (same scope rule as committee router)."""
    if subject is None or subject.department_id is None:
        picked = [u for u in all_committee if u.department_id is None]
    else:
        did = int(subject.department_id)
        picked = [u for u in all_committee if u.department_id is None or int(u.department_id) == did]
    return [{"name": (u.name or u.email)} for u in sorted(picked, key=lambda u: ((u.name or u.email) or "").lower())]


def _schedules_by_kind(db: Session) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for r in list_schedules(db):
        k = r.get("work_kind")
        if isinstance(k, str):
            out[k] = r
    return out


def _schedule_times_for_submission(
    schedules_by_kind: dict[str, dict], subject: Subject | None
) -> tuple[str | None, str | None, str | None, str | None]:
    wk = (getattr(subject, "work_kind", None) or "graduation") if subject else "graduation"
    row = schedules_by_kind.get(wk) or schedules_by_kind.get("graduation") or {}
    return (
        row.get("first_tokosavorum_at"),
        row.get("second_tokosavorum_at"),
        row.get("third_tokosavorum_at"),
        row.get("defense_deadline_at"),
    )


def _student_has_submission_for_work_kind(db: Session, student_id: int, work_kind: str) -> bool:
    row = (
        db.query(Submission.id)
        .join(Subject, Submission.subject_id == Subject.id)
        .filter(Submission.student_id == student_id, Subject.work_kind == work_kind)
        .first()
    )
    return row is not None


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    notifications: list[dict[str, str]] = []
    now = datetime.utcnow()
    for row in list_schedules(db):
        wk = row.get("work_kind")
        deadline_iso = row.get("defense_deadline_at")
        if not isinstance(wk, str) or not isinstance(deadline_iso, str):
            continue
        try:
            deadline = datetime.fromisoformat(deadline_iso.replace("Z", "+00:00")).replace(tzinfo=None)
        except ValueError:
            continue
        if not (deadline - timedelta(days=1) <= now < deadline):
            continue
        if _student_has_submission_for_work_kind(db, user.id, wk):
            continue
        notifications.append(
            {
                "type": "pre_deadline_no_submission",
                "work_kind": wk,
                "defense_deadline_at": deadline_iso,
            }
        )

    return {
        "message": f"Hello student {user.email}",
        "work_kind_schedules": list_schedules(db),
        "notifications": notifications,
    }

@router.get("/subjects")
def list_subjects(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    schedules_by_kind = _schedules_by_kind(db)
    all_committee = db.query(User).filter(User.role == "committee").all()
    me = (
        db.query(User)
        .options(joinedload(User.department).joinedload(Department.faculty))
        .filter(User.id == user.id)
        .first()
    )
    my_dept = getattr(me, "department", None) if me else None
    my_dept_name = my_dept.name if my_dept else None
    my_fac_name = getattr(getattr(my_dept, "faculty", None), "name", None) if my_dept else None
    if not my_fac_name and me is not None and getattr(me, "faculty_id", None):
        fr = db.query(Faculty).filter(Faculty.id == me.faculty_id).first()
        my_fac_name = fr.name if fr else None
    items = (
        db.query(Subject)
        .options(joinedload(Subject.department).joinedload(Department.faculty))
        .all()
    )
    out: list[dict] = []
    for s in items:
        dept = getattr(s, "department", None)
        fac = getattr(dept, "faculty", None) if dept is not None else None
        dept_name = dept.name if dept else None
        fac_name = fac.name if fac else None
        if dept is None:
            dept_name = my_dept_name
            fac_name = my_fac_name
        out.append(
            {
                "id": s.id,
                "name": s.name,
                "work_kind": getattr(s, "work_kind", None) or "graduation",
                "department_id": getattr(s, "department_id", None),
                "department_name": dept_name,
                "faculty_name": fac_name,
                "committee_members": _committee_members_for_subject(all_committee, s),
                "first_tokosavorum_at": _schedule_times_for_submission(schedules_by_kind, s)[0],
                "second_tokosavorum_at": _schedule_times_for_submission(schedules_by_kind, s)[1],
                "third_tokosavorum_at": _schedule_times_for_submission(schedules_by_kind, s)[2],
                "defense_deadline_at": _schedule_times_for_submission(schedules_by_kind, s)[3],
            }
        )
    return out


def _submission_grading_payload(sub: Submission) -> dict:
    """
    JSON մեկ ներկայացման համար (`GET /student/grades`, `GET /student/submissions` ներսում).

    Արդյունքի կառուցվածք
    --------------------
    - ``submission_id``, ``subject_name``, ``filename``, ``status`` — նույնացուցիչներ։
    - ``reviews`` — ``list`` of ``{"score", "comment", "graded_by", "kind"}`` (տոկոսավորումներ)։
    - ``defenses`` — նույն ձևաչափով պաշտպանության գնահատականներ։
    - ``average_review`` — ``float | None`` (միջին տոկոսավորում, տես `grading_summary`)։
    - ``final_score`` — ``int | None`` (վերջնական, տես `grading_summary.final_score_for_submission`)։
    - ``grading_timeline`` — ``list[dict]`` ժամանակագրություն (`grading_timeline_events`)․ յուրաքանչյուր
      քայլից հետո ``average_review`` / ``final_score`` այն պահին (երկրորդ տոկոսավորումից հետո՝ թարմ միջին)։
    """
    grades = list(getattr(sub, "grades", None) or [])
    reviews, defenses = partition_grades(grades)
    wk = submission_work_kind(sub)
    maxes = final_score_max_for_work_kind(wk)
    return {
        "submission_id": sub.id,
        "subject_name": sub.subject.name if sub.subject else None,
        "work_kind": wk,
        "filename": os.path.basename(sub.file_path) if sub.file_path else None,
        "status": sub.status,
        "reviews": [serialize_grade_row(g) for g in reviews],
        "defenses": [serialize_grade_row(g) for g in defenses],
        "average_review": average_review_score(reviews),
        "average_defense": average_defense_score(defenses),
        "tokosavorum_part": scaled_tokosavorum_part(grades, wk),
        "defense_part": defense_part_score(defenses, wk),
        "tokosavorum_part_max": maxes["tokosavorum_part"],
        "defense_part_max": maxes["defense_part"],
        "defense_score_cap": defense_score_max_for_work_kind(wk),
        "final_score": final_score_for_submission(reviews, defenses, work_kind=wk, grades=grades),
        "final_score_max": maxes["final"],
        "applicable_milestones": list(milestones_for_work_kind(wk)),
        "grading_timeline": grading_timeline_events(grades, work_kind=wk),
        "committee_tokosavorum_by_milestone": committee_tokosavorum_by_milestone(grades),
        "tokosavorum_highest_passed": int(getattr(sub, "tokosavorum_highest_passed", 0) or 0),
        "tokosavorum_last_failed_milestone": getattr(sub, "tokosavorum_last_failed_milestone", None),
        "open_tokosavorum_milestone": open_tokosavorum_milestone(sub),
    }


@router.get("/grades")
def my_grades(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    """
    Ուսանողի բոլոր ներկայացումները՝ գնահատականների ամփոփով (տես `_submission_grading_payload` docstring)։
    Վերադարձը՝ ``list[dict]``, UI-ում աղյուսակային ցուցադրման համար։
    """
    subs = (
        db.query(Submission)
        .options(joinedload(Submission.subject), joinedload(Submission.grades).joinedload(Grade.lecturer))
        .filter(Submission.student_id == user.id)
        .order_by(Submission.id.desc())
        .all()
    )
    return [_submission_grading_payload(s) for s in subs]


def _parse_subject_id(raw: str | None) -> int | None:
    """Parse optional subject_id from form (may be None or empty string)."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    try:
        return int(raw)
    except (ValueError, TypeError):
        return None


@router.post("/submit")
def submit_pdf(
    file: UploadFile = File(...),
    subject_id: str | None = Form(None),
    db: Session = Depends(get_db),
    user=Depends(require_role("student")),
):
    subject_id_int = _parse_subject_id(subject_id)

    upload_dir = os.path.abspath(UPLOAD_DIR)
    os.makedirs(upload_dir, exist_ok=True)

    if not file.filename or not file.filename.lower().endswith(ALLOWED_UPLOAD_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are allowed for student submissions.",
        )

    if subject_id_int is not None:
        subject = db.query(Subject).filter(Subject.id == subject_id_int).first()
        if not subject:
            raise HTTPException(status_code=400, detail="Invalid subject_id")

    # Sanitize filename: keep only safe chars to avoid path issues
    safe_name = "".join(c for c in file.filename if c.isalnum() or c in "._- ").strip() or "file"
    save_path = os.path.join(upload_dir, f"user{user.id}_{safe_name}")

    try:
        with open(save_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
    except OSError as e:
        raise HTTPException(status_code=500, detail=f"Could not save file: {e!s}")

    sub = Submission(
        student_id=user.id,
        subject_id=subject_id_int,
        status="submitted",
        file_path=save_path,
    )
    try:
        db.add(sub)
        db.commit()
        db.refresh(sub)
    except Exception as e:
        db.rollback()
        if os.path.exists(save_path):
            try:
                os.remove(save_path)
            except OSError:
                pass
        raise HTTPException(status_code=500, detail=f"Database error: {e!s}")

    if subject_id_int is not None:
        subj = db.query(Subject).filter(Subject.id == subject_id_int).first()
        if subj and subj.work_kind in ("graduation", "course"):
            stu = db.query(User).filter(User.id == user.id).first()
            if stu:
                if subj.work_kind == "graduation":
                    stu.grad_submit_reminder_for_deadline_at = None
                else:
                    stu.course_submit_reminder_for_deadline_at = None
                db.add(stu)
                db.commit()

    return {"message": "Submitted", "submission_id": sub.id, "file_path": sub.file_path}

@router.get("/submissions")
def my_submissions(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    items = (
        db.query(Submission)
        .options(joinedload(Submission.subject), joinedload(Submission.grades).joinedload(Grade.lecturer))
        .filter(Submission.student_id == user.id)
        .order_by(Submission.id.desc())
        .all()
    )
    result = []
    for s in items:
        block = _submission_grading_payload(s)
        row = {
            "id": s.id,
            "status": s.status,
            "file_path": s.file_path,
            "filename": os.path.basename(s.file_path),
            "subject_id": s.subject_id,
            "subject": s.subject.name if s.subject else None,
            "subject_name": s.subject.name if s.subject else None,
            "work_kind": block["work_kind"],
            "grade": block["final_score"],
            "reviews": block["reviews"],
            "defenses": block["defenses"],
            "average_review": block["average_review"],
            "tokosavorum_part": block["tokosavorum_part"],
            "defense_part": block["defense_part"],
            "tokosavorum_part_max": block["tokosavorum_part_max"],
            "defense_part_max": block["defense_part_max"],
            "final_score": block["final_score"],
            "final_score_max": block["final_score_max"],
            "grading_timeline": block["grading_timeline"],
        }
        result.append(row)
    return result

@router.get("/submission/{submission_id}/download")
def download(submission_id: int, db: Session = Depends(get_db), user=Depends(require_role("student"))):
    sub = db.query(Submission).filter(Submission.id == submission_id, Submission.student_id == user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Not found")

    if not os.path.exists(sub.file_path):
        raise HTTPException(status_code=404, detail="File not found")

    filename = os.path.basename(sub.file_path)
    media_type, _ = mimetypes.guess_type(filename)
    return FileResponse(
        sub.file_path,
        media_type=media_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )
