import logging
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.config import get_settings

logger = logging.getLogger("evalmind.database")


def _build_engine() -> tuple[Engine, str]:
    settings = get_settings()
    primary_url = settings.DATABASE_URL

    if primary_url.startswith("postgresql"):
        try:
            engine = create_engine(
                primary_url,
                pool_pre_ping=True,
                connect_args={"connect_timeout": 2},
                future=True,
            )
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected to primary PostgreSQL database.")
            return engine, "postgresql"
        except Exception as exc:
            if not settings.USE_SQLITE_FALLBACK:
                raise RuntimeError(f"PostgreSQL connection failed and fallback disabled: {exc}") from exc
            logger.warning("PostgreSQL unreachable (%s). Using local SQLite fallback for dev.", exc)
            settings.storage_path.mkdir(parents=True, exist_ok=True)
            fallback_engine = create_engine(
                settings.SQLITE_FALLBACK_URL,
                connect_args={"check_same_thread": False},
                future=True,
            )
            return fallback_engine, "sqlite"

    connect_args = {"check_same_thread": False} if primary_url.startswith("sqlite") else {}
    engine = create_engine(primary_url, connect_args=connect_args, pool_pre_ping=True, future=True)
    return engine, ("sqlite" if primary_url.startswith("sqlite") else "other")


engine, ACTIVE_DB_BACKEND = _build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
