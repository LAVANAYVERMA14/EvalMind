from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.app.core.deps import get_current_user
from backend.app.core.security import create_access_token, hash_password, verify_password
from backend.app.database.session import get_db
from backend.app.models.academic import ClassRoom, Enrollment
from backend.app.models.user import StudentProfile, TeacherProfile, User, UserRole
from backend.app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _load_user_with_profiles(db: Session, user_id: int) -> User:
    stmt = (
        select(User)
        .options(selectinload(User.student_profile), selectinload(User.teacher_profile))
        .where(User.id == user_id)
    )
    user = db.scalar(stmt)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=payload.role,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == UserRole.STUDENT.value:
        profile = StudentProfile(
            user_id=user.id,
            roll_number=payload.roll_number or f"STU-{user.id:04d}",
            department=payload.department,
            semester=payload.semester,
        )
        db.add(profile)
        # Enroll newly registered student into existing default classes so they can view published exams
        default_classes = db.scalars(select(ClassRoom)).all()
        for cls in default_classes:
            db.add(Enrollment(class_id=cls.id, student_id=user.id))
    else:
        profile = TeacherProfile(
            user_id=user.id,
            employee_id=payload.employee_id or f"FAC-{user.id:04d}",
            department=payload.department,
            designation=payload.designation,
        )
        db.add(profile)

    db.commit()
    loaded = _load_user_with_profiles(db, user.id)
    token = create_access_token(subject=str(loaded.id), role=loaded.role, extra={"email": loaded.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(loaded))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(
        select(User)
        .options(selectinload(User.student_profile), selectinload(User.teacher_profile))
        .where(User.email == payload.email.lower())
    )
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")

    token = create_access_token(subject=str(user.id), role=user.role, extra={"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)) -> dict:
    return {"message": "Logged out successfully", "user_id": current_user.id}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    loaded = _load_user_with_profiles(db, current_user.id)
    return UserOut.model_validate(loaded)
