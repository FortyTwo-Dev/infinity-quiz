import { beforeEach, describe, it, expect } from 'vitest'
import { buildLearningCurve, useStatistics } from '../../composables/useStatistics'
import { setupTestPinia } from '../stores/setup'
import { useQuizHistoryStore, useQuizStore } from '../../stores'
import { quizBuilder, resultBuilder } from '../support/builders'
import type { QuizResult } from '../../types/quiz'

function result(quizId: string, passed: boolean, date: string): QuizResult {
  return { quizId, score: passed ? 10 : 0, totalQuestions: 10, passed, date }
}

describe('buildLearningCurve', () => {
  it('should return an empty array for no results', () => {
    expect(buildLearningCurve([])).toEqual([])
  })

  it('should compute pass rate per attempt number across quizzes', () => {
    const results: QuizResult[] = [
      result('q1', true, '2026-01-01T00:00:00.000Z'),
      result('q1', true, '2026-01-02T00:00:00.000Z'),
      result('q2', false, '2026-01-03T00:00:00.000Z'),
      result('q2', true, '2026-01-04T00:00:00.000Z'),
    ]

    const curve = buildLearningCurve(results)

    // Attempt #1: q1 passed + q2 failed -> 50%
    // Attempt #2: q1 passed + q2 passed -> 100%
    expect(curve).toEqual([
      { attempt: 1, passRate: 50 },
      { attempt: 2, passRate: 100 },
    ])
  })

  it('should handle quizzes with different attempt counts', () => {
    const results: QuizResult[] = [
      result('q1', true, '2026-01-01T00:00:00.000Z'),
      result('q1', true, '2026-01-02T00:00:00.000Z'),
      result('q1', true, '2026-01-03T00:00:00.000Z'),
      result('q2', false, '2026-01-04T00:00:00.000Z'),
    ]

    const curve = buildLearningCurve(results)

    // Attempt #1: q1 passed + q2 failed -> 50%
    // Attempt #2: q1 passed (only) -> 100%
    // Attempt #3: q1 passed (only) -> 100%
    expect(curve).toEqual([
      { attempt: 1, passRate: 50 },
      { attempt: 2, passRate: 100 },
      { attempt: 3, passRate: 100 },
    ])
  })
})

describe('useStatistics', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('lists only the categories of quizzes with an attempt', () => {
    const quizStore = useQuizStore()
    quizStore.addQuiz(quizBuilder({ id: 'a', category: 'Science' }))
    quizStore.addQuiz(quizBuilder({ id: 'b', category: 'Humanities' }))
    quizStore.addQuiz(quizBuilder({ id: 'c', category: 'Science' }))

    const history = useQuizHistoryStore()
    history.results = [
      resultBuilder({ quizId: 'a', date: '2026-01-01T00:00:00.000Z' }),
      resultBuilder({ quizId: 'b', date: '2026-01-02T00:00:00.000Z' }),
    ]

    const { categories } = useStatistics()

    expect(categories.value).toEqual(['Humanities', 'Science'])
  })

  it('filters the learning curve by category', () => {
    const quizStore = useQuizStore()
    quizStore.addQuiz(quizBuilder({ id: 'a', category: 'Science' }))
    quizStore.addQuiz(quizBuilder({ id: 'b', category: 'Humanities' }))

    const history = useQuizHistoryStore()
    history.results = [
      resultBuilder({ quizId: 'a', passed: true, date: '2026-01-01T00:00:00.000Z' }),
      resultBuilder({ quizId: 'b', passed: false, date: '2026-01-02T00:00:00.000Z' }),
      resultBuilder({ quizId: 'a', passed: false, date: '2026-01-03T00:00:00.000Z' }),
    ]

    const { selectedCategory, learningCurve } = useStatistics()
    selectedCategory.value = 'Science'

    expect(learningCurve.value).toEqual([
      { attempt: 1, passRate: 100 },
      { attempt: 2, passRate: 0 },
    ])
  })
})
