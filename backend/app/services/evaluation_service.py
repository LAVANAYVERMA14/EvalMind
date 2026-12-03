from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from agents.graph import evalmind_workflow
from backend.app.models.academic import Examination, Question, Rubric
from backend.app.models.evaluation import (
    AgentExecutionLog,
    Evaluation,
    EvaluationCriterion,
    Feedback,
)
from backend.app.models.learning import LearningGap, LearningResource
from backend.app.models.submission import Submission
from rag.retrieval.retriever import retrieve_relevant_chunks


def run_and_persist_evaluation(
    db: Session,
    submission: Submission,
    question: Question,
    answer_text: str,
    retrieved_context: Optional[List[Dict[str, Any]]] = None,
    ocr_confidence: float = 1.0,
) -> Evaluation:
    """Run the 10-agent LangGraph EvalMind workflow and persist Evaluation, Criteria, Feedback, Gaps, and AgentLogs."""
    rubrics = list(
        db.scalars(select(Rubric).where(Rubric.question_id == question.id).order_by(Rubric.order_index)).all()
    )
    rubric_dicts = [
        {
            "id": r.id,
            "criterion_name": r.criterion_name,
            "description": r.description,
            "max_marks": r.max_marks,
            "expected_points": r.expected_points,
        }
        for r in rubrics
    ]

    exam = db.get(Examination, question.examination_id)
    subject_id = exam.subject_id if exam else None

    if retrieved_context is None and subject_id is not None:
        resources = db.scalars(
            select(LearningResource).where(LearningResource.subject_id == subject_id)
        ).all()
        res_dicts = [
            {"id": r.id, "title": r.title, "topic": r.topic, "content_text": r.content_text}
            for r in resources
        ]
        retrieved_context = retrieve_relevant_chunks(
            query=f"{question.topic} {question.prompt}",
            resources=res_dicts,
            top_k=3,
        )

    final_state = evalmind_workflow.invoke(
        {
            "submission_id": submission.id,
            "submission_type": submission.submission_type,
            "raw_text": submission.raw_text or answer_text,
            "corrected_text": answer_text,
            "ocr_confidence": ocr_confidence,
            "question_id": question.id,
            "question_prompt": question.prompt,
            "topic": question.topic,
            "reference_answer": question.reference_answer,
            "expected_keywords": question.expected_keywords,
            "max_marks": question.max_marks,
            "rubric_criteria": rubric_dicts,
            "retrieved_context": retrieved_context or [],
            "agent_logs": [],
        }
    )

    eval_result = final_state["evaluation_result"]
    fb_result = final_state["feedback_result"]

    prev_version = db.scalar(
        select(Evaluation.evaluation_version)
        .where(Evaluation.submission_id == submission.id, Evaluation.question_id == question.id)
        .order_by(Evaluation.evaluation_version.desc())
    ) or 0

    evaluation = Evaluation(
        submission_id=submission.id,
        question_id=question.id,
        student_id=submission.student_id,
        input_answer=answer_text,
        reference_answer_snapshot=question.reference_answer,
        rubric_snapshot=rubric_dicts,
        question_version_snapshot={
            "question_number": question.question_number,
            "prompt": question.prompt,
            "topic": question.topic,
            "max_marks": question.max_marks,
            "expected_keywords": question.expected_keywords,
        },
        ai_score=eval_result["ai_score"],
        max_marks=question.max_marks,
        semantic_similarity=eval_result["semantic_similarity"],
        concept_coverage=eval_result["concept_coverage"],
        confidence=eval_result["confidence"],
        confidence_level=eval_result.get("confidence_level", "Medium"),
        needs_teacher_review=eval_result["needs_teacher_review"],
        review_reasons=final_state.get("review_reasons") or eval_result.get("review_reasons", []),
        review_status="pending_review" if eval_result["needs_teacher_review"] else "auto_published",
        is_published=True,
        evaluator_version=eval_result["evaluator_version"],
        model_name=eval_result["model_name"],
        provider_name=eval_result.get("provider_name", "local-sentence-transformer"),
        evaluation_version=prev_version + 1,
        retrieved_context=retrieved_context or [],
        visual_annotations=fb_result["visual_annotations"],
    )
    db.add(evaluation)
    db.flush()

    for cr in eval_result["criteria_scores"]:
        db.add(
            EvaluationCriterion(
                evaluation_id=evaluation.id,
                rubric_id=cr.get("rubric_id"),
                criterion_name=cr["criterion_name"],
                awarded_marks=cr["awarded_marks"],
                max_marks=cr["max_marks"],
                similarity_score=cr["similarity_score"],
                expected_concept=cr.get("expected_concept"),
                evidence=cr["evidence"],
                award_explanation=cr.get("award_explanation"),
                deduction_reason=cr.get("deduction_reason"),
                improvement_suggestion=cr.get("improvement_suggestion"),
            )
        )

    db.add(
        Feedback(
            evaluation_id=evaluation.id,
            conceptual_correctness=fb_result["conceptual_correctness"],
            answer_completeness=fb_result["answer_completeness"],
            strengths=fb_result["strengths"],
            missing_concepts=fb_result["missing_concepts"],
            incorrect_statements=fb_result["incorrect_statements"],
            suggestions=fb_result["suggestions"],
            overall_feedback=fb_result["overall_feedback"],
        )
    )

    for log_item in final_state.get("agent_logs", []):
        db.add(
            AgentExecutionLog(
                submission_id=submission.id,
                evaluation_id=evaluation.id,
                agent_name=log_item["agent_name"],
                status=log_item["status"],
                duration_ms=log_item["duration_ms"],
                summary=log_item["summary"],
                output_payload=log_item.get("output_payload", {}),
            )
        )

    now = datetime.now(timezone.utc)
    for concept in fb_result["missing_concepts"][:5]:
        existing_gap = db.scalar(
            select(LearningGap).where(
                LearningGap.student_id == submission.student_id,
                LearningGap.topic == question.topic,
                LearningGap.missing_concept == concept,
            )
        )
        if existing_gap:
            existing_gap.occurrence_count += 1
            existing_gap.is_resolved = False
            existing_gap.evaluation_id = evaluation.id
            existing_gap.severity = "high" if existing_gap.occurrence_count >= 3 else "medium"
            existing_gap.next_review_at = now + timedelta(days=1)
        else:
            db.add(
                LearningGap(
                    student_id=submission.student_id,
                    subject_id=subject_id,
                    evaluation_id=evaluation.id,
                    topic=question.topic,
                    missing_concept=concept,
                    explanation=f"Concept '{concept}' was missed in {question.topic} ({question.question_number}).",
                    severity="medium",
                    occurrence_count=1,
                    mastery_score=0.35,
                    next_review_at=now + timedelta(days=1),
                    repetition_interval_days=1,
                    is_resolved=False,
                )
            )

    submission.status = "evaluated"
    db.commit()

    return db.scalar(
        select(Evaluation)
        .options(selectinload(Evaluation.criteria_scores), selectinload(Evaluation.feedback))
        .where(Evaluation.id == evaluation.id)
    )
