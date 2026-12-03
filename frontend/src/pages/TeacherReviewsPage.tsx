import React, { useEffect, useState } from 'react'
import { CheckCircle2, Users } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface ReviewItem {
  evaluation_id: number
  student_name: string
  question_number: string
  topic: string
  input_answer: string
  ai_score: number
  final_teacher_score?: number | null
  max_marks: number
  confidence: number
  confidence_level?: string
  needs_teacher_review: boolean
  review_reasons?: string[]
  review_status: string
  evaluation_version?: number
  overall_feedback: string
  criteria_scores?: Array<{
    criterion_name: string
    awarded_marks: number
    max_marks: number
    expected_concept?: string | null
    evidence: string
    award_explanation?: string | null
    deduction_reason?: string | null
    improvement_suggestion?: string | null
  }>
}

export const TeacherReviewsPage: React.FC = () => {
  const { showToast } = useToast()
  const [items, setItems] = useState<ReviewItem[]>([])
  const [scores, setScores] = useState<Record<number, number>>({})
  const [comments, setComments] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)

  const load = () => {
    api
      .get<ReviewItem[]>('/api/teacher/reviews')
      .then((res) => {
        setItems(res.data)
        const init: Record<number, number> = {}
        res.data.forEach((r) => {
          init[r.evaluation_id] = r.final_teacher_score ?? r.ai_score
        })
        setScores(init)
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load reviews'), 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleSubmitReview = async (item: ReviewItem) => {
    const tScore = scores[item.evaluation_id] ?? item.ai_score
    const isOverride = Math.abs(tScore - item.ai_score) > 0.01
    try {
      await api.post('/api/teacher/reviews', {
        evaluation_id: item.evaluation_id,
        teacher_score: tScore,
        action: isOverride ? 'overridden' : 'approved',
        comments: comments[item.evaluation_id] || '',
        override_reason: isOverride ? comments[item.evaluation_id] || 'Teacher manual adjustment' : null,
      })
      showToast('Review saved!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to save review'), 'error')
    }
  }

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Human-AI Score Comparison</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Approve AI scores or record teacher overrides with audit comments.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No evaluations to review"
          description="Student submissions will appear here for human-AI score comparison."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.evaluation_id} className="card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold">{item.student_name}</span>
                  <span className="text-xs text-slate-400 ml-2">
                    {item.question_number} · {item.topic}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span>AI Score: <strong className="text-teal-400">{item.ai_score}/{item.max_marks}</strong></span>
                  <span>
                    Confidence: <strong>{item.confidence_level || 'Medium'} ({Math.round(item.confidence * 100)}%)</strong>
                  </span>
                  <span className="rounded-full bg-indigo-500/15 text-indigo-400 px-2.5 py-0.5 font-semibold">
                    {item.review_status}
                  </span>
                </div>
              </div>

              {item.needs_teacher_review && item.review_reasons && item.review_reasons.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300">
                  <strong>Flagged:</strong> {item.review_reasons.join(' · ')}
                </div>
              )}

              <p className="panel-surface p-3 text-xs text-slate-300">{item.input_answer}</p>
              <p className="text-xs text-slate-400">{item.overall_feedback}</p>

              {item.criteria_scores && item.criteria_scores.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                  {item.criteria_scores.map((cr, idx) => (
                    <div key={idx} className="panel-surface p-2.5 text-xs space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{cr.criterion_name}</span>
                        <span className="text-teal-400">{cr.awarded_marks}/{cr.max_marks}</span>
                      </div>
                      <p className="text-slate-400">{cr.evidence}</p>
                      {cr.deduction_reason && (
                        <p className="text-amber-400">Deduction: {cr.deduction_reason}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max={item.max_marks}
                  value={scores[item.evaluation_id] ?? item.ai_score}
                  onChange={(e) => setScores((p) => ({ ...p, [item.evaluation_id]: Number(e.target.value) }))}
                  className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={comments[item.evaluation_id] || ''}
                  onChange={(e) => setComments((p) => ({ ...p, [item.evaluation_id]: e.target.value }))}
                  placeholder="Comments or override reason..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSubmitReview(item)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Save Review
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
