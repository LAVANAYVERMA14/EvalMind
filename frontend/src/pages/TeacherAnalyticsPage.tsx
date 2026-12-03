import React, { useEffect, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '../components/EmptyState'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

export const TeacherAnalyticsPage: React.FC = () => {
  const { showToast } = useToast()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('/api/teacher/analytics')
      .then((res) => setData(res.data))
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load analytics'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />
  if (!data) return <EmptyState icon={BarChart3} title="Analytics unavailable" description="Could not load class analytics." />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Class Performance Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Topic-wise, question-wise, and human-AI agreement metrics from real evaluations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold">Topic-wise Average (%)</h2>
          {data.topic_performance.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topic_performance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="topic" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#111B2E', borderColor: '#334155' }} />
                  <Bar dataKey="average_percentage" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No topic data yet.</p>
          )}
        </div>

        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold">Question-wise Average (%)</h2>
          {data.question_performance.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.question_performance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="question" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#111B2E', borderColor: '#334155' }} />
                  <Bar dataKey="average_percentage" fill="#6366F1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No question data yet.</p>
          )}
        </div>
      </div>

      <div className="card-surface p-5 flex flex-wrap gap-6 text-sm">
        <div>
          <span className="text-xs text-slate-400 block">Teacher-Reviewed Evaluations</span>
          <span className="text-lg font-bold">{data.human_ai_metrics?.reviewed_count ?? 0}</span>
        </div>
        <div>
          <span className="text-xs text-slate-400 block">Human-AI Mean Absolute Error (MAE)</span>
          <span className="text-lg font-bold text-teal-400">
            {data.human_ai_metrics?.mean_absolute_error !== null
              ? `${data.human_ai_metrics.mean_absolute_error} marks`
              : 'N/A (no overrides yet)'}
          </span>
        </div>
      </div>
    </div>
  )
}
