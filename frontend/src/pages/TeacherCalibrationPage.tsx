import React, { useEffect, useState } from 'react'
import { BookOpen, CheckCircle2, FileSearch, Scale } from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface CalibrationSample {
  evaluation_id: number
  ai_score: number
  final_teacher_score?: number | null
  max_marks: number
  confidence: number
  confidence_level: string
  review_status: string
  input_answer: string
}

interface CalibrationData {
  total_samples: number
  reviewed_count: number
  mean_absolute_error: number
  agreement_rate_pct: number
  samples: CalibrationSample[]
}

interface EvidenceData {
  evaluation_id: number
  question_number: string
  topic: string
  reference_answer: string
  retrieved_context: Array<{ title?: string; topic?: string; content?: string; score?: number }>
  criteria_evidence: Array<{
    criterion_name: string
    awarded_marks: number
    max_marks: number
    expected_concept?: string | null
    evidence: string
    deduction_reason?: string | null
  }>
  missing_concepts: string[]
  incorrect_statements: string[]
}

export const TeacherCalibrationPage: React.FC = () => {
  const { showToast } = useToast()
  const [data, setData] = useState<CalibrationData | null>(null)
  const [evidence, setEvidence] = useState<EvidenceData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get<CalibrationData>('/api/teacher/calibration')
      .then((res) => {
        setData(res.data)
        if (res.data.samples.length > 0) {
          loadEvidence(res.data.samples[0].evaluation_id)
        }
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load calibration data'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  const loadEvidence = (evalId: number) => {
    api
      .get<EvidenceData>(`/api/teacher/evidence/${evalId}`)
      .then((res) => setEvidence(res.data))
      .catch(() => {})
  }

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  if (!data || data.samples.length === 0) {
    return (
      <EmptyState
        icon={Scale}
        title="No calibration samples yet"
        description="Evaluated student submissions will appear here for calibration and evidence inspection."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Calibration & Reference Evidence Explorer</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Compare AI vs teacher agreement and inspect retrieved RAG passages and rubric evidence.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface p-4">
          <p className="text-xs text-slate-400">Reviewed Samples</p>
          <p className="text-2xl font-bold text-teal-400 mt-1">
            {data.reviewed_count} / {data.total_samples}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-400">AI-Teacher Agreement (±1 mark)</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{data.agreement_rate_pct}%</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-slate-400">Mean Absolute Error</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">{data.mean_absolute_error} marks</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-teal-400" />
            Sample Evaluations
          </h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {data.samples.map((s) => (
              <button
                key={s.evaluation_id}
                type="button"
                onClick={() => loadEvidence(s.evaluation_id)}
                className={`w-full text-left panel-surface p-3 text-xs space-y-1 hover:border-teal-500/50 border transition-colors ${
                  evidence?.evaluation_id === s.evaluation_id ? 'border-teal-500' : 'border-transparent'
                }`}
              >
                <div className="flex justify-between font-semibold">
                  <span>Eval #{s.evaluation_id} · {s.confidence_level}</span>
                  <span className="text-teal-400">
                    AI: {s.ai_score}/{s.max_marks}
                    {s.final_teacher_score != null ? ` · Teacher: ${s.final_teacher_score}` : ''}
                  </span>
                </div>
                <p className="text-slate-400 line-clamp-2">{s.input_answer}</p>
              </button>
            ))}
          </div>
        </div>

        {evidence && (
          <div className="card-surface p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-indigo-400" />
              Reference Evidence — {evidence.question_number} ({evidence.topic})
            </h2>

            <div className="panel-surface p-3 space-y-1 text-xs">
              <p className="font-semibold text-teal-400 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> Reference Answer
              </p>
              <p className="text-slate-300">{evidence.reference_answer || 'No reference answer provided.'}</p>
            </div>

            {evidence.retrieved_context.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-400">Retrieved RAG Passages</p>
                {evidence.retrieved_context.map((ctx, i) => (
                  <div key={i} className="panel-surface p-2.5 text-xs space-y-1">
                    <p className="font-semibold text-indigo-400">{ctx.title || ctx.topic || `Source ${i + 1}`}</p>
                    <p className="text-slate-300">{ctx.content}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">Criterion Evidence</p>
              {evidence.criteria_evidence.map((c, i) => (
                <div key={i} className="panel-surface p-2.5 text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{c.criterion_name}</span>
                    <span className="text-teal-400">{c.awarded_marks}/{c.max_marks}</span>
                  </div>
                  <p className="text-slate-300">{c.evidence}</p>
                  {c.deduction_reason && <p className="text-amber-400">Deduction: {c.deduction_reason}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
