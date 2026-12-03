import logging
import threading
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from PIL import Image

from backend.app.core.config import get_settings

logger = logging.getLogger("evalmind.ocr")


class OCREngine:
    """
    Modular OCR engine supporting TrOCR (handwriting) and RapidOCR/EasyOCR (printed text).
    Never fabricates OCR text when models are unavailable; flags for manual verification instead.
    """

    def __init__(self) -> None:
        self._trocr_processor = None
        self._trocr_model = None
        self._trocr_checked = False
        self._easyocr = None
        self._easyocr_checked = False

    def _load_easyocr(self):
        if self._easyocr_checked:
            return self._easyocr
        self._easyocr_checked = True
        settings = get_settings()
        if not settings.ENABLE_LOCAL_OCR_MODELS:
            return None
        try:
            import easyocr
            self._easyocr = easyocr.Reader(
                [x.strip() for x in settings.OCR_EASYOCR_LANGUAGES.split(",") if x.strip()],
                model_storage_directory=str(settings.model_cache_path / "easyocr"),
                user_network_directory=str(settings.model_cache_path / "easyocr"),
                gpu=False,
                verbose=False,
            )
            logger.info("Loaded EasyOCR from %s", settings.model_cache_path / "easyocr")
        except Exception as exc:
            logger.exception("EasyOCR unavailable: %s", exc)
        return self._easyocr

    @staticmethod
    def _handwritten_lines(image: Image.Image) -> List[Image.Image]:
        """Split a page into horizontal text bands before TrOCR inference."""
        import cv2
        import numpy as np
        gray = cv2.cvtColor(np.asarray(image), cv2.COLOR_RGB2GRAY)
        binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
        projection = (binary > 0).sum(axis=1)
        active = projection > max(2, int(gray.shape[1] * 0.01))
        bands = []
        start = None
        for idx, value in enumerate(active):
            if value and start is None:
                start = idx
            elif not value and start is not None:
                if idx - start >= 8:
                    bands.append((max(0, start - 8), min(gray.shape[0], idx + 8)))
                start = None
        if start is not None and len(active) - start >= 8:
            bands.append((max(0, start - 8), len(active)))
        return [image.crop((0, top, image.width, bottom)) for top, bottom in bands[:40]] or [image]

    def _load_trocr(self) -> bool:
        if self._trocr_checked:
            return self._trocr_model is not None
        self._trocr_checked = True
        settings = get_settings()
        if not settings.ENABLE_LOCAL_OCR_MODELS:
            return False
        try:
            from transformers import TrOCRProcessor, VisionEncoderDecoderModel

            self._trocr_processor = TrOCRProcessor.from_pretrained(
                settings.OCR_TROCR_MODEL, cache_dir=str(settings.model_cache_path / "huggingface")
            )
            self._trocr_model = VisionEncoderDecoderModel.from_pretrained(
                settings.OCR_TROCR_MODEL, cache_dir=str(settings.model_cache_path / "huggingface")
            )
            logger.info("Loaded cached TrOCR model: %s", settings.OCR_TROCR_MODEL)
            return True
        except Exception as exc:
            logger.info("Cached TrOCR model unavailable (%s).", exc)
            return False

    def extract_text_from_image(self, image_path: Path) -> Dict[str, Any]:
        if not image_path.exists():
            return {
                "text": "",
                "confidence": 0.0,
                "engine": "none",
                "status": "error",
                "error": f"Image not found: {image_path.name}",
                "bounding_boxes": [],
            }

        # 1. Try TrOCR if locally cached
        if self._load_trocr():
            try:
                image = Image.open(image_path).convert("RGB")
                lines = self._handwritten_lines(image)
                pixel_values = self._trocr_processor(images=lines, return_tensors="pt").pixel_values
                generated_ids = self._trocr_model.generate(pixel_values, max_new_tokens=128)
                text = "\n".join(t.strip() for t in self._trocr_processor.batch_decode(generated_ids, skip_special_tokens=True) if t.strip())
                return {
                    "text": text,
                    "confidence": 0.82 if text else 0.3,
                    "engine": "trocr-handwritten",
                    "status": "completed" if text else "low_confidence",
                    "error": None if text else "TrOCR extracted empty text; please type or verify.",
                    "bounding_boxes": [],
                }
            except Exception as exc:
                logger.warning("TrOCR inference failed: %s", exc)

        # Printed-text fallback. EasyOCR returns line-level boxes and confidence.
        reader = self._load_easyocr()
        if reader is not None:
            try:
                results = reader.readtext(str(image_path), detail=1, paragraph=False)
                results.sort(key=lambda item: (item[0][0][1], item[0][0][0]))
                text = "\n".join(item[1].strip() for item in results if item[1].strip())
                confidence = sum(float(item[2]) for item in results) / len(results) if results else 0.0
                boxes = [{"points": item[0], "text": item[1], "confidence": float(item[2])} for item in results]
                return {"text": text, "confidence": round(confidence, 3), "engine": "easyocr-printed",
                        "status": "completed" if text else "low_confidence", "error": None if text else "EasyOCR returned no text.",
                        "bounding_boxes": boxes}
            except Exception as exc:
                logger.exception("EasyOCR inference failed: %s", exc)

        # Honest fallback: do NOT fabricate OCR output
        return {
            "text": "",
            "confidence": 0.0,
            "engine": "manual-verification-required",
            "status": "manual_verification_required",
            "error": (
                "Local handwriting/printed OCR models are unavailable or failed to load. "
                "Please review the uploaded image beside the editor and enter/verify the answer text."
            ),
            "bounding_boxes": [],
        }


_ocr_singleton: OCREngine | None = None


def get_ocr_engine() -> OCREngine:
    global _ocr_singleton
    if _ocr_singleton is None:
        _ocr_singleton = OCREngine()
    return _ocr_singleton
