from typing import Any, Dict, List

from ai_engine.embeddings.embedder import get_embedder
from ai_engine.evaluation.llm_provider import call_configured_llm_json, is_llm_configured
from ai_engine.semantic.similarity import (
    analyze_semantic_alignment,
    cosine_similarity,
    split_sentences,
    tokenize_content,
)


def _round_half(value: float) -> float:
    return round(value * 2.0) / 2.0


def _score_criterion_deterministic(
    criterion: Dict[str, Any],
    student_answer: str,
    reference_answer: str,
    semantic_analysis: Dict[str, Any],
) -> Dict[str, Any]:
    max_marks = float(criterion["max_marks"])
    if max_marks <= 0:
        return {
            "rubric_id": criterion.get("id"),
            "criterion_name": criterion["criterion_name"],
            "awarded_marks": 0.0,
            "max_marks": 0.0,
            "similarity_score": 0.0,
            "expected_concept": criterion.get("description") or criterion["criterion_name"],
            "evidence": "Zero-mark criterion.",
            "award_explanation": "No marks allocated to this criterion.",
            "deduction_reason": None,
            "improvement_suggestion": None,
        }

    stu_clean = student_answer.strip()
    if not stu_clean:
        return {
            "rubric_id": criterion.get("id"),
            "criterion_name": criterion["criterion_name"],
            "awarded_marks": 0.0,
            "max_marks": max_marks,
            "similarity_score": 0.0,
            "expected_concept": criterion.get("description") or criterion["criterion_name"],
            "evidence": "No answer text provided.",
            "award_explanation": "0 marks awarded because the submission is empty.",
            "deduction_reason": "Empty submission.",
            "improvement_suggestion": f"Provide a clear explanation addressing {criterion['criterion_name']}.",
        }

    embedder = get_embedder()
    stu_sents = split_sentences(stu_clean) or [stu_clean]
    crit_prompt = f"{criterion['criterion_name']}: {criterion['description']}"
    vecs = embedder.embed_texts([crit_prompt, stu_clean] + stu_sents)
    crit_vec = vecs[0]
    stu_doc_vec = vecs[1]
    stu_sent_vecs = vecs[2:]

    crit_sim = max(
        cosine_similarity(crit_vec, stu_doc_vec),
        max(cosine_similarity(crit_vec, sv) for sv in stu_sent_vecs),
    )

    expected_points: List[str] = criterion.get("expected_points") or []
    matched_points: List[str] = []
    missed_points: List[str] = []
    stu_lower = stu_clean.lower()
    stu_tokens = set(tokenize_content(stu_clean))

    if expected_points:
        pt_vecs = embedder.embed_texts(expected_points)
        for idx, pt in enumerate(expected_points):
            pt_tokens = set(tokenize_content(pt))
            lex = pt.lower() in stu_lower or (
                bool(pt_tokens) and (len(pt_tokens & stu_tokens) / len(pt_tokens)) >= 0.6
            )
            sem = max(cosine_similarity(pt_vecs[idx], sv) for sv in stu_sent_vecs)
            if lex or sem >= 0.45:
                matched_points.append(pt)
            else:
                missed_points.append(pt)
        point_ratio = len(matched_points) / len(expected_points)
    else:
        point_ratio = semantic_analysis["concept_coverage"]

    # Combine concept point entailment, reference sentence alignment, and criterion relevance
    overall_sim = semantic_analysis["overall_similarity"]
    sent_align = semantic_analysis["sentence_alignment"]
    contradictions = semantic_analysis["contradictions"]

    # Word count / depth factor prevents trivial 3-word answers from scoring high
    stu_word_count = len(stu_clean.split())
    ref_word_count = max(10, len(reference_answer.split()))
    depth_ratio = min(1.0, stu_word_count / max(8.0, ref_word_count * 0.45))

    raw_ratio = (
        0.42 * point_ratio
        + 0.28 * sent_align
        + 0.18 * overall_sim
        + 0.12 * crit_sim
    )

    # Gate off-topic answers strictly: low semantic alignment + low concept coverage cannot earn credit
    if overall_sim < 0.22 and point_ratio < 0.2:
        raw_ratio *= 0.2
    elif depth_ratio < 0.5:
        raw_ratio *= (0.55 + 0.45 * depth_ratio)

    # Penalize detected factual contradictions
    if contradictions:
        raw_ratio *= 0.65

    raw_ratio = max(0.0, min(1.0, raw_ratio))
    awarded = min(max_marks, max(0.0, _round_half(raw_ratio * max_marks)))

    # Snap near-full conceptual answers cleanly to full marks when no concepts missed & no contradictions
    if raw_ratio >= 0.86 and not missed_points and not contradictions:
        awarded = max_marks

    # Extract real sentence-level evidence from the student's actual answer
    best_sent_idx = int(max(range(len(stu_sent_vecs)), key=lambda i: cosine_similarity(crit_vec, stu_sent_vecs[i])))
    best_sent = stu_sents[best_sent_idx][:220]
    evidence_parts = [f"Student wrote: \"{best_sent}\""]
    if matched_points:
        evidence_parts.append(f"Addressed: {', '.join(matched_points[:4])}")
    if contradictions:
        evidence_parts.append("Contradiction detected in response")

    expected_concept = criterion.get("description") or criterion["criterion_name"]
    if expected_points:
        expected_concept = f"{expected_concept} (Expected: {', '.join(expected_points[:4])})"

    if awarded >= max_marks:
        award_explanation = f"Full marks ({awarded}/{max_marks}) awarded for strong alignment with {criterion['criterion_name']}."
    elif awarded > 0:
        award_explanation = f"Partial credit ({awarded}/{max_marks}) awarded based on {round(point_ratio * 100)}% concept coverage and {round(sent_align * 100)}% semantic alignment."
    else:
        award_explanation = f"0/{max_marks} awarded due to insufficient alignment with {criterion['criterion_name']}."

    deduction_reason = None
    improvement_suggestion = None
    if awarded < max_marks:
        reasons = []
        improvements = []
        if missed_points:
            reasons.append(f"Missing expected points: {', '.join(missed_points[:4])}")
            improvements.append(f"Include and explain: {', '.join(missed_points[:3])}.")
        if contradictions:
            reasons.append("Contains conflicting or negated statement")
            improvements.append("Review core definitions to resolve contradictory statements.")
        if depth_ratio < 0.6:
            reasons.append("Explanation lacks sufficient depth/detail")
            improvements.append("Expand your explanation with clearer reasoning or a concrete example.")
        if not reasons:
            reasons.append("Partial conceptual alignment with rubric expectations")
            improvements.append(f"Strengthen your answer for '{criterion['criterion_name']}' using precise terminology.")
        deduction_reason = "; ".join(reasons)
        improvement_suggestion = " ".join(improvements)

    return {
        "rubric_id": criterion.get("id"),
        "criterion_name": criterion["criterion_name"],
        "awarded_marks": round(awarded, 2),
        "max_marks": round(max_marks, 2),
        "similarity_score": round(crit_sim, 4),
        "expected_concept": expected_concept[:500],
        "evidence": ". ".join(evidence_parts)[:600],
        "award_explanation": award_explanation[:500],
        "deduction_reason": deduction_reason,
        "improvement_suggestion": improvement_suggestion,
    }


