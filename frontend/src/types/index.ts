export type UserRole = 'STUDENT' | 'TEACHER'

export interface StudentProfile {
  roll_number?: string | null
  department: string
  semester: number
  learning_goal?: string | null
}

export interface TeacherProfile {
  employee_id?: string | null
  department: string
  designation: string
}

export interface User {
  id: number
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at: string
  student_profile?: StudentProfile | null
  teacher_profile?: TeacherProfile | null
}

export interface Subject {
  id: number
  code: string
  name: string
  description?: string | null
}

export interface RubricCriterion {
  id?: number
  question_id?: number
  criterion_name: string
  description: string
  max_marks: number
  expected_points: string[]
  order_index: number
}

export interface Question {
  id: number
  examination_id: number
  question_number: string
  prompt: string
  topic: string
  difficulty: string
  question_type: string
  max_marks: number
  reference_answer: string
  expected_keywords: string[]
  rubrics: RubricCriterion[]
}

export interface Examination {
  id: number
  title: string
  subject_id: number
  class_id?: number | null
  teacher_id: number
  exam_date?: string | null
  total_marks: number
  is_published: boolean
  instructions?: string | null
  questions: Question[]
}

export interface StudentDashboardData {
  student: { id: number; full_name: string; email: string }
  summary: {
    total_submissions: number
    total_evaluated: number
    average_percentage: number
    overall_performance: string
    pending_revision_tasks: number
    active_study_plans: number
  }
  recent_evaluations: Array<{
    id: number
    submission_id: number
    question_id: number
    question_prompt: string
    subject_name: string
    topic: string
    ai_score: number
    final_score: number
    max_marks: number
    percentage: number
    semantic_similarity: number
    needs_teacher_review: boolean
    created_at: string
  }>
  strongest_subjects: Array<{ subject: string; average_percentage: number; attempts: number }>
  weakest_subjects: Array<{ subject: string; average_percentage: number; attempts: number }>
  upcoming_exams: Array<{
    id: number
    title: string
    subject: string
    exam_date?: string | null
    days_left?: number | null
    total_marks: number
  }>
  pending_gaps: Array<{
    id: number
    topic: string
    missing_concept: string
    severity: string
    occurrence_count: number
    mastery_score: number
  }>
  weekly_progress: Array<{ date: string; average_score: number; submissions: number }>
}

export interface TeacherDashboardData {
  teacher: { id: number; full_name: string; email: string }
  summary: {
    total_students: number
    total_examinations: number
    total_submissions: number
    pending_reviews: number
    completed_evaluations: number
    class_average: number
  }
  frequently_missed_concepts: Array<{ concept: string; count: number }>
  students_requiring_attention: Array<{
    student_id: number
    full_name: string
    email: string
    average_percentage: number
    evaluations_count: number
  }>
}
