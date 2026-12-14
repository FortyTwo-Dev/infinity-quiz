import { z } from 'zod'
import type { Quiz } from '../types/quiz'
import { normalizeQuizTheme } from './theme'
import { THEME_ACCENTS, THEME_MODES } from '../constants/themes'
import { IMPORT_LIMITS } from '../constants'

// ============================================================================
// Schemas Zod
// ============================================================================

export const ThemeSelectionSchema = z.object({
  mode: z.enum(THEME_MODES),
  accent: z.enum(THEME_ACCENTS),
})

/**
 * The optional Markdown context of a question. A blank string counts as absent:
 * an empty block would leave dead space in the card.
 */
export const QuestionContextSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().max(IMPORT_LIMITS.textLength).optional(),
)

const SingleChoiceQuestionSchema = z
  .object({
    // Absent on data written before question types; treated as 'single'.
    type: z.literal('single').optional(),
    id: z.string().min(1),
    text: z.string().min(1).max(IMPORT_LIMITS.textLength),
    context: QuestionContextSchema,
    options: z
      .array(z.string().min(1).max(IMPORT_LIMITS.textLength))
      .min(2)
      .max(IMPORT_LIMITS.options),
    correctAnswerIndex: z.number().int().nonnegative(),
    timeLimit: z.number().positive().optional(),
    shuffleAnswers: z.boolean().optional(),
    explanation: z.string().max(IMPORT_LIMITS.textLength).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.correctAnswerIndex >= q.options.length) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'correctAnswerIndex must be less than options length',
        path: ['correctAnswerIndex'],
      })
    }
  })

const BooleanQuestionSchema = z.object({
  type: z.literal('boolean'),
  id: z.string().min(1),
  text: z.string().min(1),
  context: QuestionContextSchema,
  correctAnswer: z.boolean(),
  timeLimit: z.number().positive().optional(),
  shuffleAnswers: z.boolean().optional(),
  explanation: z.string().optional(),
})

const MultipleChoiceQuestionSchema = z
  .object({
    type: z.literal('multiple'),
    id: z.string().min(1),
    text: z.string().min(1).max(IMPORT_LIMITS.textLength),
    context: QuestionContextSchema,
    options: z
      .array(z.string().min(1).max(IMPORT_LIMITS.textLength))
      .min(2)
      .max(IMPORT_LIMITS.options),
    correctAnswerIndices: z.array(z.number().int().nonnegative()).min(1),
    timeLimit: z.number().positive().optional(),
    shuffleAnswers: z.boolean().optional(),
    explanation: z.string().max(IMPORT_LIMITS.textLength).optional(),
  })
  .superRefine((q, ctx) => {
    if (new Set(q.correctAnswerIndices).size !== q.correctAnswerIndices.length) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'correctAnswerIndices must be unique',
        path: ['correctAnswerIndices'],
      })
    }
    if (q.correctAnswerIndices.some((index) => index >= q.options.length)) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'correctAnswerIndices must be less than options length',
        path: ['correctAnswerIndices'],
      })
    }
  })

export const QuestionSchema = z.union([
  SingleChoiceQuestionSchema,
  BooleanQuestionSchema,
  MultipleChoiceQuestionSchema,
])

