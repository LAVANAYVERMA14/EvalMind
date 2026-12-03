import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  TrendingUp,
  Upload,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState } from '../components/EmptyState'
import { StatCard } from '../components/StatCard'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { StudentDashboardData } from '../types'

export const StudentDashboardPage: React.FC = () => {
  const [data, setData] = useState<StudentDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const { showToast } = useToast()

  useEffect(() => {
    api
      .get<StudentDashboardData>('/api/student/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load student dashboard'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Dashboard unavailable"
        description="Unable to load your student assessment summary right now."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {data.student.full_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track your evaluated answers, knowledge gaps, and exam readiness.
          </p>
        </div>
        <Link
          to="/student/submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          <Upload className="h-4 w-4" />
          <span>Submit New Answer</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Evaluated Answers"
          value={data.summary.total_evaluated}
          subtitle={`${data.summary.total_submissions} total submissions`}
          icon={CheckCircle2}
          accent="teal"
        />
        <StatCard
          title="Average Score"
          value={`${data.summary.average_percentage}%`}
          subtitle={data.summary.overall_performance}
          icon={Award}
          accent="indigo"
        />
        <StatCard
          title="Revision Tasks"
          value={data.summary.pending_revision_tasks}
          subtitle="Pending gaps & practice"
          icon={BrainCircuit}
          accent="amber"
        />
        <StatCard
          title="Upcoming Exams"
          value={data.upcoming_exams.length}
          subtitle={`${data.summary.active_study_plans} active study plans`}
          icon={CalendarClock}
          accent="emerald"
        />
      </div>

      {/* Charts + Upcoming Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-teal-400" />
              Weekly Learning Progress
            </h2>
            <span className="text-xs text-slate-400">Real evaluation scores (%)</span>
          </div>
          {data.weekly_progress.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.weekly_progress}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111B2E',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="average_score"
                    stroke="#14B8A6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#scoreGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="No evaluation history yet"
              description="Submit an answer to see your score progression chart over time."
            />
          )}
        </div>

        <div className="card-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-indigo-400" />
            Upcoming Examinations
          </h2>
          {data.upcoming_exams.length > 0 ? (
            <div className="space-y-3">
              {data.upcoming_exams.map((exam) => (
                <div
                  key={exam.id}
                  className="panel-surface p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{exam.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {exam.subject} · {exam.total_marks} marks
                    </p>
                  </div>
                  {exam.days_left !== null && exam.days_left !== undefined && (
                    <span className="shrink-0 rounded-full bg-indigo-500/15 text-indigo-400 px-2.5 py-1 text-[11px] font-semibold">
                      {exam.days_left}d left
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No upcoming published exams scheduled.</p>
          )}
        </div>
      </div>

      {/* Strongest / Weakest & Recent Evaluations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold">Subject Strengths & Focus Areas</h2>
          {data.strongest_subjects.length === 0 ? (
            <p className="text-xs text-slate-400">
              Complete at least one evaluation to reveal strongest and weakest subjects.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="panel-surface p-3.5 space-y-2">
                <p className="text-xs font-semibold text-emerald-400">Strongest Subjects</p>
                {data.strongest_subjects.map((s) => (
                  <div key={s.subject} className="flex justify-between text-xs">
                    <span className="truncate pr-2">{s.subject}</span>
                    <span className="font-semibold">{s.average_percentage}%</span>
                  </div>
                ))}
              </div>
              <div className="panel-surface p-3.5 space-y-2">
                <p className="text-xs font-semibold text-amber-400">Needs Focus</p>
                {data.weakest_subjects.map((s) => (
                  <div key={s.subject} className="flex justify-between text-xs">
                    <span className="truncate pr-2">{s.subject}</span>
                    <span className="font-semibold">{s.average_percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Evaluations</h2>
            <Link to="/student/evaluations" className="text-xs text-teal-400 hover:underline">
              View all
            </Link>
          </div>
          {data.recent_evaluations.length > 0 ? (
            <div className="space-y-2.5">
              {data.recent_evaluations.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/student/evaluations?id=${ev.id}`}
                  className="panel-surface p-3 flex items-center justify-between hover:border-teal-500/40 transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-semibold truncate">{ev.subject_name} · {ev.topic}</p>
                    <p className="text-[11px] text-slate-400 truncate">{ev.question_prompt}</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-teal-400">
                    {ev.final_score}/{ev.max_marks}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No answers evaluated yet. Click “Submit New Answer” to run your first AI evaluation.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
