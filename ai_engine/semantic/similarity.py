import re
from typing import Dict, List, Tuple

import numpy as np

from ai_engine.embeddings.embedder import get_embedder

NEGATION_WORDS = {"not", "no", "never", "neither", "nor", "without", "cannot", "can't", "doesn't", "don't", "isn't"}
STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being", "to", "of", "and", "or",
    "in", "on", "at", "for", "with", "by", "as", "from", "that", "this", "it", "its", "which",
    "when", "where", "how", "what", "why", "can", "will", "into", "such", "also", "more", "than",
}


def cosine_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    norm_a = float(np.linalg.norm(vec_a))
    norm_b = float(np.linalg.norm(vec_b))
    if norm_a < 1e-9 or norm_b < 1e-9:
        return 0.0
    sim = float(np.dot(vec_a, vec_b) / (norm_a * norm_b))
    return max(0.0, min(1.0, sim))


def split_sentences(text: str) -> List[str]:
    parts = re.split(r"(?<=[.!?;\n])\s+", text.strip())
    return [p.strip() for p in parts if len(p.strip()) > 3]


def tokenize_content(text: str) -> List[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in STOPWORDS and len(t) > 2]


def extract_key_concepts(reference_answer: str, expected_keywords: List[str] | None = None) -> List[str]:
    concepts: List[str] = []
    if expected_keywords:
        for kw in expected_keywords:
            clean = kw.strip()
            if clean and clean.lower() not in {c.lower() for c in concepts}:
                concepts.append(clean)
    # Also derive informative phrases/clauses from reference sentences
    if len(concepts) < 4:
        for sent in split_sentences(reference_answer):
            tokens = tokenize_content(sent)
            if tokens:
                phrase = " ".join(tokens[:4])
                if phrase.lower() not in {c.lower() for c in concepts}:
                    concepts.append(phrase)
    return concepts[:10]


def detect_negation_conflicts(student_answer: str, reference_answer: str, concepts: List[str]) -> List[str]:
    """Detect sentences where a student negates a concept affirmed in the reference answer."""
    conflicts: List[str] = []
    stu_sentences = split_sentences(student_answer)
    ref_lower = reference_answer.lower()

    for sent in stu_sentences:
        sent_tokens = set(re.findall(r"[a-z0-9']+", sent.lower()))
        if not (sent_tokens & NEGATION_WORDS):
            continue
        for concept in concepts:
            c_tokens = set(tokenize_content(concept))
            if not c_tokens:
                continue
            overlap = len(c_tokens & sent_tokens) / len(c_tokens)
            if overlap >= 0.5:
                # Check if reference sentence containing this concept is affirmative
                ref_sents = [rs for rs in split_sentences(ref_lower) if (c_tokens & set(tokenize_content(rs)))]
                ref_has_neg = any(bool(set(re.findall(r"[a-z0-9']+", rs)) & NEGATION_WORDS) for rs in ref_sents)
                if ref_sents and not ref_has_neg:
                    conflicts.append(
                        f"Potential contradiction around '{concept}' in statement: \"{sent[:140]}\""
                    )
                    break
    return conflicts


def analyze_semantic_alignment(
    student_answer: str,
    reference_answer: str,
    expected_keywords: List[str] | None = None,
) -> Dict:
    embedder = get_embedder()
    stu_clean = student_answer.strip()
    ref_clean = reference_answer.strip()

    if not stu_clean:
        concepts = extract_key_concepts(ref_clean, expected_keywords)
        return {
            "overall_similarity": 0.0,
            "sentence_alignment": 0.0,
            "concept_coverage": 0.0,
            "matched_concepts": [],
            "missing_concepts": concepts,
            "contradictions": [],
            "matched_sentences": [],
            "model_name": embedder.active_model_name,
        }

    doc_vecs = embedder.embed_texts([stu_clean, ref_clean])
    overall_sim = cosine_similarity(doc_vecs[0], doc_vecs[1])

    stu_sents = split_sentences(stu_clean) or [stu_clean]
    ref_sents = split_sentences(ref_clean) or [ref_clean]

    stu_sent_vecs = embedder.embed_texts(stu_sents)
    ref_sent_vecs = embedder.embed_texts(ref_sents)

    # Recall-oriented alignment: how well reference sentences are covered by student sentences
    ref_alignments: List[float] = []
    for r_vec in ref_sent_vecs:
        best = max(cosine_similarity(r_vec, s_vec) for s_vec in stu_sent_vecs)
        ref_alignments.append(best)
    sentence_alignment = float(sum(ref_alignments) / len(ref_alignments)) if ref_alignments else overall_sim

    # Precision-oriented check: which student sentences align strongly vs weakly
    matched_sentences: List[Tuple[str, float]] = []
    for idx, s_vec in enumerate(stu_sent_vecs):
        best = max(cosine_similarity(s_vec, r_vec) for r_vec in ref_sent_vecs)
        matched_sentences.append((stu_sents[idx], round(best, 3)))

    concepts = extract_key_concepts(ref_clean, expected_keywords)
    matched_concepts: List[str] = []
    missing_concepts: List[str] = []

    if concepts:
        concept_vecs = embedder.embed_texts(concepts)
        stu_lower = stu_clean.lower()
        stu_tokens = set(tokenize_content(stu_clean))

        for idx, concept in enumerate(concepts):
            c_lower = concept.lower()
            c_tokens = set(tokenize_content(concept))
            lexical_hit = c_lower in stu_lower or (
                bool(c_tokens) and (len(c_tokens & stu_tokens) / len(c_tokens)) >= 0.65
            )
            semantic_hit = max(cosine_similarity(concept_vecs[idx], s_vec) for s_vec in stu_sent_vecs)
            if lexical_hit or semantic_hit >= 0.48:
                matched_concepts.append(concept)
            else:
                missing_concepts.append(concept)

    concept_coverage = len(matched_concepts) / len(concepts) if concepts else sentence_alignment
    contradictions = detect_negation_conflicts(stu_clean, ref_clean, concepts)

    return {
        "overall_similarity": round(overall_sim, 4),
        "sentence_alignment": round(sentence_alignment, 4),
        "concept_coverage": round(concept_coverage, 4),
        "matched_concepts": matched_concepts,
        "missing_concepts": missing_concepts,
        "contradictions": contradictions,
        "matched_sentences": matched_sentences,
        "model_name": embedder.active_model_name,
    }
