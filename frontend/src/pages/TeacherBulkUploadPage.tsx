import React, { useEffect, useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Examination } from '../types'

export const TeacherBulkUploadPage: React.FC = () => {
  const { showToast } = useToast()
  const [exams, setExams] = useState<Examination[]>([])
  const [students, setStudents] = useState<Array<{ id: number; full_name: string; email: string }>>([])
  const [examId, setExamId] = useState<number | ''>('')
  const [questionId, setQuestionId] = useState<number | ''>('')
  const [studentId, setStudentId] = useState<number | ''>('')
  const [files, setFiles] = useState<FileList | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [results, setResults] = useState<any[]>([])

  useEffect(() => {
    Promise.all([api.get<Examination[]>('/api/academic/exams'), api.get('/api/teacher/students')])
      .then(([eRes, sRes]) => {
        setExams(eRes.data)
        setStudents(sRes.data)
        if (eRes.data.length > 0) {
          setExamId(eRes.data[0].id)
          if (eRes.data[0].questions.length > 0) setQuestionId(eRes.data[0].questions[0].id)
        }
        if (sRes.data.length > 0) setStudentId(sRes.data[0].id)
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load data'), 'error'))
  }, [showToast])

  const currentExam = exams.find((e) => e.id === Number(examId))

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!examId || !questionId || !studentId || !files || files.length === 0) {
      showToast('Select exam, question, student, and files.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('examination_id', String(examId))
      fd.append('question_id', String(questionId))
      fd.append('student_id', String(studentId))
      Array.from(files).forEach((f) => fd.append('files', f))
      const res = await api.post('/api/teacher/bulk-upload', fd)
      setResults(res.data.items || [])
      showToast(`Processed ${res.data.processed_count} document(s).`, 'success')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Bulk upload failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bulk Answer-Sheet Evaluation</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload multiple student answer sheets; uncertain OCR extractions are held for verification.
        </p>
      </div>

      <form onSubmit={handleUpload} className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <select
            value={examId}
            onChange={(e) => {
              const id = Number(e.target.value)
              setExamId(id)
              const ex = exams.find((x) => x.id === id)
              setQuestionId(ex?.questions[0]?.id ?? '')
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.title}</option>
            ))}
          </select>
          <select
            value={questionId}
            onChange={(e) => setQuestionId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          >
            {(currentExam?.questions || []).map((q) => (
              <option key={q.id} value={q.id}>{q.question_number} · {q.topic}</option>
            ))}
          </select>
          <select
            value={studentId}
            onChange={(e) => setStudentId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
        </div>

        <input
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.pdf"
          onChange={(e) => setFiles(e.target.files)}
          className="text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-500/15 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-teal-400"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>Process Bulk Sheets</span>
          </button>
        </div>
      </form>

      {results.length > 0 && (
        <div className="card-surface p-5 space-y-2">
          <h2 className="text-sm font-semibold">Batch Results</h2>
          {results.map((r, i) => (
            <div key={i} className="panel-surface p-3 flex justify-between text-xs">
              <span>Submission #{r.submission_id}</span>
              <span className="font-semibold text-teal-400">
                {r.status} {r.ai_score !== undefined ? `· Score: ${r.ai_score}` : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
