import React, { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface PracticeItem {
  id: number
  topic: string
  question_prompt: string
  model_answer: string
  revision_material: string
  student_attempt?: string | null
  attempt_score?: number | null
  attempt_feedback?: string | null
  is_completed: boolean
}

export const PracticeLoopPage: React.FC = () => {
  const { showToast } = useToast()
  const [items, setItems] = useState<PracticeItem[]>([])
  const [attempts, setAttempts] = useState<Record<number, string>>({})
  const [submittingId, setSubmittingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  const load = () => {
    api
      .get<PracticeItem[]>('/api/student/practice')
      .then((res) => setItems(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load practice questions'), 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleSubmitAttempt = async (id: number) => {
    const text = (attempts[id] || '').trim()
    if (!text) {
      showToast('Please write your practice answer first.', 'error')
      return
    }
    setSubmittingId(id)
    try {
      await api.post('/api/student/practice', { practice_question_id: id, attempt_text: text })
      showToast('Practice answer evaluated & mastery updated!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to evaluate practice attempt'), 'error')
    } finally {
      setSubmittingId(null)
    }
  }

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mistake-to-Practice Loop</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Attempt targeted questions generated from your knowledge gaps and verify mastery.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No practice questions yet"
          description="Go to Knowledge Gaps and click 'Practice Now' on any missed concept to generate a targeted question."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-teal-400">{item.topic}</span>
                {item.is_completed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 text-xs font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Score: {item.attempt_score}/10
                  </span>
                )}
              </div>
              <p className="text-sm font-medium">{item.question_prompt}</p>
              <div className="panel-surface p-3 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Revision Tip: </span>
                {item.revision_material}
              </div>

              {item.is_completed ? (
                <div className="space-y-2 text-xs">
                  <p className="text-emerald-400 font-semibold">{item.attempt_feedback}</p>
                  <div className="panel-surface p-3">
                    <p className="font-semibold text-slate-300 mb-1">Model Answer:</p>
                    <p className="text-slate-400">{item.model_answer}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={4}
                    value={attempts[item.id] || ''}
                    onChange={(e) => setAttempts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Write your practice answer here..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-3 text-sm focus:border-teal-500 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => handleSubmitAttempt(item.id)}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      {submittingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      <span>Evaluate Practice Answer</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
