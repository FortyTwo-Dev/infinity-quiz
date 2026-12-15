import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useNotificationStore } from '../../stores/notification-store'
import { STORAGE_KEYS } from '../../constants'
import { quizBuilder, resultBuilder } from '../support/builders'
import { installTestPinia, readStorage, setupTestPinia } from './setup'

const QUIZZES_KEY = STORAGE_KEYS.quizzes
const HISTORY_KEY = STORAGE_KEYS.history
const SESSION_KEY = STORAGE_KEYS.session

function errorNotifications() {
  return useNotificationStore().notifications.filter(
    (notification) => notification.variant === 'error',
  )
}

/** Write a raw payload and simulate the page reload that hydrates it. */
function rehydrate(key: string, payload: unknown): string {
  const raw = JSON.stringify(payload)
  localStorage.setItem(key, raw)
  installTestPinia()
  return raw
}

const malformedResult = {
  quizId: 'quiz-broken',
  score: 'high',
  totalQuestions: 2,
  date: '2026-01-01T00:00:00.000Z',
  passed: false,
}

describe('persisted state hydration', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('catalogue', () => {
    it('keeps the valid quiz, quarantines the payload and notifies', () => {
      const valid = quizBuilder({
        id: 'quiz-valid',
        title: 'Valid quiz',
        category: 'Science',
        tags: ['easy'],
      })
      const invalid = { id: 'quiz-broken', description: 'Missing title', questions: [] }

      const raw = rehydrate(QUIZZES_KEY, { quizzes: [valid, invalid] })

      const store = useQuizStore()

      expect(store.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-valid'])
      expect(store.quizzes[0]?.title).toBe('Valid quiz')
      expect(readStorage(`${QUIZZES_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)

      expect(() => store.searchQuizzes('valid')).not.toThrow()
      expect(store.searchQuizzes('valid')).toHaveLength(1)
      expect(() => store.getAllCategories).not.toThrow()
      expect(store.getAllCategories).toEqual(['Science'])
      expect(() => store.getAllTags).not.toThrow()
      expect(store.getAllTags).toEqual(['easy'])
    })

    it('empties the catalogue when the persisted list is not an array', () => {
      const raw = rehydrate(QUIZZES_KEY, { quizzes: 'not-an-array' })

      const store = useQuizStore()

      expect(store.quizzes).toEqual([])
      expect(readStorage(`${QUIZZES_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)

      expect(() => store.searchQuizzes('anything')).not.toThrow()
      expect(store.searchQuizzes('anything')).toEqual([])
      expect(store.getAllCategories).toEqual([])
      expect(store.getAllTags).toEqual([])
    })
  })

  describe('history', () => {
    it('keeps the valid result, quarantines the payload and notifies', () => {
      const valid = resultBuilder({ quizId: 'quiz-1', score: 1, totalQuestions: 2 })

      const raw = rehydrate(HISTORY_KEY, { results: [valid, malformedResult] })

      const store = useQuizHistoryStore()

      expect(store.results.map((result) => result.quizId)).toEqual(['quiz-1'])
      expect(store.results[0]?.score).toBe(1)
      expect(readStorage(`${HISTORY_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)

      expect(() => store.getGlobalStats).not.toThrow()
      expect(store.getGlobalStats?.attempts).toBe(1)
      expect(() => store.getScoreDistribution).not.toThrow()
      expect(store.getScoreDistribution.reduce((total, bin) => total + bin.count, 0)).toBe(1)
    })

    it('empties the history when the persisted results are not an array', () => {
      const raw = rehydrate(HISTORY_KEY, { results: { not: 'an array' } })

      const store = useQuizHistoryStore()

      expect(store.results).toEqual([])
      expect(readStorage(`${HISTORY_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)

      expect(() => store.getGlobalStats).not.toThrow()
      expect(store.getGlobalStats).toBeNull()
      expect(() => store.getScoreDistribution).not.toThrow()
      expect(store.getScoreDistribution.every((bin) => bin.count === 0)).toBe(true)
    })
  })

  describe('session', () => {
    function expectDefaultSession(store: ReturnType<typeof useQuizSessionStore>): void {
      expect(store.currentQuizId).toBeNull()
      expect(store.currentQuestionIndex).toBe(0)
      expect(store.selectedAnswers).toEqual({})
      expect(store.skippedQuestions).toEqual({})
      expect(store.verifiedQuestions).toEqual({})
      expect(store.score).toBe(0)
      expect(store.isCompleted).toBe(false)
      expect(store.shuffledQuiz).toBeNull()
      expect(store.quizSeed).toBeNull()
      expect(store.timeLeft).toBeNull()
    }

    it('falls back to the defaults when an answer record has the wrong type', () => {
      const raw = rehydrate(SESSION_KEY, {
        currentQuizId: 'quiz-1',
        currentQuestionIndex: 2,
        selectedAnswers: 'nope',
        skippedQuestions: {},
        verifiedQuestions: {},
        score: 3,
        isCompleted: true,
        shuffledQuiz: null,
        quizSeed: null,
        timeLeft: 10,
      })

      vi.useFakeTimers()
      const startInterval = vi.spyOn(globalThis, 'setInterval')
      const store = useQuizSessionStore()

      expectDefaultSession(store)
      expect(readStorage(`${SESSION_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)
      expect(startInterval).not.toHaveBeenCalled()
    })

    it('falls back to the defaults when the remaining time has the wrong type', () => {
      const raw = rehydrate(SESSION_KEY, {
        currentQuizId: 'quiz-1',
        currentQuestionIndex: 1,
        selectedAnswers: {},
        skippedQuestions: {},
        verifiedQuestions: {},
        score: 0,
        isCompleted: false,
        shuffledQuiz: null,
        quizSeed: null,
        timeLeft: 'soon',
      })

      const store = useQuizSessionStore()

      expectDefaultSession(store)
      expect(readStorage(`${SESSION_KEY}:quarantine`)).toBe(raw)
      expect(errorNotifications()).not.toHaveLength(0)
    })

    it('restores a valid attempt untouched and leaves no quarantine', () => {
      const quiz = quizBuilder({ id: 'quiz-1' })
      localStorage.setItem(QUIZZES_KEY, JSON.stringify({ quizzes: [quiz] }))
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          currentQuizId: 'quiz-1',
          currentQuestionIndex: 1,
          selectedAnswers: { 'question-1': 1 },
          skippedQuestions: {},
          verifiedQuestions: { 'question-1': true },
          score: 1,
          isCompleted: false,
          shuffledQuiz: null,
          quizSeed: 'seed-1',
          timeLeft: 42,
        }),
      )
      installTestPinia()

      const store = useQuizSessionStore()

      expect(store.currentQuizId).toBe('quiz-1')
      expect(store.currentQuestionIndex).toBe(1)
      expect(store.selectedAnswers).toEqual({ 'question-1': 1 })
      expect(store.skippedQuestions).toEqual({})
      expect(store.verifiedQuestions).toEqual({ 'question-1': true })
      expect(store.score).toBe(1)
      expect(store.isCompleted).toBe(false)
      expect(store.shuffledQuiz).toBeNull()
      expect(store.quizSeed).toBe('seed-1')
      expect(store.timeLeft).toBe(42)
      expect(readStorage(`${SESSION_KEY}:quarantine`)).toBeNull()
      expect(errorNotifications()).toHaveLength(0)
    })
  })
})