export const QuizSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1).max(IMPORT_LIMITS.textLength),
    description: z.string().min(1).max(IMPORT_LIMITS.textLength),
    questions: z.array(QuestionSchema).min(1).max(IMPORT_LIMITS.questions),
    timeLimit: z.number().positive().optional(),
    shuffleQuestions: z.boolean().optional(),
    shuffleAnswers: z.boolean().optional(),
    maxSkips: z.number().int().nonnegative().optional(),
    enableReviewMode: z.boolean().optional(),
    feedbackEnabled: z.boolean().optional(),
    multipleScoring: z.enum(['strict', 'partial']).optional(),
    category: z.string().max(IMPORT_LIMITS.textLength).optional(),
    tags: z.array(z.string().max(IMPORT_LIMITS.textLength)).optional(),
    // Storage and imports carry names written by the daisyUI build; an
    // unrecognised value resets the theme instead of rejecting the quiz.
    theme: z.preprocess(normalizeQuizTheme, ThemeSelectionSchema.optional()),
  })
  .superRefine((quiz, ctx) => {
    // Answers, skips and verifications are keyed by question id: duplicates
    // would make two questions share one entry.
    const seen = new Set<string>()
    quiz.questions.forEach((question, index) => {
      if (seen.has(question.id)) {
        ctx.addIssue({
          // Stryker disable next-line StringLiteral: Zod issue code is internal.
          code: 'custom',
          message: 'Question ids must be unique within a quiz',
          path: ['questions', index, 'id'],
        })
      }
      seen.add(question.id)
    })
  })

// ============================================================================
// Persisted state schemas
// ============================================================================

/** A finished attempt, as written to the history and its storage. */
export const QuizResultSchema = z.object({
  quizId: z.string().min(1),
  score: z.number().nonnegative(),
  totalQuestions: z.number().int().nonnegative(),
  date: z.string(),
  passed: z.boolean(),
})

/** The answer shapes an attempt can hold today. */
export const AnswerValueSchema = z.union([z.number(), z.boolean(), z.array(z.number()), z.null()])

/** The persisted attempt, validated before a store trusts it. */
export const SessionSchema = z.object({
  currentQuizId: z.string().nullable(),
  currentQuestionIndex: z.number().int().nonnegative(),
  selectedAnswers: z.record(z.string(), AnswerValueSchema),
  skippedQuestions: z.record(z.string(), z.literal(true)),
  verifiedQuestions: z.record(z.string(), z.literal(true)),
  score: z.number(),
  isCompleted: z.boolean(),
  shuffledQuiz: QuizSchema.nullable(),
  quizSeed: z.string().nullable(),
  timeLeft: z.number().nullable(),
})

// ============================================================================
// Quiz form schema (VeeValidate)
// ============================================================================

/**
 * Question as edited in the form. `id` is optional: absent for new questions,
 * preserved for existing ones so answers stay linked across edits.
 */
export const FormQuestionSchema = z
  .object({
    // Absent on data written before question types; treated as 'single'.
    type: z.enum(['single', 'boolean', 'multiple']).optional(),
    id: z.string().optional(),
    text: z
      .string()
      .min(1, 'Question text is required')
      .max(IMPORT_LIMITS.textLength, 'Question text is too long'),
    context: QuestionContextSchema,
    // A boolean question may still carry the empty options of the single
    // default; they are ignored by the per-type refinement below.
    options: z
      .array(z.string().max(IMPORT_LIMITS.textLength, 'Option is too long'))
      .max(IMPORT_LIMITS.options, 'Too many options')
      .optional(),
    correctAnswerIndex: z.number().int().nonnegative().optional(),
    correctAnswer: z.boolean().optional(),
    correctAnswerIndices: z.array(z.number().int().nonnegative()).optional(),
    timeLimit: z.number().positive('Time limit must be positive').optional(),
    shuffleAnswers: z.boolean().optional(),
    explanation: z.string().max(IMPORT_LIMITS.textLength).optional(),
  })
  .superRefine((q, ctx) => {
    // A boolean question has no options and no index to validate.
    if (q.type === 'boolean') return

    if (!q.options || q.options.length < 2) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'At least 2 options are required',
        path: ['options'],
      })
      return
    }

    if (q.options.some((option) => option.trim() === '')) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'Option cannot be empty',
        path: ['options'],
      })
      return
    }

    if (q.type === 'multiple') {
      const indices = q.correctAnswerIndices ?? []
      if (indices.length === 0) {
        ctx.addIssue({
          // Stryker disable next-line StringLiteral: Zod issue code is internal.
          code: 'custom',
          message: 'Select at least one correct option',
          path: ['correctAnswerIndices'],
        })
        return
      }
      if (new Set(indices).size !== indices.length) {
        ctx.addIssue({
          // Stryker disable next-line StringLiteral: Zod issue code is internal.
          code: 'custom',
          message: 'Correct answers must be unique',
          path: ['correctAnswerIndices'],
        })
        return
      }
      if (indices.some((index) => index >= q.options!.length)) {
        ctx.addIssue({
          // Stryker disable next-line StringLiteral: Zod issue code is internal.
          code: 'custom',
          message: 'Correct answers must be in range',
          path: ['correctAnswerIndices'],
        })
      }
      return
    }

    if (q.correctAnswerIndex === undefined || q.correctAnswerIndex >= q.options.length) {
      ctx.addIssue({
        // Stryker disable next-line StringLiteral: Zod issue code is internal.
        code: 'custom',
        message: 'Select one of the available options',
        path: ['correctAnswerIndex'],
      })
    }
  })

