from pydantic import BaseModel, Field, field_validator
from typing import Literal, Optional
import re

RoleType = Literal["student", "lecturer", "admin", "committee"]

# Simple email-like validation (no extra dependency)
EMAIL_RE = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")


def validate_password_strength(v: str) -> str:
    """Require min 8 chars, at least one uppercase and one lowercase letter."""
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not re.search(r"[A-Z]", v):
        raise ValueError("Password must contain at least one uppercase letter")
    if not re.search(r"[a-z]", v):
        raise ValueError("Password must contain at least one lowercase letter")
    return v


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=72)  # bcrypt limit
    role: RoleType
    phone: Optional[str] = Field(None, max_length=50)
    group_code: Optional[str] = Field(None, max_length=100)

    @field_validator("phone", "group_code", mode="before")
    @classmethod
    def empty_optional_str(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            s = v.strip()
            return s if s else None
        return v

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return validate_password_strength(v)


class StudentCreate(BaseModel):
    """Admin creates students with this schema. Validation: name, email format, password strength."""
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return validate_password_strength(v)


class LecturerCreate(BaseModel):
    """Admin creates lecturers with this schema. Same fields as StudentCreate."""
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return validate_password_strength(v)


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str

    class Config:
        from_attributes = True  # pydantic v2

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str


class VerifyOtpRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    otp: str = Field(min_length=4, max_length=8)


class ResendOtpRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)

class SubmissionResponse(BaseModel):
    id: int
    status: str
    file_path: str

    class Config:
        from_attributes = True

class GradeCreate(BaseModel):
    score: int = Field(ge=0, le=100)
    comment: str = Field(default="", max_length=2000)

class GradeResponse(BaseModel):
    id: int
    submission_id: int
    lecturer_id: int
    score: int
    comment: str

    class Config:
        from_attributes = True


class FacultyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class FacultyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)


class DepartmentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    faculty_id: int


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    faculty_id: Optional[int] = None


class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    lecturer_id: Optional[int] = None
    department_id: Optional[int] = None


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    lecturer_id: Optional[int] = None
    department_id: Optional[int] = None


class CommitteeMemberCreate(BaseModel):
    """Same as LecturerCreate: name, email, password for committee member."""
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return validate_password_strength(v)
