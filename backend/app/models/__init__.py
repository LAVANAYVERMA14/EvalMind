from backend.app.database.base import Base
from backend.app.models.academic import (
    ClassRoom,
    Enrollment,
    Examination,
    Question,
    QuestionPaper,
    Rubric,
    Subject,
)
from backend.app.models.evaluation import (
    AgentExecutionLog,
    Evaluation,
    EvaluationCriterion,
    Feedback,
    TeacherReview,
)
from backend.app.models.learning import (
    LearningGap,
    LearningResource,
    PracticeQuestion,
    StudyPlan,
)
from backend.app.models.submission import (
    AudioSubmission,
    ExtractedAnswer,
    Submission,
    SubmissionFile,
)
from backend.app.models.user import StudentProfile, TeacherProfile, User, UserRole

__all__ = [
    "Base",
    "User",
    "UserRole",
    "StudentProfile",
    "TeacherProfile",
    "Subject",
    "ClassRoom",
    "Enrollment",
    "Examination",
    "Question",
    "Rubric",
    "QuestionPaper",
    "Submission",
    "SubmissionFile",
    "ExtractedAnswer",
    "AudioSubmission",
    "Evaluation",
    "EvaluationCriterion",
    "Feedback",
    "TeacherReview",
    "AgentExecutionLog",
    "LearningGap",
    "LearningResource",
    "PracticeQuestion",
    "StudyPlan",
]
