from pathlib import Path
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import get_settings
from backend.app.core.deps import get_current_user
from backend.app.database.session import get_db
from backend.app.models.academic import Examination, Question
from backend.app.models.submission import ExtractedAnswer, Submission, SubmissionFile
from backend.app.models.user import User, UserRole
from backend.app.services.evaluation_service import run_and_persist_evaluation
from document_processing.handwriting.ocr_engine import get_ocr_engine
from document_processing.image_processing.preprocessor import preprocess_answer_image
from document_processing.pdf.pdf_extractor import extract_pdf_pages
from document_processing.question_detection.segmenter import segment_answers_by_question

router = APIRouter(prefix="/api/documents", tags=["Documents & OCR"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
ALLOWED_MIME_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".pdf": "application/pdf"}


class ProcessRequest(BaseModel):
    submission_id: int


class CorrectedTextRequest(BaseModel):
    corrected_text: str = Field(min_length=1)
    evaluate_now: bool = True


def _to_storage_url(abs_path: Optional[str]) -> Optional[str]:
    if not abs_path:
        return None
    settings = get_settings()
    try:
        rel = Path(abs_path).resolve().relative_to(settings.storage_path.resolve())
        return f"/storage/{rel.as_posix()}"
    except Exception:
        return None


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_documents(
    examination_id: int = Form(...),
    question_id: int = Form(...),
    rotations: Optional[str] = Form(default=None),
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    exam = db.get(Examination, examination_id)
    if exam is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Examination not found")
    question = db.get(Question, question_id)
    if question is None or question.examination_id != exam.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    if not files:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="At least one file is required")

    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    rot_list = [int(x) for x in rotations.split(",") if x.strip().isdigit()] if rotations else []

    sub_type = "pdf" if any(Path(f.filename or "").suffix.lower() == ".pdf" for f in files) else "image"
    submission = Submission(
        student_id=current_user.id,
        examination_id=exam.id,
        question_id=question.id,
        submission_type=sub_type,
        status="uploaded",
    )
    db.add(submission)
    db.flush()

    upload_dir = settings.storage_path / "uploads" / f"sub_{submission.id}"
    upload_dir.mkdir(parents=True, exist_ok=True)

    saved_files = []
    for idx, up in enumerate(files, start=1):
        ext = Path(up.filename or "").suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unsupported file type '{ext}'. Allowed: JPG, JPEG, PNG, PDF.",
            )
        if up.content_type and up.content_type.lower() != ALLOWED_MIME_TYPES[ext]:
            raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="File MIME type does not match its extension")
        content = await up.read()
        if len(content) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File '{up.filename}' exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit.",
            )
        safe_name = f"page_{idx:02d}_{uuid.uuid4().hex[:8]}{ext}"
        dest = upload_dir / safe_name
        dest.write_bytes(content)

        rot_deg = rot_list[idx - 1] if idx - 1 < len(rot_list) else 0
        sf = SubmissionFile(
            submission_id=submission.id,
            original_filename=up.filename or safe_name,
            stored_path=str(dest),
            mime_type=up.content_type or "application/octet-stream",
            file_size_bytes=len(content),
            page_order=idx,
            rotation_degrees=rot_deg,
            ocr_status="pending",
        )
        db.add(sf)
        saved_files.append(sf)

    db.commit()
    return {
        "submission_id": submission.id,
        "status": submission.status,
        "files": [
            {
                "id": f.id,
                "original_filename": f.original_filename,
                "page_order": f.page_order,
                "url": _to_storage_url(f.stored_path),
            }
            for f in saved_files
        ],
    }


