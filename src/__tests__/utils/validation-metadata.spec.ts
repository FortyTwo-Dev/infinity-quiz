import { describe, it, expect } from 'vitest'
import {
  FormQuestionSchema,
  QuestionSchema,
  QuizFormSchema,
  QuizSchema,
} from '../../utils/validation'

/**
 * The UI decides where to show an error from the issue path, and whether it is
 * a schema failure from the issue code. Pin both, alongside the message.
 */
interface ParseIssue {
  path: PropertyKey[]
  message: string
  code: string
}

interface ParseOutcome {
  success: boolean
  error?: { issues: ParseIssue[] }
}

interface MetadataCase {
  name: string
  parse: () => ParseOutcome
  path: PropertyKey[]
  message: string
  code?: string
}

const baseQuestion = {
  id: 'q-1',
  text: 'Question?',
  options: ['A', 'B'],
  correctAnswerIndex: 0,
}

const baseMultiple = {
  type: 'multiple',
  id: 'q-m',
  text: 'Which are correct?',
  options: ['A', 'B', 'C'],
  correctAnswerIndices: [0, 1],
}

const baseForm = {
  title: 'Title',
  description: 'Description',
  tags: [],
  shuffleQuestions: false,
  shuffleAnswers: false,
  enableReviewMode: false,
  feedbackEnabled: false,
  questions: [{ text: 'Question?', options: ['A', 'B'], correctAnswerIndex: 0 }],
}

const cases: MetadataCase[] = [
  {
    name: 'QuizSchema rejects duplicate question ids',
    parse: () =>
      QuizSchema.safeParse({
        id: 'quiz-1',
        title: 'Quiz',
        description: 'Description',
        questions: [baseQuestion, { ...baseQuestion, text: 'Another question?' }],
      }),
    path: ['questions', 1, 'id'],
    message: 'Question ids must be unique within a quiz',
  },
  {
    name: 'QuestionSchema rejects duplicate correct indices',
    parse: () => QuestionSchema.safeParse({ ...baseMultiple, correctAnswerIndices: [1, 1] }),
    path: ['correctAnswerIndices'],
    message: 'correctAnswerIndices must be unique',
  },
  {
    name: 'QuestionSchema rejects a correct index past the options',
    parse: () => QuestionSchema.safeParse({ ...baseMultiple, correctAnswerIndices: [0, 3] }),
    path: ['correctAnswerIndices'],
    message: 'correctAnswerIndices must be less than options length',
  },
  {
    name: 'FormQuestionSchema rejects fewer than two options',
    parse: () =>
      FormQuestionSchema.safeParse({
        text: 'Question?',
        options: ['A'],
        correctAnswerIndex: 0,
      }),
    path: ['options'],
    message: 'At least 2 options are required',
  },
  {
    name: 'FormQuestionSchema rejects a whitespace-only option',
    parse: () =>
      FormQuestionSchema.safeParse({
        text: 'Question?',
        options: ['A', '   '],
        correctAnswerIndex: 0,
      }),
    path: ['options'],
    message: 'Option cannot be empty',
  },
  {
    name: 'FormQuestionSchema rejects a multiple question without a correct index',
    parse: () => FormQuestionSchema.safeParse({ ...baseMultiple, correctAnswerIndices: [] }),
    path: ['correctAnswerIndices'],
    message: 'Select at least one correct option',
  },
  {
    name: 'FormQuestionSchema rejects duplicate correct indices',
    parse: () => FormQuestionSchema.safeParse({ ...baseMultiple, correctAnswerIndices: [1, 1] }),
    path: ['correctAnswerIndices'],
    message: 'Correct answers must be unique',
  },
  {
    name: 'FormQuestionSchema rejects an out-of-range correct index',
    parse: () => FormQuestionSchema.safeParse({ ...baseMultiple, correctAnswerIndices: [0, 3] }),
    path: ['correctAnswerIndices'],
    message: 'Correct answers must be in range',
  },
  {
    name: 'FormQuestionSchema rejects a single-choice correct index out of range',
    parse: () =>
      FormQuestionSchema.safeParse({
        text: 'Question?',
        options: ['A', 'B'],
        correctAnswerIndex: 5,
      }),
    path: ['correctAnswerIndex'],
    message: 'Select one of the available options',
  },
  {
    name: 'QuizFormSchema rejects 501 questions',
    parse: () =>
      QuizFormSchema.safeParse({
        ...baseForm,
        questions: Array.from({ length: 501 }, (_, index) => ({
          text: `Question ${index}?`,
          options: ['A', 'B'],
          correctAnswerIndex: 0,
        })),
      }),
    path: ['questions'],
    message: 'Too many questions',
    code: 'too_big',
  },
]

describe('validation error metadata', () => {
  it.each(cases)('$name', ({ parse, path, message, code = 'custom' }) => {
    const result = parse()
    const issue = result.error?.issues[0]

    expect(result.success).toBe(false)
    expect(issue?.path).toEqual(path)
    expect(issue?.message).toBe(message)
    expect(issue?.code).toBe(code)
  })
})
