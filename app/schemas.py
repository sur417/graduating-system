from datetime import datetime

from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Literal, Optional
import re
from app.core.work_completion_score import milestone_level, milestone_score_range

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
    group_id: Optional[int] = None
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

    @model_validator(mode="after")
    def student_requires_group(self) -> "UserCreate":
        if self.role == "student" and self.group_id is None:
            raise ValueError("Student registration requires a study group")
        return self


class StudentCreate(BaseModel):
    """Admin creates students with this schema. Validation: name, email format, password strength."""
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=72)
    group_id: int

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


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    captcha_token: str = ""

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        s = (v or "").strip()
        if not EMAIL_RE.match(s):
            raise ValueError("Invalid email format")
        return s.lower()


class ResetPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        s = (v or "").strip()
        if not EMAIL_RE.match(s):
            raise ValueError("Invalid email format")
        return s.lower()

    @field_validator("code")
    @classmethod
    def code_digits(cls, v: str) -> str:
        s = (v or "").strip()
        if not s.isdigit() or len(s) != 6:
            raise ValueError("Code must be 6 digits")
        return s

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return validate_password_strength(v)


class SubmissionResponse(BaseModel):
    id: int
    status: str
    file_path: str

    class Config:
        from_attributes = True

class GradeCreate(BaseModel):
    score: int = Field(ge=0, le=100)
    comment: str = Field(default="", max_length=2000)
    # review = lecturer tokosavorum; defense = committee pashtpanutyun (committee API only)
    grade_kind: Optional[Literal["review", "defense"]] = None


class TokosavorumGradeCreate(BaseModel):
    """Committee milestone (1–3): direct milestone score or rubric (completion % + matching level)."""

    milestone_number: int = Field(ge=1, le=3)
    score: Optional[int] = Field(None, ge=0, le=100)
    completion_percent: Optional[float] = Field(None, ge=0.0, le=100.0)
    level: Optional[Literal["I", "II", "III"]] = None
    previous_score: Optional[int] = Field(
        None,
        ge=0,
        le=10,
        description="If set with rubric entry, stagnation rule: same band as last check → 0 points.",
    )
    comment: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def rubric_or_direct(self) -> "TokosavorumGradeCreate":
        has_direct = self.score is not None
        has_rubric = self.completion_percent is not None and self.level is not None
        if has_direct and has_rubric:
            raise ValueError("Provide either direct score or completion_percent+level, not both")
        if not has_direct and not has_rubric:
            raise ValueError("Provide direct score or both completion_percent and level (I/II/III)")
        if has_direct:
            mn, mx = milestone_score_range(self.milestone_number)
            direct = int(self.score)  # already validated not None
            if direct < mn or direct > mx:
                raise ValueError(
                    f"Direct score for milestone {self.milestone_number} must be in range {mn}..{mx}"
                )
            if self.previous_score is not None:
                raise ValueError("previous_score is only allowed with rubric scoring")
        else:
            expected = milestone_level(self.milestone_number)
            if self.level != expected:
                raise ValueError(
                    f"Rubric level must match milestone {self.milestone_number}: expected {expected}"
                )
        return self


class TokosavorumFinalizeRequest(BaseModel):
    milestone_number: int = Field(ge=1, le=3)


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


class StudentGroupCreate(BaseModel):
    code: str = Field(min_length=1, max_length=100)
    department_id: int

    @field_validator("code", mode="before")
    @classmethod
    def strip_code(cls, v):
        if isinstance(v, str):
            s = v.strip()
            if not s:
                raise ValueError("Group code is required")
            return s
        return v


class StudentGroupUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=1, max_length=100)
    department_id: Optional[int] = None

    @field_validator("code", mode="before")
    @classmethod
    def strip_optional_code(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            s = v.strip()
            return s if s else None
        return v


class SubjectCreate(BaseModel):
    """``name`` optional for ``graduation`` when ``department_id`` is set (department-wide diploma slot)."""

    name: Optional[str] = Field(None, max_length=200)
    lecturer_id: Optional[int] = None
    department_id: Optional[int] = None
    group_id: Optional[int] = None
    work_kind: Literal["graduation", "course"] = "graduation"

    @field_validator("name", mode="before")
    @classmethod
    def strip_optional_name(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            s = v.strip()
            return s if s else None
        return v

    @model_validator(mode="after")
    def validate_name_and_department(self):
        if self.work_kind == "course":
            if not self.name:
                raise ValueError("Course subjects require a subject name.")
        elif self.work_kind == "graduation":
            if not self.name and self.department_id is None:
                raise ValueError("Graduation without a subject name requires a department.")
        return self


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    lecturer_id: Optional[int] = None
    department_id: Optional[int] = None
    group_id: Optional[int] = None
    work_kind: Optional[Literal["graduation", "course"]] = None


class WorkKindSchedulePut(BaseModel):
    """Replace schedule fields (null clears)."""

    first_tokosavorum_at: Optional[datetime] = None
    second_tokosavorum_at: Optional[datetime] = None
    third_tokosavorum_at: Optional[datetime] = None
    defense_deadline_at: Optional[datetime] = None


class CommitteeDepartmentAssign(BaseModel):
    """Which department’s graduation work this committee member handles (subject.department_id must match)."""

    department_id: Optional[int] = None


class CommitteeChairPut(BaseModel):
    """At most one committee user may be head; only the head may edit work-kind schedules (admin can too)."""

    is_chair: bool = False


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


class ChatMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=4000)

    @field_validator("body", mode="before")
    @classmethod
    def strip_body(cls, v):
        if isinstance(v, str):
            return v.strip()
        return v


class ChatOpenThreadRequest(BaseModel):
    subject_id: int = Field(ge=1)
    """When the opener is a lecturer, which student to chat with (must have a submission for subject_id)."""
    student_id: Optional[int] = Field(default=None, ge=1)
