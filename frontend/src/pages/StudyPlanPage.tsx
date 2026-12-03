import React, { useEffect, useState } from 'react'
import { CalendarClock, Loader2, Plus } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface StudyPlanItem {
  id: number
  subject_name: string
  exam_date: string
  days_remaining: number
  daily_hours: number
  timetable: Array<{
    day: number
    date: string
    topic: string
    priority: string
    target_hours: number
    tasks: string[]
  }>
}

export const StudyPlanPage: React.FC = () => {
  const { showToast } = useToast()
  const [plans, setPlans] = useState<StudyPlanItem[]>([])
  const [subjectName, setSubjectName] = useState('Operating Systems')
  const [examDate, setExamDate] = useState('')
  const [dailyHours, setDailyHours] = useState(2.5)
  const [syllabusText, setSyllabusText] = useState('Deadlocks, Virtual Memory, CPU Scheduling, File Systems')
  const [weakText, setWeakText] = useState('Deadlocks, Page Replacement')
  const [submitting, setSubmitting] = useState(false)

  const load = () => {
    api
      .get<StudyPlanItem[]>('/api/student/study-plan')
      .then((res) => setPlans(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load study plans'), 'error'))
  }

  useEffect(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    setExamDate(d.toISOString().split('T')[0])
    load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/api/student/study-plan', {
        subject_name: subjectName,
        exam_date: new Date(examDate).toISOString(),
        daily_hours: Number(dailyHours),
        syllabus_topics: syllabusText.split(',').map((s) => s.trim()).filter(Boolean),
        weak_topics: weakText.split(',').map((s) => s.trim()).filter(Boolean),
      })
      showToast('Personalized revision timetable generated!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to generate study plan'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Exam Preparation Planner</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate a prioritized revision timetable based on your exam date, daily availability, and weak topics.
        </p>
      </div>

      <form onSubmit={handleCreate} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Exam Date</label>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Daily Study Hours</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="16"
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Syllabus Topics (comma-separated)</label>
            <input
              type="text"
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Weak Topics (prioritized)</label>
            <input
              type="text"
              value={weakText}
              onChange={(e) => setWeakText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Generate Timetable</span>
          </button>
        </div>
      </form>

      {plans.map((p) => (
        <div key={p.id} className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-teal-400" />
              {p.subject_name}
            </h2>
            <span className="rounded-full bg-indigo-500/15 text-indigo-400 px-3 py-0.5 text-xs font-semibold">
              {p.days_remaining} days left · {p.daily_hours}h/day
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {p.timetable.slice(0, 9).map((day) => (
              <div key={day.day} className="panel-surface p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Day {day.day} ({day.date})</span>
                  <span className={day.priority.includes('High') ? 'text-amber-400' : 'text-teal-400'}>
                    {day.target_hours}h
                  </span>
                </div>
                <p className="text-xs font-bold">{day.topic}</p>
                <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-0.5">
                  {day.tasks.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
