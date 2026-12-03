from pathlib import Path
from typing import Tuple

import cv2
import numpy as np


def preprocess_answer_image(
    input_path: Path,
    output_path: Path,
    rotation_degrees: int = 0,
) -> Tuple[Path, dict]:
    """
    Apply OpenCV preprocessing: user rotation, grayscale, denoising, CLAHE contrast enhancement,
    and deskew estimation. Returns (output_path, metadata).
    """
    img = cv2.imread(str(input_path))
    if img is None:
        raise ValueError(f"Unable to read image file: {input_path.name}")

    rot = rotation_degrees % 360
    if rot == 90:
        img = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
    elif rot == 180:
        img = cv2.rotate(img, cv2.ROTATE_180)
    elif rot == 270:
        img = cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    denoised = cv2.fastNlMeansDenoising(gray, h=10, templateWindowSize=7, searchWindowSize=21)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(denoised)

    # Estimate subtle skew angle via minAreaRect on inverted binary foreground
    _, thresh = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    coords = np.column_stack(np.where(thresh > 0))
    skew_angle = 0.0
    if len(coords) > 100:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
        if 0.5 < abs(angle) < 12.0:
            skew_angle = round(float(angle), 2)
            h, w = enhanced.shape[:2]
            center = (w // 2, h // 2)
            mat = cv2.getRotationMatrix2D(center, skew_angle, 1.0)
            enhanced = cv2.warpAffine(
                enhanced, mat, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
            )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_path), enhanced)

    return output_path, {
        "width": int(enhanced.shape[1]),
        "height": int(enhanced.shape[0]),
        "applied_rotation": rot,
        "deskew_angle": skew_angle,
    }
