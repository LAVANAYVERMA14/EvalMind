from typing import List, Optional

from sqlalchemy import Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.database.base import Base, TimestampMixin


class Submission(Base, TimestampMixin):
    __tablename__ = "submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    examination_id: Mapped[int] = mapped_column(
        ForeignKey("examinations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("questions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    submission_type: Mapped[str] = mapped_column(String(30), default="typed", nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="submitted", nullable=False, index=True)
    raw_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    corrected_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_bulk: Mapped[bool] = mapped_column(default=False, nullable=False)
    uploaded_by_teacher_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    files: Mapped[List["SubmissionFile"]] = relationship(back_populates="submission", cascade="all, delete-orphan")
    extracted_answers: Mapped[List["ExtractedAnswer"]] = relationship(
        back_populates="submission", cascade="all, delete-orphan"
    )
    audio_submissions: Mapped[List["AudioSubmission"]] = relationship(
        back_populates="submission", cascade="all, delete-orphan"
    )


class SubmissionFile(Base, TimestampMixin):
    __tablename__ = "submission_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_path: Mapped[str] = mapped_column(String(500), nullable=False)
    processed_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    page_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rotation_degrees: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ocr_status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False)
    ocr_engine: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    ocr_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    ocr_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extracted_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    bounding_boxes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    submission: Mapped["Submission"] = relationship(back_populates="files")


class ExtractedAnswer(Base, TimestampMixin):
    __tablename__ = "extracted_answers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("questions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    detected_question_label: Mapped[str] = mapped_column(String(30), default="Q1", nullable=False)
    raw_ocr_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    verified_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    ocr_confidence: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    needs_verification: Mapped[bool] = mapped_column(default=False, nullable=False)
    is_verified_by_user: Mapped[bool] = mapped_column(default=False, nullable=False)
    source_boxes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    submission: Mapped["Submission"] = relationship(back_populates="extracted_answers")


class AudioSubmission(Base, TimestampMixin):
    __tablename__ = "audio_submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_path: Mapped[str] = mapped_column(String(500), nullable=False)
    duration_seconds: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    transcription_status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False)
    transcription_engine: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    transcript_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_transcript: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    submission: Mapped["Submission"] = relationship(back_populates="audio_submissions")
