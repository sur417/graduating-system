from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Boolean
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


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False)  # student | lecturer | admin | committee

    faculty_id = Column(Integer, ForeignKey("faculties.id"), nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)

    email_verified = Column(Boolean, nullable=False, default=True)
    phone = Column(String(50), nullable=True)
    group_code = Column(String(100), nullable=True)

    submissions = relationship("Submission", back_populates="student", foreign_keys="Submission.student_id")
    grades_given = relationship("Grade", back_populates="lecturer", foreign_keys="Grade.lecturer_id")
    subjects_taught = relationship("Subject", back_populates="lecturer", foreign_keys="Subject.lecturer_id")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    lecturer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)

    lecturer = relationship("User", back_populates="subjects_taught", foreign_keys=[lecturer_id])
    department = relationship("Department", back_populates="subjects")
    submissions = relationship("Submission", back_populates="subject")


class Submission(Base):
    __tablename__ = "submissions"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=True)
    status = Column(String(50), default="submitted")  # submitted | graded
    file_path = Column(String(500), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("User", back_populates="submissions", foreign_keys=[student_id])
    subject = relationship("Subject", back_populates="submissions", foreign_keys=[subject_id])
    grade = relationship("Grade", back_populates="submission", uselist=False)


class Grade(Base):
    __tablename__ = "grades"

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id"), nullable=False, unique=True)
    lecturer_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    score = Column(Integer, nullable=False)
    comment = Column(Text, default="")
    created_at = Column("graded_at", DateTime, default=datetime.utcnow)  # DB column is graded_at

    submission = relationship("Submission", back_populates="grade")
    lecturer = relationship("User", back_populates="grades_given", foreign_keys=[lecturer_id])
