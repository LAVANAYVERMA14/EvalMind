import React, { useEffect, useMemo, useState } from 'react'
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
  const [history, setHistory] = useState<any[]>([])
  const [compareIds, setCompareIds] = useState<number[]>([])
  const loadHistory = async () => { try { const res = await api.get('/api/student/self-practice/history'); setHistory(res.data || []) } catch { /* the form remains usable if history is temporarily unavailable */ } }
  useEffect(() => { void loadHistory() }, [])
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
    try { const res = await api.post('/api/student/self-practice', { ...form, max_marks: Number(form.max_marks) }); setResult(res.data); await loadHistory(); showToast('Practice evaluation completed', 'success') }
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
    <div className="card-surface p-5 space-y-4">
      <div><h2 className="font-semibold">Private Practice History</h2><p className="text-xs text-slate-400">Only your practice attempts are shown. These scores never affect official examination results.</p></div>
      {history.length === 0 ? <p className="text-sm text-slate-400">No saved attempts yet.</p> : <div className="space-y-2">{history.map((item) => <label key={item.id} className="flex gap-3 rounded-lg border border-slate-700 p-3 text-sm"><input type="checkbox" checked={compareIds.includes(item.id)} onChange={() => setCompareIds((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : ids.length < 2 ? [...ids, item.id] : ids)} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.question}</span><span className="text-xs text-slate-400">{item.topic || 'General'} · {item.created_at ? new Date(item.created_at).toLocaleString() : 'Unknown date'} · {item.completed ? `${item.score ?? 0} marks` : 'Not completed'}</span></span></label>)}</div>}
      {compareIds.length === 2 && <Comparison first={history.find((item) => item.id === compareIds[0])} second={history.find((item) => item.id === compareIds[1])} />}
    </div>
  </div>
}

const Comparison: React.FC<{ first?: any; second?: any }> = ({ first, second }) => {
  const delta = useMemo(() => Number(second?.score ?? 0) - Number(first?.score ?? 0), [first, second])
  if (!first || !second) return null
  return <div className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-4 space-y-2"><h3 className="font-semibold">Attempt Comparison</h3><p className="text-sm">Score change: <span className={delta >= 0 ? 'text-teal-400' : 'text-red-400'}>{delta >= 0 ? '+' : ''}{delta.toFixed(2)} marks</span> ({first.score ?? 0} → {second.score ?? 0})</p><div className="grid gap-3 md:grid-cols-2 text-sm"><div><p className="text-xs text-slate-400">Earlier answer</p><p className="whitespace-pre-wrap">{first.answer || 'No answer recorded'}</p></div><div><p className="text-xs text-slate-400">Later answer</p><p className="whitespace-pre-wrap">{second.answer || 'No answer recorded'}</p></div></div><p className="text-xs text-slate-400">Comparison uses the stored attempts and their versioned maximum-mark context. AI practice feedback is not official examination marking.</p></div>
}

export default SelfPracticePage
