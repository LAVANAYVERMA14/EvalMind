from typing import Any, Dict, List, Optional, TypedDict


class EvalMindState(TypedDict, total=False):
    submission_id: Optional[int]
    submission_type: str  # typed | image | pdf | voice
    raw_text: str
    corrected_text: str
    file_paths: List[str]
    ocr_confidence: float
    ocr_errors: List[str]
    detected_segments: List[Dict[str, str]]
    question_id: int
    question_prompt: str
    topic: str
    reference_answer: str
    expected_keywords: List[str]
    max_marks: float
    rubric_criteria: List[Dict[str, Any]]
    answer_analysis: Dict[str, Any]
    retrieved_context: List[Dict[str, Any]]
    evaluation_result: Dict[str, Any]
    feedback_result: Dict[str, Any]
    knowledge_gaps: List[Dict[str, Any]]
    practice_recommendations: List[Dict[str, Any]]
    needs_teacher_review: bool
    review_reasons: List[str]
    confidence_level: str
    errors: List[str]
    agent_logs: List[Dict[str, Any]]
