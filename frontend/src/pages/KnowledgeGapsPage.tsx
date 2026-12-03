import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrainCircuit, CheckCircle2, Clock, Sparkles } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface GapItem {
  id: number
  topic: string
  missing_concept: string
  explanation: string
  severity: string
  occurrence_count: number
  mastery_score: number
  repetition_interval_days: number
  next_review_at?: string | null
  is_due: boolean
  is_resolved: boolean
}

interface TopicHeat {
  topic: string
  average_mastery: number
  gap_count: number
  status: 'strong' | 'average' | 'weak'
}

export const KnowledgeGapsPage: React.FC = () => {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [gaps, setGaps] = useState<GapItem[]>([])
  const [heatmap, setHeatmap] = useState<TopicHeat[]>([])
  const [loading, setLoading] = useState(true)
  const [generatingId, setGeneratingId] = useState<number | null>(null)

  useEffect(() => {
    api
      .get('/api/student/knowledge-gaps')
      .then((res) => {
        setGaps(res.data.gaps || [])
        setHeatmap(res.data.topic_heatmap || [])
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load knowledge gaps'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  const handleGeneratePractice = async (gapId: number) => {
    setGeneratingId(gapId)
    try {
      await api.post('/api/student/practice', { learning_gap_id: gapId })
      showToast('Practice question generated! Redirecting to Practice Loop.', 'success')
      navigate('/student/practice')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to generate practice question'), 'error')
    } finally {
      setGeneratingId(null)
    }
  }

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Knowledge Gap Heatmap & Revision Memory</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track recurring weak concepts and spaced-repetition revision intervals based on your evaluations.
        </p>
      </div>

      {heatmap.length > 0 && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold">Topic Mastery Heatmap</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {heatmap.map((h) => (
              <div
                key={h.topic}
                className={`rounded-xl border p-4 ${
                  h.status === 'strong'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : h.status === 'average'
                      ? 'border-amber-500/30 bg-amber-500/10'
                      : 'border-red-500/30 bg-red-500/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{h.topic}</span>
                  <span className="text-xs font-bold">{h.average_mastery}%</span>
                </div>
                <p className="text-[11px] opacity-80 mt-1">{h.gap_count} tracked concept(s)</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {gaps.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="No knowledge gaps recorded yet"
          description="Submit answers for evaluation to automatically identify missing concepts and build your revision memory."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gaps.map((g) => (
            <div key={g.id} className="card-surface p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-teal-400 font-semibold">
                    {g.topic}
                  </span>
                  <h3 className="text-sm font-bold mt-0.5">{g.missing_concept}</h3>
                </div>
                {g.is_resolved ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 text-[11px] font-semibold">
                    <CheckCircle2 className="h-3 w-3" /> Resolved
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-400 px-2.5 py-0.5 text-[11px] font-semibold">
                    <Clock className="h-3 w-3" /> {g.is_due ? 'Due Now' : `Every ${g.repetition_interval_days}d`}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">{g.explanation}</p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 text-xs">
                <span className="text-slate-400">
                  Missed {g.occurrence_count}x · Mastery {g.mastery_score}%
                </span>
                <button
                  type="button"
                  disabled={generatingId === g.id}
                  onClick={() => handleGeneratePractice(g.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-400 px-3 py-1.5 font-semibold transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{generatingId === g.id ? 'Generating...' : 'Practice Now'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
