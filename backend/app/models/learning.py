from datetime import datetime
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.database.base import Base, TimestampMixin


class LearningGap(Base, TimestampMixin):
    __tablename__ = "learning_gaps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[Optional[int]] = mapped_column(ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    evaluation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("evaluations.id", ondelete="SET NULL"), nullable=True
    )
    topic: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    missing_concept: Mapped[str] = mapped_column(String(255), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    severity: Mapped[str] = mapped_column(String(30), default="medium", nullable=False)
    occurrence_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    successful_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    incorrect_attempts: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    latest_performance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    historical_performance: Mapped[List[float]] = mapped_column(JSON, default=list, nullable=False)
    mastery_score: Mapped[float] = mapped_column(Float, default=0.4, nullable=False)
    mastery_level: Mapped[str] = mapped_column(String(30), default="Weak", nullable=False)
    last_attempted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    next_review_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    repetition_interval_days: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class LearningResource(Base, TimestampMixin):
    __tablename__ = "learning_resources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True)
    uploaded_by_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    topic: Mapped[str] = mapped_column(String(120), default="General", nullable=False)
    resource_type: Mapped[str] = mapped_column(String(40), default="notes", nullable=False)
    stored_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    content_text: Mapped[str] = mapped_column(Text, nullable=False)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_indexed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class PracticeQuestion(Base, TimestampMixin):
    __tablename__ = "practice_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    learning_gap_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("learning_gaps.id", ondelete="SET NULL"), nullable=True
    )
    subject_id: Mapped[Optional[int]] = mapped_column(ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    topic: Mapped[str] = mapped_column(String(120), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(20), default="Medium", nullable=False)
    question_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    model_answer: Mapped[str] = mapped_column(Text, nullable=False)
    example_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    revision_material: Mapped[str] = mapped_column(Text, default="", nullable=False)
    student_attempt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attempt_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    attempt_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class StudyPlan(Base, TimestampMixin):
    __tablename__ = "study_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[Optional[int]] = mapped_column(ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    subject_name: Mapped[str] = mapped_column(String(150), nullable=False)
    exam_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    daily_hours: Mapped[float] = mapped_column(Float, default=2.0, nullable=False)
    syllabus_topics: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    weak_topics: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    timetable: Mapped[list] = mapped_column(JSON, default=list, nullable=False)


class MockExamAttempt(Base, TimestampMixin):
    __tablename__ = "mock_exam_attempts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    subject_id: Mapped[Optional[int]] = mapped_column(ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="in_progress", nullable=False)
    question_ids: Mapped[List[int]] = mapped_column(JSON, default=list, nullable=False)
    answers_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    flagged_questions: Mapped[List[int]] = mapped_column(JSON, default=list, nullable=False)
    total_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    max_marks: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    question_results: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    weak_topics: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
