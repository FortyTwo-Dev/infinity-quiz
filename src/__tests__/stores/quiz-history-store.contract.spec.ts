import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import { resultBuilder } from '../support/builders'
import { readStorage, setupTestPinia } from './setup'
import type { QuizResult } from '../../types'

const HISTORY_KEY = 'infinity-quiz-history'

/** A fixed instant in January 2026, so ordering never depends on the clock. */
function dateOf(day: number): string {
  return `2026-01-${String(day).padStart(2, '0')}T10:00:00.000Z`
}

describe('useQuizHistoryStore contract', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  describe('getLatestResultByQuizId', () => {
    it('returns the latest result of the quiz and ignores a later result of another quiz', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', score: 1, totalQuestions: 2, date: dateOf(1) }),
        resultBuilder({
          quizId: 'quiz-1',
          score: 2,
          totalQuestions: 2,
          date: dateOf(5),
          passed: true,
        }),
        resultBuilder({ quizId: 'quiz-2', score: 0, totalQuestions: 2, date: dateOf(10) }),
      ]

      expect(history.getLatestResultByQuizId('quiz-1')).toMatchObject({
        quizId: 'quiz-1',
        score: 2,
        date: dateOf(5),
      })
    })

    it('returns null when the quiz has no result', () => {
      const history = useQuizHistoryStore()
      history.results = [resultBuilder({ quizId: 'quiz-1', date: dateOf(1) })]

      expect(history.getLatestResultByQuizId('quiz-2')).toBeNull()
    })
  })

  describe('getResultsByQuizId', () => {
    it('returns only the target quiz, oldest first, with another quiz between the dates', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', date: dateOf(1) }),
        resultBuilder({ quizId: 'quiz-2', date: dateOf(2) }),
        resultBuilder({ quizId: 'quiz-1', date: dateOf(3) }),
      ]

      const results = history.getResultsByQuizId('quiz-1')

      expect(results.map((result) => result.date)).toEqual([dateOf(1), dateOf(3)])
      expect(results.every((result) => result.quizId === 'quiz-1')).toBe(true)
    })
  })

  describe('getStatsByQuizId', () => {
    it('computes attempts, best, average and pass rate as percentages', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({
          quizId: 'quiz-1',
          score: 1,
          totalQuestions: 2,
          date: dateOf(1),
          passed: false,
        }),
        resultBuilder({
          quizId: 'quiz-1',
          score: 2,
          totalQuestions: 4,
          date: dateOf(2),
          passed: true,
        }),
        resultBuilder({
          quizId: 'quiz-1',
          score: 4,
          totalQuestions: 4,
          date: dateOf(3),
          passed: true,
        }),
        resultBuilder({
          quizId: 'quiz-2',
          score: 2,
          totalQuestions: 2,
          date: dateOf(4),
          passed: true,
        }),
      ]

      const stats = history.getStatsByQuizId('quiz-1')

      expect(stats).not.toBeNull()
      expect(stats?.attempts).toBe(3)
      expect(stats?.bestPercentage).toBe(100)
      expect(stats?.averagePercentage).toBeCloseTo(200 / 3)
      expect(stats?.passRate).toBeCloseTo(200 / 3)
    })

    it('counts a result with no question as zero percent', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', score: 0, totalQuestions: 0, date: dateOf(1) }),
      ]

      const stats = history.getStatsByQuizId('quiz-1')

      expect(stats?.bestPercentage).toBe(0)
      expect(stats?.averagePercentage).toBe(0)
    })

    it('returns null when the quiz has no result', () => {
      const history = useQuizHistoryStore()

      expect(history.getStatsByQuizId('quiz-1')).toBeNull()
    })
  })

  describe('getGlobalStats', () => {
    it('averages the percentages and the pass flags across every result', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({
          quizId: 'quiz-1',
          score: 2,
          totalQuestions: 2,
          date: dateOf(1),
          passed: true,
        }),
        resultBuilder({
          quizId: 'quiz-2',
          score: 0,
          totalQuestions: 2,
          date: dateOf(2),
          passed: false,
        }),
      ]

      const stats = history.getGlobalStats

      expect(stats?.attempts).toBe(2)
      expect(stats?.averagePercentage).toBeCloseTo(50)
      expect(stats?.passRate).toBeCloseTo(50)
    })

    it('returns null when the history is empty', () => {
      const history = useQuizHistoryStore()

      expect(history.getGlobalStats).toBeNull()
    })
  })

  describe('getPassFailTotals', () => {
    it('counts passed and failed results', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', date: dateOf(1), passed: true }),
        resultBuilder({ quizId: 'quiz-2', date: dateOf(2), passed: false }),
        resultBuilder({ quizId: 'quiz-1', date: dateOf(3), passed: false }),
      ]

      expect(history.getPassFailTotals).toEqual({ passed: 1, failed: 2 })
    })
  })

  describe('getScoreDistribution', () => {
    it('uses the five bins in order and puts a boundary percentage in the lower bin', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', score: 0, totalQuestions: 5, date: dateOf(1) }),
        resultBuilder({ quizId: 'quiz-1', score: 1, totalQuestions: 5, date: dateOf(2) }),
        resultBuilder({ quizId: 'quiz-1', score: 2, totalQuestions: 5, date: dateOf(3) }),
        resultBuilder({ quizId: 'quiz-1', score: 3, totalQuestions: 5, date: dateOf(4) }),
        resultBuilder({ quizId: 'quiz-1', score: 4, totalQuestions: 5, date: dateOf(5) }),
        resultBuilder({ quizId: 'quiz-1', score: 5, totalQuestions: 5, date: dateOf(6) }),
      ]

      const distribution = history.getScoreDistribution

      expect(distribution.map((bin) => bin.label)).toEqual([
        '0-20%',
        '21-40%',
        '41-60%',
        '61-80%',
        '81-100%',
      ])
      expect(distribution.map((bin) => bin.count)).toEqual([2, 1, 1, 1, 1])
    })
  })

  describe('getAverageByQuiz', () => {
    it('sorts the averages descending even when results arrive in ascending average order', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', score: 0, totalQuestions: 2, date: dateOf(1) }),
        resultBuilder({ quizId: 'quiz-1', score: 1, totalQuestions: 2, date: dateOf(2) }),
        resultBuilder({ quizId: 'quiz-2', score: 2, totalQuestions: 2, date: dateOf(3) }),
      ]

      const averages = history.getAverageByQuiz

      expect(averages.map((entry) => entry.quizId)).toEqual(['quiz-2', 'quiz-1'])
      expect(averages[0]?.average).toBeCloseTo(100)
      expect(averages[1]?.average).toBeCloseTo(25)
    })
  })

  describe('clearResults', () => {
    it('empties the whole history', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', date: dateOf(1) }),
        resultBuilder({ quizId: 'quiz-2', date: dateOf(2) }),
      ]

      history.clearResults()

      expect(history.results).toEqual([])
      expect(history.getGlobalStats).toBeNull()
    })
  })

  describe('clearResultByQuizId', () => {
    it('removes only the results of that quiz', () => {
      const history = useQuizHistoryStore()
      history.results = [
        resultBuilder({ quizId: 'quiz-1', date: dateOf(1) }),
        resultBuilder({ quizId: 'quiz-2', date: dateOf(2) }),
      ]

      history.clearResultByQuizId('quiz-1')

      expect(history.results.map((result) => result.quizId)).toEqual(['quiz-2'])
    })
  })

  describe('persistence', () => {
    it('persists an added result under the history storage key', async () => {
      const history = useQuizHistoryStore()

      history.addResult('quiz-1', 2, 4, true)
      await nextTick()

      const raw = readStorage(HISTORY_KEY)
      expect(raw).not.toBeNull()

      const persisted = JSON.parse(raw ?? '{}') as { results?: QuizResult[] }
      expect(persisted.results).toHaveLength(1)
      expect(persisted.results?.[0]).toMatchObject({
        quizId: 'quiz-1',
        score: 2,
        totalQuestions: 4,
        passed: true,
      })
    })
  })
})
