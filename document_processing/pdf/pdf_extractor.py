from pathlib import Path
from typing import Any, Dict, List

import fitz  # PyMuPDF

from document_processing.handwriting.ocr_engine import get_ocr_engine
from document_processing.image_processing.preprocessor import preprocess_answer_image


def extract_pdf_pages(pdf_path: Path, output_dir: Path) -> List[Dict[str, Any]]:
    """
    Extract text per page from a PDF using PyMuPDF.
    If a page is scanned (no embedded text), render it to PNG, preprocess with OpenCV, and run OCR.
    Preserves exact 1-based page order.
    """
    output_dir.mkdir(parents=True, exist_ok=True)
    doc = fitz.open(str(pdf_path))
    ocr = get_ocr_engine()
    pages_result: List[Dict[str, Any]] = []

    try:
        for idx, page in enumerate(doc, start=1):
            embedded_text = page.get_text("text").strip()
            pix = page.get_pixmap(dpi=180)
            rendered_path = output_dir / f"{pdf_path.stem}_page_{idx}.png"
            pix.save(str(rendered_path))

            if len(embedded_text) >= 15:
                pages_result.append(
                    {
                        "page_order": idx,
                        "text": embedded_text,
                        "confidence": 0.98,
                        "engine": "pymupdf-text",
                        "status": "completed",
                        "error": None,
                        "rendered_image_path": str(rendered_path),
                    }
                )
            else:
                processed_path = output_dir / f"{pdf_path.stem}_page_{idx}_proc.png"
                preprocess_answer_image(rendered_path, processed_path)
                ocr_res = ocr.extract_text_from_image(processed_path)
                pages_result.append(
                    {
                        "page_order": idx,
                        "text": ocr_res["text"],
                        "confidence": ocr_res["confidence"],
                        "engine": ocr_res["engine"],
                        "status": ocr_res["status"],
                        "error": ocr_res["error"],
                        "rendered_image_path": str(processed_path),
                    }
                )
    finally:
        doc.close()

    return pages_result
