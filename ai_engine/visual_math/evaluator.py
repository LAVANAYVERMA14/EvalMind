from typing import Any, Dict, List

import sympy as sp


def evaluate_math_steps(
    student_steps: List[str],
    expected_final_expr: str,
    max_marks: float,
) -> Dict[str, Any]:
    """
    Evaluate mathematical expressions and intermediate steps using SymPy symbolic equivalence.
    Flags for manual review if expressions cannot be parsed reliably.
    """
    try:
        expected_sym = sp.simplify(sp.sympify(expected_final_expr))
    except Exception as exc:
        return {
            "awarded_marks": 0.0,
            "max_marks": max_marks,
            "needs_teacher_review": True,
            "reason": f"Could not parse expected expression: {exc}",
            "step_results": [],
        }

    step_results: List[Dict[str, Any]] = []
    equivalent_count = 0
    parse_failures = 0

    for step in student_steps:
        expr_str = step.split("=")[-1].strip()
        try:
            stu_sym = sp.simplify(sp.sympify(expr_str))
            is_equiv = sp.simplify(stu_sym - expected_sym) == 0
            if is_equiv:
                equivalent_count += 1
            step_results.append({"step": step, "parsed": str(stu_sym), "equivalent_to_target": is_equiv})
        except Exception:
            parse_failures += 1
            step_results.append({"step": step, "parsed": None, "equivalent_to_target": False})

    if parse_failures == len(student_steps):
        return {
            "awarded_marks": 0.0,
            "max_marks": max_marks,
            "needs_teacher_review": True,
            "reason": "Unable to parse mathematical steps automatically; flagged for manual assessment.",
            "step_results": step_results,
        }

    ratio = 1.0 if equivalent_count > 0 else max(0.0, 0.3 * (len(student_steps) - parse_failures) / max(1, len(student_steps)))
    return {
        "awarded_marks": round(ratio * max_marks, 2),
        "max_marks": max_marks,
        "needs_teacher_review": parse_failures > 0,
        "reason": "Symbolic equivalence verified via SymPy.",
        "step_results": step_results,
    }


def evaluate_diagram_labels(
    detected_labels: List[str],
    expected_components: List[str],
    max_marks: float,
) -> Dict[str, Any]:
    """Compare extracted diagram labels against expected structural components."""
    if not detected_labels:
        return {
            "awarded_marks": 0.0,
            "max_marks": max_marks,
            "needs_teacher_review": True,
            "matched_components": [],
            "missing_components": expected_components,
            "reason": "No diagram labels extracted; flagged for manual teacher assessment.",
        }

    det_lower = {d.strip().lower() for d in detected_labels}
    matched = [c for c in expected_components if c.strip().lower() in det_lower]
    missing = [c for c in expected_components if c.strip().lower() not in det_lower]
    ratio = len(matched) / len(expected_components) if expected_components else 0.0

    return {
        "awarded_marks": round(ratio * max_marks, 2),
        "max_marks": max_marks,
        "needs_teacher_review": ratio < 0.75,
        "matched_components": matched,
        "missing_components": missing,
        "reason": f"Matched {len(matched)}/{len(expected_components)} expected diagram components.",
    }
