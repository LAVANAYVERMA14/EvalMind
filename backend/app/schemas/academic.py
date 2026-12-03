from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class SubjectCreate(BaseModel):
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    description: Optional[str] = None


class SubjectOut(BaseModel):
    id: int
    code: str
    name: str
    description: Optional[str] = None

    model_config = {"from_attributes": True}


class RubricItemInput(BaseModel):
    criterion_name: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=2)
    max_marks: float = Field(ge=0)
    expected_points: List[str] = Field(default_factory=list)
    order_index: int = 0


class RubricOut(BaseModel):
    id: int
    question_id: int
    criterion_name: str
    description: str
    max_marks: float
    expected_points: List[str]
    order_index: int

    model_config = {"from_attributes": True}


class RubricBulkUpdateRequest(BaseModel):
    question_id: int
    criteria: List[RubricItemInput]


class QuestionCreate(BaseModel):
    examination_id: int
    question_number: str = Field(default="Q1", max_length=20)
    prompt: str = Field(min_length=5)
    topic: str = Field(default="General", max_length=120)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    question_type: str = Field(default="descriptive", max_length=30)
    max_marks: float = Field(gt=0)
    reference_answer: str = Field(min_length=5)
    expected_keywords: List[str] = Field(default_factory=list)
    rubrics: List[RubricItemInput] = Field(default_factory=list)


class QuestionOut(BaseModel):
    id: int
    examination_id: int
    question_number: str
    prompt: str
    topic: str
    difficulty: str
    question_type: str
    max_marks: float
    reference_answer: str
    expected_keywords: List[str]
    rubrics: List[RubricOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class ExamCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    subject_id: int
    class_id: Optional[int] = None
    exam_date: Optional[datetime] = None
    total_marks: float = Field(gt=0, default=100.0)
    is_published: bool = True
    instructions: Optional[str] = None


class ExamOut(BaseModel):
    id: int
    title: str
    subject_id: int
    class_id: Optional[int] = None
    teacher_id: int
    exam_date: Optional[datetime] = None
    total_marks: float
    is_published: bool
    instructions: Optional[str] = None
    questions: List[QuestionOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}
