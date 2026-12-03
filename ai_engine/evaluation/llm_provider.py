"""Provider-neutral, bounded structured-output calls for optional LLM assistance."""

import json
import base64
import logging
import random
import threading
import time
from typing import Any, Dict, Optional

import httpx

from backend.app.core.config import get_settings

logger = logging.getLogger("evalmind.llm")
_usage_lock = threading.Lock()
_usage = {"requests": 0, "successes": 0, "failures": 0, "input_tokens": 0, "output_tokens": 0}


def llm_usage_snapshot() -> Dict[str, int]:
    with _usage_lock:
        return dict(_usage)


def _record(**values: int) -> None:
    with _usage_lock:
        for key, value in values.items():
            _usage[key] = _usage.get(key, 0) + value


def is_llm_configured() -> bool:
    settings = get_settings()
    provider = settings.LLM_PROVIDER.lower().strip()
    if provider == "openai":
        return bool(settings.OPENAI_API_KEY)
    if provider == "gemini":
        return bool(settings.GEMINI_API_KEY)
    if provider == "ollama":
        return bool(settings.OLLAMA_BASE_URL and settings.OLLAMA_MODEL)
    return False


def _request(url: str, *, headers: Optional[Dict[str, str]] = None, payload: Dict[str, Any]) -> httpx.Response:
    settings = get_settings()
    last_error: Optional[Exception] = None
    for attempt in range(max(1, settings.LLM_MAX_RETRIES + 1)):
        try:
            _record(requests=1)
            response = httpx.post(url, headers=headers, json=payload, timeout=settings.LLM_TIMEOUT_SECONDS)
            if response.status_code == 429 or response.status_code >= 500:
                response.raise_for_status()
            return response
        except (httpx.TimeoutException, httpx.NetworkError, httpx.HTTPStatusError) as exc:
            last_error = exc
            if attempt >= settings.LLM_MAX_RETRIES:
                break
            delay = min(settings.LLM_MAX_BACKOFF_SECONDS, settings.LLM_RETRY_BASE_SECONDS * (2**attempt))
            time.sleep(delay + random.uniform(0, delay * 0.2))
    raise last_error or RuntimeError("LLM request failed")


def _parse_json(response: httpx.Response, provider: str) -> Dict[str, Any]:
    data = response.json()
    if response.status_code >= 400:
        error = data.get("error") if isinstance(data, dict) else None
        message = error.get("message", "provider request failed") if isinstance(error, dict) else "provider request failed"
        raise RuntimeError(f"{provider} request failed ({response.status_code}): {message[:240]}")
    if provider == "openai":
        content = data["choices"][0]["message"]["content"]
        usage = data.get("usage") or {}
    elif provider == "gemini":
        candidates = data.get("candidates") or []
        parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
        text_parts = [part.get("text") for part in parts if isinstance(part, dict) and part.get("text")]
        if not text_parts:
            raise RuntimeError("gemini response contained no text candidate")
        content = "".join(text_parts)
        usage = data.get("usageMetadata") or {}
    else:
        content = data["message"]["content"]
        usage = data.get("eval_count") and {"output_tokens": data.get("eval_count", 0)} or {}
    parsed = json.loads(content)
    if not isinstance(parsed, dict):
        raise ValueError("LLM response must be a JSON object")
    _record(
        successes=1,
        input_tokens=int(usage.get("prompt_tokens", usage.get("promptTokenCount", 0)) or 0),
        output_tokens=int(usage.get("completion_tokens", usage.get("candidatesTokenCount", usage.get("output_tokens", 0))) or 0),
    )
    return parsed


def call_configured_llm_json(system_prompt: str, user_prompt: str, timeout: float = 25.0) -> Optional[Dict[str, Any]]:
    """Call the configured provider and fail closed to local scoring on any error."""
    settings = get_settings()
    provider = settings.LLM_PROVIDER.lower().strip()
    if provider in ("", "none") or not is_llm_configured():
        return None
    try:
        if provider == "openai":
            response = _request("https://api.openai.com/v1/chat/completions", headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"}, payload={"model": settings.OPENAI_MODEL, "response_format": {"type": "json_object"}, "temperature": 0.1, "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]})
        elif provider == "gemini":
            response = _request(f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent", headers={"x-goog-api-key": settings.GEMINI_API_KEY}, payload={"contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}], "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1}})
        elif provider == "ollama":
            response = _request(f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat", payload={"model": settings.OLLAMA_MODEL, "format": "json", "stream": False, "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]})
        else:
            return None
        return _parse_json(response, provider)
    except Exception as exc:
        _record(failures=1)
        logger.warning("Configured LLM provider '%s' unavailable; using local fallback (%s).", provider, type(exc).__name__)
        return None


def call_configured_llm_multimodal_json(system_prompt: str, user_prompt: str, media_bytes: bytes, mime_type: str) -> Optional[Dict[str, Any]]:
    """Extract structured data from one image/PDF using Gemini."""
    settings = get_settings()
    if settings.LLM_PROVIDER.lower().strip() != "gemini" or not is_llm_configured():
        return None
    try:
        encoded = base64.b64encode(media_bytes).decode("ascii")
        response = _request(f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent", headers={"x-goog-api-key": settings.GEMINI_API_KEY}, payload={"contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}, {"inline_data": {"mime_type": mime_type, "data": encoded}}]}], "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0}})
        return _parse_json(response, "gemini")
    except Exception as exc:
        _record(failures=1)
        logger.warning("Configured multimodal provider unavailable (%s).", type(exc).__name__)
        return None
