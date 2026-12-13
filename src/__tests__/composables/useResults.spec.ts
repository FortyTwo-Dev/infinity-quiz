import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useResults } from '../../composables/useResults'
import { setupTestPinia } from '../stores/setup'
import { useQuizSessionStore, useQuizStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'
import type { Quiz } from '../../types'

const router = { push: vi.fn<() => void>() }

vi.mock('vue-router', () => ({
  useRouter: () => router,
}))

function seedAttempt(overrides: Partial<Quiz> = {}) {
  const quiz = quizBuilder({
    id: 'quiz-1',
    enableReviewMode: true,
    questions: [
      questionBuilder({ id: 'q1', correctAnswerIndex: 0 }),
      questionBuilder({ id: 'q2', correctAnswerIndex: 0 }),
    ],
    ...overrides,
  })
  useQuizStore().addQuiz(quiz)
  const session = useQuizSessionStore()
  session.selectQuiz('quiz-1')
  return { quiz, session }
}

describe('useResults', () => {
  beforeEach(() => {
    setupTestPinia()
    vi.clearAllMocks()
  })

  it('exposes the score, percentage and feedback level', () => {
    const { session } = seedAttempt()
    session.selectAnswer(0)
    session.completeQuiz()

    const { score, totalQuestions, percentage, passed, formattedScore, level, label } = useResults()

    expect(score).toBe(1)
    expect(totalQuestions).toBe(2)
    expect(percentage.value).toBe(50)
    expect(passed.value).toBe(false)
    expect(formattedScore.value).toBe('1 / 2')
    expect(level.value).toBe('average')
    expect(label.value).toBe('Not bad!')
  })

  it('exposes the review material and the review flag', () => {
    const { session } = seedAttempt()
    session.selectAnswer(0)
    session.completeQuiz()

    const { canReview, questionResults } = useResults()

    expect(canReview).toBe(true)
    expect(questionResults).toHaveLength(2)
    expect(questionResults[0]?.isCorrect).toBe(true)
    expect(questionResults[1]?.isCorrect).toBe(false)
  })

  it('restarts the attempt and returns to the quiz route', () => {
    const { session } = seedAttempt()
    session.selectAnswer(0)
    session.completeQuiz()
    expect(session.score).toBe(1)

    const { restartQuiz } = useResults()
    restartQuiz()

    expect(session.score).toBe(0)
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz', params: { quizId: 'quiz-1' } })
  })

  it('clears the attempt and returns to the catalogue', () => {
    const { session } = seedAttempt()

    const { backToQuizList } = useResults()
    backToQuizList()

    expect(session.currentQuizId).toBeNull()
    expect(session.currentQuiz).toBeNull()
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-list' })
  })
})
