from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.core.deps import get_current_user, require_student
from backend.app.database.session import get_db
from backend.app.models.academic import Examination, Question, Subject
from backend.app.models.evaluation import Evaluation
from backend.app.models.submission import Submission
from backend.app.models.user import User, UserRole
from backend.app.services.evaluation_service import run_and_persist_evaluation

router = APIRouter(tags=["Submissions & Evaluations"])


class TypedSubmissionCreate(BaseModel):
    examination_id: int
    question_id: int
    answer_text: str = Field(min_length=1)
    evaluate_immediately: bool = True


class EvaluateRequest(BaseModel):
    submission_id: int
    question_id: Optional[int] = None
    answer_text: Optional[str] = None


def _serialize_evaluation(ev: Evaluation, db: Session) -> dict:
    q = db.get(Question, ev.question_id)
    exam = db.get(Examination, q.examination_id) if q else None
    subj = db.get(Subject, exam.subject_id) if exam else None
    effective_score = ev.final_teacher_score if ev.final_teacher_score is not None else ev.ai_score
    return {
        "id": ev.id,
        "submission_id": ev.submission_id,
        "question_id": ev.question_id,
        "student_id": ev.student_id,
        "question_number": q.question_number if q else "Q1",
        "question_prompt": q.prompt if q else "",
        "topic": q.topic if q else "General",
        "subject_name": subj.name if subj else "General",
        "input_answer": ev.input_answer,
        "ai_score": ev.ai_score,
        "final_teacher_score": ev.final_teacher_score,
        "effective_score": effective_score,
        "max_marks": ev.max_marks,
        "percentage": round((effective_score / ev.max_marks) * 100.0, 2) if ev.max_marks > 0 else 0.0,
        "semantic_similarity": ev.semantic_similarity,
        "concept_coverage": ev.concept_coverage,
        "confidence": ev.confidence,
        "confidence_level": ev.confidence_level,
        "needs_teacher_review": ev.needs_teacher_review,
        "review_reasons": ev.review_reasons,
        "review_status": ev.review_status,
        "evaluator_version": ev.evaluator_version,
        "model_name": ev.model_name,
        "provider_name": ev.provider_name,
        "evaluation_version": ev.evaluation_version,
        "visual_annotations": ev.visual_annotations,
        "retrieved_context": ev.retrieved_context,
        "criteria_scores": [
            {
                "id": c.id,
                "criterion_name": c.criterion_name,
                "awarded_marks": c.awarded_marks,
                "max_marks": c.max_marks,
                "similarity_score": c.similarity_score,
                "expected_concept": c.expected_concept,
                "evidence": c.evidence,
                "award_explanation": c.award_explanation,
                "deduction_reason": c.deduction_reason,
                "improvement_suggestion": c.improvement_suggestion,
            }
            for c in ev.criteria_scores
        ],
        "feedback": (
            {
                "conceptual_correctness": ev.feedback.conceptual_correctness,
                "answer_completeness": ev.feedback.answer_completeness,
                "strengths": ev.feedback.strengths,
                "missing_concepts": ev.feedback.missing_concepts,
                "incorrect_statements": ev.feedback.incorrect_statements,
                "suggestions": ev.feedback.suggestions,
                "overall_feedback": ev.feedback.overall_feedback,
            }
            if ev.feedback
            else None
        ),
        "created_at": ev.created_at.isoformat(),
    }


@router.post("/api/student/submissions", status_code=status.HTTP_201_CREATED)
def create_typed_submission(
    payload: TypedSubmissionCreate,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> dict:
    exam = db.get(Examination, payload.examination_id)
    if exam is None or not exam.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found")
    question = db.get(Question, payload.question_id)
    if question is None or question.examination_id != exam.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found in examination")

    submission = Submission(
        student_id=current_user.id,
        examination_id=exam.id,
        question_id=question.id,
        submission_type="typed",
        status="submitted",
        raw_text=payload.answer_text.strip(),
        corrected_text=payload.answer_text.strip(),
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)

    evaluation_data = None
    if payload.evaluate_immediately:
        ev = run_and_persist_evaluation(
            db=db,
            submission=submission,
            question=question,
            answer_text=payload.answer_text.strip(),
        )
        evaluation_data = _serialize_evaluation(ev, db)

    return {
        "submission": {
            "id": submission.id,
            "examination_id": submission.examination_id,
            "question_id": submission.question_id,
            "submission_type": submission.submission_type,
            "status": submission.status,
            "created_at": submission.created_at.isoformat(),
        },
        "evaluation": evaluation_data,
    }


@router.get("/api/student/submissions")
def list_student_submissions(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> List[dict]:
    subs = db.scalars(
        select(Submission)
        .where(Submission.student_id == current_user.id)
        .order_by(Submission.created_at.desc())
    ).all()
    return [
        {
            "id": s.id,
            "examination_id": s.examination_id,
            "question_id": s.question_id,
            "submission_type": s.submission_type,
            "status": s.status,
            "raw_text": s.raw_text,
            "corrected_text": s.corrected_text,
            "created_at": s.created_at.isoformat(),
        }
        for s in subs
    ]


@router.get("/api/student/evaluations")
def list_student_evaluations(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> List[dict]:
    evals = db.scalars(
        select(Evaluation)
        .options(selectinload(Evaluation.criteria_scores), selectinload(Evaluation.feedback))
        .where(Evaluation.student_id == current_user.id)
        .order_by(Evaluation.created_at.desc())
    ).all()
    return [_serialize_evaluation(ev, db) for ev in evals]


@router.post("/api/evaluate")
def evaluate_submission_endpoint(
    payload: EvaluateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    submission = db.get(Submission, payload.submission_id)
    if submission is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")
    if current_user.role == UserRole.STUDENT.value and submission.student_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to evaluate this submission")

    q_id = payload.question_id or submission.question_id
    if q_id is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="question_id is required")
    question = db.get(Question, q_id)
    if question is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")

    answer_text = (payload.answer_text or submission.corrected_text or submission.raw_text or "").strip()
    if not answer_text:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No answer text available to evaluate")

    ev = run_and_persist_evaluation(db=db, submission=submission, question=question, answer_text=answer_text)
    return _serialize_evaluation(ev, db)


@router.get("/api/evaluate/{evaluation_id}")
def get_evaluation_detail(
    evaluation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    ev = db.scalar(
        select(Evaluation)
        .options(selectinload(Evaluation.criteria_scores), selectinload(Evaluation.feedback))
        .where(Evaluation.id == evaluation_id)
    )
    if ev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evaluation not found")
    if current_user.role == UserRole.STUDENT.value and ev.student_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return _serialize_evaluation(ev, db)
