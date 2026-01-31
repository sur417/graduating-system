from pydantic import BaseModel, Field, field_validator
from typing import Literal, Optional
import re

RoleType = Literal["student", "lecturer", "admin"]

# Simple email-like validation (no extra dependency)
EMAIL_RE = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")

class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=4, max_length=72)  # bcrypt limit
    role: RoleType

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()


class StudentCreate(BaseModel):
    """Admin creates students with this schema. Validation: name, email format, password length."""
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=4, max_length=72)

    @field_validator("email")
    @classmethod
    def email_format(cls, v: str) -> str:
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email format")
        return v.lower()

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


class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    lecturer_id: Optional[int] = None


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    lecturer_id: Optional[int] = None
