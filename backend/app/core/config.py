from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    APP_NAME: str = "EvalMind"
    APP_ENV: str = "development"
    DEPLOYMENT_MODE: str = "full-local"
    DEBUG: bool = False
    SECRET_KEY: str = "local-development-secret-replace-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DATABASE_URL: str = "postgresql+psycopg://evalmind:evalmind_dev@localhost:5432/evalmind"
    SQLITE_FALLBACK_URL: str = f"sqlite:///{(PROJECT_ROOT / 'storage' / 'evalmind_dev.db').as_posix()}"
    USE_SQLITE_FALLBACK: bool = True

    STORAGE_DIR: str = str(PROJECT_ROOT / "storage")
    MAX_UPLOAD_SIZE_MB: int = 25
    OBJECT_STORAGE_PROVIDER: str = "local"
    OBJECT_STORAGE_BUCKET: str = ""
    OBJECT_STORAGE_REGION: str = ""
    DATA_RETENTION_DAYS: int = 0
    REDIS_URL: str = ""
    RATE_LIMIT_REQUESTS: int = 120
    RATE_LIMIT_WINDOW_SECONDS: int = 60
    S3_ENDPOINT_URL: str = ""
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""

    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    OCR_TROCR_MODEL: str = "microsoft/trocr-base-handwritten"
    WHISPER_MODEL_SIZE: str = "base"
    WHISPER_DEVICE: str = "cpu"
    WHISPER_COMPUTE_TYPE: str = "int8"
    MODEL_CACHE_DIR: str = str(PROJECT_ROOT / "storage" / "models")
    OCR_EASYOCR_LANGUAGES: str = "en"
    ENABLE_LOCAL_OCR_MODELS: bool = True
    ENABLE_WHISPER: bool = True

    LLM_PROVIDER: str = "none"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2"
    LLM_TIMEOUT_SECONDS: float = 25.0
    LLM_MAX_RETRIES: int = 2
    LLM_RETRY_BASE_SECONDS: float = 0.5
    LLM_MAX_BACKOFF_SECONDS: float = 8.0

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    def validate_production(self) -> None:
        if self.APP_ENV.lower() == "production":
            if len(self.SECRET_KEY) < 32:
                raise ValueError("SECRET_KEY must be randomly generated and at least 32 characters in production")
            if self.USE_SQLITE_FALLBACK:
                raise ValueError("USE_SQLITE_FALLBACK must be false in production")

    @property
    def storage_path(self) -> Path:
        path = Path(self.STORAGE_DIR)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def model_cache_path(self) -> Path:
        path = Path(self.MODEL_CACHE_DIR)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
