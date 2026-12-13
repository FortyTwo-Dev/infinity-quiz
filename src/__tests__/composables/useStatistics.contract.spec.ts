import { beforeEach, describe, expect, it } from 'vitest'
import { buildLearningCurve, useStatistics } from '../../composables/useStatistics'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import { quizBuilder, resultBuilder } from '../support/builders'
import { setupTestPinia } from '../stores/setup'

/** A fixed instant in January 2026, so ordering never depends on the clock. */
function dateOf(day: number): string {
  return `2026-01-${String(day).padStart(2, '0')}T10:00:00.000Z`
}

describe('buildLearningCurve', () => {
  it('numbers attempts in chronological order, using the other quiz at the same attempt', () => {
    const results = [
      // Quiz 1 is listed out of order: the later result comes first.
      resultBuilder({ quizId: 'quiz-1', date: dateOf(3), passed: true }),
      resultBuilder({ quizId: 'quiz-1', date: dateOf(1), passed: false }),
      // Quiz 2 falls between the two dates of quiz 1.
      resultBuilder({ quizId: 'quiz-2', date: dateOf(2), passed: true }),
    ]

    expect(buildLearningCurve(results)).toEqual([
      { attempt: 1, passRate: 50 },
      { attempt: 2, passRate: 100 },
    ])
  })

  it('returns an empty curve when there is no result', () => {
    expect(buildLearningCurve([])).toEqual([])
  })
})

describe('useStatistics', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  describe('categories', () => {
    it('leaves out an unattempted quiz that carries a unique category', () => {
      const quizStore = useQuizStore()
      quizStore.quizzes = [
        quizBuilder({ id: 'quiz-1', category: 'Math' }),
        quizBuilder({ id: 'quiz-2', category: 'Physics' }),
      ]
      const history = useQuizHistoryStore()
      history.results = [resultBuilder({ quizId: 'quiz-1', date: dateOf(1) })]

      const { categories } = useStatistics()

      expect(categories.value).toEqual(['Math'])
    })
  })

  describe('learningCurve', () => {
    beforeEach(() => {
      const quizStore = useQuizStore()
      quizStore.quizzes = [
        quizBuilder({ id: 'quiz-1', category: 'Math' }),
        quizBuilder({ id: 'quiz-2', category: 'Science' }),
      ]
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', date: dateOf(1), passed: true }),
        resultBuilder({ quizId: 'quiz-1', date: dateOf(3), passed: true }),
        resultBuilder({ quizId: 'quiz-2', date: dateOf(2), passed: false }),
      ]
    })

    it('covers every result when no category is selected', () => {
      const { learningCurve } = useStatistics()

      expect(learningCurve.value).toEqual([
        { attempt: 1, passRate: 50 },
        { attempt: 2, passRate: 100 },
      ])
    })

    it('covers only the quizzes of the selected category', () => {
      const { learningCurve, selectedCategory } = useStatistics()

      selectedCategory.value = 'Math'

      expect(learningCurve.value).toEqual([
        { attempt: 1, passRate: 100 },
        { attempt: 2, passRate: 100 },
      ])
    })
  })
})
