"""Assign a student to a catalog student group (syncs faculty, department, group_code)."""

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.models import User, StudentGroup, Department


def get_student_group_or_404(db: Session, group_id: int) -> StudentGroup:
    group = (
        db.query(StudentGroup)
        .options(joinedload(StudentGroup.department).joinedload(Department.faculty))
        .filter(StudentGroup.id == group_id)
        .first()
    )
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return group


def apply_student_group(user: User, group: StudentGroup) -> None:
    dept = group.department
    user.group_id = group.id
    user.group_code = group.code
    user.department_id = group.department_id
    user.faculty_id = dept.faculty_id if dept else None
