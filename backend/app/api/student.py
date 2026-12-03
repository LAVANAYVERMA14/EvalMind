from datetime import datetime, timezone
from typing import Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from backend.app.core.deps import require_student
from backend.app.database.session import get_db
from backend.app.models.academic import Examination, Question, Subject
from backend.app.models.evaluation import Evaluation
from backend.app.models.learning import LearningGap, PracticeQuestion, StudyPlan
from backend.app.models.submission import Submission
from backend.app.models.user import User

router = APIRouter(prefix="/api/student", tags=["Student"])


@router.get("/dashboard")
def get_student_dashboard(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
) -> dict:
    evaluations = db.scalars(
        select(Evaluation)
        .options(selectinload(Evaluation.feedback), selectinload(Evaluation.criteria_scores))
        .where(Evaluation.student_id == current_user.id, Evaluation.is_published.is_(True))
        .order_by(Evaluation.created_at.desc())
    ).all()

    total_evaluated = len(evaluations)
    avg_percentage = 0.0
    if total_evaluated > 0:
        pcts = [
            ((e.final_teacher_score if e.final_teacher_score is not None else e.ai_score) / e.max_marks) * 100.0
            for e in evaluations
            if e.max_marks > 0
        ]
        avg_percentage = round(sum(pcts) / len(pcts), 2) if pcts else 0.0

    # Aggregate subject performance from real DB evaluations
    subject_totals: Dict[str, List[float]] = {}
    recent_evaluations = []
    for e in evaluations:
        q = db.get(Question, e.question_id)
        exam = db.get(Examination, q.examination_id) if q else None
        subj = db.get(Subject, exam.subject_id) if exam else None
        subj_name = subj.name if subj else "General"
        effective_score = e.final_teacher_score if e.final_teacher_score is not None else e.ai_score
        pct = round((effective_score / e.max_marks) * 100.0, 2) if e.max_marks > 0 else 0.0
        subject_totals.setdefault(subj_name, []).append(pct)

        if len(recent_evaluations) < 6:
            recent_evaluations.append(
                {
                    "id": e.id,
                    "submission_id": e.submission_id,
                    "question_id": e.question_id,
                    "question_prompt": q.prompt if q else "",
                    "subject_name": subj_name,
                    "topic": q.topic if q else "General",
                    "ai_score": e.ai_score,
                    "final_score": effective_score,
                    "max_marks": e.max_marks,
                    "percentage": pct,
                    "semantic_similarity": round(e.semantic_similarity * 100, 1),
                    "needs_teacher_review": e.needs_teacher_review,
                    "created_at": e.created_at.isoformat(),
                }
            )

    subject_averages = [
        {"subject": name, "average_percentage": round(sum(vals) / len(vals), 2), "attempts": len(vals)}
        for name, vals in subject_totals.items()
    ]
    subject_averages.sort(key=lambda x: x["average_percentage"], reverse=True)

    strongest_subjects = subject_averages[:2]
    weakest_subjects = list(reversed(subject_averages))[:2] if subject_averages else []

    now = datetime.now(timezone.utc)
    upcoming_exams_rows = db.scalars(
        select(Examination)
        .where(Examination.is_published.is_(True))
        .order_by(Examination.exam_date.asc().nullslast())
        .limit(5)
    ).all()
    upcoming_exams = []
    for ex in upcoming_exams_rows:
        subj = db.get(Subject, ex.subject_id)
        days_left = None
        if ex.exam_date is not None:
            ex_dt = ex.exam_date if ex.exam_date.tzinfo else ex.exam_date.replace(tzinfo=timezone.utc)
            days_left = max(0, (ex_dt - now).days)
        upcoming_exams.append(
            {
                "id": ex.id,
                "title": ex.title,
                "subject": subj.name if subj else "General",
                "exam_date": ex.exam_date.isoformat() if ex.exam_date else None,
                "days_left": days_left,
                "total_marks": ex.total_marks,
            }
        )

    pending_gaps = db.scalars(
        select(LearningGap)
        .where(LearningGap.student_id == current_user.id, LearningGap.is_resolved.is_(False))
        .order_by(LearningGap.occurrence_count.desc())
        .limit(8)
    ).all()
    pending_practice = db.scalar(
        select(func.count(PracticeQuestion.id)).where(
            PracticeQuestion.student_id == current_user.id,
            PracticeQuestion.is_completed.is_(False),
        )
    ) or 0
    total_submissions = db.scalar(
        select(func.count(Submission.id)).where(Submission.student_id == current_user.id)
    ) or 0

    # Weekly learning progress grouped by day from actual evaluations
    weekly_map: Dict[str, List[float]] = {}
    for e in evaluations:
        day_label = e.created_at.strftime("%b %d")
        eff = e.final_teacher_score if e.final_teacher_score is not None else e.ai_score
        pct = (eff / e.max_marks) * 100.0 if e.max_marks > 0 else 0.0
        weekly_map.setdefault(day_label, []).append(pct)
    weekly_progress = [
        {"date": day, "average_score": round(sum(scores) / len(scores), 1), "submissions": len(scores)}
        for day, scores in list(weekly_map.items())[-7:]
    ]

    study_plans_count = db.scalar(
        select(func.count(StudyPlan.id)).where(StudyPlan.student_id == current_user.id)
    ) or 0

    return {
        "student": {"id": current_user.id, "full_name": current_user.full_name, "email": current_user.email},
        "summary": {
            "total_submissions": total_submissions,
            "total_evaluated": total_evaluated,
            "average_percentage": avg_percentage,
            "overall_performance": (
                "Excellent"
                if avg_percentage >= 80
                else "Good"
                if avg_percentage >= 65
                else "Needs Improvement"
                if total_evaluated > 0
                else "No Evaluations Yet"
            ),
            "pending_revision_tasks": len(pending_gaps) + pending_practice,
            "active_study_plans": study_plans_count,
        },
        "recent_evaluations": recent_evaluations,
        "strongest_subjects": strongest_subjects,
        "weakest_subjects": weakest_subjects,
        "upcoming_exams": upcoming_exams,
        "pending_gaps": [
            {
                "id": g.id,
                "topic": g.topic,
                "missing_concept": g.missing_concept,
                "severity": g.severity,
                "occurrence_count": g.occurrence_count,
                "mastery_score": g.mastery_score,
            }
            for g in pending_gaps
        ],
        "weekly_progress": weekly_progress,
    }
