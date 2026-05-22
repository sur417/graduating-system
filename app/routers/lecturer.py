import logging
import os
import mimetypes
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from sqlalchemy.orm import joinedload

from app.deps import get_db, require_role
from app.models import Submission, Grade, User
from app.schemas import GradeCreate
from app.grading_summary import staff_submission_list_row, partition_grades, average_review_score
from app.core.email import send_student_two_reviews_complete_email, EmailDeliveryFailed
from app.core.config import SMTP_USER, SMTP_PASSWORD

logger = logging.getLogger(__name__)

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
                joinedload(Submission.grades).joinedload(Grade.lecturer),
                joinedload(Submission.student),
                joinedload(Submission.subject),
            )
            .order_by(Submission.id.desc())
            .all()
        )
        return [staff_submission_list_row(s, user.id) for s in items]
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

    mine = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "review",
        )
        .first()
    )
    if mine:
        raise HTTPException(status_code=400, detail="You already submitted a grade for this submission.")

    review_count = (
        db.query(Grade)
        .filter(Grade.submission_id == submission_id, Grade.grade_kind == "review")
        .count()
    )
    if review_count >= 2:
        raise HTTPException(
            status_code=400,
            detail="This submission already has two review grades.",
        )

    g = Grade(
        submission_id=submission_id,
        lecturer_id=user.id,
        score=payload.score,
        comment=payload.comment or "",
        grade_kind="review",
        milestone_number=0,
    )
    sub.status = "graded"

    db.add(g)
    db.commit()
    db.refresh(g)

    review_total = (
        db.query(Grade)
        .filter(Grade.submission_id == submission_id, Grade.grade_kind == "review")
        .count()
    )
    if review_total == 2 and SMTP_USER and SMTP_PASSWORD:
        all_grades = (
            db.query(Grade)
            .filter(Grade.submission_id == submission_id)
            .options(joinedload(Grade.lecturer))
            .all()
        )
        reviews, _defs = partition_grades(all_grades)
        if len(reviews) >= 2:
            avg = average_review_score(reviews)
            s1, s2 = int(reviews[0].score), int(reviews[1].score)
            student = db.query(User).filter(User.id == sub.student_id).first()
            if student and student.email:
                try:
                    send_student_two_reviews_complete_email(
                        student.email,
                        student.name,
                        submission_id,
                        s1,
                        s2,
                        avg,
                    )
                except EmailDeliveryFailed as e:
                    logger.warning("Two-reviews student email failed (submission %s): %s", submission_id, e.detail)

    return {"message": "Graded", "grade_id": g.id, "score": g.score}


@router.patch("/grade/{submission_id}")
def edit_my_grade(
    submission_id: int,
    payload: GradeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("lecturer")),
):
    """One-time edit of the caller's review grade for this submission.

    Refuses if the lecturer never graded this submission or already edited once.
    """
    mine = (
        db.query(Grade)
        .filter(
            Grade.submission_id == submission_id,
            Grade.lecturer_id == user.id,
            Grade.grade_kind == "review",
        )
        .first()
    )
    if not mine:
        raise HTTPException(status_code=404, detail="You have no review grade for this submission.")
    if mine.edited_at is not None:
        raise HTTPException(status_code=400, detail="You have already edited this grade once.")

    mine.score = payload.score
    mine.comment = payload.comment or ""
    mine.edited_at = datetime.utcnow()
    db.commit()
    db.refresh(mine)
    return {"message": "Grade edited", "grade_id": mine.id, "score": mine.score, "edited_at": mine.edited_at.isoformat()}
