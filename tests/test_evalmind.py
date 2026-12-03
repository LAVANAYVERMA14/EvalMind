import io
from fastapi.testclient import TestClient
from PIL import Image

from ai_engine.evaluation.rubric_evaluator import evaluate_answer_against_rubric
from ai_engine.visual_math.evaluator import evaluate_diagram_labels, evaluate_math_steps
from backend.app.main import app


def _login(client: TestClient, email: str, password: str) -> dict:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_auth_and_rbac():
    with TestClient(app) as client:
        s_hdr = _login(client, "student@evalmind.edu", "Student@123")
        t_hdr = _login(client, "teacher@evalmind.edu", "Teacher@123")

        assert client.get("/api/student/dashboard", headers=s_hdr).status_code == 200
        assert client.get("/api/teacher/dashboard", headers=s_hdr).status_code == 403
        assert client.get("/api/teacher/dashboard", headers=t_hdr).status_code == 200
        assert client.get("/api/student/dashboard", headers=t_hdr).status_code == 403


def test_rubric_evaluator_scenarios():
    ref = (
        "Deadlock occurs when four Coffman conditions hold: mutual exclusion, hold and wait, "
        "no preemption, and circular wait. Prevention breaks circular wait using total resource ordering."
    )
    rubrics = [
        {"id": 1, "criterion_name": "Coffman Conditions", "description": "Names all 4 conditions", "max_marks": 6.0, "expected_points": ["mutual exclusion", "hold and wait", "no preemption", "circular wait"]},
        {"id": 2, "criterion_name": "Prevention", "description": "Explains prevention strategy", "max_marks": 4.0, "expected_points": ["prevention", "resource ordering"]},
    ]
    kw = ["mutual exclusion", "hold and wait", "no preemption", "circular wait", "prevention", "resource ordering"]

    correct = evaluate_answer_against_rubric("Explain deadlock", ref, ref, 10.0, rubrics, kw)
    paraphrased = evaluate_answer_against_rubric(
        "Explain deadlock",
        "A system deadlocks when resources are non-sharable (mutual exclusion), processes hold resources while waiting for others (hold and wait), resources cannot be forcibly taken (no preemption), and a circular wait cycle exists. Breaking circular wait via strict resource ordering prevents it.",
        ref,
        10.0,
        rubrics,
        kw,
    )
    partial = evaluate_answer_against_rubric(
        "Explain deadlock",
        "Deadlock happens when processes wait on each other due to mutual exclusion and circular wait.",
        ref,
        10.0,
        rubrics,
        kw,
    )
    off_topic = evaluate_answer_against_rubric(
        "Explain deadlock",
        "Photosynthesis converts sunlight into chemical energy in plants.",
        ref,
        10.0,
        rubrics,
        kw,
    )
    empty = evaluate_answer_against_rubric("Explain deadlock", "", ref, 10.0, rubrics, kw)

    assert correct["ai_score"] >= 8.5
    assert paraphrased["ai_score"] >= 7.0
    assert 0 < partial["ai_score"] < correct["ai_score"]
    assert off_topic["ai_score"] <= 2.5
    assert empty["ai_score"] == 0.0


def test_end_to_end_student_and_teacher_workflows():
    with TestClient(app) as client:
        s_hdr = _login(client, "student@evalmind.edu", "Student@123")
        t_hdr = _login(client, "teacher@evalmind.edu", "Teacher@123")

        exams = client.get("/api/academic/exams", headers=s_hdr).json()
        assert len(exams) >= 1
        exam = exams[0]
        q = exam["questions"][0]

        # 1. Typed submission -> LangGraph evaluation
        sub_res = client.post(
            "/api/student/submissions",
            headers=s_hdr,
            json={
                "examination_id": exam["id"],
                "question_id": q["id"],
                "answer_text": "Atomicity ensures all-or-nothing execution. Consistency preserves constraints.",
                "evaluate_immediately": True,
            },
        )
        assert sub_res.status_code == 201, sub_res.text
        ev = sub_res.json()["evaluation"]
        assert 0 <= ev["ai_score"] <= ev["max_marks"]

        # 2. Knowledge gaps -> Practice generation -> Attempt
        gaps = client.get("/api/student/knowledge-gaps", headers=s_hdr).json()["gaps"]
        if gaps:
            pq = client.post("/api/student/practice", headers=s_hdr, json={"learning_gap_id": gaps[0]["id"]})
            assert pq.status_code == 200
            pq_id = pq.json()["id"]
            attempt = client.post(
                "/api/student/practice",
                headers=s_hdr,
                json={"practice_question_id": pq_id, "attempt_text": "It ensures reliable transaction execution."},
            )
            assert attempt.status_code == 200
            assert attempt.json()["is_completed"] is True

        # 3. Study plan
        sp = client.post(
            "/api/student/study-plan",
            headers=s_hdr,
            json={
                "subject_name": "Operating Systems",
                "exam_date": "2026-12-10T00:00:00Z",
                "daily_hours": 2.0,
                "syllabus_topics": ["Deadlocks", "Virtual Memory"],
                "weak_topics": ["Deadlocks"],
            },
        )
        assert sp.status_code == 201

        # 4. Teacher review override + analytics + question generator
        rev = client.post(
            "/api/teacher/reviews",
            headers=t_hdr,
            json={
                "evaluation_id": ev["id"],
                "teacher_score": min(ev["max_marks"], ev["ai_score"] + 1.0),
                "action": "overridden",
                "comments": "Good start",
                "override_reason": "Partial credit adjustment",
            },
        )
        assert rev.status_code == 200
        analytics = client.get("/api/teacher/analytics", headers=t_hdr)
        assert analytics.status_code == 200
        assert analytics.json()["human_ai_metrics"]["reviewed_count"] >= 1

        # 5. Image upload + OpenCV preprocessing
        img = Image.new("RGB", (200, 100), color="white")
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        up = client.post(
            "/api/documents/upload",
            headers=s_hdr,
            data={"examination_id": str(exam["id"]), "question_id": str(q["id"])},
            files=[("files", ("answer.png", buf, "image/png"))],
        )
        assert up.status_code == 201, up.text
        proc = client.post("/api/documents/process", headers=s_hdr, json={"submission_id": up.json()["submission_id"]})
        assert proc.status_code == 200


def test_math_and_diagram_evaluators():
    math_res = evaluate_math_steps(["2*x + 3*x", "5*x"], "5*x", 5.0)
    assert math_res["awarded_marks"] == 5.0
    diag_res = evaluate_diagram_labels(["CPU", "RAM"], ["CPU", "RAM", "Bus"], 6.0)
    assert diag_res["awarded_marks"] == 4.0
