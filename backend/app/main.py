from contextlib import asynccontextmanager
import time
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from backend.app.middleware import InMemoryRateLimitMiddleware
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from starlette.responses import Response

REQUEST_COUNT = Counter("evalmind_http_requests_total", "HTTP requests", ["method", "path", "status"])
REQUEST_LATENCY = Histogram("evalmind_http_request_duration_seconds", "HTTP latency", ["method", "path"])

from backend.app.api import (
    academic,
    auth,
    documents,
    evaluations,
    learning,
    student,
    teacher,
    teacher_workflows,
    voice,
)
from backend.app.core.config import get_settings
from backend.app.database.session import ACTIVE_DB_BACKEND, SessionLocal, engine
from backend.app.models import Base
from backend.app.services.seed_service import seed_initial_data
from document_processing.handwriting.ocr_engine import get_ocr_engine
from voice_processing.transcriber import _load_model
from ai_engine.evaluation.llm_provider import llm_usage_snapshot

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("evalmind")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    settings.validate_production()
    settings.storage_path.mkdir(parents=True, exist_ok=True)
    (settings.storage_path / "uploads").mkdir(parents=True, exist_ok=True)
    (settings.storage_path / "processed").mkdir(parents=True, exist_ok=True)
    (settings.storage_path / "vector_index").mkdir(parents=True, exist_ok=True)

    with SessionLocal() as db:
        seed_initial_data(db)
    logger.info("EvalMind backend initialized (database backend=%s)", ACTIVE_DB_BACKEND)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="EvalMind API",
        description="Agentic AI Engine for Subjective Answer Evaluation and Exam Preparation",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(InMemoryRateLimitMiddleware, redis_url=settings.REDIS_URL,
                       requests=settings.RATE_LIMIT_REQUESTS, window_seconds=settings.RATE_LIMIT_WINDOW_SECONDS)

    @app.middleware("http")
    async def metrics_middleware(request, call_next):
        started = time.perf_counter()
        response = await call_next(request)
        path = request.url.path[:100]
        REQUEST_COUNT.labels(request.method, path, str(response.status_code)).inc()
        REQUEST_LATENCY.labels(request.method, path).observe(time.perf_counter() - started)
        return response

    app.include_router(auth.router)
    app.include_router(academic.router)
    app.include_router(student.router)
    app.include_router(teacher.router)
    app.include_router(evaluations.router)
    app.include_router(documents.router)
    app.include_router(learning.router)
    app.include_router(teacher_workflows.router)
    app.include_router(voice.router)

    settings.storage_path.mkdir(parents=True, exist_ok=True)
    if settings.APP_ENV.lower() != "production":
        app.mount("/storage", StaticFiles(directory=str(settings.storage_path)), name="storage")

    @app.get("/api/health")
    def health_check() -> dict:
        return {
            "status": "ok",
            "app": settings.APP_NAME,
            "database_backend": ACTIVE_DB_BACKEND,
            "llm_provider": settings.LLM_PROVIDER,
        }

    @app.get("/api/models/readiness")
    def model_readiness() -> dict:
        runtime_settings = get_settings()
        if runtime_settings.DEPLOYMENT_MODE.lower() == "free-cloud":
            return {"ready": True, "mode": "free-cloud", "voice": {"ready": False, "provider": "gemini-multimodal-or-manual"}, "ocr": {"trocr": False, "easyocr": False, "provider": "gemini-multimodal-or-manual"}}
        result = {"voice": {"ready": False}, "ocr": {"trocr": False, "easyocr": False}}
        try:
            settings = get_settings()
            _load_model(settings.WHISPER_MODEL_SIZE, str(settings.model_cache_path / "whisper"))
            result["voice"] = {"ready": True, "engine": "faster-whisper", "device": "cpu", "compute_type": "int8"}
        except Exception as exc:
            result["voice"]["error"] = str(exc)
        try:
            engine = get_ocr_engine()
            result["ocr"]["trocr"] = engine._load_trocr()
            result["ocr"]["easyocr"] = engine._load_easyocr() is not None
        except Exception as exc:
            result["ocr"]["error"] = str(exc)
        result["ready"] = result["voice"]["ready"] and any(result["ocr"].get(k) for k in ("trocr", "easyocr"))
        return result

    @app.get("/api/health/live")
    def liveness() -> dict:
        return {"status": "alive"}

    @app.get("/api/health/ready")
    def readiness() -> dict:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ready", "database_backend": ACTIVE_DB_BACKEND}

    @app.get("/api/metrics/llm")
    def llm_metrics() -> dict:
        # Operational counters only; prompts, answers, keys, and response content are never exposed.
        return llm_usage_snapshot()

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
