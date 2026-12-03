import hashlib
import logging
import re
from typing import List

import numpy as np

from backend.app.core.config import get_settings

logger = logging.getLogger("evalmind.embeddings")


class EmbeddingService:
    """Provides dense semantic embeddings using SentenceTransformers with a deterministic offline fallback."""

    def __init__(self) -> None:
        self._model = None
        self._model_name: str = get_settings().EMBEDDING_MODEL
        self._using_fallback: bool = False
        self._initialized: bool = False

    def _ensure_loaded(self) -> None:
        if self._initialized:
            return
        self._initialized = True
        try:
            from sentence_transformers import SentenceTransformer

            try:
                self._model = SentenceTransformer(self._model_name, local_files_only=True)
                logger.info("Loaded cached SentenceTransformer model: %s", self._model_name)
            except Exception:
                self._model = SentenceTransformer(self._model_name)
                logger.info("Loaded SentenceTransformer model: %s", self._model_name)
        except Exception as exc:
            logger.warning("SentenceTransformer unavailable (%s). Using deterministic hashed TF fallback.", exc)
            self._using_fallback = True
            self._model_name = "deterministic-hash-ngram-384"

    @property
    def active_model_name(self) -> str:
        self._ensure_loaded()
        return self._model_name

    @property
    def is_fallback(self) -> bool:
        self._ensure_loaded()
        return self._using_fallback

    def _hash_embed(self, text: str, dim: int = 384) -> np.ndarray:
        vec = np.zeros(dim, dtype=np.float32)
        tokens = re.findall(r"[a-z0-9]+", text.lower())
        if not tokens:
            return vec
        # Unigrams + bigrams for deterministic semantic approximation
        features = list(tokens) + [f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)]
        for feat in features:
            digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        norm = float(np.linalg.norm(vec))
        return vec / norm if norm > 1e-9 else vec

    def embed_texts(self, texts: List[str]) -> np.ndarray:
        self._ensure_loaded()
        if not texts:
            return np.zeros((0, 384), dtype=np.float32)
        if not self._using_fallback and self._model is not None:
            embs = self._model.encode(texts, normalize_embeddings=True, convert_to_numpy=True)
            return np.asarray(embs, dtype=np.float32)
        return np.vstack([self._hash_embed(t) for t in texts])

    def embed_one(self, text: str) -> np.ndarray:
        return self.embed_texts([text])[0]


_embedder_singleton: EmbeddingService | None = None


def get_embedder() -> EmbeddingService:
    global _embedder_singleton
    if _embedder_singleton is None:
        _embedder_singleton = EmbeddingService()
    return _embedder_singleton
