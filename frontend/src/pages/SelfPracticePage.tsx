import React, { useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { api, getApiErrorMessage } from '../services/api'
import { useToast } from '../contexts/ToastContext'

export const SelfPracticePage: React.FC = () => {
  const { showToast } = useToast()
  const [form, setForm] = useState({ question: '', topic: '', difficulty: 'Medium', max_marks: '10', reference_answer: '', answer: '' })
  const [result, setResult] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }))
  const extractFile = async (file?: File) => {
    if (!file) return
    setExtracting(true)
    try { const fd = new FormData(); fd.append('file', file); const res = await api.post('/api/student/self-practice/extract', fd); update('answer', res.data.text || ''); if (res.data.fallback) showToast(res.data.message || 'Please enter or correct the extracted answer manually.', 'error'); else showToast('Text extracted. Review it before evaluation.', 'success') }
    catch (err) { showToast(getApiErrorMessage(err, 'Unable to extract text'), 'error') }
    finally { setExtracting(false) }
  }
  const transcribeFile = async (file?: File) => {
    if (!file) return
    setTranscribing(true)
    try { const fd = new FormData(); fd.append('file', file); const res = await api.post('/api/student/self-practice/transcribe', fd); update('answer', res.data.transcript || ''); if (res.data.fallback) showToast(res.data.error || 'Please enter the transcript manually.', 'error'); else showToast('Transcript ready. Review it before evaluation.', 'success') }
    catch (err) { showToast(getApiErrorMessage(err, 'Unable to transcribe audio'), 'error') }
    finally { setTranscribing(false) }
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    try { const res = await api.post('/api/student/self-practice', { ...form, max_marks: Number(form.max_marks) }); setResult(res.data); showToast('Practice evaluation completed', 'success') }
    catch (err) { showToast(getApiErrorMessage(err, 'Unable to evaluate practice answer'), 'error') }
    finally { setBusy(false) }
  }
  return <div className="space-y-6 max-w-4xl mx-auto">
    <div><h1 className="text-2xl font-bold">Self Practice</h1><p className="text-sm text-slate-500 dark:text-slate-400">Practice your own questions privately with AI feedback.</p></div>
    <form onSubmit={submit} className="card-surface p-5 space-y-4">
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">AI Practice Evaluation — Not Official Examination Marks</div>
      <textarea required minLength={10} rows={4} value={form.question} onChange={e => update('question', e.target.value)} placeholder="Enter your subjective question..." className="w-full rounded-xl border border-slate-700 bg-[#111B2E] p-3 text-sm" />
      <div className="grid gap-3 sm:grid-cols-3"><input required placeholder="Topic" value={form.topic} onChange={e => update('topic', e.target.value)} className="rounded-lg border border-slate-700 bg-[#111B2E] p-3 text-sm" /><select value={form.difficulty} onChange={e => update('difficulty', e.target.value)} className="rounded-lg border border-slate-700 bg-[#111B2E] p-3 text-sm"><option>Easy</option><option>Medium</option><option>Hard</option></select><input type="number" min="1" max="100" value={form.max_marks} onChange={e => update('max_marks', e.target.value)} className="rounded-lg border border-slate-700 bg-[#111B2E] p-3 text-sm" /></div>
      <textarea rows={4} value={form.reference_answer} onChange={e => update('reference_answer', e.target.value)} placeholder="Optional reference answer. Gemini generates one if blank." className="w-full rounded-xl border border-slate-700 bg-[#111B2E] p-3 text-sm" />
      <textarea required minLength={1} rows={6} value={form.answer} onChange={e => update('answer', e.target.value)} placeholder="Write your answer..." className="w-full rounded-xl border border-slate-700 bg-[#111B2E] p-3 text-sm" />
      <label className="block text-xs text-slate-400">Upload image or PDF for extraction (review the text before submitting)<input type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={extracting} onChange={e => extractFile(e.target.files?.[0])} className="mt-2 block w-full text-sm" /></label>
      <label className="block text-xs text-slate-400">Upload a voice answer (review the transcript before submitting)<input type="file" accept="audio/*,.webm,.wav,.mp3,.m4a,.ogg" disabled={transcribing} onChange={e => transcribeFile(e.target.files?.[0])} className="mt-2 block w-full text-sm" /></label>
      <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Evaluate Practice Answer</button>
    </form>
    {result?.evaluation && <div className="card-surface p-5 space-y-3"><h2 className="font-semibold">Practice Result</h2><p className="text-teal-400">Estimated marks: {result.evaluation.ai_score}/{form.max_marks}</p><p className="text-xs text-slate-400">{result.label}</p><p className="text-sm">{result.evaluation.feedback?.overall_feedback || result.evaluation.explanation || 'Evaluation completed.'}</p></div>}
    {result?.model_answer && <div className="card-surface p-5"><h2 className="font-semibold mb-2">Model Answer</h2><p className="text-sm text-slate-300 whitespace-pre-wrap">{result.model_answer}</p></div>}
  </div>
}

export default SelfPracticePage
