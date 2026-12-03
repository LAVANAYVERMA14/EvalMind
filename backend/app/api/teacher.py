from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.core.deps import require_teacher
from backend.app.database.session import get_db
from backend.app.models.academic import ClassRoom, Enrollment, Examination, Question, Rubric, Subject
from backend.app.models.evaluation import Evaluation
from backend.app.models.learning import LearningGap
from backend.app.models.submission import Submission
from backend.app.models.user import User, UserRole
from backend.app.schemas.academic import (
    ExamCreate,
    ExamOut,
    QuestionCreate,
    QuestionOut,
    RubricBulkUpdateRequest,
    RubricOut,
)

router = APIRouter(prefix="/api/teacher", tags=["Teacher"])


def _teacher_exam_ids(db: Session, teacher_id: int) -> List[int]:
    return list(db.scalars(select(Examination.id).where(Examination.teacher_id == teacher_id)).all())


@router.get("/dashboard")
def get_teacher_dashboard(
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> dict:
    exam_ids = _teacher_exam_ids(db, current_user.id)
    total_exams = len(exam_ids)

    teacher_class_ids = list(
        db.scalars(select(ClassRoom.id).where(ClassRoom.teacher_id == current_user.id)).all()
    )
    if teacher_class_ids:
        total_students = (
            db.scalar(
                select(func.count(func.distinct(Enrollment.student_id))).where(
                    Enrollment.class_id.in_(teacher_class_ids)
                )
            )
            or 0
        )
    else:
        total_students = db.scalar(select(func.count(User.id)).where(User.role == UserRole.STUDENT.value)) or 0

    submissions = (
        db.scalars(select(Submission).where(Submission.examination_id.in_(exam_ids))).all() if exam_ids else []
    )
    total_submissions = len(submissions)
    sub_ids = [s.id for s in submissions]

    evaluations = (
        db.scalars(select(Evaluation).where(Evaluation.submission_id.in_(sub_ids))).all() if sub_ids else []
    )
    completed_evaluations = len(evaluations)
    pending_reviews = sum(1 for e in evaluations if e.needs_teacher_review or e.review_status == "pending_review")

    class_avg = 0.0
    student_scores: Dict[int, List[float]] = {}
    if evaluations:
        pcts = []
        for e in evaluations:
            eff = e.final_teacher_score if e.final_teacher_score is not None else e.ai_score
            pct = (eff / e.max_marks) * 100.0 if e.max_marks > 0 else 0.0
            pcts.append(pct)
            student_scores.setdefault(e.student_id, []).append(pct)
        class_avg = round(sum(pcts) / len(pcts), 2) if pcts else 0.0

    students_attention = []
    for stu_id, scores in student_scores.items():
        avg_s = round(sum(scores) / len(scores), 2)
        if avg_s < 60.0:
            stu = db.get(User, stu_id)
            if stu:
                reason = f"Average score {avg_s}% across {len(scores)} evaluation(s) is below the 60% threshold."
                if len(scores) >= 2 and scores[-1] < scores[0]:
                    reason = f"Performance declined from {round(scores[0], 1)}% to {round(scores[-1], 1)}% across recent evaluations."
                students_attention.append(
                    {
                        "student_id": stu.id,
                        "full_name": stu.full_name,
                        "email": stu.email,
                        "average_percentage": avg_s,
                        "evaluations_count": len(scores),
                        "reason": reason,
                    }
                )

    eval_ids = [e.id for e in evaluations]
    gaps = (
        db.scalars(select(LearningGap).where(LearningGap.evaluation_id.in_(eval_ids))).all() if eval_ids else []
    )
    concept_freq: Dict[str, int] = {}
    for g in gaps:
        concept_freq[g.missing_concept] = concept_freq.get(g.missing_concept, 0) + g.occurrence_count
    frequent_concepts = [
        {"concept": concept, "count": cnt}
        for concept, cnt in sorted(concept_freq.items(), key=lambda x: x[1], reverse=True)[:6]
    ]

    return {
        "teacher": {"id": current_user.id, "full_name": current_user.full_name, "email": current_user.email},
        "summary": {
            "total_students": total_students,
            "total_examinations": total_exams,
            "total_submissions": total_submissions,
            "pending_reviews": pending_reviews,
            "completed_evaluations": completed_evaluations,
            "class_average": class_avg,
        },
        "frequently_missed_concepts": frequent_concepts,
        "students_requiring_attention": students_attention,
    }


@router.post("/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
def create_exam(
    payload: ExamCreate,
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> ExamOut:
    subject = db.get(Subject, payload.subject_id)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found")

    exam = Examination(
        title=payload.title.strip(),
        subject_id=payload.subject_id,
        class_id=payload.class_id,
        teacher_id=current_user.id,
        exam_date=payload.exam_date,
        total_marks=payload.total_marks,
        is_published=payload.is_published,
        instructions=payload.instructions,
    )
    db.add(exam)
    db.commit()
    db.refresh(exam)
    return ExamOut.model_validate(exam)


@router.post("/questions", response_model=QuestionOut, status_code=status.HTTP_201_CREATED)
def create_question(
    payload: QuestionCreate,
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> QuestionOut:
    exam = db.get(Examination, payload.examination_id)
    if exam is None or exam.teacher_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found or unauthorized")

    if payload.rubrics:
        rubric_sum = round(sum(r.max_marks for r in payload.rubrics), 2)
        if abs(rubric_sum - payload.max_marks) > 0.01:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Rubric criterion marks ({rubric_sum}) must sum to question max_marks ({payload.max_marks})",
            )

    question = Question(
        examination_id=payload.examination_id,
        question_number=payload.question_number,
        prompt=payload.prompt.strip(),
        topic=payload.topic.strip(),
        difficulty=payload.difficulty,
        question_type=payload.question_type,
        max_marks=payload.max_marks,
        reference_answer=payload.reference_answer.strip(),
        expected_keywords=payload.expected_keywords,
    )
    db.add(question)
    db.flush()

    if payload.rubrics:
        for idx, r in enumerate(payload.rubrics):
            db.add(
                Rubric(
                    question_id=question.id,
                    criterion_name=r.criterion_name,
                    description=r.description,
                    max_marks=r.max_marks,
                    expected_points=r.expected_points,
                    order_index=r.order_index or idx + 1,
                )
            )
    else:
        # Default balanced rubric summing exactly to max_marks
        c1 = round(payload.max_marks * 0.4, 2)
        c2 = round(payload.max_marks * 0.3, 2)
        c3 = round(payload.max_marks - c1 - c2, 2)
        db.add_all(
            [
                Rubric(
                    question_id=question.id,
                    criterion_name="Conceptual Correctness",
                    description="Core conceptual accuracy compared against reference answer.",
                    max_marks=c1,
                    expected_points=payload.expected_keywords[:4],
                    order_index=1,
                ),
                Rubric(
                    question_id=question.id,
                    criterion_name="Completeness",
                    description="Coverage of key steps, arguments, and required sub-points.",
                    max_marks=c2,
                    expected_points=payload.expected_keywords,
                    order_index=2,
                ),
                Rubric(
                    question_id=question.id,
                    criterion_name="Explanation Quality & Relevance",
                    description="Clarity, precision, terminology, and supporting examples.",
                    max_marks=c3,
                    expected_points=[],
                    order_index=3,
                ),
            ]
        )

    db.commit()
    db.refresh(question)
    return QuestionOut.model_validate(question)


@router.post("/rubrics", response_model=List[RubricOut])
def update_rubrics(
    payload: RubricBulkUpdateRequest,
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> List[RubricOut]:
    question = db.get(Question, payload.question_id)
    if question is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    exam = db.get(Examination, question.examination_id)
    if exam is None or exam.teacher_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to edit this rubric")

    total = round(sum(c.max_marks for c in payload.criteria), 2)
    if abs(total - question.max_marks) > 0.01:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Rubric criteria total ({total}) must equal question max marks ({question.max_marks})",
        )

    existing = db.scalars(select(Rubric).where(Rubric.question_id == question.id)).all()
    for item in existing:
        db.delete(item)
    db.flush()

    created: List[Rubric] = []
    for idx, c in enumerate(payload.criteria):
        r = Rubric(
            question_id=question.id,
            criterion_name=c.criterion_name,
            description=c.description,
            max_marks=c.max_marks,
            expected_points=c.expected_points,
            order_index=c.order_index or idx + 1,
        )
        db.add(r)
        created.append(r)

    db.commit()
    for r in created:
        db.refresh(r)
    return [RubricOut.model_validate(r) for r in created]


@router.get("/students")
def list_students(
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> list[dict]:
    students = db.scalars(select(User).where(User.role == UserRole.STUDENT.value).order_by(User.full_name)).all()
    return [
        {
            "id": s.id,
            "full_name": s.full_name,
            "email": s.email,
        }
        for s in students
    ]
