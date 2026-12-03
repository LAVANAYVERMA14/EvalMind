# EvalMind – Agentic AI Engine for Subjective Answer Evaluation and Exam Preparation

EvalMind is a full-stack academic assessment and personalized learning platform built for **Students** and **Teachers**. It combines multi-agent orchestration (LangGraph), semantic embeddings (Sentence Transformers), rubric-based explainable evaluation, OCR/handwriting recognition, voice-to-text transcription, RAG reference retrieval, and personalized exam preparation workflows.

## Architecture Overview

- `frontend/`: React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide icons
- `backend/`: FastAPI + SQLAlchemy + Alembic + JWT/RBAC REST API
- `ai_engine/`: Sentence Transformer embeddings, semantic similarity, deterministic + LLM rubric evaluation, explainable feedback, diagram/math evaluation
- `agents/`: LangGraph multi-agent workflow (`Input`, `OCR`, `Question Detection`, `Analysis`, `Retrieval`, `Evaluation`, `Feedback`, `Knowledge Gap`, `Preparation`, `Teacher Review`)
- `document_processing/`: OpenCV preprocessing, TrOCR/EasyOCR handwriting & printed text extraction, PyMuPDF PDF extraction, question segmentation
- `voice_processing/`: Whisper/local fallback audio transcription
- `rag/`: Reference document ingestion, chunking, FAISS/pgvector semantic retrieval
- `analytics/` & `question_generator/`: Class performance analytics, MAE/QWK metrics, AI question paper & rubric generator
- `tests/`: Automated Pytest API, AI engine, RBAC, and integration tests

## Development Status Checklist

- [ ] Stage 1: Project foundation, PostgreSQL/SQLAlchemy models, JWT Auth, Student & Teacher shell dashboards
- [ ] Stage 2: Typed answer evaluation, questions/rubrics, semantic similarity, deterministic rubric scoring
- [ ] Stage 3: Image/PDF upload, OpenCV preprocessing, OCR/TrOCR, editable OCR preview
- [ ] Stage 4: Complete Student & Teacher portals, rubric manager, bulk upload, human-AI comparison, class analytics
- [ ] Stage 5: LangGraph 10-agent workflow, RAG retrieval, knowledge gaps, mistake-to-practice loop
- [ ] Stage 6: Exam prep planner, spaced repetition revision memory, voice submission, AI question paper generator, math/diagram evaluator
- [ ] Stage 7: End-to-end tests, MAE/QWK evaluation benchmarks, migrations verification, documentation

## Quick Start

1. Copy `.env.example` to `.env` and configure database/optional LLM keys.
2. Start PostgreSQL (via Docker `docker compose up -d postgres` or local PostgreSQL) or enable `USE_SQLITE_FALLBACK=true` for local development.
3. Install backend dependencies: `pip install -r backend/requirements.txt`
4. Run database migrations: `alembic -c backend/alembic.ini upgrade head`
5. Start backend: `uvicorn backend.app.main:app --reload --port 8000`
6. Install frontend dependencies: `cd frontend && npm install`
7. Start frontend: `npm run dev`

### Local voice and OCR models

The backend uses CPU-only Faster-Whisper (`base`, int8) for audio and downloads TrOCR (`microsoft/trocr-base-handwritten`) plus EasyOCR English weights on first use. Models are cached under `storage/models`; keep this directory mounted in Docker. Set `MODEL_CACHE_DIR` to relocate it. `GET /api/models/readiness` reports whether the voice and OCR engines are ready. The first model warm-up can take several minutes and requires network access; subsequent runs are local.

For Windows, use Python 3.12 or newer with a compatible PyTorch build. The current Python 3.14 environment is supported here; Faster-Whisper audio decoding includes a PyAV compatibility path. Docker is optional: `docker compose up --build` uses the included backend and frontend Dockerfiles and persists model files through the existing `./storage:/app/storage` mount.

If a model genuinely fails to load, uploads and voice submissions retain the editable manual verification fields rather than inventing text.
