from langgraph.graph import END, StateGraph

from agents.nodes import (
    answer_analysis_node,
    evaluation_node,
    feedback_node,
    input_processing_node,
    knowledge_gap_node,
    ocr_node,
    preparation_node,
    question_detection_node,
    retrieval_node,
    teacher_review_node,
)
from agents.state import EvalMindState


def _route_after_input(state: EvalMindState) -> str:
    if state.get("submission_type") in ("image", "pdf"):
        return "ocr"
    return "question_detection"


def _route_after_preparation(state: EvalMindState) -> str:
    if state.get("needs_teacher_review"):
        return "teacher_review"
    return END


def build_evalmind_graph():
    graph = StateGraph(EvalMindState)

    graph.add_node("input_processing", input_processing_node)
    graph.add_node("ocr", ocr_node)
    graph.add_node("question_detection", question_detection_node)
    graph.add_node("answer_analysis", answer_analysis_node)
    graph.add_node("retrieval", retrieval_node)
    graph.add_node("evaluation", evaluation_node)
    graph.add_node("feedback", feedback_node)
    graph.add_node("knowledge_gap", knowledge_gap_node)
    graph.add_node("preparation", preparation_node)
    graph.add_node("teacher_review", teacher_review_node)

    graph.set_entry_point("input_processing")
    graph.add_conditional_edges(
        "input_processing",
        _route_after_input,
        {"ocr": "ocr", "question_detection": "question_detection"},
    )
    graph.add_edge("ocr", "question_detection")
    graph.add_edge("question_detection", "answer_analysis")
    graph.add_edge("answer_analysis", "retrieval")
    graph.add_edge("retrieval", "evaluation")
    graph.add_edge("evaluation", "feedback")
    graph.add_edge("feedback", "knowledge_gap")
    graph.add_edge("knowledge_gap", "preparation")
    graph.add_conditional_edges(
        "preparation",
        _route_after_preparation,
        {"teacher_review": "teacher_review", END: END},
    )
    graph.add_edge("teacher_review", END)

    return graph.compile()


evalmind_workflow = build_evalmind_graph()
