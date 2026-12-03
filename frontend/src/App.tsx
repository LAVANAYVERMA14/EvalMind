import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider } from './contexts/ToastContext'
import { DashboardLayout } from './layouts/DashboardLayout'
import { LoginPage } from './pages/LoginPage'
const AnswerStudioPage = lazy(() => import('./pages/AnswerStudioPage').then(m => ({default: m.AnswerStudioPage})))
const EvaluationResultsPage = lazy(() => import('./pages/EvaluationResultsPage').then(m => ({default: m.EvaluationResultsPage})))
const KnowledgeGapsPage = lazy(() => import('./pages/KnowledgeGapsPage').then(m => ({default: m.KnowledgeGapsPage})))
const MockExamPage = lazy(() => import('./pages/MockExamPage').then(m => ({default: m.MockExamPage})))
const PracticeLoopPage = lazy(() => import('./pages/PracticeLoopPage').then(m => ({default: m.PracticeLoopPage})))
const StudentDashboardPage = lazy(() => import('./pages/StudentDashboardPage').then(m => ({default: m.StudentDashboardPage})))
const StudyPlanPage = lazy(() => import('./pages/StudyPlanPage').then(m => ({default: m.StudyPlanPage})))
const SelfPracticePage = lazy(() => import('./pages/SelfPracticePage').then(m => ({default: m.SelfPracticePage})))
const SubmitAnswerPage = lazy(() => import('./pages/SubmitAnswerPage').then(m => ({default: m.SubmitAnswerPage})))
const SyllabusTrackerPage = lazy(() => import('./pages/SyllabusTrackerPage').then(m => ({default: m.SyllabusTrackerPage})))
const TeacherAnalyticsPage = lazy(() => import('./pages/TeacherAnalyticsPage').then(m => ({default: m.TeacherAnalyticsPage})))
const TeacherBulkUploadPage = lazy(() => import('./pages/TeacherBulkUploadPage').then(m => ({default: m.TeacherBulkUploadPage})))
const TeacherCalibrationPage = lazy(() => import('./pages/TeacherCalibrationPage').then(m => ({default: m.TeacherCalibrationPage})))
const CollegeExamEvaluationPage = lazy(() => import('./pages/CollegeExamEvaluationPage').then(m => ({default: m.CollegeExamEvaluationPage})))
const TeacherDashboardPage = lazy(() => import('./pages/TeacherDashboardPage').then(m => ({default: m.TeacherDashboardPage})))
const TeacherExamsPage = lazy(() => import('./pages/TeacherExamsPage').then(m => ({default: m.TeacherExamsPage})))
const TeacherQuestionGeneratorPage = lazy(() => import('./pages/TeacherQuestionGeneratorPage').then(m => ({default: m.TeacherQuestionGeneratorPage})))
const TeacherResourcesPage = lazy(() => import('./pages/TeacherResourcesPage').then(m => ({default: m.TeacherResourcesPage})))
const TeacherReviewsPage = lazy(() => import('./pages/TeacherReviewsPage').then(m => ({default: m.TeacherReviewsPage})))

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B1220]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'TEACHER' ? '/teacher/dashboard' : '/student/dashboard'} replace />
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading…</div>}><Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Student Portal */}
              <Route path="/student/dashboard" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><StudentDashboardPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/submit" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><SubmitAnswerPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/evaluations" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><EvaluationResultsPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/answer-studio" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><AnswerStudioPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/knowledge-gaps" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><KnowledgeGapsPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/practice" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><PracticeLoopPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/self-practice" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><SelfPracticePage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/study-plan" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><StudyPlanPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/mock-exam" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><MockExamPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/student/syllabus" element={<ProtectedRoute allowedRole="STUDENT"><DashboardLayout><SyllabusTrackerPage /></DashboardLayout></ProtectedRoute>} />

              {/* Teacher Portal */}
              <Route path="/teacher/dashboard" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherDashboardPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/exams" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherExamsPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/bulk-upload" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherBulkUploadPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/reviews" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherReviewsPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/calibration" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherCalibrationPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/college-exams" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><CollegeExamEvaluationPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/analytics" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherAnalyticsPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/question-generator" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherQuestionGeneratorPage /></DashboardLayout></ProtectedRoute>} />
              <Route path="/teacher/resources" element={<ProtectedRoute allowedRole="TEACHER"><DashboardLayout><TeacherResourcesPage /></DashboardLayout></ProtectedRoute>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes></Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
