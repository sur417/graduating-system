import os
import mimetypes
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from sqlalchemy.orm import joinedload

from app.deps import get_db, require_role
from app.models import Submission, Grade
from app.schemas import GradeCreate

router = APIRouter(prefix="/lecturer", tags=["Lecturer"])

@router.get("/dashboard")
def dashboard(user=Depends(require_role("lecturer"))):
    return {"message": f"Hello lecturer {user.email}"}

@router.get("/submissions")
def list_submissions(db: Session = Depends(get_db), user=Depends(require_role("lecturer"))):
    try:
        items = (
            db.query(Submission)
            .options(
                joinedload(Submission.grade).joinedload(Grade.lecturer),
                joinedload(Submission.student),
                joinedload(Submission.subject),
            )
            .order_by(Submission.id.desc())
            .all()
        )
        return [
            {
                "id": s.id,
                "status": s.status,
                "file_path": s.file_path or "",
                "student_id": s.student_id,
                "student_name": getattr(s.student, "name", None) if s.student else None,
                "subject_name": getattr(s.subject, "name", None) if s.subject else None,
                "filename": os.path.basename(s.file_path) if s.file_path else None,
                "score": s.grade.score if s.grade else None,
                "comment": (s.grade.comment or "") if s.grade else "",
                "graded_by": (s.grade.lecturer.name if s.grade and s.grade.lecturer else None),
            }
            for s in items
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load submissions: {e!s}")

@router.get("/submission/{submission_id}/download")
def download(submission_id: int, db: Session = Depends(get_db), user=Depends(require_role("lecturer"))):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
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

@router.post("/grade/{submission_id}")
def grade_submission(
    submission_id: int,
    payload: GradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("lecturer"))
):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found")

    existing = db.query(Grade).filter(Grade.submission_id == submission_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already graded")

    g = Grade(
        submission_id=submission_id,
        lecturer_id=user.id,
        score=payload.score,
        comment=payload.comment
    )
    sub.status = "graded"

    db.add(g)
    db.commit()
    db.refresh(g)

    return {"message": "Graded", "grade_id": g.id, "score": g.score}
