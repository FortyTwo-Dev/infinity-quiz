import type { Quiz, QuizResult, SingleChoiceQuestion } from '../../types'

/**
 * Build a valid single-choice question with neutral defaults. A test overrides
 * only the values its behaviour depends on; the rest stays out of the way.
 */
export function questionBuilder(
  overrides: Partial<SingleChoiceQuestion> = {},
): SingleChoiceQuestion {
  return {
    id: 'question-1',
    text: 'Question?',
    options: ['A', 'B'],
    correctAnswerIndex: 0,
    ...overrides,
  }
}

/** Build a valid quiz with one question unless the test overrides it. */
export function quizBuilder(overrides: Partial<Quiz> = {}): Quiz {
  return {
    id: 'quiz-1',
    title: 'Quiz',
    description: 'A quiz used by a test',
    questions: [questionBuilder()],
    ...overrides,
  }
}

/** Build a history entry with a fixed date, so statistics stay deterministic. */
export function resultBuilder(overrides: Partial<QuizResult> = {}): QuizResult {
  return {
    quizId: 'quiz-1',
    score: 1,
    totalQuestions: 2,
    date: '2026-01-01T00:00:00.000Z',
    passed: false,
    ...overrides,
  }
}
