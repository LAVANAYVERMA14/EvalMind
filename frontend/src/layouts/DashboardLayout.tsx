import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  ClipboardCheck,
  FilePlus2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Sparkles,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'

interface NavItem {
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
}

const STUDENT_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
  { label: 'Submit Answer', to: '/student/submit', icon: Upload },
  { label: 'Evaluations', to: '/student/evaluations', icon: ClipboardCheck },
  { label: 'Answer Studio', to: '/student/answer-studio', icon: Sparkles },
  { label: 'Knowledge Gaps', to: '/student/knowledge-gaps', icon: BrainCircuit },
  { label: 'Practice Loop', to: '/student/practice', icon: Sparkles },
  { label: 'Self Practice', to: '/student/self-practice', icon: Sparkles },
  { label: 'Exam Planner', to: '/student/study-plan', icon: CalendarClock },
  { label: 'Mock Exam', to: '/student/mock-exam', icon: ClipboardCheck },
  { label: 'Syllabus & Map', to: '/student/syllabus', icon: BookOpen },
]

const TEACHER_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/teacher/dashboard', icon: LayoutDashboard },
  { label: 'Exams & Rubrics', to: '/teacher/exams', icon: BookOpen },
  { label: 'College Exam Evaluation', to: '/teacher/college-exams', icon: ClipboardCheck },
  { label: 'Bulk Grading', to: '/teacher/bulk-upload', icon: Upload },
  { label: 'Human-AI Review', to: '/teacher/reviews', icon: Users },
  { label: 'Calibration & Evidence', to: '/teacher/calibration', icon: BarChart3 },
  { label: 'Class Analytics', to: '/teacher/analytics', icon: BarChart3 },
  { label: 'Paper Generator', to: '/teacher/question-generator', icon: FilePlus2 },
  { label: 'RAG Materials', to: '/teacher/resources', icon: FileText },
]

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const navItems = user?.role === 'TEACHER' ? TEACHER_NAV : STUDENT_NAV

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111B2E] transition-transform duration-200 lg:static lg:translate-x-0 flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-200 dark:border-slate-800/80">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-500 to-indigo-500 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                EvalMind
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-teal-500">
                {user?.role === 'TEACHER' ? 'Faculty Studio' : 'Student Portal'}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.to
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172338]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="rounded-lg bg-slate-100 dark:bg-[#172338] px-3 py-2.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {user?.full_name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#172338] transition-colors"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-indigo-500" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 px-3 py-2 text-xs font-medium hover:bg-red-500/20 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B1220]/80 backdrop-blur-md px-4 sm:px-6 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172338]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-sm">EvalMind</span>
          <button onClick={toggleTheme} className="p-2 text-slate-500">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
