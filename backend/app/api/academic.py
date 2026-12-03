from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.core.deps import get_current_user
from backend.app.database.session import get_db
from backend.app.models.academic import ClassRoom, Examination, Question, Subject
from backend.app.models.user import User, UserRole
from backend.app.schemas.academic import ExamOut, SubjectOut

router = APIRouter(prefix="/api/academic", tags=["Academic"])


@router.get("/subjects", response_model=List[SubjectOut])
def list_subjects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SubjectOut]:
    subjects = db.scalars(select(Subject).order_by(Subject.code)).all()
    return [SubjectOut.model_validate(s) for s in subjects]


@router.get("/classes")
def list_classes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    stmt = select(ClassRoom)
    if current_user.role == UserRole.TEACHER.value:
        stmt = stmt.where(ClassRoom.teacher_id == current_user.id)
    classes = db.scalars(stmt.order_by(ClassRoom.name)).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "section": c.section,
            "academic_year": c.academic_year,
            "subject_id": c.subject_id,
            "teacher_id": c.teacher_id,
        }
        for c in classes
    ]


@router.get("/exams", response_model=List[ExamOut])
def list_exams(
    subject_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ExamOut]:
    stmt = (
        select(Examination)
        .options(selectinload(Examination.questions).selectinload(Question.rubrics))
        .order_by(Examination.id.desc())
    )
    if current_user.role == UserRole.STUDENT.value:
        stmt = stmt.where(Examination.is_published.is_(True))
    else:
        stmt = stmt.where(Examination.teacher_id == current_user.id)
    if subject_id is not None:
        stmt = stmt.where(Examination.subject_id == subject_id)
    exams = db.scalars(stmt).all()
    return [ExamOut.model_validate(e) for e in exams]
