import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useQuiz } from '../../composables/useQuiz'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'
import type { Quiz } from '../../types'

const SEED = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'

const route = reactive<{ params: Record<string, string>; query: Record<string, string> }>({
  params: { quizId: 'quiz-1' },
  query: { seed: SEED },
})
const router = { push: vi.fn<() => void>(), replace: vi.fn<() => void>() }

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => router,
}))

function seedQuiz(overrides: Partial<Quiz> = {}): Quiz {
  const quiz = quizBuilder({
    id: 'quiz-1',
    questions: [questionBuilder({ id: 'q1' }), questionBuilder({ id: 'q2' })],
    ...overrides,
  })
  useQuizStore().addQuiz(quiz)
  return quiz
}

describe('useQuiz', () => {
  beforeEach(() => {
    setupTestPinia()
    vi.clearAllMocks()
    route.params = { quizId: 'quiz-1' }
    route.query = { seed: SEED }
  })

  it('selects the quiz named in the route and exposes its first question', () => {
    seedQuiz()

    const { currentQuiz, currentQuestion, totalQuestions, currentQuestionIndex } = useQuiz()

    expect(currentQuiz.value?.id).toBe('quiz-1')
    expect(currentQuestion.value?.id).toBe('q1')
    expect(currentQuestionIndex.value).toBe(0)
    expect(totalQuestions.value).toBe(2)
  })

  it('records an answer and reads it back for the current question', () => {
    seedQuiz()

    const { selectAnswer, getCurrentAnswer } = useQuiz()
    selectAnswer(1)

    expect(getCurrentAnswer()).toBe(1)
  })

  it('moves to the next question and back to the previous one', () => {
    seedQuiz()

    const { submitAndNext, goToPrevious, currentQuestionIndex } = useQuiz()
    submitAndNext()
    expect(currentQuestionIndex.value).toBe(1)

    goToPrevious()
    expect(currentQuestionIndex.value).toBe(0)
  })

  it('completes the attempt after the last question', () => {
    seedQuiz()

    const { submitAndNext, isCompleted } = useQuiz()
    submitAndNext()
    submitAndNext()

    expect(isCompleted.value).toBe(true)
  })

  it('verifies an answer and continues to the next question', () => {
    seedQuiz({ feedbackEnabled: true })

    const { selectAnswer, verifyAnswer, isAnswerVerified, continueToNext, currentQuestionIndex } =
      useQuiz()
    selectAnswer(0)

    expect(verifyAnswer()).toBe(true)
    expect(isAnswerVerified.value).toBe(true)

    continueToNext()
    expect(currentQuestionIndex.value).toBe(1)
  })

  it('keeps a deterministic option order and its original indices', () => {
    seedQuiz({
      shuffleAnswers: true,
      questions: [questionBuilder({ id: 'q1', options: ['A', 'B', 'C'], correctAnswerIndex: 1 })],
    })

    const { currentQuestionOptions } = useQuiz()

    expect(currentQuestionOptions.value.map((option) => option.option).sort()).toEqual([
      'A',
      'B',
      'C',
    ])
    for (const option of currentQuestionOptions.value) {
      expect(['A', 'B', 'C'][option.originalIndex]).toBe(option.option)
    }
  })

  it('restarts the attempt and returns to the quiz route', () => {
    seedQuiz()

    const { restartQuiz, isCompleted, currentQuestionIndex } = useQuiz()
    restartQuiz()

    expect(isCompleted.value).toBe(false)
    expect(currentQuestionIndex.value).toBe(0)
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz', params: { quizId: 'quiz-1' } })
  })

  it('clears the attempt and returns to the catalogue', () => {
    seedQuiz()

    const { backToQuizList, currentQuiz } = useQuiz()
    backToQuizList()

    expect(currentQuiz.value).toBeNull()
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-list' })
  })
})
