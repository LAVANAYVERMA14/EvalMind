from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(pattern="^(STUDENT|TEACHER)$")
    department: str = Field(default="Computer Science", max_length=120)
    roll_number: Optional[str] = Field(default=None, max_length=50)
    semester: int = Field(default=6, ge=1, le=12)
    employee_id: Optional[str] = Field(default=None, max_length=50)
    designation: str = Field(default="Assistant Professor", max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class StudentProfileOut(BaseModel):
    roll_number: Optional[str] = None
    department: str
    semester: int
    learning_goal: Optional[str] = None

    model_config = {"from_attributes": True}


class TeacherProfileOut(BaseModel):
    employee_id: Optional[str] = None
    department: str
    designation: str

    model_config = {"from_attributes": True}


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    student_profile: Optional[StudentProfileOut] = None
    teacher_profile: Optional[TeacherProfileOut] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