/**
 * Full quiz form schema. Booleans are required because the form initializes
 * them explicitly; optional quiz fields stay optional.
 */
export const QuizFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(IMPORT_LIMITS.textLength),
  description: z.string().min(1, 'Description is required').max(IMPORT_LIMITS.textLength),
  category: z.string().max(IMPORT_LIMITS.textLength).optional(),
  tags: z.array(z.string().max(IMPORT_LIMITS.textLength)),
  timeLimit: z.number().positive('Time limit must be positive').optional(),
  shuffleQuestions: z.boolean(),
  shuffleAnswers: z.boolean(),
  maxSkips: z.number().int().nonnegative('Must be 0 or more').optional(),
  enableReviewMode: z.boolean(),
  feedbackEnabled: z.boolean(),
  multipleScoring: z.enum(['strict', 'partial']).optional(),
  questions: z
    .array(FormQuestionSchema)
    .min(1, 'At least one question is required')
    .max(IMPORT_LIMITS.questions, 'Too many questions'),
  // A `<mode>-<accent>` option value, or empty for the default theme.
  theme: z.string().optional(),
})

export type FormQuestion = z.infer<typeof FormQuestionSchema>
export type QuizFormValues = z.infer<typeof QuizFormSchema>

// ============================================================================
// Validation avec résultats détaillés
// ============================================================================

export interface ValidationResult {
  valid: boolean
  errors: string[]
}

/**
 * Valide un JSON de quiz
 */
export function validateQuizJSON(jsonData: string): ValidationResult {
  try {
    const parsed = JSON.parse(jsonData)

    if (Array.isArray(parsed)) {
      const result = z.array(QuizSchema).min(1).max(IMPORT_LIMITS.quizzes).safeParse(parsed)
      if (!result.success) {
        const errors: string[] = result.error.issues.map((issue) => issue.message)
        return { valid: false, errors }
      }
      return { valid: true, errors: [] }
    } else {
      const result = QuizSchema.safeParse(parsed)
      if (!result.success) {
        const errors: string[] = result.error.issues.map((issue) => issue.message)
        return { valid: false, errors }
      }
      return { valid: true, errors: [] }
    }
  } catch {
    return { valid: false, errors: ['Invalid JSON'] }
  }
}

/**
 * Parse et valide un JSON de quiz
 * Retourne Quiz/Quiz[]/null
 */
export function parseAndValidateQuizJSON(jsonData: string): Quiz | Quiz[] | null {
  try {
    const parsed = JSON.parse(jsonData)

    if (Array.isArray(parsed)) {
      const result = z.array(QuizSchema).min(1).max(IMPORT_LIMITS.quizzes).safeParse(parsed)
      return result.success ? result.data : null
    } else {
      const result = QuizSchema.safeParse(parsed)
      return result.success ? result.data : null
    }
  } catch {
    return null
  }
}
