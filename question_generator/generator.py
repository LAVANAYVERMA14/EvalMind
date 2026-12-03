from typing import Any, Dict, List

from ai_engine.evaluation.llm_provider import call_configured_llm_json, is_llm_configured


def generate_question_paper(
    subject_name: str,
    units: List[str],
    total_marks: float,
    difficulty: str,
    num_questions: int,
    question_types: List[str],
) -> Dict[str, Any]:
    """Generate a structured question paper with answer keys and balanced rubrics."""
    if is_llm_configured():
        prompt = (
            f"Subject: {subject_name}\nUnits: {units}\nTotal Marks: {total_marks}\n"
            f"Difficulty: {difficulty}\nNumber of Questions: {num_questions}\nQuestion Types: {question_types}\n"
            "Return JSON with key 'questions': list of {question_number, topic, difficulty, question_type, "
            "max_marks, prompt, reference_answer, expected_keywords, rubrics: [{criterion_name, description, max_marks, expected_points}]}."
        )
        llm_resp = call_configured_llm_json(
            "You are an academic exam designer. Ensure rubric max_marks sum to each question's max_marks.",
            prompt,
        )
        if llm_resp and isinstance(llm_resp.get("questions"), list) and llm_resp["questions"]:
            return {"subject": subject_name, "total_marks": total_marks, "questions": llm_resp["questions"]}

    # Deterministic structured template generator
    clean_units = units or ["Core Concepts"]
    q_types = question_types or ["descriptive"]
    per_q = round(total_marks / max(1, num_questions), 2)
    questions: List[Dict[str, Any]] = []

    for i in range(1, num_questions + 1):
        unit = clean_units[(i - 1) % len(clean_units)]
        q_type = q_types[(i - 1) % len(q_types)]
        q_marks = per_q if i < num_questions else round(total_marks - per_q * (num_questions - 1), 2)
        c1 = round(q_marks * 0.4, 2)
        c2 = round(q_marks * 0.35, 2)
        c3 = round(q_marks - c1 - c2, 2)

        questions.append(
            {
                "question_number": f"Q{i}",
                "topic": unit,
                "difficulty": difficulty,
                "question_type": q_type,
                "max_marks": q_marks,
                "prompt": f"Explain the core principles, architecture, and practical trade-offs of {unit} in {subject_name}.",
                "reference_answer": (
                    f"{unit} in {subject_name} involves foundational mechanisms, formal definitions, "
                    f"step-by-step operational workflow, and real-world engineering trade-offs."
                ),
                "expected_keywords": [unit.lower(), "definition", "workflow", "trade-offs", "example"],
                "rubrics": [
                    {
                        "criterion_name": "Conceptual Correctness",
                        "description": f"Accurate definition and core theory of {unit}.",
                        "max_marks": c1,
                        "expected_points": [unit.lower(), "definition"],
                    },
                    {
                        "criterion_name": "Completeness & Workflow",
                        "description": "Covers key steps, mechanisms, and edge cases.",
                        "max_marks": c2,
                        "expected_points": ["workflow", "trade-offs"],
                    },
                    {
                        "criterion_name": "Examples & Clarity",
                        "description": "Includes a concrete example and clear technical terminology.",
                        "max_marks": c3,
                        "expected_points": ["example"],
                    },
                ],
            }
        )

    return {"subject": subject_name, "total_marks": total_marks, "questions": questions}
