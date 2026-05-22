import os
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.deps import get_db, require_role
from app.models import User, Subject, Faculty, Department, StudentGroup, Submission, Grade, ChatThread
from app.schemas import (
    SubjectCreate,
    SubjectUpdate,
    StudentCreate,
    LecturerCreate,
    FacultyCreate,
    FacultyUpdate,
    DepartmentCreate,
    DepartmentUpdate,
    StudentGroupCreate,
    StudentGroupUpdate,
    CommitteeMemberCreate,
    CommitteeDepartmentAssign,
    CommitteeChairPut,
    WorkKindSchedulePut,
)
from app.work_kind_schedule import list_schedules, put_schedule
from app.schedule_broadcast import notify_students_if_schedule_changed
from app.core.security import hash_password
from app.student_group_utils import get_student_group_or_404, apply_student_group

router = APIRouter(prefix="/admin", tags=["Admin"])


def _group_row(g: StudentGroup) -> dict:
    dept = g.department
    fac = dept.faculty if dept else None
    return {
        "id": g.id,
        "code": g.code,
        "department_id": g.department_id,
        "department_name": dept.name if dept else None,
        "faculty_id": dept.faculty_id if dept else None,
        "faculty_name": fac.name if fac else None,
    }

@router.get("/dashboard")
def dashboard(user=Depends(require_role("admin"))):
    return {"message": f"Hello admin {user.email}"}

@router.get("/users")
def list_users(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = db.query(User).all()
    return [{"id": u.id, "email": u.email, "role": u.role, "name": u.name} for u in items]


@router.delete("/users/{user_id}")
def delete_user_account(
    user_id: int,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_role("admin")),
):
    """
    Permanently remove a user and related data: student submissions (and files), grades given,
    subject lecturer assignments cleared.
    """
    if user_id == admin_user.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "admin":
        admin_count = db.query(User).filter(User.role == "admin").count()
        if admin_count <= 1:
            raise HTTPException(status_code=400, detail="Cannot delete the last admin account")

    subs = db.query(Submission).filter(Submission.student_id == user_id).all()
    for s in subs:
        db.query(Grade).filter(Grade.submission_id == s.id).delete(synchronize_session=False)
        fp = s.file_path
        db.delete(s)
        if fp and os.path.isfile(fp):
            try:
                os.remove(fp)
            except OSError:
                pass

    for t in (
        db.query(ChatThread)
        .filter((ChatThread.student_id == user_id) | (ChatThread.lecturer_id == user_id))
        .all()
    ):
        db.delete(t)

    db.query(Grade).filter(Grade.lecturer_id == user_id).delete(synchronize_session=False)
    db.query(Subject).filter(Subject.lecturer_id == user_id).update({Subject.lecturer_id: None}, synchronize_session=False)

    db.delete(target)
    db.commit()
    return {"message": "User deleted"}


@router.get("/students")
def list_students(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    """List all students with group_code and their submissions (for admin dashboard grouping)."""
    items = (
        db.query(User)
        .filter(User.role == "student")
        .options(
            joinedload(User.submissions).joinedload(Submission.subject),
            joinedload(User.student_group).joinedload(StudentGroup.department).joinedload(Department.faculty),
            joinedload(User.department).joinedload(Department.faculty),
        )
        .order_by(User.group_code, User.name)
        .all()
    )
    out: list[dict] = []
    for u in items:
        grp = getattr(u, "student_group", None)
        dept = grp.department if grp else getattr(u, "department", None)
        fac = dept.faculty if dept and getattr(dept, "faculty", None) else None
        subs = sorted(getattr(u, "submissions", None) or [], key=lambda s: -int(s.id))
        out.append(
            {
                "id": u.id,
                "name": u.name,
                "email": u.email,
                "group_id": getattr(u, "group_id", None),
                "group_code": getattr(u, "group_code", None) or None,
                "department_id": getattr(u, "department_id", None),
                "department_name": dept.name if dept else None,
                "faculty_id": getattr(u, "faculty_id", None),
                "faculty_name": fac.name if fac else None,
                "phone": getattr(u, "phone", None) or None,
                "submissions": [
                    {
                        "id": s.id,
                        "subject_name": s.subject.name if getattr(s, "subject", None) else None,
                        "filename": os.path.basename(s.file_path) if s.file_path else None,
                        "status": s.status,
                        "created_at": s.created_at.isoformat() if getattr(s, "created_at", None) else None,
                    }
                    for s in subs
                ],
            }
        )
    return out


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
    group = get_student_group_or_404(db, payload.group_id)
    new_user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role="student",
    )
    apply_student_group(new_user, group)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Student added", "id": new_user.id, "name": new_user.name, "email": new_user.email}


