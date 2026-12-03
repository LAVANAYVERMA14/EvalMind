import React, { useEffect, useState } from 'react'
import { CheckCircle2, Clock, Flag, Loader2, Play, Save } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Subject } from '../types'

interface MockQuestion {
  id: number
  question_number: string
  prompt: string
  topic: string
  difficulty: string
  max_marks: number
}

interface MockAttempt {
  id: number
  title: string
  duration_minutes: number
  status: string
  total_score: number
  max_marks: number
  answers_json: Record<string, string>
  flagged_questions: number[]
  weak_topics: string[]
  question_results?: Array<{
    question_id: number
    question_number: string
    topic: string
    awarded_marks: number
    max_marks: number
    missing_concepts: string[]
  }>
  questions: MockQuestion[]
}

export const MockExamPage: React.FC = () => {
  const { showToast } = useToast()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [duration, setDuration] = useState(30)
  const [numQuestions, setNumQuestions] = useState(5)
  const [active, setActive] = useState<MockAttempt | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flagged, setFlagged] = useState<number[]>([])
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    api.get<Subject[]>('/api/academic/subjects').then((res) => setSubjects(res.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!active || active.status === 'submitted') return
    if (secondsLeft <= 0) return
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t)
          handleSubmit()
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [active?.id, active?.status])

  const handleStart = async () => {
    try {
      const res = await api.post<MockAttempt>('/api/student/mock-exams', {
        subject_id: subjectId ? Number(subjectId) : null,
        duration_minutes: duration,
        num_questions: numQuestions,
      })
      setActive(res.data)
      setAnswers(res.data.answers_json || {})
      setFlagged(res.data.flagged_questions || [])
      setSecondsLeft(res.data.duration_minutes * 60)
      setCurrentIdx(0)
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to start mock exam'), 'error')
    }
  }

  const handleSave = async () => {
    if (!active) return
    try {
      await api.put(`/api/student/mock-exams/${active.id}/save`, {
        answers_json: answers,
        flagged_questions: flagged,
      })
      showToast('Progress saved', 'success')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to save progress'), 'error')
    }
  }

  const handleSubmit = async () => {
    if (!active || submitting) return
    setSubmitting(true)
    try {
      const res = await api.post<MockAttempt>(`/api/student/mock-exams/${active.id}/submit`, {
        answers_json: answers,
        flagged_questions: flagged,
      })
      setActive(res.data)
      showToast('Mock exam evaluated!', 'success')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to submit mock exam'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`

  if (!active) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Mock Examination Simulator</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure a timed mock exam with autosave and instant AI rubric evaluation.
          </p>
        </div>
        <div className="card-surface p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
              >
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Duration (mins)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Questions</label>
              <input
                type="number"
                min={1}
                max={20}
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleStart}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Play className="h-4 w-4" /> Start Mock Exam
          </button>
        </div>
      </div>
    )
  }

  if (active.status === 'submitted') {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="card-surface p-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{active.title} — Results</h1>
            <p className="text-xs text-slate-400">Weak topics: {active.weak_topics.join(', ') || 'None'}</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-teal-400">{active.total_score} / {active.max_marks}</p>
            <button type="button" onClick={() => setActive(null)} className="text-xs text-indigo-400 mt-1">
              Start Another Exam
            </button>
          </div>
        </div>
        <div className="space-y-3">
          {(active.question_results || []).map((qr) => (
            <div key={qr.question_id} className="card-surface p-4 space-y-1 text-xs">
              <div className="flex justify-between font-semibold">
                <span>{qr.question_number} · {qr.topic}</span>
                <span className="text-teal-400">{qr.awarded_marks} / {qr.max_marks}</span>
              </div>
              {qr.missing_concepts.length > 0 && (
                <p className="text-amber-400">Missing: {qr.missing_concepts.join(', ')}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const q = active.questions[currentIdx]
  const isFlagged = flagged.includes(q.id)

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="card-surface p-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold">{active.title}</h2>
          <p className="text-xs text-slate-400">Question {currentIdx + 1} of {active.questions.length}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-mono font-bold text-amber-400">
            <Clock className="h-4 w-4" /> {formatTime(secondsLeft)}
          </span>
          <button type="button" onClick={handleSave} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs flex items-center gap-1">
            <Save className="h-3.5 w-3.5" /> Save
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white flex items-center gap-1"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Submit Exam
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {active.questions.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCurrentIdx(idx)}
            className={`px-3 py-1 rounded text-xs font-semibold ${
              idx === currentIdx
                ? 'bg-teal-500 text-white'
                : flagged.includes(item.id)
                  ? 'bg-amber-500/20 text-amber-400'
                  : answers[String(item.id)]
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-slate-800 text-slate-400'
            }`}
          >
            Q{idx + 1}
          </button>
        ))}
      </div>

      <div className="card-surface p-6 space-y-4">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold text-teal-400">{q.question_number} · {q.topic} ({q.max_marks} marks)</span>
          <button
            type="button"
            onClick={() => setFlagged((f) => (isFlagged ? f.filter((id) => id !== q.id) : [...f, q.id]))}
            className={`text-xs flex items-center gap-1 ${isFlagged ? 'text-amber-400' : 'text-slate-400'}`}
          >
            <Flag className="h-3.5 w-3.5" /> {isFlagged ? 'Flagged' : 'Mark for Review'}
          </button>
        </div>
        <p className="text-sm">{q.prompt}</p>
        <textarea
          rows={8}
          value={answers[String(q.id)] || ''}
          onChange={(e) => setAnswers((p) => ({ ...p, [String(q.id)]: e.target.value }))}
          placeholder="Write your answer here..."
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-4 text-sm focus:border-teal-500 focus:outline-none"
        />
      </div>
    </div>
  )
}
