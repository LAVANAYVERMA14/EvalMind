import React, { useEffect, useState } from 'react'
import { BookOpen, Loader2, Plus } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Examination, Subject } from '../types'

export const TeacherExamsPage: React.FC = () => {
  const { showToast } = useToast()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [exams, setExams] = useState<Examination[]>([])
  const [title, setTitle] = useState('')
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [totalMarks, setTotalMarks] = useState(20)

  const [qExamId, setQExamId] = useState<number | ''>('')
  const [qPrompt, setQPrompt] = useState('')
  const [qTopic, setQTopic] = useState('')
  const [qMarks, setQMarks] = useState(10)
  const [qRef, setQRef] = useState('')
  const [qKeywords, setQKeywords] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = () => {
    Promise.all([api.get<Subject[]>('/api/academic/subjects'), api.get<Examination[]>('/api/academic/exams')])
      .then(([sRes, eRes]) => {
        setSubjects(sRes.data)
        setExams(eRes.data)
        if (!subjectId && sRes.data.length > 0) setSubjectId(sRes.data[0].id)
        if (!qExamId && eRes.data.length > 0) setQExamId(eRes.data[0].id)
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load exams'), 'error'))
  }

  useEffect(() => {
    load()
  }, [])

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subjectId) return
    setSubmitting(true)
    try {
      await api.post('/api/teacher/exams', {
        title,
        subject_id: Number(subjectId),
        total_marks: Number(totalMarks),
        is_published: true,
      })
      setTitle('')
      showToast('Examination created!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to create exam'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!qExamId) return
    setSubmitting(true)
    try {
      await api.post('/api/teacher/questions', {
        examination_id: Number(qExamId),
        question_number: `Q${(exams.find((x) => x.id === Number(qExamId))?.questions.length || 0) + 1}`,
        prompt: qPrompt,
        topic: qTopic || 'General',
        max_marks: Number(qMarks),
        reference_answer: qRef,
        expected_keywords: qKeywords.split(',').map((k) => k.trim()).filter(Boolean),
      })
      setQPrompt('')
      setQTopic('')
      setQRef('')
      setQKeywords('')
      showToast('Question & balanced rubric added!', 'success')
      load()
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to add question'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Question Paper & Rubric Management</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Create examinations, add subjective questions, and manage marking rubrics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateExam} className="card-surface p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-teal-400" /> Create Examination
          </h2>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Exam Title (e.g. End-Sem Assessment)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              placeholder="Total Marks"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Create Exam</span>
          </button>
        </form>

        <form onSubmit={handleCreateQuestion} className="card-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold">Add Question & Reference Answer</h2>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={qExamId}
              onChange={(e) => setQExamId(Number(e.target.value))}
              className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-xs"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={qMarks}
              onChange={(e) => setQMarks(Number(e.target.value))}
              placeholder="Marks"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            required
            value={qTopic}
            onChange={(e) => setQTopic(e.target.value)}
            placeholder="Topic (e.g. Normalization)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            required
            value={qPrompt}
            onChange={(e) => setQPrompt(e.target.value)}
            placeholder="Question prompt..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-2.5 text-xs"
          />
          <textarea
            rows={2}
            required
            value={qRef}
            onChange={(e) => setQRef(e.target.value)}
            placeholder="Reference answer..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-2.5 text-xs"
          />
          <input
            type="text"
            value={qKeywords}
            onChange={(e) => setQKeywords(e.target.value)}
            placeholder="Expected keywords (comma-separated)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Question
          </button>
        </form>
      </div>

      {/* Existing Exams & Questions */}
      <div className="space-y-4">
        {exams.map((ex) => (
          <div key={ex.id} className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{ex.title}</h3>
              <span className="text-xs text-teal-400 font-semibold">{ex.questions.length} Questions · {ex.total_marks} Marks</span>
            </div>
            <div className="space-y-2">
              {ex.questions.map((q) => (
                <div key={q.id} className="panel-surface p-3.5 space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{q.question_number} · {q.topic}</span>
                    <span className="text-indigo-400">{q.max_marks} marks</span>
                  </div>
                  <p className="text-xs text-slate-300">{q.prompt}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {q.rubrics.map((r, i) => (
                      <span key={i} className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                        {r.criterion_name}: {r.max_marks}m
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
