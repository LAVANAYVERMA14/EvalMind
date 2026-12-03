import re
from typing import Dict, List


QUESTION_HEADER_RE = re.compile(
    r"(?im)^(?:\s*)(?:question\s+|q\.?\s*|ans(?:wer)?\.?\s*)(\d+[a-z]?)\s*[:\).\-]?\s*"
)


def segment_answers_by_question(full_text: str, default_label: str = "Q1") -> List[Dict[str, str]]:
    """Organize extracted answer text by detected question numbers."""
    cleaned = full_text.strip()
    if not cleaned:
        return []

    matches = list(QUESTION_HEADER_RE.finditer(cleaned))
    if not matches:
        return [{"question_label": default_label, "text": cleaned}]

    segments: List[Dict[str, str]] = []
    for idx, match in enumerate(matches):
        q_num = match.group(1).upper()
        label = f"Q{q_num}" if not q_num.startswith("Q") else q_num
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(cleaned)
        body = cleaned[start:end].strip()
        if body:
            segments.append({"question_label": label, "text": body})

    return segments or [{"question_label": default_label, "text": cleaned}]
