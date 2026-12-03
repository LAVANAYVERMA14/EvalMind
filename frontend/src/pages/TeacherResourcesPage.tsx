import React, { useEffect, useState } from 'react'
import { FileText, Plus, Trash2 } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Subject } from '../types'

export const TeacherResourcesPage: React.FC = () => {
  const { showToast } = useToast()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [resources, setResources] = useState<any[]>([])
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [topic, setTopic] = useState('')
  const [contentText, setContentText] = useState('')

  const load = () => {
    Promise.all([api.get<Subject[]>('/api/academic/subjects'), api.get('/api/teacher/resources')])
      .then(([sRes, rRes]) => {
        setSubjects(sRes.data)
        setResources(rRes.data)
        if (!subjectId && sRes.data.length > 0) setSubjectId(sRes.data[0].id)
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load resources'), 'error'))
  }

  useEffect(() => {
    load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subjectId) return
    try {
      await api.post('/api/teacher/resources', {
        subject_id: Number(subjectId),
        title,
        topic: topic || 'General',
        resource_type: 'notes',
        content_text: contentText,
      })
      setTitle('')
      setTopic('')
      setContentText('')
      showToast('Reference material indexed for RAG!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to add resource'), 'error')
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/api/teacher/resources/${id}`)
      showToast('Resource removed', 'info')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Delete failed'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">RAG Reference Materials</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage subject notes and reference material used by the Retrieval Agent.
        </p>
      </div>

      <form onSubmit={handleCreate} className="card-surface p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Material Title"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          />
        </div>
        <textarea
          rows={4}
          required
          value={contentText}
          onChange={(e) => setContentText(e.target.value)}
          placeholder="Paste reference notes or textbook excerpts..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-3 text-sm"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add & Index Material
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {resources.map((r) => (
          <div key={r.id} className="card-surface p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="h-4 w-4 text-teal-400" />
                <span>{r.title}</span>
                <span className="text-xs text-slate-400">({r.topic} · {r.chunk_count} chunk(s))</span>
              </div>
              <p className="text-xs text-slate-400 line-clamp-2">{r.content_text}</p>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(r.id)}
              className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
