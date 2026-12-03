import React, { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, GitCompare, Loader2, Sparkles } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface EvalSummary {
  id: number
  submission_id: number
  question_number: string
  topic: string
  subject_name: string
  input_answer: string
  ai_score: number
  max_marks: number
  evaluation_version?: number
}

interface ImproveDraft {
  evaluation_id: number
  original_answer: string
  ai_score: number
  max_marks: number
  missing_concepts: string[]
  improved_draft: string
  added_concepts: string[]
  improvement_explanation: string
}

interface SubmitResult {
  previous_score: number
  new_score: number
  max_marks: number
  marks_gained: number
  evaluation_version: number
  criterion_improvements: Array<{
    criterion_name: string
    previous_marks: number
    new_marks: number
    max_marks: number
    delta: number
  }>
}

interface VersionItem {
  evaluation_id: number
  evaluation_version: number
  input_answer: string
  ai_score: number
  max_marks: number
  created_at: string
}

export const AnswerStudioPage: React.FC = () => {
  const { showToast } = useToast()
  const [evals, setEvals] = useState<EvalSummary[]>([])
  const [selectedId, setSelectedId] = useState<number | ''>('')
  const [draft, setDraft] = useState<ImproveDraft | null>(null)
  const [revisedText, setRevisedText] = useState('')
  const [result, setResult] = useState<SubmitResult | null>(null)
  const [versions, setVersions] = useState<VersionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    api
      .get<EvalSummary[]>('/api/student/evaluations')
      .then((res) => {
        setEvals(res.data)
        if (res.data.length > 0) {
          setSelectedId(res.data[0].id)
          loadVersions(res.data[0].submission_id)
        }
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load evaluations'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  const loadVersions = (submissionId: number) => {
    api
      .get<VersionItem[]>(`/api/student/answer-versions/${submissionId}`)
      .then((res) => setVersions(res.data))
      .catch(() => {})
  }

  const currentEval = evals.find((e) => e.id === Number(selectedId))

  const handleGenerateDraft = async () => {
    if (!selectedId) return
    setGenerating(true)
    setResult(null)
    try {
      const res = await api.post<ImproveDraft>('/api/student/answer-studio/improve', {
        evaluation_id: Number(selectedId),
      })
      setDraft(res.data)
      setRevisedText(res.data.improved_draft)
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to generate improvement draft'), 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleSubmitRevised = async () => {
    if (!selectedId || !revisedText.trim()) return
    setSubmitting(true)
    try {
      const res = await api.post<SubmitResult>('/api/student/answer-studio/submit', {
        evaluation_id: Number(selectedId),
        revised_answer: revisedText.trim(),
      })
      setResult(res.data)
      showToast(`Evaluated v${res.data.evaluation_version}!`, 'success')
      if (currentEval) loadVersions(currentEval.submission_id)
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to evaluate revised answer'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  if (evals.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No evaluated answers yet"
        description="Submit an answer first to use the AI Answer Improvement Studio."
      />
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Answer Improvement Studio</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Refine your evaluated answers, compare versions, and track marks gained.
          </p>
        </div>
        <select
          value={selectedId}
          onChange={(e) => {
            const id = Number(e.target.value)
            setSelectedId(id)
            setDraft(null)
            setResult(null)
            const ev = evals.find((x) => x.id === id)
            if (ev) loadVersions(ev.submission_id)
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm max-w-xs"
        >
          {evals.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.subject_name} · {ev.question_number} ({ev.ai_score}/{ev.max_marks})
            </option>
          ))}
        </select>
      </div>

      {currentEval && (
        <div className="card-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-teal-400">
              Original Answer (v{currentEval.evaluation_version || 1}) · {currentEval.ai_score}/{currentEval.max_marks} marks
            </span>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateDraft}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generate AI Improvement Draft
            </button>
          </div>
          <p className="panel-surface p-3.5 text-xs text-slate-300 whitespace-pre-wrap">{currentEval.input_answer}</p>
        </div>
      )}

      {draft && (
        <div className="card-surface p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-indigo-400">Why These Changes Improve Your Answer</p>
            <p className="text-xs text-slate-300">{draft.improvement_explanation}</p>
          </div>
          <textarea
            rows={8}
            value={revisedText}
            onChange={(e) => setRevisedText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-4 text-sm focus:border-teal-500 focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitRevised}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2 text-xs font-semibold text-white"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Evaluate Revised Answer
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="card-surface p-5 space-y-3 border border-teal-500/30">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-teal-400" />
              Score Comparison (v{result.evaluation_version})
            </span>
            <span className="text-sm font-bold text-teal-400">
              {result.previous_score} <ArrowRight className="inline h-3.5 w-3.5" /> {result.new_score} / {result.max_marks}{' '}
              ({result.marks_gained >= 0 ? `+${result.marks_gained}` : result.marks_gained})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {result.criterion_improvements.map((c, idx) => (
              <div key={idx} className="panel-surface p-3 text-xs flex justify-between">
                <span>{c.criterion_name}</span>
                <span className={c.delta >= 0 ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {c.previous_marks} → {c.new_marks}/{c.max_marks} ({c.delta >= 0 ? `+${c.delta}` : c.delta})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {versions.length > 1 && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold">Answer Version History ({versions.length} versions)</h2>
          <div className="space-y-2">
            {versions.map((v) => (
              <div key={v.evaluation_id} className="panel-surface p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>Version {v.evaluation_version}</span>
                  <span className="text-teal-400">{v.ai_score}/{v.max_marks}</span>
                </div>
                <p className="text-slate-400 line-clamp-2">{v.input_answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
