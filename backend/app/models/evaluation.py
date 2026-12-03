from typing import List, Optional

from sqlalchemy import Boolean, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.database.base import Base, TimestampMixin


class Evaluation(Base, TimestampMixin):
    __tablename__ = "evaluations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    input_answer: Mapped[str] = mapped_column(Text, nullable=False)
    reference_answer_snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    rubric_snapshot: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    ai_score: Mapped[float] = mapped_column(Float, nullable=False)
    final_teacher_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    max_marks: Mapped[float] = mapped_column(Float, nullable=False)
    semantic_similarity: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    concept_coverage: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.8, nullable=False)

    needs_teacher_review: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    review_status: Mapped[str] = mapped_column(String(30), default="auto_published", nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    evaluator_version: Mapped[str] = mapped_column(String(80), default="evalmind-v1.0-deterministic", nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), default="all-MiniLM-L6-v2", nullable=False)
    provider_name: Mapped[str] = mapped_column(String(80), default="local-sentence-transformer", nullable=False)
    evaluation_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    confidence_level: Mapped[str] = mapped_column(String(20), default="Medium", nullable=False)
    review_reasons: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    question_version_snapshot: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    retrieved_context: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    visual_annotations: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    criteria_scores: Mapped[List["EvaluationCriterion"]] = relationship(
        back_populates="evaluation", cascade="all, delete-orphan"
    )
    feedback: Mapped[Optional["Feedback"]] = relationship(
        back_populates="evaluation", uselist=False, cascade="all, delete-orphan"
    )
    teacher_reviews: Mapped[List["TeacherReview"]] = relationship(
        back_populates="evaluation", cascade="all, delete-orphan"
    )


class EvaluationCriterion(Base, TimestampMixin):
    __tablename__ = "evaluation_criteria"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    evaluation_id: Mapped[int] = mapped_column(
        ForeignKey("evaluations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rubric_id: Mapped[Optional[int]] = mapped_column(ForeignKey("rubrics.id", ondelete="SET NULL"), nullable=True)
    criterion_name: Mapped[str] = mapped_column(String(120), nullable=False)
    awarded_marks: Mapped[float] = mapped_column(Float, nullable=False)
    max_marks: Mapped[float] = mapped_column(Float, nullable=False)
    similarity_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    expected_concept: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence: Mapped[str] = mapped_column(Text, default="", nullable=False)
    award_explanation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    deduction_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    improvement_suggestion: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    evaluation: Mapped["Evaluation"] = relationship(back_populates="criteria_scores")


class Feedback(Base, TimestampMixin):
    __tablename__ = "feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    evaluation_id: Mapped[int] = mapped_column(
        ForeignKey("evaluations.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    conceptual_correctness: Mapped[str] = mapped_column(String(80), default="Partially Correct", nullable=False)
    answer_completeness: Mapped[str] = mapped_column(String(80), default="Partial", nullable=False)
    strengths: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    missing_concepts: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    incorrect_statements: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    suggestions: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    overall_feedback: Mapped[str] = mapped_column(Text, nullable=False)

    evaluation: Mapped["Evaluation"] = relationship(back_populates="feedback")


class TeacherReview(Base, TimestampMixin):
    __tablename__ = "teacher_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    evaluation_id: Mapped[int] = mapped_column(
        ForeignKey("evaluations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    teacher_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ai_score_snapshot: Mapped[float] = mapped_column(Float, nullable=False)
    teacher_score: Mapped[float] = mapped_column(Float, nullable=False)
    score_difference: Mapped[float] = mapped_column(Float, nullable=False)
    criterion_disagreements: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    action: Mapped[str] = mapped_column(String(30), default="approved", nullable=False)
    comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    override_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    evaluation: Mapped["Evaluation"] = relationship(back_populates="teacher_reviews")


class AgentExecutionLog(Base, TimestampMixin):
    __tablename__ = "agent_execution_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("submissions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    evaluation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("evaluations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(30), default="completed", nullable=False)
    duration_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    output_payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