@router.post("/process")
def process_documents(
    payload: ProcessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    submission = db.get(Submission, payload.submission_id)
    if submission is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")
    if current_user.role == UserRole.STUDENT.value and submission.student_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    files = list(
        db.scalars(
            select(SubmissionFile)
            .where(SubmissionFile.submission_id == submission.id)
            .order_by(SubmissionFile.page_order)
        ).all()
    )
    if not files:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No files found for submission")

    settings = get_settings()
    proc_dir = settings.storage_path / "processed" / f"sub_{submission.id}"
    proc_dir.mkdir(parents=True, exist_ok=True)
    ocr = get_ocr_engine()

    combined_texts: List[str] = []
    confidences: List[float] = []

    for sf in files:
        src = Path(sf.stored_path)
        if src.suffix.lower() == ".pdf":
            pages = extract_pdf_pages(src, proc_dir)
            page_texts = [p["text"] for p in pages if p["text"]]
            sf.extracted_text = "\n\n".join(page_texts)
            sf.ocr_engine = pages[0]["engine"] if pages else "pymupdf"
            sf.ocr_confidence = (
                round(sum(p["confidence"] for p in pages) / len(pages), 3) if pages else 0.0
            )
            sf.ocr_status = "completed" if sf.extracted_text else "manual_verification_required"
            sf.ocr_error = next((p["error"] for p in pages if p.get("error")), None)
            if pages:
                sf.processed_path = pages[0].get("rendered_image_path")
        else:
            proc_img = proc_dir / f"proc_{src.stem}.png"
            preprocess_answer_image(src, proc_img, rotation_degrees=sf.rotation_degrees)
            sf.processed_path = str(proc_img)
            ocr_res = ocr.extract_text_from_image(proc_img)
            sf.extracted_text = ocr_res["text"]
            sf.ocr_engine = ocr_res["engine"]
            sf.ocr_confidence = ocr_res["confidence"]
            sf.ocr_status = ocr_res["status"]
            sf.ocr_error = ocr_res["error"]
            sf.bounding_boxes = ocr_res["bounding_boxes"]

        if sf.extracted_text:
            combined_texts.append(sf.extracted_text)
        confidences.append(sf.ocr_confidence or 0.0)

    full_text = "\n\n".join(combined_texts).strip()
    avg_conf = round(sum(confidences) / len(confidences), 3) if confidences else 0.0
    submission.raw_text = full_text
    submission.status = "awaiting_verification" if avg_conf < 0.75 or not full_text else "ocr_completed"

    segments = segment_answers_by_question(full_text) or [{"question_label": "Q1", "text": full_text}]
    for seg in segments:
        db.add(
            ExtractedAnswer(
                submission_id=submission.id,
                question_id=submission.question_id,
                detected_question_label=seg["question_label"],
                raw_ocr_text=seg["text"],
                verified_text=seg["text"],
                ocr_confidence=avg_conf,
                needs_verification=avg_conf < 0.75 or not full_text,
                is_verified_by_user=False,
            )
        )

    db.commit()
    return get_extracted_text(submission.id, current_user, db)


@router.get("/{submission_id}/extracted-text")
def get_extracted_text(
    submission_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    submission = db.get(Submission, submission_id)
    if submission is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")
    if current_user.role == UserRole.STUDENT.value and submission.student_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    files = list(
        db.scalars(
            select(SubmissionFile)
            .where(SubmissionFile.submission_id == submission.id)
            .order_by(SubmissionFile.page_order)
        ).all()
    )

    return {
        "submission_id": submission.id,
        "status": submission.status,
        "raw_text": submission.raw_text or "",
        "corrected_text": submission.corrected_text or submission.raw_text or "",
        "files": [
            {
                "id": f.id,
                "original_filename": f.original_filename,
                "page_order": f.page_order,
                "original_url": _to_storage_url(f.stored_path),
                "processed_url": _to_storage_url(f.processed_path),
                "ocr_status": f.ocr_status,
                "ocr_engine": f.ocr_engine,
                "ocr_confidence": f.ocr_confidence,
                "ocr_error": f.ocr_error,
                "extracted_text": f.extracted_text or "",
            }
            for f in files
        ],
    }


@router.put("/{submission_id}/corrected-text")
def save_corrected_text(
    submission_id: int,
    payload: CorrectedTextRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    submission = db.get(Submission, submission_id)
    if submission is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")
    if current_user.role == UserRole.STUDENT.value and submission.student_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    submission.corrected_text = payload.corrected_text.strip()
    submission.status = "verified"

    extracted = db.scalars(
        select(ExtractedAnswer).where(ExtractedAnswer.submission_id == submission.id)
    ).all()
    for ex in extracted:
        ex.verified_text = submission.corrected_text
        ex.is_verified_by_user = True
        ex.needs_verification = False

    db.commit()

    evaluation_id = None
    if payload.evaluate_now and submission.question_id:
        question = db.get(Question, submission.question_id)
        if question:
            ev = run_and_persist_evaluation(
                db=db,
                submission=submission,
                question=question,
                answer_text=submission.corrected_text,
            )
            evaluation_id = ev.id

    return {
        "submission_id": submission.id,
        "status": submission.status,
        "evaluation_id": evaluation_id,
    }
