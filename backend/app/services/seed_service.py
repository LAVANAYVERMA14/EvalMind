from datetime import datetime, timedelta, timezone
import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import get_settings
from backend.app.core.security import hash_password
from backend.app.models.academic import (
    ClassRoom,
    Enrollment,
    Examination,
    Question,
    Rubric,
    Subject,
)
from backend.app.models.learning import LearningResource
from backend.app.models.user import StudentProfile, TeacherProfile, User, UserRole


def seed_initial_data(db: Session) -> None:
    """Populate initial academic data and demo accounts in non-production environments if empty."""
    settings = get_settings()
    if settings.APP_ENV.lower() == "production":
        return

    existing_user = db.scalar(select(User).limit(1))
    if existing_user is not None:
        return

    demo_student_pw = os.getenv("DEMO_STUDENT_PASSWORD", "Student@123")
    demo_teacher_pw = os.getenv("DEMO_TEACHER_PASSWORD", "Teacher@123")

    teacher = User(
        email="teacher@evalmind.edu",
        full_name="Dr. Ananya Sharma",
        hashed_password=hash_password(demo_teacher_pw),
        role=UserRole.TEACHER.value,
        is_active=True,
    )
    student = User(
        email="student@evalmind.edu",
        full_name="Aarav Mehta",
        hashed_password=hash_password(demo_student_pw),
        role=UserRole.STUDENT.value,
        is_active=True,
    )
    student2 = User(
        email="priya@evalmind.edu",
        full_name="Priya Nair",
        hashed_password=hash_password(demo_student_pw),
        role=UserRole.STUDENT.value,
        is_active=True,
    )
    db.add_all([teacher, student, student2])
    db.flush()

    db.add(
        TeacherProfile(
            user_id=teacher.id,
            employee_id="FAC-1001",
            department="Computer Science & Engineering",
            designation="Associate Professor",
        )
    )
    db.add_all(
        [
            StudentProfile(
                user_id=student.id,
                roll_number="CS2026-001",
                department="Computer Science & Engineering",
                semester=6,
                learning_goal="Master Operating Systems, DBMS, and Machine Learning fundamentals.",
            ),
            StudentProfile(
                user_id=student2.id,
                roll_number="CS2026-002",
                department="Computer Science & Engineering",
                semester=6,
                learning_goal="Score 90%+ in end-semester subjective assessments.",
            ),
        ]
    )

    os_subj = Subject(
        code="CS601",
        name="Operating Systems",
        description="Process management, deadlocks, memory management, virtual memory, and file systems.",
    )
    dbms_subj = Subject(
        code="CS602",
        name="Database Management Systems",
        description="Relational algebra, normalization, transactions, ACID properties, and indexing.",
    )
    ai_subj = Subject(
        code="CS603",
        name="Artificial Intelligence & Machine Learning",
        description="Search algorithms, supervised learning, neural networks, and RAG systems.",
    )
    db.add_all([os_subj, dbms_subj, ai_subj])
    db.flush()

    cls_os = ClassRoom(
        name="B.Tech CSE Sem 6 - OS",
        section="A",
        academic_year="2026-27",
        teacher_id=teacher.id,
        subject_id=os_subj.id,
    )
    cls_dbms = ClassRoom(
        name="B.Tech CSE Sem 6 - DBMS",
        section="A",
        academic_year="2026-27",
        teacher_id=teacher.id,
        subject_id=dbms_subj.id,
    )
    db.add_all([cls_os, cls_dbms])
    db.flush()

    for stu in (student, student2):
        db.add(Enrollment(class_id=cls_os.id, student_id=stu.id))
        db.add(Enrollment(class_id=cls_dbms.id, student_id=stu.id))

    now = datetime.now(timezone.utc)
    exam_os = Examination(
        title="Mid-Semester Assessment: Operating Systems",
        subject_id=os_subj.id,
        class_id=cls_os.id,
        teacher_id=teacher.id,
        exam_date=now + timedelta(days=12),
        total_marks=20.0,
        is_published=True,
        instructions="Answer all questions concisely with technical terms and examples where appropriate.",
    )
    exam_dbms = Examination(
        title="Unit Test: Transactions & Normalization",
        subject_id=dbms_subj.id,
        class_id=cls_dbms.id,
        teacher_id=teacher.id,
        exam_date=now + timedelta(days=20),
        total_marks=15.0,
        is_published=True,
        instructions="Support explanations with ACID properties and schema examples.",
    )
    db.add_all([exam_os, exam_dbms])
    db.flush()

    q1 = Question(
        examination_id=exam_os.id,
        question_number="Q1",
        prompt="Explain the four necessary conditions for a deadlock to occur in an operating system and briefly describe one prevention strategy.",
        topic="Deadlocks",
        difficulty="medium",
        question_type="descriptive",
        max_marks=10.0,
        reference_answer=(
            "A deadlock occurs when four Coffman conditions hold simultaneously: "
            "1) Mutual Exclusion: at least one resource must be held in a non-sharable mode. "
            "2) Hold and Wait: a process holds at least one resource while waiting to acquire additional resources held by other processes. "
            "3) No Preemption: resources cannot be forcibly taken away from a process holding them until it voluntarily releases them. "
            "4) Circular Wait: a closed chain of processes exists such that each process holds a resource needed by the next process in the chain. "
            "To prevent deadlock, we can violate at least one condition—for example, breaking Circular Wait by imposing a strict total ordering on all resource types so processes request resources in increasing order."
        ),
        expected_keywords=[
            "mutual exclusion",
            "hold and wait",
            "no preemption",
            "circular wait",
            "prevention",
            "resource ordering",
        ],
    )
    q2 = Question(
        examination_id=exam_os.id,
        question_number="Q2",
        prompt="What is virtual memory and how does demand paging work with page faults?",
        topic="Virtual Memory",
        difficulty="medium",
        question_type="descriptive",
        max_marks=10.0,
        reference_answer=(
            "Virtual memory separates logical memory perceived by a program from physical RAM, allowing execution of processes that are not completely in main memory. "
            "Demand paging loads pages into physical frames only when they are referenced during execution rather than loading the entire process upfront. "
            "When a process accesses a page marked invalid in the page table, the hardware triggers a page fault trap to the operating system. "
            "The OS locates the required page on secondary storage (swap/backing store), allocates a free physical frame (evicting a victim page via a replacement algorithm such as LRU if memory is full), reads the page into RAM, updates the page table valid bit, and restarts the interrupted instruction."
        ),
        expected_keywords=[
            "logical memory",
            "physical memory",
            "demand paging",
            "page fault",
            "page table",
            "backing store",
            "page replacement",
        ],
    )
    q3 = Question(
        examination_id=exam_dbms.id,
        question_number="Q1",
        prompt="Explain ACID properties of database transactions with a concise example.",
        topic="Transactions & Concurrency",
        difficulty="easy",
        question_type="descriptive",
        max_marks=15.0,
        reference_answer=(
            "ACID stands for Atomicity, Consistency, Isolation, and Durability. "
            "Atomicity guarantees all-or-nothing execution of a transaction using undo/redo logs so partial updates are rolled back on failure. "
            "Consistency ensures a transaction brings the database from one valid state satisfying all integrity constraints to another valid state. "
            "Isolation ensures concurrent transactions execute without interfering with one another, producing results equivalent to serial execution. "
            "Durability guarantees that once a transaction commits, its changes persist in non-volatile storage even after system crashes. "
            "For example, in a bank transfer debiting Account A and crediting Account B, atomicity ensures neither partial debit occurs without credit, and consistency preserves total balance."
        ),
        expected_keywords=[
            "atomicity",
            "consistency",
            "isolation",
            "durability",
            "rollback",
            "concurrent",
            "commit",
        ],
    )
    db.add_all([q1, q2, q3])
    db.flush()

    db.add_all(
        [
            Rubric(
                question_id=q1.id,
                criterion_name="Conceptual Correctness",
                description="Accurately defines deadlock and names the four Coffman conditions correctly.",
                max_marks=4.0,
                expected_points=["mutual exclusion", "hold and wait", "no preemption", "circular wait"],
                order_index=1,
            ),
            Rubric(
                question_id=q1.id,
                criterion_name="Completeness",
                description="Explains each of the four conditions and includes a valid prevention strategy.",
                max_marks=3.0,
                expected_points=["all four conditions explained", "prevention strategy"],
                order_index=2,
            ),
            Rubric(
                question_id=q1.id,
                criterion_name="Technical Accuracy & Explanation Quality",
                description="Uses accurate OS terminology such as non-sharable resources, preemption, and resource ordering.",
                max_marks=3.0,
                expected_points=["non-sharable", "resource ordering", "voluntary release"],
                order_index=3,
            ),
            Rubric(
                question_id=q2.id,
                criterion_name="Conceptual Correctness",
                description="Defines virtual memory separation between logical and physical address spaces.",
                max_marks=4.0,
                expected_points=["logical memory", "physical memory", "demand paging"],
                order_index=1,
            ),
            Rubric(
                question_id=q2.id,
                criterion_name="Completeness & Page Fault Flow",
                description="Describes page table invalid bit, page fault trap, disk fetch, and instruction restart.",
                max_marks=4.0,
                expected_points=["page fault", "page table", "backing store", "restart"],
                order_index=2,
            ),
            Rubric(
                question_id=q2.id,
                criterion_name="Explanation Quality",
                description="Mentions page replacement when frames are full and explains clearly.",
                max_marks=2.0,
                expected_points=["page replacement", "frame"],
                order_index=3,
            ),
            Rubric(
                question_id=q3.id,
                criterion_name="Conceptual Correctness (ACID Definitions)",
                description="Correctly defines Atomicity, Consistency, Isolation, and Durability.",
                max_marks=8.0,
                expected_points=["atomicity", "consistency", "isolation", "durability"],
                order_index=1,
            ),
            Rubric(
                question_id=q3.id,
                criterion_name="Examples & Technical Accuracy",
                description="Provides a clear transaction example such as bank fund transfer and mentions commit/rollback.",
                max_marks=7.0,
                expected_points=["bank transfer", "commit", "rollback", "integrity"],
                order_index=2,
            ),
        ]
    )

    db.add_all(
        [
            LearningResource(
                subject_id=os_subj.id,
                uploaded_by_id=teacher.id,
                title="Operating Systems Unit 3: Deadlocks & Memory Notes",
                topic="Deadlocks",
                resource_type="notes",
                content_text=(
                    "Deadlocks occur when processes wait indefinitely for resources held by each other. "
                    "Coffman conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait. "
                    "Deadlock prevention breaks at least one condition (e.g., total ordering of resources prevents circular wait). "
                    "Banker's algorithm handles deadlock avoidance using safe state checks."
                ),
                chunk_count=1,
                is_indexed=True,
            ),
            LearningResource(
                subject_id=dbms_subj.id,
                uploaded_by_id=teacher.id,
                title="DBMS Transaction Management Reference Guide",
                topic="Transactions & Concurrency",
                resource_type="reference",
                content_text=(
                    "A transaction is a logical unit of database work. ACID properties ensure reliability: "
                    "Atomicity (all or nothing via WAL/undo logs), Consistency (constraint preservation), "
                    "Isolation (serializability via 2PL or MVCC), Durability (persisted commits survive crashes)."
                ),
                chunk_count=1,
                is_indexed=True,
            ),
        ]
    )

    db.commit()
