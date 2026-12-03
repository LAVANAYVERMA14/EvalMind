from typing import Any, Dict, List


def generate_explainable_feedback(
    evaluation_result: Dict[str, Any],
    student_answer: str,
    max_marks: float,
) -> Dict[str, Any]:
    semantic = evaluation_result["semantic_details"]
    ai_score = evaluation_result["ai_score"]
    ratio = ai_score / max_marks if max_marks > 0 else 0.0
    contradictions: List[str] = semantic.get("contradictions", [])
    matched_concepts: List[str] = semantic.get("matched_concepts", [])
    missing_concepts: List[str] = semantic.get("missing_concepts", [])

    if not student_answer.strip():
        correctness = "No Answer Provided"
        completeness = "Empty"
    elif contradictions and ratio < 0.5:
        correctness = "Contains Conceptual Errors"
        completeness = "Incomplete"
    elif ratio >= 0.82:
        correctness = "Conceptually Correct"
        completeness = "Complete" if not missing_concepts else "Mostly Complete"
    elif ratio >= 0.55:
        correctness = "Mostly Correct"
        completeness = "Partially Complete"
    elif ratio >= 0.25:
        correctness = "Partially Correct"
        completeness = "Incomplete"
    else:
        correctness = "Incorrect or Off-Topic"
        completeness = "Incomplete"

    strengths: List[str] = []
    if matched_concepts:
        strengths.append(f"Correctly covered key concepts: {', '.join(matched_concepts[:5])}.")
    for sent, score in semantic.get("matched_sentences", []):
        if score >= 0.52 and len(strengths) < 4:
            strengths.append(f"Strong explanation: \"{sent[:130]}\"")
    if not strengths and ratio >= 0.35:
        strengths.append("Response shows partial topical relevance to the question.")

    suggestions: List[str] = []
    if missing_concepts:
        suggestions.append(f"Review and include these missing concepts: {', '.join(missing_concepts[:5])}.")
    if contradictions:
        suggestions.append("Verify factual definitions carefully to resolve contradictory statements.")
    for cr in evaluation_result.get("criteria_scores", []):
        if cr["awarded_marks"] < cr["max_marks"] and cr.get("deduction_reason") and len(suggestions) < 4:
            suggestions.append(f"{cr['criterion_name']}: {cr['deduction_reason']}")
    if not suggestions:
        suggestions.append("Excellent answer structure—maintain this clarity with concrete technical examples.")

    overall = (
        f"Awarded {ai_score}/{max_marks} marks ({round(ratio * 100, 1)}%). "
        f"Assessment: {correctness} ({completeness}). "
        f"Concept coverage: {round(evaluation_result['concept_coverage'] * 100, 1)}%, "
        f"Semantic alignment: {round(evaluation_result['semantic_similarity'] * 100, 1)}%."
    )
    if missing_concepts:
        overall += f" Key gaps identified in: {', '.join(missing_concepts[:3])}."

    # Text-level visual annotations for feedback highlighting
    annotations = []
    for sent, score in semantic.get("matched_sentences", []):
        label = "correct" if score >= 0.5 else ("incomplete" if score >= 0.32 else "error_or_offtopic")
        annotations.append({"text": sent, "status": label, "alignment": score})

    return {
        "conceptual_correctness": correctness,
        "answer_completeness": completeness,
        "strengths": strengths,
        "missing_concepts": missing_concepts,
        "incorrect_statements": contradictions,
        "suggestions": suggestions,
        "overall_feedback": overall,
        "visual_annotations": annotations,
    }
