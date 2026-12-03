import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react'
import { useToast } from '../contexts/ToastContext'
import { api, getApiErrorMessage } from '../services/api'
import { Examination, Subject } from '../types'

type SubmissionMode = 'typed' | 'document' | 'voice'

interface SelectedFileItem {
  file: File
  previewUrl: string | null
  rotation: number
}

interface OcrResultFile {
  id: number
  original_filename: string
  page_order: number
  original_url: string | null
  processed_url: string | null
  ocr_status: string
  ocr_engine: string | null
  ocr_confidence: number | null
  ocr_error: string | null
  extracted_text: string
}

export const SubmitAnswerPage: React.FC = () => {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<SubmissionMode>('typed')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [exams, setExams] = useState<Examination[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | ''>('')
  const [selectedExamId, setSelectedExamId] = useState<number | ''>('')
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | ''>('')
  const [answerText, setAnswerText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)

  // Document / OCR state
  const [selectedFiles, setSelectedFiles] = useState<SelectedFileItem[]>([])
  const [ocrSubmissionId, setOcrSubmissionId] = useState<number | null>(null)
  const [ocrFiles, setOcrFiles] = useState<OcrResultFile[]>([])
  const [correctedText, setCorrectedText] = useState('')

  // Voice state — file upload
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [transcribing, setTranscribing] = useState(false)

  // Voice state — live recording
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    Promise.all([api.get<Subject[]>('/api/academic/subjects'), api.get<Examination[]>('/api/academic/exams')])
      .then(([sRes, eRes]) => {
        setSubjects(sRes.data)
        setExams(eRes.data)
        if (eRes.data.length > 0) {
          const firstExam = eRes.data[0]
          setSelectedSubjectId(firstExam.subject_id)
          setSelectedExamId(firstExam.id)
          if (firstExam.questions.length > 0) {
            setSelectedQuestionId(firstExam.questions[0].id)
          }
        }
      })
      .catch((err) => showToast(getApiErrorMessage(err, 'Failed to load exams'), 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  const filteredExams = selectedSubjectId
    ? exams.filter((e) => e.subject_id === Number(selectedSubjectId))
    : exams

  const currentExam = exams.find((e) => e.id === Number(selectedExamId))
  const currentQuestion = currentExam?.questions.find((q) => q.id === Number(selectedQuestionId))

  const handleTypedSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedExamId || !selectedQuestionId || !answerText.trim()) {
      showToast('Please select an examination, question, and enter your answer.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.post('/api/student/submissions', {
        examination_id: Number(selectedExamId),
        question_id: Number(selectedQuestionId),
        answer_text: answerText.trim(),
        evaluate_immediately: true,
      })
      const evalId = res.data?.evaluation?.id
      showToast('Answer evaluated successfully!', 'success')
      navigate(evalId ? `/student/evaluations?id=${evalId}` : '/student/evaluations')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Evaluation failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    const items: SelectedFileItem[] = files.map((file) => ({
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      rotation: 0,
    }))
    setSelectedFiles((prev) => [...prev, ...items])
  }

  const moveFile = (index: number, delta: -1 | 1) => {
    setSelectedFiles((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [item] = copy.splice(index, 1)
      copy.splice(target, 0, item)
      return copy
    })
  }

  const rotateFile = (index: number) => {
    setSelectedFiles((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, rotation: (item.rotation + 90) % 360 } : item))
    )
  }

  const handleUploadAndProcess = async () => {
    if (!selectedExamId || !selectedQuestionId || selectedFiles.length === 0) {
      showToast('Select an exam, question, and at least one image or PDF.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('examination_id', String(selectedExamId))
      formData.append('question_id', String(selectedQuestionId))
      formData.append('rotations', selectedFiles.map((f) => f.rotation).join(','))
      selectedFiles.forEach((f) => formData.append('files', f.file))

      const upRes = await api.post('/api/documents/upload', formData)
      const subId = upRes.data.submission_id
      const procRes = await api.post('/api/documents/process', { submission_id: subId })
      setOcrSubmissionId(subId)
      setOcrFiles(procRes.data.files || [])
      setCorrectedText(procRes.data.corrected_text || procRes.data.raw_text || '')
      showToast('Document processed. Please verify extracted text before evaluation.', 'info')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Document processing failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyAndEvaluate = async () => {
    if (!ocrSubmissionId || !correctedText.trim()) {
      showToast('Please enter or verify the extracted answer text first.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.put(`/api/documents/${ocrSubmissionId}/corrected-text`, {
        corrected_text: correctedText.trim(),
        evaluate_now: true,
      })
      showToast('Verified text evaluated!', 'success')
      const evalId = res.data?.evaluation_id
      navigate(evalId ? `/student/evaluations?id=${evalId}` : '/student/evaluations')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Evaluation failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVoiceTranscribe = async (blobToSend?: Blob, fileName?: string) => {
    const target = blobToSend ?? (audioFile ? audioFile : null)
    const name = fileName ?? audioFile?.name ?? 'audio'
    if (!target) {
      showToast('Please record or select an audio file first.', 'error')
      return
    }
    setTranscribing(true)
    try {
      const fd = new FormData()
      fd.append('file', target, name)
      const res = await api.post('/api/voice/transcribe', fd)
      setVoiceTranscript(res.data.transcript || '')
      if (res.data.error) {
        showToast(res.data.error, 'info')
      } else {
        showToast('Audio transcribed! Verify text below before evaluating.', 'success')
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Voice transcription failed'), 'error')
    } finally {
      setTranscribing(false)
    }
  }

  const handleStartRecording = async () => {
    setMicError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Your browser does not support microphone access. Please use Chrome or Firefox.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : ''
      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' })
        setAudioBlob(blob)
        if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl)
        setAudioBlobUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
      mr.start(100)
      mediaRecorderRef.current = mr
      setIsRecording(true)
      setRecordingSeconds(0)
      setAudioBlob(null)
      setAudioBlobUrl(null)
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000)
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Microphone access was denied. Please allow mic access in your browser settings.'
            : err.message
          : 'Could not access microphone.'
      setMicError(msg)
    }
  }

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop()
    if (timerRef.current) clearInterval(timerRef.current)
    setIsRecording(false)
  }

  const handleReRecord = () => {
    if (isRecording) handleStopRecording()
    if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl)
    setAudioBlob(null)
    setAudioBlobUrl(null)
    setVoiceTranscript('')
    setMicError(null)
  }

  const formatSeconds = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const handleVoiceEvaluate = async () => {
    if (!selectedExamId || !selectedQuestionId || !voiceTranscript.trim()) {
      showToast('Please select a question and verify your transcript.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.post('/api/student/submissions', {
        examination_id: Number(selectedExamId),
        question_id: Number(selectedQuestionId),
        answer_text: voiceTranscript.trim(),
        evaluate_immediately: true,
      })
      const evalId = res.data?.evaluation?.id
      showToast('Voice answer evaluated!', 'success')
      navigate(evalId ? `/student/evaluations?id=${evalId}` : '/student/evaluations')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Evaluation failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="card-surface p-8 animate-pulse h-64" />
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Smart Answer Submission</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Submit typed answers, handwritten/scanned images & PDFs, or voice responses.
        </p>
      </div>

      {/* Question Selection Card */}
      <div className="card-surface p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-300 mb-1">
              Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : ''
                setSelectedSubjectId(val)
                const match = exams.find((ex) => !val || ex.subject_id === val)
                setSelectedExamId(match ? match.id : '')
                setSelectedQuestionId(match?.questions[0]?.id ?? '')
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-300 mb-1">
              Examination
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => {
                const id = Number(e.target.value)
                setSelectedExamId(id)
                const ex = exams.find((x) => x.id === id)
                setSelectedQuestionId(ex?.questions[0]?.id ?? '')
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            >
              {filteredExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-300 mb-1">
              Question
            </label>
            <select
              value={selectedQuestionId}
              onChange={(e) => setSelectedQuestionId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2 text-sm"
            >
              {(currentExam?.questions || []).map((q) => (
                <option key={q.id} value={q.id}>
                  {q.question_number} ({q.max_marks} marks) · {q.topic}
                </option>
              ))}
            </select>
          </div>
        </div>

        {currentQuestion && (
          <div className="panel-surface p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-teal-400 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                {currentQuestion.question_number} · {currentQuestion.topic}
              </span>
              <span className="rounded-full bg-indigo-500/15 text-indigo-400 px-2.5 py-0.5 text-xs font-semibold">
                Max Marks: {currentQuestion.max_marks}
              </span>
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200">{currentQuestion.prompt}</p>
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex rounded-xl bg-slate-200/70 dark:bg-[#111B2E] p-1 border border-slate-300 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setMode('typed')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
            mode === 'typed' ? 'bg-white dark:bg-[#172338] text-teal-500 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Typed Answer
        </button>
        <button
          type="button"
          onClick={() => setMode('document')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
            mode === 'document' ? 'bg-white dark:bg-[#172338] text-teal-500 shadow-sm' : 'text-slate-500'
          }`}
        >
          <ImageIcon className="h-4 w-4" />
          Image / PDF Scan (OCR)
        </button>
        <button
          type="button"
          onClick={() => setMode('voice')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
            mode === 'voice' ? 'bg-white dark:bg-[#172338] text-teal-500 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Mic className="h-4 w-4" />
          Voice Answer
        </button>
      </div>

      {/* Typed Mode */}
      {mode === 'typed' && (
        <form onSubmit={handleTypedSubmit} className="card-surface p-6 space-y-4">
          <textarea
            rows={8}
            required
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Write your detailed subjective answer here..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-4 text-sm leading-relaxed focus:border-teal-500 focus:outline-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              {answerText.trim() ? answerText.trim().split(/\s+/).length : 0} words
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>{submitting ? 'Evaluating...' : 'Submit & Evaluate'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Document / OCR Mode */}
      {mode === 'document' && (
        <div className="card-surface p-6 space-y-5">
          {!ocrSubmissionId ? (
            <>
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-8 cursor-pointer hover:border-teal-500/60 transition-colors">
                <Upload className="h-8 w-8 text-teal-400 mb-2" />
                <span className="text-sm font-semibold">Upload Handwritten Images or PDF</span>
                <span className="text-xs text-slate-400 mt-1">Supports JPG, JPEG, PNG, and multi-page PDF</span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {selectedFiles.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-400">
                    Page Order ({selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedFiles.map((item, idx) => (
                      <div key={idx} className="panel-surface p-3 flex items-center gap-3">
                        {item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            style={{ transform: `rotate(${item.rotation}deg)` }}
                            className="h-14 w-14 rounded object-cover border border-slate-700"
                          />
                        ) : (
                          <div className="h-14 w-14 rounded bg-indigo-500/15 flex items-center justify-center text-indigo-400">
                            <FileText className="h-6 w-6" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate">
                            Page {idx + 1}: {item.file.name}
                          </p>
                          <p className="text-[11px] text-slate-400">Rotation: {item.rotation}°</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => rotateFile(idx)}
                            className="p-1.5 rounded hover:bg-slate-700/40"
                            title="Rotate 90°"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFile(idx, -1)}
                            className="p-1.5 rounded hover:bg-slate-700/40"
                            title="Move Up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFile(idx, 1)}
                            className="p-1.5 rounded hover:bg-slate-700/40"
                            title="Move Down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleUploadAndProcess}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>Process & Extract Text</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-400" />
                  Verify Extracted Text Before Evaluation
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setOcrSubmissionId(null)
                    setOcrFiles([])
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Upload Different Files
                </button>
              </div>

              {ocrFiles.some((f) => f.ocr_error) && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>{ocrFiles.find((f) => f.ocr_error)?.ocr_error}</div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="panel-surface p-3 space-y-2 max-h-96 overflow-y-auto">
                  <p className="text-xs font-semibold text-slate-400">Uploaded Page Preview</p>
                  {ocrFiles.map((f) =>
                    f.processed_url || f.original_url ? (
                      <img
                        key={f.id}
                        src={f.processed_url || f.original_url || ''}
                        alt={f.original_filename}
                        className="w-full rounded border border-slate-700"
                      />
                    ) : null
                  )}
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400">
                    Editable Extracted Answer Text
                  </label>
                  <textarea
                    rows={12}
                    value={correctedText}
                    onChange={(e) => setCorrectedText(e.target.value)}
                    placeholder="Review or type the extracted answer text here before submitting..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-3.5 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleVerifyAndEvaluate}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Confirm Text & Evaluate</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Voice Mode */}
      {mode === 'voice' && (
        <div className="card-surface p-6 space-y-5">
          {/* ── LIVE RECORDING PANEL ── */}
          <div className="panel-surface p-5 space-y-4">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
              <Mic className="h-3.5 w-3.5 text-teal-400" />
              Live Microphone Recording
            </p>

            {micError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                {micError}
              </div>
            )}

            {/* Recording controls */}
            <div className="flex flex-col items-center gap-4">
              {/* Big mic / stop button */}
              {!audioBlob ? (
                <button
                  type="button"
                  onClick={isRecording ? handleStopRecording : handleStartRecording}
                  className={`relative h-20 w-20 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 ${
                    isRecording
                      ? 'bg-red-500 hover:bg-red-600 scale-105'
                      : 'bg-teal-500 hover:bg-teal-600'
                  }`}
                  title={isRecording ? 'Stop recording' : 'Start recording'}
                >
                  {isRecording ? (
                    <Square className="h-7 w-7 text-white" fill="white" />
                  ) : (
                    <Mic className="h-8 w-8 text-white" />
                  )}
                  {isRecording && (
                    <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-400 animate-ping" />
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="h-20 w-20 rounded-full bg-teal-500/15 flex items-center justify-center border-2 border-teal-500/30">
                    <CheckCircle2 className="h-8 w-8 text-teal-400" />
                  </div>
                </div>
              )}

              {/* Timer / status */}
              {isRecording && (
                <div className="flex items-center gap-2 text-red-400 text-sm font-mono font-semibold">
                  <Circle className="h-2.5 w-2.5 fill-red-400 animate-pulse" />
                  Recording {formatSeconds(recordingSeconds)}
                </div>
              )}
              {!isRecording && !audioBlob && (
                <p className="text-xs text-slate-500 text-center">
                  Tap the microphone to start recording your answer
                </p>
              )}

              {/* Audio preview after recording */}
              {audioBlobUrl && (
                <div className="w-full space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-teal-400 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Recording ready ({formatSeconds(recordingSeconds)})
                    </span>
                    <button
                      type="button"
                      onClick={handleReRecord}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Re-record
                    </button>
                  </div>
                  <audio
                    src={audioBlobUrl}
                    controls
                    className="w-full h-10 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={transcribing}
                    onClick={() => handleVoiceTranscribe(audioBlob!, 'recording.webm')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {transcribing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>{transcribing ? 'Transcribing…' : 'Transcribe with AI'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── FILE UPLOAD FALLBACK ── */}
          <div className="panel-surface p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
              Or upload an audio file
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                type="file"
                accept=".wav,.mp3,.m4a,.ogg,.webm"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-500/15 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-teal-400"
              />
              <button
                type="button"
                disabled={transcribing || !audioFile}
                onClick={() => handleVoiceTranscribe()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 shrink-0"
              >
                {transcribing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className="h-3.5 w-3.5" />}
                <span>Transcribe File</span>
              </button>
            </div>
          </div>

          {/* ── TRANSCRIPT EDITOR ── */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400">
              Transcribed Answer — review and edit before evaluating
            </label>
            <textarea
              rows={6}
              value={voiceTranscript}
              onChange={(e) => setVoiceTranscript(e.target.value)}
              placeholder="Your transcribed voice answer will appear here. You can also type or paste directly."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] p-4 text-sm focus:border-teal-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              {voiceTranscript.trim() ? voiceTranscript.trim().split(/\s+/).length : 0} words
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting || !voiceTranscript.trim()}
              onClick={handleVoiceEvaluate}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Evaluate Verified Transcript</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
