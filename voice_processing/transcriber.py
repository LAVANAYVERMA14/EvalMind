import logging
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict

from backend.app.core.config import get_settings

logger = logging.getLogger("evalmind.voice")


@lru_cache(maxsize=2)
def _load_model(model_size: str, cache_dir: str):
    from faster_whisper import WhisperModel
    return WhisperModel(model_size, device="cpu", compute_type="int8", download_root=cache_dir)


def _decode_audio_compat(audio_path: Path):
    """Decode through PyAV without faster-whisper's removed metadata_errors kwarg."""
    import av
    import numpy as np
    container = av.open(str(audio_path))
    stream = container.streams.audio[0]
    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=16000)
    chunks = []
    for frame in container.decode(stream):
        for resampled in resampler.resample(frame):
            chunks.append(resampled.to_ndarray().reshape(-1))
    for resampled in resampler.resample(None):
        chunks.append(resampled.to_ndarray().reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32) / 32768.0


def transcribe_audio_file(audio_path: Path) -> Dict[str, Any]:
    """
    Transcribe an audio file using Whisper if installed and enabled.
    Falls back cleanly with an informative message rather than fabricating transcripts.
    """
    settings = get_settings()
    if not audio_path.exists():
        return {"transcript": "", "engine": "none", "status": "error", "error": "Audio file not found."}

    if settings.ENABLE_WHISPER:
        try:
            model = _load_model(settings.WHISPER_MODEL_SIZE, str(settings.model_cache_path / "whisper"))
            segments, info = model.transcribe(_decode_audio_compat(audio_path), beam_size=5, vad_filter=True)
            text = " ".join(segment.text.strip() for segment in segments).strip()
            return {
                "transcript": text,
                "engine": f"faster-whisper-{settings.WHISPER_MODEL_SIZE}",
                "status": "completed" if text else "empty",
                "error": None if text else "Whisper returned an empty transcript.",
            }
        except Exception as exc:
            logger.exception("Local Whisper transcription failed: %s", exc)

    return {
        "transcript": "",
        "engine": "manual-transcript-required",
        "status": "manual_verification_required",
        "error": (
            "Local Whisper speech-to-text model is unavailable or failed to load. "
            "Please type or paste your spoken answer in the transcript box before submitting."
        ),
    }
