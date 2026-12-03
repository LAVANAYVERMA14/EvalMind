import React, { useEffect, useState } from 'react'
import { FilePlus2, Loader2 } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Subject } from '../types'

export const TeacherQuestionGeneratorPage: React.FC = () => {
  const { showToast } = useToast()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [title, setTitle] = useState('End-Semester Model Paper')
  const [units, setUnits] = useState('Deadlocks, Virtual Memory, File Systems')
  const [totalMarks, setTotalMarks] = useState(50)
  const [numQuestions, setNumQuestions] = useState(5)
  const [difficulty, setDifficulty] = useState('medium')
  const [submitting, setSubmitting] = useState(false)
  const [paper, setPaper] = useState<any>(null)

  useEffect(() => {
    api.get<Subject[]>('/api/academic/subjects').then((res) => {
      setSubjects(res.data)
      if (res.data.length > 0) setSubjectId(res.data[0].id)
    })
  }, [])

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subjectId) return
    setSubmitting(true)
    try {
      const res = await api.post('/api/teacher/question-generator', {
        subject_id: Number(subjectId),
        title,
        units: units.split(',').map((u) => u.trim()).filter(Boolean),
        total_marks: Number(totalMarks),
        difficulty,
        num_questions: Number(numQuestions),
        question_types: ['descriptive', 'analytical'],
      })
      setPaper(res.data.paper)
      showToast('Question paper & rubrics generated!', 'success')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Generation failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Question Paper Generator</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate structured question papers with reference answer keys and balanced rubrics.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            placeholder="Paper Title"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          />
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="text"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            placeholder="Units (comma-separated)"
            className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="5"
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              max="20"
              value={numQuestions}
              onChange={(e) => setNumQuestions(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FilePlus2 className="h-3.5 w-3.5" />}
            <span>Generate Paper</span>
          </button>
        </div>
      </form>

      {paper && (
        <div className="card-surface p-6 space-y-4">
          <h2 className="text-sm font-bold">{paper.subject} · {paper.total_marks} Marks</h2>
          <div className="space-y-3">
            {(paper.questions || []).map((q: any, i: number) => (
              <div key={i} className="panel-surface p-4 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{q.question_number} · {q.topic} ({q.difficulty})</span>
                  <span className="text-teal-400">{q.max_marks} marks</span>
                </div>
                <p className="text-xs text-slate-200">{q.prompt}</p>
                <p className="text-[11px] text-slate-400">Answer Key: {q.reference_answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
