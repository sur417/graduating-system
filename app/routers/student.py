import os
import shutil
import mimetypes
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.core.config import UPLOAD_DIR, ALLOWED_UPLOAD_EXTENSIONS
from app.models import Submission, Subject, Grade, User

router = APIRouter(prefix="/student", tags=["Student"])

@router.get("/dashboard")
def dashboard(user=Depends(require_role("student"))):
    return {"message": f"Hello student {user.email}"}

@router.get("/subjects")
def list_subjects(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    items = db.query(Subject).all()
    return [{"id": s.id, "name": s.name} for s in items]


@router.get("/grades")
def my_grades(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    items = (
        db.query(Submission, Grade, Subject, User)
        .outerjoin(Grade, Grade.submission_id == Submission.id)
        .outerjoin(Subject, Submission.subject_id == Subject.id)
        .outerjoin(User, User.id == Grade.lecturer_id)
        .filter(Submission.student_id == user.id, Grade.id.isnot(None))
        .all()
    )
    return [
        {
            "submission_id": s.id,
            "subject_name": subj.name if subj else None,
            "score": g.score,
            "comment": g.comment or "",
            "graded_by": lecturer.name if lecturer else None,
        }
        for s, g, subj, lecturer in items
    ]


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
            detail=f"Only document files allowed: {', '.join(ALLOWED_UPLOAD_EXTENSIONS)}",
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

    return {"message": "Submitted", "submission_id": sub.id, "file_path": sub.file_path}

@router.get("/submissions")
def my_submissions(db: Session = Depends(get_db), user=Depends(require_role("student"))):
    items = (
        db.query(Submission)
        .filter(Submission.student_id == user.id)
        .all()
    )
    result = []
    for s in items:
        row = {
            "id": s.id,
            "status": s.status,
            "file_path": s.file_path,
            "filename": os.path.basename(s.file_path),
            "subject": s.subject.name if s.subject else None,
            "subject_name": s.subject.name if s.subject else None,
            "grade": s.grade.score if s.grade else None,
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
