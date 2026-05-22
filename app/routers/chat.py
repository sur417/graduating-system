"""Student ↔ lecturer messaging (per subject), only if the student has a submission for that subject."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.deps import get_db, require_role
from app.models import User, Subject, Submission, ChatThread, ChatMessage
from app.schemas import ChatMessageCreate, ChatOpenThreadRequest

router = APIRouter(prefix="/chat", tags=["Chat"])

MAX_MESSAGES = 500


def _thread_for_user(db: Session, thread_id: int, user: User) -> ChatThread:
    thread = (
        db.query(ChatThread)
        .options(joinedload(ChatThread.student), joinedload(ChatThread.lecturer), joinedload(ChatThread.subject))
        .filter(ChatThread.id == thread_id)
        .first()
    )
    if not thread:
        raise HTTPException(status_code=404, detail="Thread not found")
    if user.role == "student" and thread.student_id != user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    if user.role == "lecturer" and thread.lecturer_id != user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return thread


def _serialize_thread_row(t: ChatThread, viewer: User) -> dict:
    subj = t.subject
    if viewer.role == "student":
        other = t.lecturer
    else:
        other = t.student
    return {
        "id": t.id,
        "subject_id": t.subject_id,
        "subject_name": subj.name if subj else None,
        "other_user_id": other.id if other else None,
        "other_user_name": (other.name or other.email) if other else None,
        "other_user_email": other.email if other else None,
        "updated_at": t.updated_at.isoformat(timespec="seconds") if t.updated_at else None,
    }


def _get_or_create_thread(db: Session, student_id: int, lecturer_id: int, subject_id: int) -> ChatThread:
    thread = (
        db.query(ChatThread)
        .options(joinedload(ChatThread.student), joinedload(ChatThread.lecturer), joinedload(ChatThread.subject))
        .filter(
            ChatThread.student_id == student_id,
            ChatThread.lecturer_id == lecturer_id,
            ChatThread.subject_id == subject_id,
        )
        .first()
    )
    if not thread:
        thread = ChatThread(student_id=student_id, lecturer_id=lecturer_id, subject_id=subject_id)
        db.add(thread)
        db.commit()
    thread = (
        db.query(ChatThread)
        .options(joinedload(ChatThread.student), joinedload(ChatThread.lecturer), joinedload(ChatThread.subject))
        .filter(
            ChatThread.student_id == student_id,
            ChatThread.lecturer_id == lecturer_id,
            ChatThread.subject_id == subject_id,
        )
        .first()
    )
    if not thread:
        raise HTTPException(status_code=500, detail="Could not open chat thread")
    return thread


@router.get("/threads")
def list_threads(db: Session = Depends(get_db), user: User = Depends(require_role("student", "lecturer"))):
    q = db.query(ChatThread).options(
        joinedload(ChatThread.student),
        joinedload(ChatThread.lecturer),
        joinedload(ChatThread.subject),
    )
    if user.role == "student":
        q = q.filter(ChatThread.student_id == user.id)
    else:
        q = q.filter(ChatThread.lecturer_id == user.id)
    rows = q.order_by(ChatThread.updated_at.desc()).all()
    return [_serialize_thread_row(t, user) for t in rows]


@router.post("/threads/open")
def open_thread(
    payload: ChatOpenThreadRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("student", "lecturer")),
):
    subject = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subject:
        raise HTTPException(status_code=400, detail="Invalid subject")
    if not subject.lecturer_id:
        raise HTTPException(status_code=400, detail="This subject has no lecturer assigned yet.")

    lecturer_id = int(subject.lecturer_id)

    if user.role == "student":
        student_id = user.id
        if payload.student_id is not None and payload.student_id != student_id:
            raise HTTPException(status_code=400, detail="Invalid student_id")
    else:
        if payload.student_id is None:
            raise HTTPException(
                status_code=400,
                detail="student_id is required when opening a conversation as a lecturer.",
            )
        if lecturer_id != user.id:
            raise HTTPException(status_code=403, detail="You are not the assigned lecturer for this subject.")
        student_id = int(payload.student_id)

    has_submission = (
        db.query(Submission)
        .filter(Submission.student_id == student_id, Submission.subject_id == payload.subject_id)
        .first()
    )
    if not has_submission:
        raise HTTPException(
            status_code=403,
            detail="A submission from this student for this subject is required before chat can be used.",
        )

    thread = _get_or_create_thread(db, student_id, lecturer_id, subject.id)
    return _serialize_thread_row(thread, user)


@router.get("/threads/{thread_id}/messages")
def list_messages(
    thread_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("student", "lecturer")),
):
    _thread_for_user(db, thread_id, user)
    msgs = (
        db.query(ChatMessage)
        .options(joinedload(ChatMessage.sender))
        .filter(ChatMessage.thread_id == thread_id)
        .order_by(ChatMessage.created_at.asc())
        .limit(MAX_MESSAGES)
        .all()
    )
    out = []
    for m in msgs:
        snd = m.sender
        out.append(
            {
                "id": m.id,
                "sender_id": m.sender_id,
                "sender_name": (snd.name or snd.email) if snd else "",
                "body": m.body,
                "created_at": m.created_at.isoformat(timespec="seconds") if m.created_at else None,
            }
        )
    return out


@router.post("/threads/{thread_id}/messages")
def post_message(
    thread_id: int,
    payload: ChatMessageCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("student", "lecturer")),
):
    thread = _thread_for_user(db, thread_id, user)

    body = (payload.body or "").strip()
    if not body:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    msg = ChatMessage(thread_id=thread_id, sender_id=user.id, body=body)
    thread.updated_at = datetime.utcnow()
    db.add(msg)
    db.commit()
    db.refresh(msg)
    db.refresh(thread)
    snd = db.query(User).filter(User.id == msg.sender_id).first()
    return {
        "id": msg.id,
        "sender_id": msg.sender_id,
        "sender_name": (snd.name or snd.email) if snd else "",
        "body": msg.body,
        "created_at": msg.created_at.isoformat(timespec="seconds") if msg.created_at else None,
    }
