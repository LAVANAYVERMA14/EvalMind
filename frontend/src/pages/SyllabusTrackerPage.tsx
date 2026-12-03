import React, { useEffect, useState } from 'react'
import { BookOpen, Network } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'

interface SyllabusData {
  total_topics: number
  assessed_topics: number
  unassessed_topics: number
  strong_topics: number
  weak_topics: number
  topics: Array<{
    topic: string
    assessed: boolean
    attempts: number
    average_percentage: number
    revision_required: boolean
    status: string
  }>
}

interface ConceptMapData {
  nodes: Array<{
    id: string
    label: string
    kind: string
    mastery: string
    ai_suggested_link?: boolean
  }>
  edges: Array<{ source: string; target: string; ai_suggested?: boolean }>
}

export const SyllabusTrackerPage: React.FC = () => {
  const { showToast } = useToast()
  const [syllabus, setSyllabus] = useState<SyllabusData | null>(null)
  const [conceptMap, setConceptMap] = useState<ConceptMapData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<SyllabusData>('/api/student/syllabus-coverage'),
      api.get<ConceptMapData>('/api/student/concept-map'),
    ])
      .then(([sRes, cRes]) => {
        setSyllabus(sRes.data)
        setConceptMap(cRes.data)
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load syllabus coverage'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  if (loading) return <div className="card-surface p-8 animate-pulse h-64" />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Syllabus Coverage & Concept Map</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track assessed vs unassessed topics and explore concept dependencies.
        </p>
      </div>

      {syllabus && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="card-surface p-4"><p className="text-xs text-slate-400">Total Topics</p><p className="text-2xl font-bold mt-1">{syllabus.total_topics}</p></div>
            <div className="card-surface p-4"><p className="text-xs text-slate-400">Assessed</p><p className="text-2xl font-bold text-teal-400 mt-1">{syllabus.assessed_topics}</p></div>
            <div className="card-surface p-4"><p className="text-xs text-slate-400">Unassessed</p><p className="text-2xl font-bold text-slate-400 mt-1">{syllabus.unassessed_topics}</p></div>
            <div className="card-surface p-4"><p className="text-xs text-slate-400">Strong</p><p className="text-2xl font-bold text-emerald-400 mt-1">{syllabus.strong_topics}</p></div>
            <div className="card-surface p-4"><p className="text-xs text-slate-400">Weak</p><p className="text-2xl font-bold text-red-400 mt-1">{syllabus.weak_topics}</p></div>
          </div>

          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-teal-400" /> Topic Coverage
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {syllabus.topics.map((t) => (
                <div key={t.topic} className="panel-surface p-3.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold">{t.topic}</p>
                    <p className="text-slate-400">{t.attempts} attempt(s) · {t.average_percentage}% avg</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    t.status === 'Strong' ? 'bg-emerald-500/15 text-emerald-400'
                    : t.status === 'Weak' ? 'bg-red-500/15 text-red-400'
                    : t.status === 'Average' ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-slate-700 text-slate-300'
                  }`}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {conceptMap && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Network className="h-4 w-4 text-indigo-400" /> Concept Dependency Map
          </h2>
          <div className="flex flex-wrap gap-2">
            {conceptMap.nodes.map((n) => (
              <div key={n.id} className="panel-surface px-3 py-2 text-xs rounded-lg border border-slate-700/60">
                <span className="font-semibold">{n.label}</span>
                <span className="ml-2 text-[10px] text-slate-400">({n.mastery})</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