@router.get("/lecturers")
def list_lecturers(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    """List all lecturers. Only admin can see this."""
    items = db.query(User).filter(User.role == "lecturer").order_by(User.name).all()
    return [{"id": u.id, "name": u.name, "email": u.email} for u in items]


@router.post("/lecturers")
def add_lecturer(
    payload: LecturerCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Admin adds a new lecturer (name, email, password). Authentication required."""
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role="lecturer",
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Lecturer added", "id": new_user.id, "name": new_user.name, "email": new_user.email}


@router.get("/faculties")
def list_faculties(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = db.query(Faculty).order_by(Faculty.name).all()
    return [{"id": f.id, "name": f.name} for f in items]


@router.post("/faculties")
def create_faculty(
    payload: FacultyCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    faculty = Faculty(name=payload.name)
    db.add(faculty)
    db.commit()
    db.refresh(faculty)
    return {"id": faculty.id, "name": faculty.name}


@router.patch("/faculties/{faculty_id}")
def update_faculty(
    faculty_id: int,
    payload: FacultyUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    faculty = db.query(Faculty).filter(Faculty.id == faculty_id).first()
    if not faculty:
        raise HTTPException(status_code=404, detail="Faculty not found")
    if payload.name is not None:
        faculty.name = payload.name
    db.commit()
    db.refresh(faculty)
    return {"id": faculty.id, "name": faculty.name}


@router.delete("/faculties/{faculty_id}")
def delete_faculty(
    faculty_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    faculty = db.query(Faculty).filter(Faculty.id == faculty_id).first()
    if not faculty:
        raise HTTPException(status_code=404, detail="Faculty not found")
    if faculty.departments:
        raise HTTPException(status_code=400, detail="Cannot delete faculty with departments")
    if db.query(User).filter(User.faculty_id == faculty_id).first():
        raise HTTPException(status_code=400, detail="Cannot delete faculty with assigned students")
    db.delete(faculty)
    db.commit()
    return {"message": "Faculty deleted"}


@router.get("/departments")
def list_departments(
    faculty_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    q = db.query(Department).order_by(Department.name)
    if faculty_id is not None:
        q = q.filter(Department.faculty_id == faculty_id)
    items = q.all()
    return [
        {"id": d.id, "name": d.name, "faculty_id": d.faculty_id, "faculty_name": d.faculty.name if d.faculty else None}
        for d in items
    ]


@router.post("/departments")
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    faculty = db.query(Faculty).filter(Faculty.id == payload.faculty_id).first()
    if not faculty:
        raise HTTPException(status_code=404, detail="Faculty not found")
    department = Department(name=payload.name, faculty_id=payload.faculty_id)
    db.add(department)
    db.commit()
    db.refresh(department)
    return {"id": department.id, "name": department.name, "faculty_id": department.faculty_id}


@router.patch("/departments/{department_id}")
def update_department(
    department_id: int,
    payload: DepartmentUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    if payload.name is not None:
        department.name = payload.name
    if payload.faculty_id is not None:
        faculty = db.query(Faculty).filter(Faculty.id == payload.faculty_id).first()
        if not faculty:
            raise HTTPException(status_code=404, detail="Faculty not found")
        department.faculty_id = payload.faculty_id
    db.commit()
    db.refresh(department)
    return {"id": department.id, "name": department.name, "faculty_id": department.faculty_id}


@router.delete("/departments/{department_id}")
def delete_department(
    department_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    if department.subjects:
        raise HTTPException(status_code=400, detail="Cannot delete department with subjects")
    if department.student_groups:
        raise HTTPException(status_code=400, detail="Cannot delete department with study groups")
    if db.query(User).filter(User.department_id == department_id).first():
        raise HTTPException(status_code=400, detail="Cannot delete department with assigned students")
    db.delete(department)
    db.commit()
    return {"message": "Department deleted"}


@router.get("/groups")
def list_student_groups(
    faculty_id: Optional[int] = Query(None),
    department_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    q = (
        db.query(StudentGroup)
        .join(Department, StudentGroup.department_id == Department.id)
        .options(joinedload(StudentGroup.department).joinedload(Department.faculty))
        .order_by(Department.name, StudentGroup.code)
    )
    if department_id is not None:
        q = q.filter(StudentGroup.department_id == department_id)
    if faculty_id is not None:
        q = q.filter(Department.faculty_id == faculty_id)
    return [_group_row(g) for g in q.all()]


@router.post("/groups")
def create_student_group(
    payload: StudentGroupCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    department = db.query(Department).filter(Department.id == payload.department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    existing = (
        db.query(StudentGroup)
        .filter(
            StudentGroup.department_id == payload.department_id,
            StudentGroup.code == payload.code,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Group code already exists in this department")
    group = StudentGroup(code=payload.code, department_id=payload.department_id)
    db.add(group)
    db.commit()
    db.refresh(group)
    group = get_student_group_or_404(db, group.id)
    return _group_row(group)


@router.patch("/groups/{group_id}")
def update_student_group(
    group_id: int,
    payload: StudentGroupUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    group = get_student_group_or_404(db, group_id)
    dept_id = payload.department_id if payload.department_id is not None else group.department_id
    code = payload.code if payload.code is not None else group.code
    if payload.department_id is not None:
        department = db.query(Department).filter(Department.id == payload.department_id).first()
        if not department:
            raise HTTPException(status_code=404, detail="Department not found")
    existing = (
        db.query(StudentGroup)
        .filter(
            StudentGroup.department_id == dept_id,
            StudentGroup.code == code,
            StudentGroup.id != group_id,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Group code already exists in this department")
    if payload.code is not None:
        group.code = payload.code
    if payload.department_id is not None:
        group.department_id = payload.department_id
    db.commit()
    db.refresh(group)
    if payload.code is not None or payload.department_id is not None:
        for u in db.query(User).filter(User.group_id == group_id).all():
            apply_student_group(u, group)
        db.commit()
    group = get_student_group_or_404(db, group_id)
    return _group_row(group)


@router.delete("/groups/{group_id}")
def delete_student_group(
    group_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    group = db.query(StudentGroup).filter(StudentGroup.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    if db.query(User).filter(User.group_id == group_id).first():
        raise HTTPException(status_code=400, detail="Cannot delete group with assigned students")
    db.delete(group)
    db.commit()
    return {"message": "Group deleted"}


@router.get("/work-kind-schedules")
def get_work_kind_schedules(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    return list_schedules(db)


@router.put("/work-kind-schedules/{work_kind}")
def put_work_kind_schedule(
    work_kind: str,
    payload: WorkKindSchedulePut,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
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


@router.get("/subjects")
def list_subjects(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = db.query(Subject).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "lecturer_id": s.lecturer_id,
            "lecturer_email": s.lecturer.email if s.lecturer else None,
            "department_id": s.department_id,
            "department_name": s.department.name if s.department else None,
            "group_id": getattr(s, "group_id", None),
            "group_code": (s.student_group.code if getattr(s, "student_group", None) else None),
            "work_kind": getattr(s, "work_kind", None) or "graduation",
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
    dept: Department | None = None
    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="department_id must be a valid department id")
    if payload.group_id is not None:
        grp = db.query(StudentGroup).filter(StudentGroup.id == payload.group_id).first()
        if not grp:
            raise HTTPException(status_code=400, detail="group_id must be a valid student group id")
        if payload.department_id is not None and grp.department_id != payload.department_id:
            raise HTTPException(status_code=400, detail="group_id must belong to the selected department")

    resolved_name = (payload.name or "").strip()
    if payload.work_kind == "graduation" and not resolved_name:
        if dept is None or payload.department_id is None:
            raise HTTPException(status_code=400, detail="department_id is required for graduation without a name.")
        dup = (
            db.query(Subject)
            .filter(
                Subject.work_kind == "graduation",
                Subject.department_id == payload.department_id,
            )
            .first()
        )
        if dup:
            raise HTTPException(
                status_code=400,
                detail="A graduation subject already exists for this department. Edit or delete it first.",
            )
        resolved_name = f"Ավարտական աշխատանք — {dept.name}"
    elif not resolved_name:
        raise HTTPException(status_code=400, detail="Subject name is required.")

    subject = Subject(
        name=resolved_name,
        lecturer_id=payload.lecturer_id,
        department_id=payload.department_id,
        group_id=payload.group_id,
        work_kind=payload.work_kind,
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return {
        "id": subject.id,
        "name": subject.name,
        "lecturer_id": subject.lecturer_id,
        "department_id": subject.department_id,
        "group_id": subject.group_id,
        "work_kind": subject.work_kind,
    }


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
    if payload.department_id is not None:
        if payload.department_id:
            dept = db.query(Department).filter(Department.id == payload.department_id).first()
            if not dept:
                raise HTTPException(status_code=400, detail="department_id must be a valid department id")
        subject.department_id = payload.department_id
        # If the (now-changed) department no longer matches the group's department, clear group.
        if subject.group_id is not None:
            cur_grp = db.query(StudentGroup).filter(StudentGroup.id == subject.group_id).first()
            if cur_grp is None or cur_grp.department_id != subject.department_id:
                subject.group_id = None
    if "group_id" in payload.model_fields_set:
        if payload.group_id is None:
            subject.group_id = None
        else:
            grp = db.query(StudentGroup).filter(StudentGroup.id == payload.group_id).first()
            if not grp:
                raise HTTPException(status_code=400, detail="group_id must be a valid student group id")
            if subject.department_id is not None and grp.department_id != subject.department_id:
                raise HTTPException(status_code=400, detail="group_id must belong to the selected department")
            # If no department on subject yet, infer it from group for consistency.
            if subject.department_id is None:
                subject.department_id = grp.department_id
            subject.group_id = payload.group_id
    if payload.work_kind is not None:
        subject.work_kind = payload.work_kind
    db.commit()
    db.refresh(subject)
    return {
        "id": subject.id,
        "name": subject.name,
        "lecturer_id": subject.lecturer_id,
        "department_id": subject.department_id,
        "group_id": subject.group_id,
        "work_kind": subject.work_kind,
    }


@router.get("/committee")
def list_committee(db: Session = Depends(get_db), user=Depends(require_role("admin"))):
    items = (
        db.query(User)
        .options(joinedload(User.department))
        .filter(User.role == "committee")
        .order_by(User.name)
        .all()
    )
    return [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "department_id": u.department_id,
            "department_name": u.department.name if getattr(u, "department", None) else None,
            "committee_is_chair": bool(getattr(u, "committee_is_chair", False)),
        }
        for u in items
    ]


@router.post("/committee")
def add_committee_member(
    payload: CommitteeMemberCreate,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role="committee",
        committee_is_chair=False,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Committee member added", "id": new_user.id, "name": new_user.name, "email": new_user.email}


@router.patch("/committee/{user_id}/department")
def set_committee_member_department(
    user_id: int,
    payload: CommitteeDepartmentAssign,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Assign which department’s subjects this committee member may grade (User.department_id)."""
    target = db.query(User).filter(User.id == user_id, User.role == "committee").first()
    if not target:
        raise HTTPException(status_code=404, detail="Committee member not found")
    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Invalid department_id")
    target.department_id = payload.department_id
    db.commit()
    db.refresh(target)
    dname = None
    if target.department_id:
        d = db.query(Department).filter(Department.id == target.department_id).first()
        dname = d.name if d else None
    return {
        "id": target.id,
        "department_id": target.department_id,
        "department_name": dname,
    }


@router.patch("/committee/{user_id}/chair")
def set_committee_chair(
    user_id: int,
    payload: CommitteeChairPut,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Mark one committee member as head (clears others). Only the head may edit tokosavorum/defense dates as committee."""
    target = db.query(User).filter(User.id == user_id, User.role == "committee").first()
    if not target:
        raise HTTPException(status_code=404, detail="Committee member not found")
    if payload.is_chair:
        for u in db.query(User).filter(User.role == "committee", User.id != user_id).all():
            u.committee_is_chair = False
        target.committee_is_chair = True
    else:
        target.committee_is_chair = False
    db.commit()
    db.refresh(target)
    return {
        "id": target.id,
        "committee_is_chair": bool(target.committee_is_chair),
    }


@router.post("/committee/from-lecturer/{lecturer_id}")
def promote_lecturer_to_committee(
    lecturer_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Make an existing lecturer a committee member (same account; no longer listed as lecturer)."""
    target = db.query(User).filter(User.id == lecturer_id, User.role == "lecturer").first()
    if not target:
        raise HTTPException(status_code=404, detail="Lecturer not found")
    assigned = db.query(Subject).filter(Subject.lecturer_id == lecturer_id).count()
    if assigned > 0:
        raise HTTPException(
            status_code=400,
            detail="This lecturer is assigned to one or more subjects. Reassign subjects first.",
        )
    target.role = "committee"
    target.committee_is_chair = False
    db.commit()
    db.refresh(target)
    return {
        "message": "Lecturer promoted to committee",
        "id": target.id,
        "name": target.name,
        "email": target.email,
    }


@router.post("/committee/{user_id}/to-lecturer")
def demote_committee_to_lecturer(
    user_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    """Remove from committee: user becomes a lecturer again (same account)."""
    target = db.query(User).filter(User.id == user_id, User.role == "committee").first()
    if not target:
        raise HTTPException(status_code=404, detail="Committee member not found")
    target.committee_is_chair = False
    target.role = "lecturer"
    db.commit()
    db.refresh(target)
    return {"message": "User is now a lecturer", "id": target.id, "name": target.name, "email": target.email}


@router.delete("/committee/{user_id}")
def delete_committee_member(
    user_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    target = db.query(User).filter(User.id == user_id, User.role == "committee").first()
    if not target:
        raise HTTPException(status_code=404, detail="Committee member not found")
    db.delete(target)
    db.commit()
    return {"message": "Committee member deleted"}
