from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from backend.app.core.config import get_settings
from backend.app.core.deps import get_current_user
from backend.app.models.user import User
from voice_processing.transcriber import transcribe_audio_file

router = APIRouter(prefix="/api/voice", tags=["Voice Processing"])

ALLOWED_AUDIO = {".wav", ".mp3", ".m4a", ".ogg", ".webm"}


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> dict:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_AUDIO:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported audio format '{ext}'. Allowed: wav, mp3, m4a, ogg, webm.",
        )

    settings = get_settings()
    voice_dir = settings.storage_path / "uploads" / "voice"
    voice_dir.mkdir(parents=True, exist_ok=True)
    dest = voice_dir / f"voice_{current_user.id}_{uuid.uuid4().hex[:8]}{ext}"
    dest.write_bytes(await file.read())

    result = transcribe_audio_file(dest)
    return {
        "filename": file.filename,
        "transcript": result["transcript"],
        "engine": result["engine"],
        "status": result["status"],
        "error": result["error"],
    }
