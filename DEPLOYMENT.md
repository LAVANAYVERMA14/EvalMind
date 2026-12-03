# EvalMind deployment

## Local production-like run

Copy `.env.example` to `.env`, replace every placeholder, generate a random `SECRET_KEY`, and set `APP_ENV=production`. Use a private PostgreSQL/pgvector instance and a private S3-compatible bucket for production files. Never commit `.env` or API keys.

The frontend is a multi-stage Nginx image on port 80, with SPA fallback, compression, caching, security headers, and `/api` proxying. The backend is a CPU-oriented image and should run one worker per model-cache process unless model replication is intentionally budgeted.

## Recommended global architecture

Use a managed PostgreSQL service with pgvector, private S3-compatible object storage, one CPU-optimized backend VM/container with a persistent model volume, and a CDN/static frontend. Put TLS and rate limiting at the CDN/API gateway. Add Redis plus a worker process before moving OCR/transcription into asynchronous jobs.

## Cost guidance before provisioning

No services have been provisioned. A realistic starting footprint is a 4 vCPU / 16 GB RAM backend because TrOCR, EasyOCR, Whisper, and embeddings are memory-heavy; managed PostgreSQL and private object storage are additional line items. Exact monthly prices vary by region and provider and must be rechecked before purchase. Do not target a free-tier backend for concurrent AI workloads.

## Backups and recovery

Enable managed PostgreSQL point-in-time recovery and daily snapshots, version the object bucket, and test restoration into a separate database. Keep model caches rebuildable; they are not a data backup. Document RPO/RTO targets before production launch.
