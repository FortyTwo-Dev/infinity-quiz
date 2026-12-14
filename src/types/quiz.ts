import type { ThemeSelection } from '../constants/themes'

/** The kinds of question the app can carry. */
export type QuestionType = 'single' | 'boolean' | 'multiple'

/** How a multiple-answer question is scored. */
export type MultipleScoring = 'strict' | 'partial'

/** Fields every question shares, whatever its type. */
export interface QuestionBase {
  id: string
  text: string
  /** Optional Markdown shown under the question: a code sample, a passage, a table. */
  context?: string
  timeLimit?: number // Time limit in seconds for this specific question
  shuffleAnswers?: boolean // Whether to shuffle the order of answers for this question
  explanation?: string // Explanation shown when feedback is enabled (required if quiz.feedbackEnabled is true)
}

export interface SingleChoiceQuestion extends QuestionBase {
  /** Absent on data written before question types; treated as 'single'. */
  type?: 'single'
  options: string[]
  correctAnswerIndex: number
}

export interface BooleanQuestion extends QuestionBase {
  type: 'boolean'
  correctAnswer: boolean
}

export interface MultipleChoiceQuestion extends QuestionBase {
  type: 'multiple'
  options: string[]
  correctAnswerIndices: number[]
}

export type Question = SingleChoiceQuestion | BooleanQuestion | MultipleChoiceQuestion

/** A stored answer. It widens as the question types are added. */
export type AnswerValue = number | boolean | number[] | null

export interface Quiz {
  id: string
  title: string
  description: string
  questions: Question[]
  timeLimit?: number // Time limit in seconds for the entire quiz (applies to questions without individual timeLimit)
  shuffleQuestions?: boolean // Whether to shuffle the order of questions
  shuffleAnswers?: boolean // Whether to shuffle answers for all questions (can be overridden per question)
  maxSkips?: number // Maximum number of questions that can be skipped (undefined = unlimited)
  enableReviewMode?: boolean // Whether to enable review mode after quiz completion
  feedbackEnabled?: boolean // Whether to show immediate feedback after answer selection
  multipleScoring?: MultipleScoring // How the multiple-answer questions are scored (default strict)
  category?: string // Quiz category for organization
  tags?: string[] // Additional tags for filtering and search
  theme?: ThemeSelection // Mode and accent this quiz is played with; falls back to the default theme
}

export interface QuestionResult {
  question: Question
  userAnswer: AnswerValue
  isCorrect: boolean
  isSkipped: boolean
}

export interface QuizResult {
  quizId: string
  score: number
  totalQuestions: number
  date: string
  passed: boolean
}

export interface QuizStats {
  attempts: number
  bestPercentage: number
  averagePercentage: number
  passRate: number
}

export interface GlobalStats {
  attempts: number
  averagePercentage: number
  passRate: number
}

export interface QuizState {
  currentQuizId: string | null
  currentQuestionIndex: number
  selectedAnswers: Record<string, AnswerValue>
  score: number
  isCompleted: boolean
}

export type QuizAnswer = AnswerValue
