# EvalMind free-cloud mode

`full-local` remains the default Docker Compose mode and preserves Whisper, TrOCR, EasyOCR, PyTorch and SentenceTransformer support. `free-cloud` disables local model loading and is intended for a small academic demonstration on free compute: typed evaluation uses Gemini, PDF text extraction remains lightweight, and image/audio features must use a configured multimodal provider or manual correction. The application reports those unavailable local models instead of claiming they are ready.

## Recommended zero-cost architecture

- Frontend: Vercel Hobby static deployment with provider HTTPS subdomain.
- API: Render Free web service, one worker, accepting cold starts and ephemeral disk.
- Database/storage: Supabase Free PostgreSQL and private Storage, subject to quotas and inactivity pause.
- Rate limiting: Upstash Redis Free, 250 MB, 500K commands/month, 10 GB bandwidth.
- Secrets: provider environment-variable stores; never commit `.env`.
- Gemini: Google AI Studio free tier, subject to model-specific quotas and availability.

No local uploads, model caches or private development records should be migrated. Use synthetic data only.

## Required cloud variables

Set `DEPLOYMENT_MODE=free-cloud`, `USE_SQLITE_FALLBACK=false`, the managed `DATABASE_URL`, `REDIS_URL`, S3-compatible storage values, restrictive `CORS_ORIGINS`, and `GEMINI_API_KEY` in the hosting dashboards. Do not add a payment method or enable automatic upgrades.

Free services may sleep, pause for inactivity, lose ephemeral local files, enforce quotas, or suspend service after limits. Therefore cloud mode is a demonstration deployment, not a guaranteed always-on production service.
