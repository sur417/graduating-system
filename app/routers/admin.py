from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.deps import get_db, require_role
from app.models import User, Subject
from app.schemas import SubjectCreate, SubjectUpdate, StudentCreate
from app.core.security import hash_password

router = APIRouter(prefix="/admin", tags=["Admin"])

@router.get("/dashboard")
def dashboard(user=Depends(require_role("admin"))):
    return {"message": f"Hello admin {user.email}"}

@router.get("/users")
def list_users(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = db.query(User).all()
    return [{"id": u.id, "email": u.email, "role": u.role, "name": u.name} for u in items]


@router.get("/students")
def list_students(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    """List all students. Only admin can see this."""
    items = db.query(User).filter(User.role == "student").order_by(User.name).all()
    return [{"id": u.id, "name": u.name, "email": u.email} for u in items]


@router.post("/students")
def add_student(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Admin adds a new student (name, email, password). Authentication required."""
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role="student",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Student added", "id": new_user.id, "name": new_user.name, "email": new_user.email}


@router.get("/subjects")
def list_subjects(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = db.query(Subject).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "lecturer_id": s.lecturer_id,
            "lecturer_email": s.lecturer.email if s.lecturer else None,
        }
        for s in items
    ]


@router.post("/subjects")
def create_subject(
    payload: SubjectCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    if payload.lecturer_id is not None:
        lecturer = db.query(User).filter(User.id == payload.lecturer_id, User.role == "lecturer").first()
        if not lecturer:
            raise HTTPException(status_code=400, detail="lecturer_id must be a valid lecturer user id")
    subject = Subject(name=payload.name, lecturer_id=payload.lecturer_id)
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return {"id": subject.id, "name": subject.name, "lecturer_id": subject.lecturer_id}


@router.patch("/subjects/{subject_id}")
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    if payload.name is not None:
        subject.name = payload.name
    if payload.lecturer_id is not None:
        if payload.lecturer_id:
            lecturer = db.query(User).filter(User.id == payload.lecturer_id, User.role == "lecturer").first()
            if not lecturer:
                raise HTTPException(status_code=400, detail="lecturer_id must be a valid lecturer user id")
        subject.lecturer_id = payload.lecturer_id
    db.commit()
    db.refresh(subject)
    return {"id": subject.id, "name": subject.name, "lecturer_id": subject.lecturer_id}
