import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GraduationCap, Loader2, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'
import { useToast } from '../contexts/ToastContext'
import { getApiErrorMessage } from '../services/api'
import { UserRole } from '../types'

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<UserRole>('STUDENT')
  const [department, setDepartment] = useState('Computer Science & Engineering')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({ email, full_name: fullName, password, role, department })
      showToast(`Welcome back, ${user.full_name}!`, 'success')
      navigate(user.role === 'TEACHER' ? '/teacher/dashboard' : '/student/dashboard')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Authentication failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDemoLogin = async (demoRole: UserRole) => {
    setSubmitting(true)
    try {
      const demoEmail = demoRole === 'TEACHER' ? 'teacher@evalmind.edu' : 'student@evalmind.edu'
      const demoPass = demoRole === 'TEACHER' ? 'Teacher@123' : 'Student@123'
      const user = await login(demoEmail, demoPass)
      showToast(`Signed in as demo ${demoRole.toLowerCase()} (${user.full_name})`, 'success')
      navigate(user.role === 'TEACHER' ? '/teacher/dashboard' : '/student/dashboard')
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Demo login failed'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-[#0B1220]">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between bg-gradient-to-br from-[#0B1220] via-[#111B2E] to-[#172338] text-white border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-400 to-indigo-500 flex items-center justify-center shadow-lg">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">EvalMind</h1>
              <p className="text-xs text-teal-400 font-medium">Agentic AI Assessment Engine</p>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className="rounded-lg border border-slate-700 bg-slate-800/60 p-2 text-slate-300 hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="my-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-300">
            <Sparkles className="h-3.5 w-3.5" />
            Multi-Agent LangGraph + Rubric Evaluation + RAG
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
            Explainable subjective answer grading & personalized exam mastery.
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Submit handwritten answer sheets, scanned PDFs, typed explanations, or voice responses.
            EvalMind analyzes conceptual correctness against marking rubrics, identifies knowledge
            gaps, and powers adaptive revision loops.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-slate-800 bg-[#172338]/70 p-4">
              <p className="text-xs font-semibold text-teal-400">For Students</p>
              <p className="mt-1 text-xs text-slate-300">
                OCR preview & correction, criterion feedback, gap heatmaps, practice loop & study plans.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#172338]/70 p-4">
              <p className="text-xs font-semibold text-indigo-400">For Teachers</p>
              <p className="mt-1 text-xs text-slate-300">
                Rubric builder, bulk grading, human-AI score audit, class analytics & paper generator.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-teal-400" />
          <span>Role-based access control · Transparent evidence · Zero fabricated marks</span>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md card-surface p-6 sm:p-8 space-y-6">
          <div className="flex rounded-lg bg-slate-100 dark:bg-[#111B2E] p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#172338] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#172338] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Mehta"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
                    >
                      <option value="STUDENT">Student</option>
                      <option value="TEACHER">Teacher</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Academic Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@evalmind.edu"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111B2E] px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-600 text-white font-semibold py-2.5 text-sm transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In to EvalMind' : 'Register Account'}</span>
            </button>
          </form>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 text-center">
              Quick Demo Access (Development Evaluation)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('STUDENT')}
                className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20 transition-colors"
              >
                Demo Student
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('TEACHER')}
                className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 transition-colors"
              >
                Demo Teacher
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