def evaluate_answer_against_rubric(
    question_prompt: str,
    student_answer: str,
    reference_answer: str,
    max_marks: float,
    rubric_criteria: List[Dict[str, Any]],
    expected_keywords: List[str] | None = None,
    retrieved_context: List[Dict[str, Any]] | None = None,
    ocr_confidence: float = 1.0,
) -> Dict[str, Any]:
    """
    Evaluate a student answer using SentenceTransformer semantic alignment + structured rubric scoring.
    Optionally refines criterion scores using a configured LLM provider with strict validation.
    """
    semantic = analyze_semantic_alignment(
        student_answer=student_answer,
        reference_answer=reference_answer,
        expected_keywords=expected_keywords,
    )

    criteria = rubric_criteria or [
        {
            "id": None,
            "criterion_name": "Conceptual Correctness & Completeness",
            "description": "Accuracy and completeness relative to reference answer.",
            "max_marks": max_marks,
            "expected_points": expected_keywords or [],
        }
    ]

    criteria_results = [
        _score_criterion_deterministic(c, student_answer, reference_answer, semantic)
        for c in criteria
    ]

    evaluator_version = "evalmind-v1.0-semantic-rubric"

    # Optional LLM refinement when configured
    if is_llm_configured() and student_answer.strip():
        context_text = "\n".join(c.get("content", "")[:350] for c in (retrieved_context or [])[:3])
        llm_prompt = (
            f"Question: {question_prompt}\n"
            f"Max Marks: {max_marks}\n"
            f"Reference Answer: {reference_answer}\n"
            f"Retrieved Study Context (advisory only): {context_text}\n"
            f"Rubric Criteria: {criteria}\n"
            f"Student Answer: {student_answer}\n\n"
            "Return JSON with key 'criteria': list of {criterion_name, awarded_marks, evidence, deduction_reason}."
        )
        llm_resp = call_configured_llm_json(
            "You are a strict academic grader. Score ONLY based on the rubric and reference answer. Return valid JSON.",
            llm_prompt,
        )
        if llm_resp and isinstance(llm_resp.get("criteria"), list):
            by_name = {str(item.get("criterion_name", "")).lower(): item for item in llm_resp["criteria"]}
            for cr in criteria_results:
                match = by_name.get(cr["criterion_name"].lower())
                if match and isinstance(match.get("awarded_marks"), (int, float)):
                    bounded = max(0.0, min(cr["max_marks"], float(match["awarded_marks"])))
                    cr["awarded_marks"] = round(bounded, 2)
                    if match.get("evidence"):
                        cr["evidence"] = str(match["evidence"])[:500]
                    if match.get("deduction_reason"):
                        cr["deduction_reason"] = str(match["deduction_reason"])[:500]
            evaluator_version = "evalmind-v1.0-llm-hybrid"

    total_awarded = round(sum(c["awarded_marks"] for c in criteria_results), 2)
    total_awarded = max(0.0, min(float(max_marks), total_awarded))

    # Multi-signal confidence estimation (OCR, Q-A matching, evidence, rubric, method agreement, ambiguity)
    score_ratio = total_awarded / max_marks if max_marks > 0 else 0.0
    sim = semantic["overall_similarity"]
    cov = semantic["concept_coverage"]
    disagreement = abs(score_ratio - sim)
    has_ref = bool(reference_answer and reference_answer.strip())
    is_empty = not student_answer.strip()

    raw_conf = 0.92 - 0.30 * disagreement - (0.15 if semantic["contradictions"] else 0.0)
    if not has_ref:
        raw_conf -= 0.22
    if is_empty:
        raw_conf -= 0.15
    if cov < 0.25 and sim > 0.4:
        raw_conf -= 0.10
    confidence = round(min(max(0.25, min(0.98, raw_conf)), ocr_confidence), 3)

    if confidence >= 0.78:
        confidence_level = "High"
    elif confidence >= 0.58:
        confidence_level = "Medium"
    else:
        confidence_level = "Low"

    review_reasons: List[str] = []
    if confidence_level == "Low" or confidence < 0.72:
        review_reasons.append(f"Low AI evaluation confidence ({round(confidence * 100)}%)")
    if ocr_confidence < 0.75:
        review_reasons.append(f"Low OCR extraction quality ({round(ocr_confidence * 100)}%)")
    if semantic["contradictions"]:
        review_reasons.append("Potential factual contradiction detected")
    if not has_ref:
        review_reasons.append("Missing reference answer for question")
    if 0.38 <= score_ratio <= 0.62 and disagreement > 0.25:
        review_reasons.append("Ambiguous borderline score with method disagreement")

    needs_review = len(review_reasons) > 0

    return {
        "ai_score": total_awarded,
        "max_marks": float(max_marks),
        "semantic_similarity": semantic["overall_similarity"],
        "sentence_alignment": semantic["sentence_alignment"],
        "concept_coverage": semantic["concept_coverage"],
        "confidence": confidence,
        "confidence_level": confidence_level,
        "needs_teacher_review": needs_review,
        "review_reasons": review_reasons,
        "evaluator_version": evaluator_version,
        "model_name": semantic["model_name"],
        "provider_name": "llm-hybrid" if "llm-hybrid" in evaluator_version else "local-sentence-transformer",
        "criteria_scores": criteria_results,
        "semantic_details": semantic,
    }
