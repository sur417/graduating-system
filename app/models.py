from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Boolean, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from datetime import datetime

from app.database import Base


class Faculty(Base):
    __tablename__ = "faculties"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)

    departments = relationship("Department", back_populates="faculty")


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    faculty_id = Column(Integer, ForeignKey("faculties.id"), nullable=False)

    faculty = relationship("Faculty", back_populates="departments")
    subjects = relationship("Subject", back_populates="department")
    student_groups = relationship("StudentGroup", back_populates="department")


class StudentGroup(Base):
    """Study group within a department (ամբիոն); students must belong to one."""

    __tablename__ = "student_groups"
    __table_args__ = (UniqueConstraint("department_id", "code", name="uq_student_group_dept_code"),)

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(100), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)

    department = relationship("Department", back_populates="student_groups")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False)  # student | lecturer | admin | committee

    faculty_id = Column(Integer, ForeignKey("faculties.id"), nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    group_id = Column(Integer, ForeignKey("student_groups.id"), nullable=True)

    email_verified = Column(Boolean, nullable=False, default=True)
    phone = Column(String(50), nullable=True)
    group_code = Column(String(100), nullable=True)
    # Exactly one committee user should have this True: only they may edit work_kind schedules (admin may too).
    committee_is_chair = Column(Boolean, nullable=False, default=False)
    # Global schedule defense_deadline_at for which we already sent the "submit before deadline" reminder (per work kind).
    grad_submit_reminder_for_deadline_at = Column(DateTime, nullable=True)
    course_submit_reminder_for_deadline_at = Column(DateTime, nullable=True)

    department = relationship("Department", foreign_keys=[department_id])
    student_group = relationship("StudentGroup", foreign_keys=[group_id])
    submissions = relationship("Submission", back_populates="student", foreign_keys="Submission.student_id")
    grades_given = relationship("Grade", back_populates="lecturer", foreign_keys="Grade.lecturer_id")
    subjects_taught = relationship("Subject", back_populates="lecturer", foreign_keys="Subject.lecturer_id")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    lecturer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    # Optional student group tie; if set must belong to the same department (validated in router).
    group_id = Column(Integer, ForeignKey("student_groups.id"), nullable=True)
    # graduation = diploma / final thesis track; course = coursework track (separate admin schedule).
    work_kind = Column(String(20), nullable=False, default="graduation")

    lecturer = relationship("User", back_populates="subjects_taught", foreign_keys=[lecturer_id])
    department = relationship("Department", back_populates="subjects")
    student_group = relationship("StudentGroup", foreign_keys=[group_id])
    submissions = relationship("Submission", back_populates="subject")


class WorkKindSchedule(Base):
    """Admin/committee-head dates for 3 tokosavorum rounds and defense deadline per work kind."""

    __tablename__ = "work_kind_schedules"

    id = Column(Integer, primary_key=True, index=True)
    work_kind = Column(String(20), unique=True, nullable=False)
    first_tokosavorum_at = Column(DateTime, nullable=True)
    second_tokosavorum_at = Column(DateTime, nullable=True)
    third_tokosavorum_at = Column(DateTime, nullable=True)
    defense_deadline_at = Column(DateTime, nullable=True)


class Submission(Base):
    __tablename__ = "submissions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=True)
    status = Column(String(50), default="submitted")  # submitted | graded
    file_path = Column(String(500), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    # When 24h after two reviews with no defense: one reminder email was sent (see jobs/defense_reminder).
    defense_reminder_sent_at = Column(DateTime, nullable=True)
    # Committee tokosavorum rounds (handbook): last milestone that passed finalize; failed milestone blocks later rounds.
    tokosavorum_highest_passed = Column(Integer, nullable=False, default=0)
    tokosavorum_last_failed_milestone = Column(Integer, nullable=True)

    student = relationship("User", back_populates="submissions", foreign_keys=[student_id])
    subject = relationship("Subject", back_populates="submissions", foreign_keys=[subject_id])
    grades = relationship(
        "Grade",
        back_populates="submission",
        order_by="Grade.id",
        cascade="all, delete-orphan",
    )


class Grade(Base):
    __tablename__ = "grades"
    __table_args__ = (
        UniqueConstraint(
            "submission_id",
            "lecturer_id",
            "grade_kind",
            "milestone_number",
            name="uq_grade_sub_kind_milestone",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id"), nullable=False)
    lecturer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    # review = lecturer tokosavorum; defense = pashtpanutyun; committee_tokosavorum = handbook committee rounds
    grade_kind = Column(String(40), nullable=False, default="review")
    # 0 = review/defense; 1..3 = committee tokosavorum milestone index
    milestone_number = Column(Integer, nullable=False, default=0)

    score = Column(Integer, nullable=False)
    comment = Column(Text, default="")
    created_at = Column("graded_at", DateTime, default=datetime.utcnow)  # DB column is graded_at
    # Single-edit watermark: when a grader edits their own grade once, this is stamped and any further edit is refused.
    edited_at = Column(DateTime, nullable=True)

    submission = relationship("Submission", back_populates="grades")
    lecturer = relationship("User", back_populates="grades_given", foreign_keys=[lecturer_id])


class ChatThread(Base):
    """One conversation per (student, lecturer, subject) — only if student has a submission for that subject."""

    __tablename__ = "chat_threads"
    __table_args__ = (
        UniqueConstraint("student_id", "lecturer_id", "subject_id", name="uq_chat_thread_participants_subject"),
        Index("ix_chat_threads_student", "student_id"),
        Index("ix_chat_threads_lecturer", "lecturer_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    lecturer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    student = relationship("User", foreign_keys=[student_id])
    lecturer = relationship("User", foreign_keys=[lecturer_id])
    subject = relationship("Subject", foreign_keys=[subject_id])
    messages = relationship(
        "ChatMessage",
        back_populates="thread",
        cascade="all, delete-orphan",
    )


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(Integer, ForeignKey("chat_threads.id", ondelete="CASCADE"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    thread = relationship("ChatThread", back_populates="messages")
    sender = relationship("User", foreign_keys=[sender_id])
