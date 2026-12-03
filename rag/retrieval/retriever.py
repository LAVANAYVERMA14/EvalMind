from typing import Any, Dict, List

import numpy as np

from ai_engine.embeddings.embedder import get_embedder
from ai_engine.semantic.similarity import cosine_similarity


def chunk_text(text: str, chunk_size: int = 450, overlap: int = 60) -> List[str]:
    words = text.split()
    if not words:
        return []
    chunks: List[str] = []
    step = max(1, chunk_size - overlap)
    for start in range(0, len(words), step):
        chunk = " ".join(words[start : start + chunk_size]).strip()
        if chunk:
            chunks.append(chunk)
        if start + chunk_size >= len(words):
            break
    return chunks


def retrieve_relevant_chunks(
    query: str,
    resources: List[Dict[str, Any]],
    top_k: int = 3,
) -> List[Dict[str, Any]]:
    """Retrieve top-k semantically relevant reference chunks from teacher-uploaded materials."""
    if not query.strip() or not resources:
        return []

    all_chunks: List[Dict[str, Any]] = []
    for res in resources:
        for idx, ch in enumerate(chunk_text(res.get("content_text", ""))):
            all_chunks.append(
                {
                    "resource_id": res.get("id"),
                    "title": res.get("title", "Reference Material"),
                    "topic": res.get("topic", "General"),
                    "chunk_index": idx,
                    "content": ch,
                }
            )
    if not all_chunks:
        return []

    embedder = get_embedder()
    q_vec = embedder.embed_one(query)
    c_vecs = embedder.embed_texts([c["content"] for c in all_chunks])

    scored = []
    for idx, ch in enumerate(all_chunks):
        score = cosine_similarity(q_vec, c_vecs[idx])
        scored.append({**ch, "similarity": round(score, 4)})

    scored.sort(key=lambda x: x["similarity"], reverse=True)
    return scored[:top_k]
