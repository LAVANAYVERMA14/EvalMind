import time
from typing import Any, Dict

from agents.state import EvalMindState


def log_agent(state: EvalMindState, agent_name: str, summary: str, start_time: float, payload: Dict[str, Any] | None = None) -> list:
    logs = list(state.get("agent_logs") or [])
    logs.append(
        {
            "agent_name": agent_name,
            "status": "completed",
            "duration_ms": round((time.perf_counter() - start_time) * 1000, 2),
            "summary": summary,
            "output_payload": payload or {},
        }
    )
    return logs


def input_processing_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    sub_type = state.get("submission_type", "typed")
    text = (state.get("corrected_text") or state.get("raw_text") or "").strip()
    return {
        "submission_type": sub_type,
        "corrected_text": text,
        "ocr_confidence": state.get("ocr_confidence", 1.0),
        "agent_logs": log_agent(state, "InputProcessingAgent", f"Prepared {sub_type} input ({len(text)} chars)", t0),
    }


def ocr_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    # If text was already verified/corrected by user, preserve it
    text = (state.get("corrected_text") or state.get("raw_text") or "").strip()
    conf = state.get("ocr_confidence", 1.0)
    return {
        "corrected_text": text,
        "ocr_confidence": conf,
        "agent_logs": log_agent(state, "OCRAgent", f"OCR confidence={conf}", t0),
    }


def question_detection_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    from document_processing.question_detection.segmenter import segment_answers_by_question

    text = state.get("corrected_text", "")
    segments = segment_answers_by_question(text)
    return {
        "detected_segments": segments,
        "agent_logs": log_agent(state, "QuestionDetectionAgent", f"Detected {len(segments)} answer segment(s)", t0),
    }


def answer_analysis_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    from ai_engine.semantic.similarity import analyze_semantic_alignment

    analysis = analyze_semantic_alignment(
        student_answer=state.get("corrected_text", ""),
        reference_answer=state.get("reference_answer", ""),
        expected_keywords=state.get("expected_keywords", []),
    )
    return {
        "answer_analysis": analysis,
        "agent_logs": log_agent(
            state,
            "AnswerAnalysisAgent",
            f"Similarity={analysis['overall_similarity']}, Coverage={analysis['concept_coverage']}",
            t0,
        ),
    }


def retrieval_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    # Context may already be pre-injected from DB LearningResources; keep or return empty list
    ctx = list(state.get("retrieved_context") or [])
    return {
        "retrieved_context": ctx,
        "agent_logs": log_agent(state, "RetrievalAgent", f"Attached {len(ctx)} reference chunk(s)", t0),
    }


def evaluation_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    from ai_engine.evaluation.rubric_evaluator import evaluate_answer_against_rubric

    try:
        ev = evaluate_answer_against_rubric(
            question_prompt=state.get("question_prompt", ""),
            student_answer=state.get("corrected_text", ""),
            reference_answer=state.get("reference_answer", ""),
            max_marks=float(state.get("max_marks", 10.0)),
            rubric_criteria=state.get("rubric_criteria", []),
            expected_keywords=state.get("expected_keywords", []),
            retrieved_context=state.get("retrieved_context", []),
            ocr_confidence=float(state.get("ocr_confidence", 1.0)),
        )
        return {
            "evaluation_result": ev,
            "confidence_level": ev.get("confidence_level", "Medium"),
            "needs_teacher_review": ev["needs_teacher_review"],
            "review_reasons": ev.get("review_reasons", []),
            "agent_logs": log_agent(
                state,
                "EvaluationAgent",
                f"Scored {ev['ai_score']}/{ev['max_marks']} (conf={ev['confidence']} {ev.get('confidence_level')})",
                t0,
            ),
        }
    except Exception as exc:
        max_m = float(state.get("max_marks", 10.0))
        fallback_ev = {
            "ai_score": 0.0,
            "max_marks": max_m,
            "semantic_similarity": 0.0,
            "sentence_alignment": 0.0,
            "concept_coverage": 0.0,
            "confidence": 0.25,
            "confidence_level": "Low",
            "needs_teacher_review": True,
            "review_reasons": [f"Evaluation node error: {str(exc)[:180]}"],
            "evaluator_version": "evalmind-v1.0-fallback",
            "model_name": "fallback",
            "provider_name": "fallback",
            "criteria_scores": [],
            "semantic_details": {
                "overall_similarity": 0.0,
                "sentence_alignment": 0.0,
                "concept_coverage": 0.0,
                "matched_concepts": [],
                "missing_concepts": [],
                "contradictions": [],
                "matched_sentences": [],
                "model_name": "fallback",
            },
        }
        return {
            "evaluation_result": fallback_ev,
            "confidence_level": "Low",
            "needs_teacher_review": True,
            "review_reasons": fallback_ev["review_reasons"],
            "errors": list(state.get("errors") or []) + [str(exc)],
            "agent_logs": log_agent(state, "EvaluationAgent", f"Fallback due to error: {exc}", t0),
        }


def feedback_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    from ai_engine.feedback.feedback_generator import generate_explainable_feedback

    fb = generate_explainable_feedback(
        evaluation_result=state["evaluation_result"],
        student_answer=state.get("corrected_text", ""),
        max_marks=float(state.get("max_marks", 10.0)),
    )
    return {
        "feedback_result": fb,
        "agent_logs": log_agent(state, "FeedbackAgent", fb["conceptual_correctness"], t0),
    }


def knowledge_gap_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    fb = state.get("feedback_result", {})
    missing = fb.get("missing_concepts", [])
    topic = state.get("topic", "General")
    gaps = [
        {"topic": topic, "missing_concept": c, "severity": "medium"}
        for c in missing[:5]
    ]
    return {
        "knowledge_gaps": gaps,
        "agent_logs": log_agent(state, "KnowledgeGapAgent", f"Identified {len(gaps)} gap(s)", t0),
    }


def preparation_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    gaps = state.get("knowledge_gaps", [])
    recs = [
        {
            "topic": g["topic"],
            "concept": g["missing_concept"],
            "practice_prompt": f"Explain '{g['missing_concept']}' in the context of {g['topic']} with an example.",
        }
        for g in gaps[:3]
    ]
    return {
        "practice_recommendations": recs,
        "agent_logs": log_agent(state, "ExamPreparationAgent", f"Generated {len(recs)} practice item(s)", t0),
    }


def teacher_review_node(state: EvalMindState) -> EvalMindState:
    t0 = time.perf_counter()
    ev = state.get("evaluation_result", {})
    reasons = list(state.get("review_reasons") or ev.get("review_reasons") or [])
    if not reasons:
        if ev.get("confidence", 1.0) < 0.72:
            reasons.append("Low AI evaluation confidence")
        if state.get("ocr_confidence", 1.0) < 0.75:
            reasons.append("Low OCR extraction confidence")
        if ev.get("semantic_details", {}).get("contradictions"):
            reasons.append("Potential factual contradiction detected")
    return {
        "needs_teacher_review": True,
        "review_reasons": reasons,
        "agent_logs": log_agent(state, "TeacherReviewAgent", f"Flagged: {', '.join(reasons) or 'Review'}", t0),
    }
