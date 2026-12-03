import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Lightbulb,
  XCircle,
} from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface EvaluationDetail {
  id: number
  question_number: string
  question_prompt: string
  topic: string
  subject_name: string
  input_answer: string
  ai_score: number
  final_teacher_score?: number | null
  effective_score: number
  max_marks: number
  percentage: number
  semantic_similarity: number
  concept_coverage: number
  confidence: number
  confidence_level?: string
  needs_teacher_review: boolean
  review_reasons?: string[]
  review_status: string
  evaluator_version: string
  model_name: string
  provider_name?: string
  evaluation_version?: number
  visual_annotations: Array<{ text: string; status: string; alignment: number }>
  criteria_scores: Array<{
    id: number
    criterion_name: string
    awarded_marks: number
    max_marks: number
    similarity_score: number
    expected_concept?: string | null
    evidence: string
    award_explanation?: string | null
    deduction_reason?: string | null
    improvement_suggestion?: string | null
  }>
  feedback?: {
    conceptual_correctness: string
    answer_completeness: string
    strengths: string[]
    missing_concepts: string[]
    incorrect_statements: string[]
    suggestions: string[]
    overall_feedback: string
  } | null
  created_at: string
}

export const EvaluationResultsPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()
  const [evaluations, setEvaluations] = useState<EvaluationDetail[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get<EvaluationDetail[]>('/api/student/evaluations')
      .then((res) => {
        setEvaluations(res.data)
        const qId = Number(searchParams.get('id'))
        if (qId && res.data.some((e) => e.id === qId)) {
          setSelectedId(qId)
        } else if (res.data.length > 0) {
          setSelectedId(res.data[0].id)
        }
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load evaluations'), 'error'))
      .finally(() => setLoading(false))
  }, [searchParams, showToast])

  if (loading) {
    return <div className="card-surface p-8 animate-pulse h-64" />
  }

  if (evaluations.length === 0) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="No evaluations yet"
        description="Submit an answer from the Submit Answer page to view detailed AI rubric feedback."
      />
    )
  }

  const current = evaluations.find((e) => e.id === selectedId) || evaluations[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Evaluation Results</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explainable criterion-wise scores, semantic alignment, and concept-level feedback.
          </p>
        </div>
        <select
          value={current.id}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm max-w-xs"
        >
          {evaluations.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.subject_name} · {ev.question_number} ({ev.effective_score}/{ev.max_marks})
            </option>
          ))}
        </select>
      </div>

      {/* Score Summary Banner */}
      <div className="card-surface p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400">Total Score</p>
          <p className="text-3xl font-bold text-teal-400 mt-1">
            {current.effective_score} <span className="text-base text-slate-400">/ {current.max_marks}</span>
          </p>
          <p className="text-xs text-slate-400 mt-1">{current.percentage}% · {current.feedback?.conceptual_correctness}</p>
        </div>
        <div className="panel-surface p-3.5">
          <p className="text-xs text-slate-400">Semantic Similarity</p>
          <p className="text-lg font-bold mt-0.5">{Math.round(current.semantic_similarity * 100)}%</p>
        </div>
        <div className="panel-surface p-3.5">
          <p className="text-xs text-slate-400">Concept Coverage</p>
          <p className="text-lg font-bold mt-0.5">{Math.round(current.concept_coverage * 100)}%</p>
        </div>
        <div className="panel-surface p-3.5">
          <p className="text-xs text-slate-400">Confidence & Status</p>
          <p className="text-sm font-semibold mt-0.5">
            {current.confidence_level || (current.confidence >= 0.78 ? 'High' : current.confidence >= 0.58 ? 'Medium' : 'Low')} ({Math.round(current.confidence * 100)}%) ·{' '}
            <span className={current.needs_teacher_review ? 'text-amber-400' : 'text-emerald-400'}>
              {current.needs_teacher_review
                ? 'Flagged for Teacher Review'
                : current.review_status === 'approved' || current.review_status === 'overridden'
                  ? 'Teacher Approved'
                  : 'Verified'}
            </span>
          </p>
          {current.evaluation_version && (
            <p className="text-[11px] text-slate-500 mt-1">
              v{current.evaluation_version} · {current.provider_name || current.model_name}
            </p>
          )}
        </div>
      </div>

      {current.needs_teacher_review && current.review_reasons && current.review_reasons.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1">
          <p className="font-semibold text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Provisional AI Score — Flagged for Teacher Review
          </p>
          <ul className="list-disc list-inside space-y-0.5">
            {current.review_reasons.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Criterion-wise Breakdown */}
      <div className="card-surface p-6 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Award className="h-4 w-4 text-teal-400" />
          Rubric Criterion Breakdown
        </h2>
        <div className="space-y-3">
          {current.criteria_scores.map((cr) => (
            <div key={cr.id} className="panel-surface p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{cr.criterion_name}</span>
                <span className="text-sm font-bold text-teal-400">
                  {cr.awarded_marks} / {cr.max_marks}
                </span>
              </div>
              {cr.expected_concept && (
                <p className="text-xs text-slate-500">Expected: {cr.expected_concept}</p>
              )}
              <p className="text-xs text-slate-300">{cr.evidence}</p>
              {cr.award_explanation && (
                <p className="text-xs text-teal-400/90">{cr.award_explanation}</p>
              )}
              {cr.deduction_reason && (
                <p className="text-xs text-amber-400">Deduction: {cr.deduction_reason}</p>
              )}
              {cr.improvement_suggestion && (
                <p className="text-xs text-indigo-400">Improvement: {cr.improvement_suggestion}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Feedback & Visual Sentence Annotations */}
      {current.feedback && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-sm font-semibold">Explainable Feedback</h2>
            <p className="text-xs text-slate-300 leading-relaxed">{current.feedback.overall_feedback}</p>

            {current.feedback.strengths.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Strengths
                </p>
                <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                  {current.feedback.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {current.feedback.missing_concepts.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Missing Concepts
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {current.feedback.missing_concepts.map((m, i) => (
                    <span
                      key={i}
                      className="rounded-full bg-amber-500/15 text-amber-300 px-2.5 py-0.5 text-xs"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {current.feedback.incorrect_statements.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                  <XCircle className="h-3.5 w-3.5" /> Potential Factual Errors
                </p>
                <ul className="list-disc list-inside text-xs text-red-300 space-y-1">
                  {current.feedback.incorrect_statements.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {current.feedback.suggestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" /> Improvement Suggestions
                </p>
                <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                  {current.feedback.suggestions.map((sg, i) => (
                    <li key={i}>{sg}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="card-surface p-6 space-y-4">
            <h2 className="text-sm font-semibold">Annotated Student Answer</h2>
            <div className="space-y-2">
              {current.visual_annotations.map((ann, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-xs leading-relaxed ${
                    ann.status === 'correct'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                      : ann.status === 'incomplete'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                        : 'border-red-500/30 bg-red-500/10 text-red-100'
                  }`}
                >
                  <div className="flex justify-between text-[10px] uppercase tracking-wider opacity-75 mb-1">
                    <span>{ann.status.replace('_', ' ')}</span>
                    <span>Alignment: {Math.round(ann.alignment * 100)}%</span>
                  </div>
                  <p>{ann.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
