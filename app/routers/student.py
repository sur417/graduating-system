import os
import shutil
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.core.config import UPLOAD_DIR
from app.models import Submission, Subject, Grade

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
        db.query(Submission, Grade, Subject)
        .outerjoin(Grade, Grade.submission_id == Submission.id)
        .outerjoin(Subject, Submission.subject_id == Subject.id)
        .filter(Submission.student_id == user.id, Grade.id.isnot(None))
        .all()
    )
    return [
        {
            "submission_id": s.id,
            "subject_name": subj.name if subj else None,
            "score": g.score,
            "comment": g.comment or "",
        }
        for s, g, subj in items
    ]


@router.post("/submit")
def submit_pdf(
    file: UploadFile = File(...),
    subject_id: int | None = Form(None),
    db: Session = Depends(get_db),
    user=Depends(require_role("student")),
):
    os.makedirs(UPLOAD_DIR, exist_ok=True)

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files allowed")

    if subject_id is not None:
        subject = db.query(Subject).filter(Subject.id == subject_id).first()
        if not subject:
            raise HTTPException(status_code=400, detail="Invalid subject_id")

    save_path = os.path.join(UPLOAD_DIR, f"user{user.id}_{file.filename}")

    with open(save_path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    sub = Submission(
        student_id=user.id,
        subject_id=subject_id,
        status="submitted",
        file_path=save_path,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)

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

    return FileResponse(sub.file_path, filename=os.path.basename(sub.file_path))
