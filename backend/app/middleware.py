import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse
try:
    from redis.asyncio import Redis
except ImportError:
    Redis = None


class InMemoryRateLimitMiddleware(BaseHTTPMiddleware):
    """Small single-process guard; use an API gateway/distributed limiter in production."""
    def __init__(self, app, requests: int = 120, window_seconds: int = 60, redis_url: str = ""):
        super().__init__(app)
        self.requests = requests
        self.window_seconds = window_seconds
        self._hits = defaultdict(deque)
        self.redis = Redis.from_url(redis_url, decode_responses=True) if redis_url and Redis else None

    async def dispatch(self, request, call_next):
        if request.url.path in {"/api/health", "/api/health/live", "/api/health/ready"}:
            return await call_next(request)
        key = f"evalmind:rl:{request.client.host if request.client else 'unknown'}"
        if self.redis:
            try:
                count = await self.redis.incr(key)
                if count == 1: await self.redis.expire(key, self.window_seconds)
                if count > self.requests: return JSONResponse({"detail": "Rate limit exceeded"}, status_code=429)
                return await call_next(request)
            except Exception:
                pass
        now = time.monotonic()
        hits = self._hits[key]
        while hits and now - hits[0] > self.window_seconds:
            hits.popleft()
        if len(hits) >= self.requests:
            return JSONResponse({"detail": "Rate limit exceeded"}, status_code=429)
        hits.append(now)
        return await call_next(request)
