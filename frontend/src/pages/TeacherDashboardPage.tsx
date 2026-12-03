import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckSquare,
  Clock,
  FileText,
  Users,
} from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { StatCard } from '../components/StatCard'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { TeacherDashboardData } from '../types'

export const TeacherDashboardPage: React.FC = () => {
  const [data, setData] = useState<TeacherDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const { showToast } = useToast()

  useEffect(() => {
    api
      .get<TeacherDashboardData>('/api/teacher/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load teacher dashboard'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Teacher Dashboard Unavailable"
        description="Unable to load class and evaluation metrics right now."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Faculty Studio · {data.teacher.full_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage examinations, marking rubrics, human-AI score reviews, and class analytics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/teacher/exams"
            className="rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition-colors"
          >
            Manage Exams & Rubrics
          </Link>
          <Link
            to="/teacher/reviews"
            className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 px-4 py-2 text-xs font-semibold text-indigo-400 transition-colors"
          >
            Review Queue ({data.summary.pending_reviews})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Enrolled Students" value={data.summary.total_students} icon={Users} accent="teal" />
        <StatCard title="Examinations" value={data.summary.total_examinations} icon={BookOpen} accent="indigo" />
        <StatCard title="Total Submissions" value={data.summary.total_submissions} icon={FileText} accent="emerald" />
        <StatCard title="Pending Reviews" value={data.summary.pending_reviews} icon={Clock} accent="amber" />
        <StatCard title="Completed Evaluations" value={data.summary.completed_evaluations} icon={CheckSquare} accent="teal" />
        <StatCard title="Class Average" value={`${data.summary.class_average}%`} icon={BarChart3} accent="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Frequently Missed Concepts
          </h2>
          {data.frequently_missed_concepts.length > 0 ? (
            <div className="space-y-2.5">
              {data.frequently_missed_concepts.map((item) => (
                <div key={item.concept} className="panel-surface p-3 flex items-center justify-between">
                  <span className="text-xs font-medium">{item.concept}</span>
                  <span className="rounded-full bg-amber-500/15 text-amber-400 px-2.5 py-0.5 text-xs font-semibold">
                    {item.count}x missed
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No recurring knowledge gaps recorded yet. Gaps appear as students submit answers.
            </p>
          )}
        </div>

        <div className="card-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold">Students Requiring Attention (&lt;60%)</h2>
          {data.students_requiring_attention.length > 0 ? (
            <div className="space-y-2.5">
              {data.students_requiring_attention.map((stu) => (
                <div key={stu.student_id} className="panel-surface p-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold">{stu.full_name}</p>
                    <p className="text-[11px] text-slate-400">
                      {stu.email} · {stu.evaluations_count} evaluated
                    </p>
                  </div>
                  <span className="rounded-full bg-red-500/15 text-red-400 px-2.5 py-0.5 text-xs font-bold">
                    {stu.average_percentage}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No students currently below the 60% threshold.</p>
          )}
        </div>
      </div>
    </div>
  )
}
